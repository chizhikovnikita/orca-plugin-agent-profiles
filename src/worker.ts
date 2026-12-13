// Worker du plugin : seul écrivain du store, il répond au panneau, tient l'inventaire des agents activés dans
// Orca, applique les profils via le hook agent.launch.before et expose la commande de relance.
// Orca transpile ce fichier au chargement.
import type { OrcaWorkerApi } from 'orca/worker'
import { agentById } from './agents'
import { listAvatarFiles, pluginDirectory } from './avatars'
import {
  automaticLocale, DEFAULT_LOCALE, formatFeedback, isInterfaceLanguage, MESSAGES, notice, validationNotices,
  type Feedback, type InterfaceLanguage, type LanguageState
} from './copy'
import { detectAgents, enabledAgents, REAL_INVENTORY_DEPS, type Inventory, type InventoryDeps } from './inventory'
import { applyProfile, supportsProviders } from './launch'
import type { DeleteResult, LaunchInput, LaunchResult, SaveResult } from './protocol'
import {
  EMPTY_STORE,
  favoriteProfiles,
  MAX_FAVORITES,
  newId,
  parseStore,
  removeProfile,
  removeProvider,
  setFavorite,
  STORE_KEY,
  upsertProfile,
  upsertProvider,
  validateProfile,
  validateProvider,
  type FieldErrors,
  type Profile,
  type Provider,
  type Store
} from './store'

/** Délai pendant lequel le prochain lancement de l'agent du profil choisi reprend ce profil. */
const PENDING_TTL_MS = 15_000
/** Âge maximal d'un inventaire servi par `agents.list` sans nouvelle sonde. */
const INVENTORY_TTL_MS = 10_000

/** Orca-derived locale cache and explicit plugin preference, independent of store.v2. */
export const LOCALE_KEY = 'ui.locale'
export const INTERFACE_LANGUAGE_KEY = 'interfaceLanguage'

type Source = 'panel' | 'relaunch' | 'favorite'

/** Id de l'emplacement `slot` (1 à `MAX_FAVORITES`) dans `contributes.statusBarItems`, et de sa commande. */
export const favoriteItemId = (slot: number): string => `favorite-${slot}`
export const favoriteCommandId = (slot: number): string => `agentProfiles.favorite${slot}`

type StatusItem = { id: string; text?: string; icon?: 'star'; tooltip?: string; visible: boolean }
type Pending = { profile: Profile; provider: Provider | null; source: Source; at: number }

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))
/** Code d'une erreur de l'hôte (`unknown_method`, `unavailable`…), pour les logs. */
const codeOf = (error: unknown): string =>
  typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'unknown'

const sameInventory = (a: Inventory, b: Inventory): boolean =>
  a.settingsReadable === b.settingsReadable && a.agents.length === b.agents.length && a.agents.every((id, i) => id === b.agents[i])

export default function activate(orca: OrcaWorkerApi): Promise<void> {
  return activateWith(orca, REAL_INVENTORY_DEPS)
}

export async function activateWith(orca: OrcaWorkerApi, deps: InventoryDeps): Promise<void> {
  let store: Store = EMPTY_STORE
  let pending: Pending | null = null
  let lastDenyReason: Feedback | null = null
  let writing: Promise<unknown> = Promise.resolve()
  let launching: Promise<unknown> = Promise.resolve()
  let inventory: Inventory | null = null
  let probing: Promise<Inventory> | null = null
  /** Commandes trouvées par la dernière sonde retenue : sert à recalculer les agents activés sans shell. */
  let lastFound: ReadonlySet<string> | null = null
  /** Numéro de la dernière sonde lancée : une sonde plus ancienne qui finit après ne doit rien écrire. */
  let generation = 0
  let settingsReadable: boolean | null = null
  let interfaceLanguage: InterfaceLanguage | null = null
  let hostLocale: 'ru' | 'fr' = DEFAULT_LOCALE
  const language = (): LanguageState => ({ locale: interfaceLanguage ?? hostLocale, interfaceLanguage })
  const m = () => MESSAGES[language().locale]
  /** Dernier état envoyé à chaque emplacement de la barre d'état, pour n'appeler l'hôte que sur un changement. */
  const shownItems = new Map<string, string>()
  let statusSync: Promise<void> = Promise.resolve()

  /** Lit le store ; absent, il est créé vide ; illisible, il est copié de côté avant d'être remplacé. */
  async function load(): Promise<void> {
    const raw = await orca.storage.get(STORE_KEY)
    const parsed = raw === null ? null : parseStore(raw)
    if (parsed) {
      store = parsed
      return
    }
    if (raw !== null) {
      const backupKey = `${STORE_KEY}.corrupt-${Date.now()}`
      await orca.storage.set(backupKey, raw)
      orca.log(`store invalid, backed up to ${backupKey}`)
    }
    await orca.storage.set(STORE_KEY, EMPTY_STORE)
    store = EMPTY_STORE
  }

  async function readLanguageKey(key: string): Promise<unknown> {
    try {
      return await orca.storage.get(key)
    } catch (error) {
      orca.log(`locale read failed code=${codeOf(error)}`)
      return null
    }
  }

  async function loadLanguage(): Promise<void> {
    const [preference, cached] = await Promise.all([readLanguageKey(INTERFACE_LANGUAGE_KEY), readLanguageKey(LOCALE_KEY)])
    if (isInterfaceLanguage(preference)) interfaceLanguage = preference
    hostLocale = automaticLocale(cached)
  }

  const ready = Promise.all([load(), loadLanguage()]).then(() => undefined)

  /** Sonde les agents activés ; poste `agents.changed` si la liste ou la lisibilité des réglages a bougé. */
  function probe(): Promise<Inventory> {
    const mine = ++generation
    const run: Promise<Inventory> = detectAgents(deps, () => orca.log('shell probe failed, PATH fallback'))
      .then(({ inventory: next, found }) => {
        // Seule la sonde la plus récente écrit : une plus ancienne, lente, rendrait un état périmé.
        if (mine !== generation) return next
        const changed = inventory === null || !sameInventory(inventory, next)
        inventory = next
        lastFound = found
        if (!next.settingsReadable && settingsReadable !== false) orca.log('settings unreadable')
        settingsReadable = next.settingsReadable
        if (changed) orca.panels.post('agents.changed', next)
        return next
      })
      .finally(() => {
        if (probing === run) probing = null
      })
    probing = run
    return run
  }

  /** Le cache sert 10 s ; deux demandes simultanées partagent la même sonde. */
  function listInventory(): Promise<Inventory> {
    if (probing) return probing
    if (inventory && deps.now() - inventory.detectedAt < INVENTORY_TTL_MS) return Promise.resolve(inventory)
    return probe()
  }

  // Au démarrage, sans bloquer l'activation : un volet peut déjà attendre l'inventaire.
  probe().catch((error: unknown) => orca.log(`inventory failed: ${messageOf(error)}`))

  /** Les écritures passent une par une : pas de mise à jour perdue entre deux requêtes concurrentes. */
  function serialize<T>(task: () => Promise<T>): Promise<T> {
    const run = writing.then(task)
    writing = run.catch(() => undefined)
    return run
  }

  async function commit(next: Store): Promise<Store> {
    await orca.storage.set(STORE_KEY, next)
    store = next
    orca.panels.post('store.changed', next)
    syncStatusBar()
    return next
  }

  /** État voulu des emplacements : un favori par emplacement, dans l'ordre d'ajout, les autres masqués. */
  function statusItems(): StatusItem[] {
    const favorites = favoriteProfiles(store)
    return Array.from({ length: MAX_FAVORITES }, (_, index) => {
      const id = favoriteItemId(index + 1)
      const profile = favorites[index]
      if (!profile) return { id, visible: false }
      const label = agentById(profile.agentId)?.label ?? profile.agentId
      // Bornes du schéma d'Orca : 64 caractères de texte, 256 d'infobulle.
      return { id, text: profile.name.slice(0, 64), icon: 'star', tooltip: m().favoriteTooltip(profile.name, label).slice(0, 256), visible: true }
    })
  }

  /**
   * Pousse vers Orca les emplacements qui ont changé, un appel à la fois et dans l'ordre des écritures.
   * Best effort : hors app desktop, ou sur un Orca sans barre d'état, le reste du plugin fonctionne.
   */
  function syncStatusBar(): Promise<void> {
    const wanted = statusItems()
    statusSync = statusSync.then(async () => {
      for (const item of wanted) {
        const key = JSON.stringify(item)
        if (shownItems.get(item.id) === key) continue
        try {
          await orca.host.call('statusBar.update', item)
          shownItems.set(item.id, key)
        } catch (error) {
          // L'emplacement reste hors du cache : la synchronisation suivante le renvoie.
          shownItems.delete(item.id)
          orca.log(`status bar update failed item=${item.id} code=${codeOf(error)}`)
        }
      }
    })
    // Un rejet inattendu ne doit pas bloquer les synchronisations suivantes.
    statusSync = statusSync.catch(() => undefined)
    return statusSync
  }

  const save = <T extends Profile | Provider>(
    draft: T,
    kind: 'profile' | 'provider',
    validate: (current: Store, draft: T, messages: typeof validationNotices) => FieldErrors<Feedback>,
    upsert: (current: Store, item: T) => Store
  ): Promise<SaveResult> =>
    serialize(async () => {
      await ready
      const errors = validate(store, draft, validationNotices)
      if (Object.keys(errors).length > 0) return { ok: false, errors }
      const id = draft.id === '' ? newId(kind) : draft.id
      return { ok: true, store: await commit(upsert(store, { ...draft, id })) }
    })

  /** Les lancements passent un par un : `pending` et `lastDenyReason` ne se partagent pas entre deux lancements. */
  function enqueueLaunch(task: () => Promise<LaunchResult>): Promise<LaunchResult> {
    const run = launching.then(task)
    launching = run.catch(() => undefined)
    return run
  }

  const launchProfile = (input: LaunchInput, source: Source): Promise<LaunchResult> =>
    enqueueLaunch(() => runLaunch(input, source))

  async function runLaunch({ profileId, confirmation }: LaunchInput, source: Source): Promise<LaunchResult> {
    await ready
    lastDenyReason = null
    const profile = store.profiles.find((p) => p.id === profileId)
    if (!profile) return { ok: false, reason: notice('profileNotFound') }
    if (!agentById(profile.agentId)) return { ok: false, reason: notice('agentUnknown') }
    if (profile.providerId !== null && (source !== 'panel' || !confirmation)) {
      return { ok: false, reason: notice('providerConfirmationRequired') }
    }
    const provider = profile.providerId === null ? null : store.providers.find((p) => p.id === profile.providerId)
    if (provider === undefined) return { ok: false, reason: notice('profileProviderMissing', profile.name) }
    if (
      confirmation &&
      (!provider ||
        confirmation.providerId !== provider.id ||
        confirmation.name !== provider.name ||
        confirmation.baseUrl !== provider.baseUrl)
    ) {
      return { ok: false, reason: notice('providerConfirmationChanged') }
    }
    if (provider !== null) {
      // Не полагаемся только на доставку хука хостом.
      const error = Object.values(validateProvider(store, provider, validationNotices))[0]
      if (error) return { ok: false, reason: error }
    }
    const context = await orca.host.call('workspace.readContext', {})
    if (!context?.workspaceId) return { ok: false, reason: notice('noWorkspace') }
    // Пока читали активный workspace, профиль или провайдер могли отредактировать в другом окне.
    if (
      confirmation &&
      (context.workspaceId !== confirmation.workspaceId ||
        !store.profiles.includes(profile) ||
        (provider !== null && !store.providers.includes(provider)))
    ) {
      return { ok: false, reason: notice('providerConfirmationChanged') }
    }

    // agent.launch ne prend ni modèle ni env : le hook ci-dessous applique le profil en attente.
    pending = { profile, provider, source, at: Date.now() }
    let launched: { terminalId: string }
    try {
      launched = await orca.host.call('agent.launch', { workspaceId: context.workspaceId, agent: profile.agentId })
    } catch (error) {
      pending = null
      return { ok: false, reason: lastDenyReason ?? messageOf(error) }
    }
    // Si le hook n'a pas consommé l'entrée, elle ne doit pas survivre à ce lancement.
    const unconsumed = pending !== null
    pending = null
    if (lastDenyReason) return { ok: false, reason: lastDenyReason }
    if (unconsumed) {
      // Un agent non réglé tourne avec les réglages d'Orca (pour Claude, le compte Anthropic) : le montrer.
      await focusTerminal(launched.terminalId)
      return { ok: false, reason: profile.providerId !== null ? notice('routingNotTaken') : notice('profileNotApplied', profile.name) }
    }
    await focusTerminal(launched.terminalId)
    await serialize(() => commit({ ...store, lastProfileId: profileId }))
    return { ok: true }
  }

  /** agent.launch ouvre le terminal en arrière-plan : sans ce focus, le clic semble ne rien faire. */
  async function focusTerminal(terminalId: string): Promise<void> {
    try {
      const { focused } = await orca.host.call('terminal.focus', { terminalId })
      // false : une demande de focus plus récente a gagné, ou la fenêtre n'a pas suivi.
      if (!focused) orca.log(`focus not taken terminal=${terminalId}`)
    } catch (error) {
      // L'agent tourne déjà : un focus refusé (hors app desktop, Orca trop ancien) n'annule pas le lancement.
      orca.log(`focus failed terminal=${terminalId} code=${codeOf(error)}`)
    }
  }

  function publishLanguage(): LanguageState {
    const current = language()
    orca.panels.post('language.changed', current)
    void syncStatusBar()
    return current
  }

  orca.panels.handle('locale.set', async () => {
    await ready
    return language()
  })

  orca.panels.handle('interfaceLanguage.set', ({ interfaceLanguage: preference }) => serialize(async () => {
    await ready
    if (!isInterfaceLanguage(preference)) throw new TypeError('Invalid interfaceLanguage')
    if (interfaceLanguage === preference) return language()
    await orca.storage.set(INTERFACE_LANGUAGE_KEY, preference)
    interfaceLanguage = preference
    return publishLanguage()
  }))

  orca.panels.handle('store.get', async () => {
    await ready
    return store
  })

  orca.panels.handle('profile.save', ({ profile }) =>
    save(
      { ...profile, name: profile.name.trim(), model: profile.model === null ? null : profile.model.trim() },
      'profile',
      validateProfile,
      upsertProfile
    )
  )

  orca.panels.handle('provider.save', ({ provider }) =>
    save(
      { ...provider, name: provider.name.trim(), baseUrl: provider.baseUrl.trim(), token: provider.token.trim() },
      'provider',
      validateProvider,
      upsertProvider
    )
  )

  orca.panels.handle('profile.delete', ({ profileId }) =>
    serialize(async (): Promise<DeleteResult> => {
      await ready
      if (!store.profiles.some((p) => p.id === profileId)) return { ok: false, error: notice('profileNotFound') }
      return { ok: true, store: await commit(removeProfile(store, profileId)) }
    })
  )

  orca.panels.handle('provider.delete', ({ providerId }) =>
    serialize(async (): Promise<DeleteResult> => {
      await ready
      if (!store.providers.some((p) => p.id === providerId)) return { ok: false, error: notice('providerNotFound') }
      const removed = removeProvider(store, providerId, validationNotices)
      if ('error' in removed) return { ok: false, error: removed.error }
      return { ok: true, store: await commit(removed.store) }
    })
  )

  orca.panels.handle('profile.favorite', ({ profileId, favorite }) =>
    serialize(async (): Promise<DeleteResult> => {
      await ready
      const changed = setFavorite(store, profileId, favorite, validationNotices)
      if ('error' in changed) return { ok: false, error: changed.error }
      return { ok: true, store: changed.store === store ? store : await commit(changed.store) }
    })
  )

  orca.panels.handle('profile.launch', (input) => launchProfile(input, 'panel'))
  orca.panels.handle('agents.list', () => listInventory())
  orca.panels.handle('agents.refresh', () => probe())

  orca.panels.handle('avatars.list', () => ({
    files: [
      ...listAvatarFiles(pluginDirectory('avatars')).map((file) => `avatars/${file}`),
      ...listAvatarFiles(pluginDirectory('agent-icons')).map((file) => `agent-icons/${file}`)
    ]
  }))

  /** Lancement par une commande (raccourci, palette, barre d'état) : le message rendu s'affiche dans Orca. */
  async function launchFromCommand(profile: Profile, source: Source): Promise<string> {
    const spec = agentById(profile.agentId)
    // Les réglages d'Orca sont relus à chaque relance (synchrone, sans shell) ; une sonde n'est attendue que si aucune n'a abouti.
    const enabled = lastFound ? enabledAgents(lastFound, deps.readSettings()) : (await listInventory()).agents
    if (spec && !enabled.includes(spec.id)) return m().agentDisabled(spec.label)
    const result = await launchProfile({ profileId: profile.id }, source)
    return result.ok ? m().launched(profile.name) : formatFeedback(result.reason, m())
  }

  orca.commands.register('agentProfiles.relaunchLast', async () => {
    await ready
    const profile = store.profiles.find((p) => p.id === store.lastProfileId)
    if (!profile) return m().noLastProfile
    return launchFromCommand(profile, 'relaunch')
  })

  for (let slot = 1; slot <= MAX_FAVORITES; slot++) {
    orca.commands.register(favoriteCommandId(slot), async () => {
      await ready
      const profile = favoriteProfiles(store)[slot - 1]
      if (!profile) return m().noFavoriteInSlot(slot)
      return launchFromCommand(profile, 'favorite')
    })
  }

  orca.hooks.on('agent.launch.before', async (event, next) => {
    await ready

    // Pas de test sur le workspace : l'identifiant lu par le worker (workspace.readContext) n'a pas le même
    // format que `event.workspaceId` du hook (constaté en direct sur Orca 1.4.259). Seuls comptent l'agent
    // et la fraîcheur : un profil en attente ne s'applique jamais au lancement d'un autre agent.
    if (!pending || pending.profile.agentId !== event.agent) return undefined
    const fromPending = pending
    pending = null

    const deny = (reason: Feedback, why: string) => {
      lastDenyReason = reason
      orca.log(`deny profile=${fromPending.profile.id} reason=${why}`)
      return { deny: formatFeedback(reason, m()) }
    }
    // При задержке хука нельзя молча запускать Claude с другим платёжным аккаунтом.
    // Пока нет идентификатора запроса, такой же параллельный запуск тоже может быть отклонён.
    const age = Date.now() - fromPending.at
    if (age < 0 || age >= PENDING_TTL_MS) {
      return deny(notice('launchExpired'), 'launch-expired')
    }
    const chosen = store.profiles.find((p) => p.id === fromPending.profile.id)
    if (!chosen) return deny(notice('profileNotFound'), 'missing')
    const spec = agentById(chosen.agentId)
    if (!spec) return deny(notice('agentUnknown'), 'agent-unknown')
    // Le store vient d'un stockage non fiable (éditions à la main) : on revérifie ici ce que validateProfile garantit à l'écriture.
    if (chosen.providerId !== null && !spec.supportsProvider) return deny(notice('providerClaudeOnly'), 'provider-claude-only')
    if (chosen.providerId !== null && chosen.model === null) return deny(notice('modelRequired'), 'model-required')
    const provider = chosen.providerId === null ? null : store.providers.find((p) => p.id === chosen.providerId)
    if (provider === undefined) return deny(notice('profileProviderMissing', chosen.name), 'provider-missing')
    // Хук применяет только тот снимок маршрута, который был проверен перед вызовом agent.launch.
    if (provider !== fromPending.provider || (provider !== null && chosen !== fromPending.profile)) {
      return deny(notice('providerConfirmationChanged'), 'provider-confirmation-changed')
    }

    if (provider !== null) {
      // Перепроверяем также старые записи, которые были сохранены до смены политики.
      const error = Object.values(validateProvider(store, provider, validationNotices))[0]
      if (error) return deny(error, 'unsafe-provider')
    }
    const syntax = deps.launchShell()
    if (provider !== null && !supportsProviders(syntax)) return deny(notice('providerShellUnsupported'), 'shell-unsupported')
    const applied = applyProfile(event, spec, chosen, provider, m(), syntax)
    orca.log(`profile=${chosen.id} agent=${chosen.agentId} via=${fromPending.source}`)
    return next({ ...event, ...applied })
  })

  await ready
  // Les éléments de la barre d'état repartent masqués à chaque démarrage d'Orca : on y remet les favoris du store.
  void syncStatusBar()
}
