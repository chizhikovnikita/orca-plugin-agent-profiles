// Panneau Agents : un groupe par agent activé dans Orca (ses profils, lancer, modifier), puis les fournisseurs et les formulaires.
// Aucun CSS ni DOM : Orca dessine les composants. Le worker reste le seul écrivain du store.
import {
  atom,
  Badge,
  Box,
  Button,
  Callout,
  Code,
  EmptyState,
  env,
  host,
  IconButton,
  Image,
  on,
  plugin,
  read,
  Row,
  Separator,
  set,
  Skeleton,
  Stack,
  Text,
  update,
  type PanelContext
} from 'orca'
import { agentById, type AgentSpec } from './agents'
import { byName, copy, panelLanguage } from './panel-copy'
import { DEFAULT_LOCALE, effortLabel, formatFeedback, INTERFACE_LANGUAGES, notice, type Feedback, type InterfaceLanguage } from './copy'
import { themedIcon } from './icons'
import type { Inventory } from './inventory'
import { openProfileForm, profileForm, renderProfileForm } from './profile-form'
import { openProviderForm, providerForm, renderProviderForm } from './provider-form'
import type { LaunchInput, LaunchResult } from './protocol'
import { favoriteProfiles, MAX_FAVORITES, type Profile, type Provider, type Store } from './store'

type WorkspaceContext = { workspaceId?: string } | null

/** Dernier store annoncé par le worker ; null tant qu'il n'a pas répondu. */
const store = atom<Store | null>(null)
/** Pourquoi `store.get` a échoué, le cas échéant. */
const loadError = atom<string | null>(null)
/** Agents que l'utilisateur a activés dans Orca ; null tant que le worker n'a pas répondu. */
const inventory = atom<Inventory | null>(null)
/** Pourquoi la dernière lecture de l'inventaire a échoué, le cas échéant. */
const inventoryError = atom<string | null>(null)
/** Chemins des images proposées pour l'avatar (`avatars/…` puis `agent-icons/…`) ; vide tant que le worker n'a pas répondu. */
const avatars = atom<string[]>([])
/** Workspace au focus : `undefined` tant que l'hôte n'a pas répondu, `null` quand aucun n'est ouvert. */
const workspaceId = atom<string | null | undefined>(undefined)
/** Vrai tant qu'une demande ⟳ attend la sonde du worker : le bouton est alors grisé. */
const refreshing = atom(false)
/** Raison du dernier lancement refusé ; reste affichée jusqu'au prochain lancement ou changement du store. */
const launchFailure = atom<Feedback | null>(null)
const pendingLaunch = atom<{
  profileId: string
  profileName: string
  confirmation: NonNullable<LaunchInput['confirmation']>
} | null>(null)
/** Raison du dernier changement de favori refusé (plus de place, profil disparu). */
const favoriteFailure = atom<Feedback | null>(null)
/** Agents dont le groupe est replié ; gardé d'une session d'Orca à l'autre, le même pour tous les workspaces. */
const collapsedAgents = atom<string[]>('collapsedAgents', [], { persist: 'plugin' })
const savingLanguage = atom(false)
const languageSaveFailed = atom(false)

async function chooseLanguage(interfaceLanguage: InterfaceLanguage): Promise<void> {
  if (read(savingLanguage)) return
  const previous = read(panelLanguage)
  set(savingLanguage, true)
  set(languageSaveFailed, false)
  try {
    const next = await plugin.request('interfaceLanguage.set', { interfaceLanguage })
    if (read(panelLanguage) === previous) set(panelLanguage, next)
  } catch {
    set(languageSaveFailed, true)
  } finally {
    set(savingLanguage, false)
  }
}

function toggleGroup(agentId: string): void {
  update(collapsedAgents, (ids) => (ids.includes(agentId) ? ids.filter((id) => id !== agentId) : [...ids, agentId]))
}

/** + d'un groupe replié : le groupe se déplie, sinon le profil créé resterait caché une fois enregistré. */
function newProfile(agentId: string): void {
  update(collapsedAgents, (ids) => ids.filter((id) => id !== agentId))
  openProfileForm(agentId, null)
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

function applyContext(context: WorkspaceContext): void {
  set(workspaceId, context?.workspaceId ?? null)
}

async function readContext(): Promise<void> {
  try {
    applyContext(await host.call('workspace.readContext'))
  } catch {
    applyContext(null)
  }
}

async function restoreLanguage(): Promise<void> {
  const previous = read(panelLanguage)
  if (previous !== null) return
  try {
    const next = await plugin.request('locale.set', { locale: env.locale })
    if (read(panelLanguage) === previous && !read(savingLanguage)) set(panelLanguage, next)
  } catch {
    // Повторная загрузка профилей восстановит язык, когда воркер снова будет доступен.
  }
}

async function loadStore(): Promise<void> {
  void restoreLanguage()
  set(loadError, null)
  try {
    set(store, await plugin.request('store.get'))
  } catch (error) {
    set(loadError, messageOf(error))
  }
}

/** Un inventaire reçu, quelle qu'en soit la voie, efface l'échec de détection précédent. */
function applyInventory(next: Inventory): void {
  set(inventory, next)
  set(inventoryError, null)
}

async function loadInventory(request: 'agents.list' | 'agents.refresh'): Promise<void> {
  set(inventoryError, null)
  try {
    applyInventory(await plugin.request(request))
  } catch (error) {
    set(inventoryError, messageOf(error))
  }
}

async function refreshInventory(): Promise<void> {
  set(refreshing, true)
  try {
    await loadInventory('agents.refresh')
  } finally {
    set(refreshing, false)
  }
}

function applyStore(next: Store): void {
  set(store, next)
  set(launchFailure, null)
  set(favoriteFailure, null)
}

async function runLaunch(request: Promise<LaunchResult>): Promise<void> {
  set(launchFailure, null)
  try {
    const result = await request
    if (!result.ok) set(launchFailure, result.reason)
  } catch (error) {
    set(launchFailure, messageOf(error))
  }
}

function launch(current: Store, profile: Profile): Promise<void> | void {
  if (profile.providerId === null) return runLaunch(plugin.request('profile.launch', { profileId: profile.id }))
  const provider = current.providers.find((entry) => entry.id === profile.providerId)
  const workspace = read(workspaceId)
  if (!provider || typeof workspace !== 'string') {
    set(launchFailure, provider ? notice('noWorkspace') : notice('profileProviderMissing', profile.name))
    return
  }
  set(launchFailure, null)
  set(pendingLaunch, {
    profileId: profile.id,
    profileName: profile.name,
    confirmation: { providerId: provider.id, name: provider.name, baseUrl: provider.baseUrl, workspaceId: workspace }
  })
}

function confirmLaunch(): Promise<void> | void {
  const pending = read(pendingLaunch)
  if (!pending) return
  set(pendingLaunch, null)
  return runLaunch(plugin.request('profile.launch', { profileId: pending.profileId, confirmation: pending.confirmation }))
}

/** Le worker renvoie le store et le diffuse par `store.changed` ; seul un refus s'affiche ici. */
async function toggleFavorite(profile: Profile, favorite: boolean): Promise<void> {
  set(favoriteFailure, null)
  try {
    const result = await plugin.request('profile.favorite', { profileId: profile.id, favorite })
    if (result.ok) applyStore(result.store)
    else set(favoriteFailure, result.error)
  } catch (error) {
    set(favoriteFailure, messageOf(error))
  }
}

/** Tourne une fois avant le premier rendu ; ce qui est poussé dans `subscriptions` s'arrête avec le panneau. */
export function setup(ctx: PanelContext): void {
  ctx.subscriptions.push(plugin.on('store.changed', applyStore))
  ctx.subscriptions.push(plugin.on('agents.changed', applyInventory))
  ctx.subscriptions.push(on('workspace.changed', (payload) => applyContext(payload.context)))
  ctx.subscriptions.push(plugin.on('language.changed', (next) => set(panelLanguage, next)))
  void readContext()
  void loadStore()
  void loadInventory('agents.list')
  void plugin
    .request('avatars.list')
    .then((answer) => set(avatars, answer.files))
    .catch(() => set(avatars, []))
}

function providerName(current: Store, profile: Profile): string {
  const m = copy()
  return current.providers.find((p) => p.id === profile.providerId)?.name ?? m.unknownProvider
}

/**
 * Largeur de l'emplacement de tête d'un profil, en pixels : avatar et monogramme y tiennent, les noms des profils
 * s'alignent. L'icône d'agent de l'en-tête en prend la moitié (réglé à l'œil par Romain le 15/11).
 */
const LEAD_SLOT_WIDTH = 28
/** Diamètre de la pastille du monogramme : un peu moins que l'emplacement, pour qu'elle n'en touche pas les bords. */
const MONOGRAM_SIZE = LEAD_SLOT_WIDTH - 3

/**
 * Sans avatar, la pastille porte l'initiale du nom ; un nom vide (impossible après validation) n'en dessine pas.
 * Elle est posée sur la surface `card`, l'inverse du fond `muted` du groupe : un Badge prend cette même teinte
 * et disparaîtrait dans le groupe (constaté sur le thème sombre d'Orca le 15/11).
 */
function renderMonogram(name: string) {
  const initial = Array.from(name.trim())[0]
  return initial ? (
    <Box width={MONOGRAM_SIZE} height={MONOGRAM_SIZE} radius="full" background="card" align="center" justify="center">
      <Text size="xs" weight="medium">
        {initial.toUpperCase()}
      </Text>
    </Box>
  ) : null
}

/** « modèle · effort · fournisseur », les parties absentes omises ; seul le modèle est en police monospace. */
function renderProfileSummary(current: Store, profile: Profile) {
  const tail = [profile.effort === null ? null : effortLabel(profile.effort, copy()), profile.providerId === null ? null : providerName(current, profile)].filter((part) => part !== null).join(' · ')
  if (profile.model === null && tail === '') return null
  return (
    <Text muted size="xs" truncate>
      {profile.model === null ? null : <Code>{profile.model}</Code>}
      {profile.model !== null && tail !== '' ? ' · ' : ''}
      {tail}
    </Text>
  )
}

/** `fullReason` : infobulle d'une étoile grisée faute de place, qui nomme les favoris cachés s'il y en a. */
function renderProfileRow(current: Store, spec: AgentSpec, profile: Profile, canLaunch: boolean, fullReason: string) {
  const m = copy()
  const favorite = current.favoriteIds.includes(profile.id)
  // Plus d'emplacement libre : l'étoile d'un non-favori se grise, son infobulle dit pourquoi.
  const full = !favorite && favoriteProfiles(current).length >= MAX_FAVORITES
  return (
    <Row key={profile.id} justify="between" align="center" gap="sm">
      {/* Le texte prend la place libre et se tronque (minWidth 0) ; les actions gardent leur taille,
          donc ▷ et ✎ restent alignés en colonne quelle que soit la longueur du texte. */}
      <Box key={`text-${profile.id}`} direction="row" align="center" gap="sm" grow minWidth={0}>
        <Box key={`lead-${profile.id}`} width={LEAD_SLOT_WIDTH} shrink={false} align="center" justify="center">
          {profile.avatar ? (
            <Image src={themedIcon(profile.avatar, env.theme.colorScheme)} alt="" size="xs" rounded />
          ) : (
            renderMonogram(profile.name)
          )}
        </Box>
        <Box key={`lines-${profile.id}`} grow minWidth={0}>
          <Row align="center" gap="xs">
            <Text weight="semibold" truncate>
              {profile.name}
            </Text>
            {current.lastProfileId === profile.id ? <Badge tone="accent">{m.lastBadge}</Badge> : null}
          </Row>
          {renderProfileSummary(current, profile)}
        </Box>
      </Box>
      <Box key={`actions-${profile.id}`} direction="row" gap="xs" shrink={false}>
        <IconButton
          icon="star"
          label={favorite ? m.removeFavorite(profile.name) : m.addFavorite(profile.name)}
          tooltip={full ? fullReason : undefined}
          // Un ton sur un bouton `ghost` ne se voit pas (capture du 24/11) : le favori prend une pastille pleine.
          variant={favorite ? 'solid' : 'ghost'}
          tone={favorite ? 'accent' : 'neutral'}
          size="sm"
          disabled={full}
          onPress={() => toggleFavorite(profile, !favorite)}
        />
        <IconButton
          icon="play"
          label={m.launch(profile.name)}
          variant="ghost"
          size="sm"
          disabled={!canLaunch}
          onPress={() => launch(current, profile)}
        />
        <IconButton
          icon="edit"
          label={m.edit(profile.name)}
          variant="ghost"
          size="sm"
          onPress={() => openProfileForm(spec.id, profile)}
        />
      </Box>
    </Row>
  )
}

/**
 * Un groupe : l'en-tête de l'agent (chevron, icône, nom, nouveau profil), puis ses profils par ordre alphabétique,
 * sauf s'il est replié : l'en-tête dit alors combien de profils il cache.
 * Le cadre prend la surface `muted` du thème d'Orca (thèmes personnalisés compris) pour se détacher du fond du volet ;
 * `card` s'y confond sur le thème sombre.
 */
function renderAgentGroup(current: Store, spec: AgentSpec, canLaunch: boolean, collapsed: boolean, fullReason: string) {
  const m = copy()
  const profiles = current.profiles.filter((profile) => profile.agentId === spec.id).sort((a, b) => byName(a.name, b.name))
  return (
    <Box key={spec.id} border radius="md" padding="sm" gap="sm" background="muted">
      <Row justify="between" align="center" gap="sm">
        {/* Même principe que les lignes de profil : le nom se tronque, le compteur et le + gardent leur taille. */}
        <Box key={`head-${spec.id}`} direction="row" align="center" gap="sm" grow minWidth={0}>
          {/* Convention d'arborescence : chevron vers le bas quand le groupe est ouvert, vers la droite quand il est replié. */}
          <IconButton
            icon={collapsed ? 'next' : 'expand'}
            label={collapsed ? m.expandGroup(spec.label) : m.collapseGroup(spec.label)}
            variant="ghost"
            size="sm"
            onPress={() => toggleGroup(spec.id)}
          />
          <Box key={`lead-agent-${spec.id}`} width={LEAD_SLOT_WIDTH / 2} shrink={false} align="center" justify="center">
            <Image src={themedIcon(spec.icon, env.theme.colorScheme)} alt="" size="xs" />
          </Box>
          <Text weight="semibold" truncate>
            {spec.label}
          </Text>
          {collapsed ? (
            <Box key={`count-${spec.id}`} shrink={false}>
              <Text muted size="xs">
                {m.profileCount(profiles.length)}
              </Text>
            </Box>
          ) : null}
        </Box>
        <Box key={`add-${spec.id}`} shrink={false}>
          <IconButton
            icon="add"
            label={m.newProfileFor(spec.label)}
            variant="ghost"
            size="sm"
            onPress={() => newProfile(spec.id)}
          />
        </Box>
      </Row>
      {collapsed ? null : profiles.length === 0 ? (
        <Text muted size="xs">
          {m.noProfileForAgent}
        </Text>
      ) : (
        profiles.map((profile) => renderProfileRow(current, spec, profile, canLaunch, fullReason))
      )}
    </Box>
  )
}

function renderProviderRow(current: Store, provider: Provider) {
  const m = copy()
  return (
    <Row key={provider.id} justify="between" align="center" gap="sm">
      <Box key={`text-${provider.id}`} grow minWidth={0}>
        <Text weight="semibold" truncate>
          {provider.name}
        </Text>
        <Text muted size="xs" truncate>
          {provider.baseUrl}
        </Text>
      </Box>
      <Box key={`actions-${provider.id}`} shrink={false}>
        <IconButton
          icon="edit"
          label={m.edit(provider.name)}
          variant="ghost"
          size="sm"
          onPress={() => openProviderForm(current, provider)}
        />
      </Box>
    </Row>
  )
}

function renderProviders(current: Store) {
  const m = copy()
  return (
    <Stack gap="sm">
      <Row justify="between" align="center">
        <Text weight="semibold">{m.tabProviders}</Text>
        <IconButton icon="add" label={m.newProvider} variant="ghost" size="sm" onPress={() => openProviderForm(current, null)} />
      </Row>
      {current.providers.length === 0 ? (
        <Text muted size="xs">
          {m.noProviderHint}
        </Text>
      ) : (
        current.providers.map((provider) => renderProviderRow(current, provider))
      )}
    </Stack>
  )
}

function renderGroups(current: Store, agents: Inventory | null, canLaunch: boolean) {
  const m = copy()
  if (agents === null) {
    return read(inventoryError) === null ? <Skeleton lines={3} label={m.detectingAgents} /> : null
  }
  // L'inventaire suit l'ordre du catalogue d'Orca ; le volet, lui, range les groupes par ordre alphabétique.
  const specs = agents.agents.flatMap((id) => agentById(id) ?? []).sort((a, b) => byName(a.label, b.label))
  if (specs.length === 0) return <EmptyState icon="bot" title={m.noAgentTitle} description={m.noAgentHint} />
  const collapsed = read(collapsedAgents)
  // Un favori d'un agent désactivé n'a pas de ligne ici mais garde sa place : le refus le nomme, sinon l'étoile à retirer est introuvable.
  const hidden = favoriteProfiles(current).filter((profile) => !agents.agents.includes(profile.agentId))
  const fullReason =
    hidden.length === 0
      ? m.favoritesFull(MAX_FAVORITES)
      : m.favoritesFullHidden(MAX_FAVORITES, hidden.map((profile) => `${profile.name} (${agentById(profile.agentId)?.label ?? profile.agentId})`).join(', '))
  return (
    <Stack gap="sm">
      {specs.map((spec) => renderAgentGroup(current, spec, canLaunch, collapsed.includes(spec.id), fullReason))}
    </Stack>
  )
}

export default function Panel() {
  const m = copy()
  const language = read(panelLanguage)
  const selected = language?.locale ?? DEFAULT_LOCALE
  return (
    <Stack gap="md">
      <Row align="center" gap="xs">
        <Text size="xs">{m.fieldInterfaceLanguage}</Text>
        {(['ru', 'en', 'fr'] as const).map((value) => (
          <Button
            key={value}
            variant={selected === value ? 'solid' : 'outline'}
            disabled={read(savingLanguage) || language?.interfaceLanguage === value}
            onPress={() => chooseLanguage(value)}
          >
            {INTERFACE_LANGUAGES[value]}
          </Button>
        ))}
      </Row>
      {read(languageSaveFailed) ? <Callout tone="warning">{m.languageSaveFailed}</Callout> : null}
      {renderContent()}
    </Stack>
  )
}

function renderContent() {
  const m = copy()
  const current = read(store)
  const failed = read(loadError)
  if (current === null) {
    if (failed !== null) {
      return (
        <Stack gap="sm">
          <Callout tone="danger" title={m.loadFailedTitle}>
            {failed}
          </Callout>
          <Row>
            <Button variant="outline" onPress={loadStore}>
              {m.retry}
            </Button>
          </Row>
        </Stack>
      )
    }
    return <Skeleton lines={3} label={m.loading} />
  }

  if (read(profileForm) !== null) {
    return renderProfileForm(current, read(avatars), applyStore)
  }
  if (read(providerForm) !== null) {
    return renderProviderForm(applyStore)
  }
  const pending = read(pendingLaunch)
  if (pending) {
    return (
      <Stack gap="sm">
        <Text weight="semibold">{m.confirmProviderLaunch(pending.profileName, pending.confirmation.name)}</Text>
        <Text>{pending.confirmation.baseUrl}</Text>
        <Row gap="sm">
          <Button variant="outline" onPress={() => set(pendingLaunch, null)}>
            {m.cancel}
          </Button>
          <Button onPress={confirmLaunch}>{m.launch(pending.profileName)}</Button>
        </Row>
      </Stack>
    )
  }

  const id = read(workspaceId)
  const agents = read(inventory)
  const detectFailure = read(inventoryError)
  const failure = read(launchFailure)
  const favoriteRefusal = read(favoriteFailure)
  return (
    <Stack gap="md">
      <Row justify="end">
        <IconButton
          icon="refresh"
          label={m.refreshAgents}
          variant="ghost"
          size="sm"
          disabled={read(refreshing)}
          onPress={refreshInventory}
        />
      </Row>
      {id === null ? <Callout tone="warning">{m.noWorkspace}</Callout> : null}
      {agents?.settingsReadable === false ? <Callout tone="neutral">{m.settingsUnreadable}</Callout> : null}
      {failure === null ? null : (
        <Callout tone="danger" title={m.launchFailedTitle}>
          {formatFeedback(failure, m)}
        </Callout>
      )}
      {favoriteRefusal === null ? null : <Callout tone="warning">{formatFeedback(favoriteRefusal, m)}</Callout>}
      {detectFailure === null ? null : (
        <Stack gap="sm">
          <Callout tone="danger" title={m.detectFailedTitle}>
            {detectFailure}
          </Callout>
          <Row>
            <Button variant="outline" onPress={() => loadInventory('agents.list')}>
              {m.retry}
            </Button>
          </Row>
        </Stack>
      )}
      {renderGroups(current, agents, typeof id === 'string')}
      <Separator />
      {renderProviders(current)}
    </Stack>
  )
}
