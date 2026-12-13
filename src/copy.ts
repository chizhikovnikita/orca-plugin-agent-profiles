// Runtime copy shared by the panel, worker and tests.

export const LOCALES = ['ru', 'en', 'fr'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE = 'ru'
export const INTERFACE_LANGUAGES = { ru: 'Русский', en: 'English', fr: 'Français' } as const
export type InterfaceLanguage = keyof typeof INTERFACE_LANGUAGES
export type LanguageState = { locale: Locale; interfaceLanguage: InterfaceLanguage | null }

export function isInterfaceLanguage(value: unknown): value is InterfaceLanguage {
  return value === 'ru' || value === 'en' || value === 'fr'
}

/** Niveaux d'effort que les agents de la table acceptent (`src/agents.ts`) ; une valeur inconnue s'affiche telle quelle. */
export type EffortKey = 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max' | 'ultra'

export type Messages = {
  nameRequired: string
  modelRequired: string
  modelTaken: (name: string) => string
  providerNotFound: string
  nameTaken: string
  agentUnknown: string
  modelNotAccepted: string
  effortNotSupported: string
  providerClaudeOnly: string
  baseUrlRequired: string
  baseUrlScheme: string
  baseUrlNoV1: string
  tokenRequired: string
  envLine: (line: number) => string
  providerInUse: (names: string) => string
  noWorkspace: string
  routingNotTaken: string
  noLastProfile: string
  profileNotFound: string
  profileNotApplied: (name: string) => string
  agentDisabled: (label: string) => string
  profileProviderMissing: (name: string) => string
  launched: (name: string) => string
  favoritesFull: (max: number) => string
  /** Plus de place, et certains favoris appartiennent à un agent désactivé, donc absents du panneau. */
  favoritesFullHidden: (max: number, names: string) => string
  /** Emplacement de la barre d'état sans favori : atteignable seulement par la palette de commandes. */
  noFavoriteInSlot: (slot: number) => string
  /** Infobulle d'un favori dans la barre d'état : « Lancer Opus (Claude) ». */
  favoriteTooltip: (name: string, agentLabel: string) => string
  secureEndpoint: string
  reservedEnv: string
  literalToken: string
  /** Inséré dans `${NOM:?…}` du shell : ni `"`, ni `}`, ni `$`, ni accent grave, ni antislash. */
  envMissing: string
  /** Même rôle sous Windows PowerShell, dans une chaîne entre apostrophes : aucun caractère interdit. */
  envMissingWindows: string
  providerShellUnsupported: string
  providerConfirmationRequired: string
  providerConfirmationChanged: string
  launchExpired: string

  // Panneau : groupes par agent, fournisseurs, états.
  tabProviders: string
  newProfileFor: (label: string) => string
  newProvider: string
  editProfileTitle: string
  editProviderTitle: string
  refreshAgents: string
  launch: (name: string) => string
  confirmProviderLaunch: (name: string, provider: string) => string
  edit: (name: string) => string
  addFavorite: (name: string) => string
  removeFavorite: (name: string) => string
  lastBadge: string
  unknownProvider: string
  noProfileForAgent: string
  collapseGroup: (label: string) => string
  expandGroup: (label: string) => string
  profileCount: (count: number) => string
  noProviderHint: string
  detectingAgents: string
  detectFailedTitle: string
  noAgentTitle: string
  noAgentHint: string
  settingsUnreadable: string
  launchFailedTitle: string
  loading: string
  loadFailedTitle: string
  retry: string
  fieldInterfaceLanguage: string
  languageSaveFailed: string

  // Formulaires.
  fieldName: string
  fieldAvatar: string
  fieldProvider: string
  fieldModel: string
  fieldEffort: string
  fieldExtraArgs: string
  extraArgsPlaceholder: string
  fieldBaseUrl: string
  fieldToken: string
  tokenPlaceholder: string
  fieldExtraEnv: string
  extraEnvPlaceholder: string
  save: string
  cancel: string
  remove: string
  avatarNone: string
  agentIconLabel: (name: string) => string
  providerNone: string
  effortDefault: string
  efforts: Record<EffortKey, string>
}

const fr: Messages = {
  nameRequired: 'Nom requis.',
  modelRequired: 'Modèle requis.',
  modelTaken: (name) => `Modèle déjà utilisé par « ${name} ».`,
  providerNotFound: 'Fournisseur introuvable.',
  nameTaken: 'Nom déjà utilisé pour cet agent.',
  agentUnknown: 'Agent inconnu.',
  modelNotAccepted: 'Cet agent ne prend pas de modèle.',
  effortNotSupported: 'Effort non pris en charge par cet agent.',
  providerClaudeOnly: 'Fournisseur réservé à Claude.',
  baseUrlRequired: 'URL requise.',
  baseUrlScheme: "L'URL doit commencer par http:// ou https://.",
  baseUrlNoV1: 'Sans /v1 à la fin : Claude Code ajoute /v1/messages.',
  tokenRequired: 'Jeton requis.',
  envLine: (line) => `Ligne ${line} : forme attendue NOM=valeur.`,
  providerInUse: (names) => `Utilisé par : ${names}.`,
  noWorkspace: 'Ouvre un workspace pour lancer un profil.',
  routingNotTaken: "Le routage n'a pas pris : ce Claude utilise ton compte Anthropic, ferme-le.",
  noLastProfile: "Aucun profil lancé pour l'instant.",
  profileNotFound: 'Profil introuvable.',
  profileNotApplied: (name) => `Le profil « ${name} » n'a pas été appliqué : l'agent tourne avec les réglages d'Orca.`,
  agentDisabled: (label) => `${label} est désactivé dans Orca.`,
  profileProviderMissing: (name) => `« ${name} » : fournisseur introuvable.`,
  launched: (name) => `« ${name} » lancé.`,
  favoritesFull: (max) => `${max} favoris au plus : retire d'abord une étoile.`,
  favoritesFullHidden: (max, names) =>
    `${max} favoris au plus. Épinglés mais masqués, leur agent étant désactivé : ${names}. Réactive l'agent pour retirer leur étoile.`,
  noFavoriteInSlot: (slot) => `Aucun favori à l'emplacement ${slot}.`,
  favoriteTooltip: (name, agentLabel) => `Lancer ${name} (${agentLabel})`,
  secureEndpoint: 'Utilise HTTPS ou HTTP local, sans identifiants, paramètres ni fragment.',
  reservedEnv: 'Les variables de routage sont réservées. Utilise $NOM pour les secrets.',
  literalToken: 'Utilise une référence $NOM ou la valeur de test ollama.',
  envMissing: 'absente du shell, exporte-la dans ~/.zshenv',
  envMissingWindows:
    "absente du shell, crée-la dans les variables d'environnement de ton compte Windows, puis ferme ta session Windows et rouvre-la",
  providerShellUnsupported:
    "Les fournisseurs demandent PowerShell sous Windows : choisis-le comme shell des terminaux dans les réglages d'Orca.",
  providerConfirmationRequired: 'Ouvre le panneau Agents et confirme le fournisseur pour lancer ce profil.',
  providerConfirmationChanged: 'Le profil, le fournisseur ou le workspace a changé. Vérifie le fournisseur et confirme à nouveau.',
  launchExpired: 'La demande de lancement a expiré. Vérifie le profil et réessaie.',

  tabProviders: 'Fournisseurs',
  newProfileFor: (label) => `Nouveau profil ${label}`,
  newProvider: 'Nouveau fournisseur',
  editProfileTitle: 'Modifier le profil',
  editProviderTitle: 'Modifier le fournisseur',
  refreshAgents: 'Actualiser les agents',
  launch: (name) => `Lancer ${name}`,
  confirmProviderLaunch: (name, provider) => `Lancer ${name} via ${provider} ?`,
  edit: (name) => `Modifier ${name}`,
  addFavorite: (name) => `Épingler ${name} dans la barre d'état`,
  removeFavorite: (name) => `Retirer ${name} de la barre d'état`,
  lastBadge: 'Dernier',
  unknownProvider: 'Fournisseur inconnu',
  noProfileForAgent: 'Aucun profil',
  collapseGroup: (label) => `Replier ${label}`,
  expandGroup: (label) => `Déplier ${label}`,
  profileCount: (count) => (count === 0 ? 'Aucun profil' : `${count} profil${count > 1 ? 's' : ''}`),
  noProviderHint: 'Crée ton premier fournisseur avec +',
  detectingAgents: 'Recherche des agents',
  detectFailedTitle: 'Détection impossible',
  noAgentTitle: 'Aucun agent activé',
  noAgentHint: "Active un agent dans les réglages d'Orca (Agents).",
  settingsUnreadable: "Réglages d'Orca illisibles : tous les agents installés sont affichés.",
  launchFailedTitle: 'Lancement impossible',
  loading: 'Chargement',
  loadFailedTitle: 'Chargement impossible',
  retry: 'Réessayer',
  fieldInterfaceLanguage: 'Langue de l’interface',
  languageSaveFailed: 'Impossible d’enregistrer la langue de l’interface.',

  fieldName: 'Nom',
  fieldAvatar: 'Avatar',
  fieldProvider: 'Fournisseur',
  fieldModel: 'Modèle',
  fieldEffort: 'Effort',
  fieldExtraArgs: 'Arguments supplémentaires',
  extraArgsPlaceholder: 'Un argument par ligne',
  fieldBaseUrl: 'URL de base',
  fieldToken: 'Jeton',
  tokenPlaceholder: '$NOM',
  fieldExtraEnv: 'Variables supplémentaires',
  extraEnvPlaceholder: 'NOM=valeur, une par ligne',
  save: 'Enregistrer',
  cancel: 'Annuler',
  remove: 'Supprimer',
  avatarNone: 'Aucun',
  agentIconLabel: (name) => `${name} (icône d'agent)`,
  providerNone: 'Aucun (compte Anthropic)',
  effortDefault: "Celui d'Orca",
  efforts: {
    off: 'Désactivée',
    minimal: 'Minimale',
    low: 'Basse',
    medium: 'Moyenne',
    high: 'Haute',
    xhigh: 'Extra',
    max: 'Max',
    ultra: 'Ultra'
  }
}

const en: Messages = {
  nameRequired: 'Name is required.',
  modelRequired: 'Model is required.',
  modelTaken: (name) => `Model already used by "${name}".`,
  providerNotFound: 'Provider not found.',
  nameTaken: 'Name already used for this agent.',
  agentUnknown: 'Unknown agent.',
  modelNotAccepted: "This agent doesn't accept a model.",
  effortNotSupported: 'Effort not supported by this agent.',
  providerClaudeOnly: 'Providers are only available for Claude.',
  baseUrlRequired: 'URL is required.',
  baseUrlScheme: 'The URL must start with http:// or https://.',
  baseUrlNoV1: 'Leave out the trailing /v1: Claude Code adds /v1/messages.',
  tokenRequired: 'Token is required.',
  envLine: (line) => `Line ${line}: expected NAME=value.`,
  providerInUse: (names) => `Still used by: ${names}.`,
  noWorkspace: 'Open a workspace to launch a profile.',
  routingNotTaken: "Routing didn't apply: this Claude is using your Anthropic account. Close it.",
  noLastProfile: 'No profile launched yet.',
  profileNotFound: 'Profile not found.',
  profileNotApplied: (name) => `Profile "${name}" wasn't applied: the agent is running with Orca's settings.`,
  agentDisabled: (label) => `${label} is disabled in Orca.`,
  profileProviderMissing: (name) => `"${name}": provider not found.`,
  launched: (name) => `"${name}" launched.`,
  favoritesFull: (max) => `${max} favorites at most: unstar one first.`,
  favoritesFullHidden: (max, names) =>
    `${max} favorites at most. Pinned but hidden because their agent is disabled: ${names}. Enable the agent to unstar them.`,
  noFavoriteInSlot: (slot) => `No favorite in slot ${slot}.`,
  favoriteTooltip: (name, agentLabel) => `Launch ${name} (${agentLabel})`,
  secureEndpoint: 'Use HTTPS or loopback HTTP without credentials, query or fragment.',
  reservedEnv: 'Routing variables are reserved. Use $NAME references for secrets.',
  literalToken: 'Use a $NAME reference or the ollama placeholder.',
  envMissing: 'missing from the shell, export it in ~/.zshenv',
  envMissingWindows: "missing from the shell, add it to your Windows account's environment variables, then sign out of Windows and back in",
  providerShellUnsupported: "Providers need PowerShell on Windows: pick it as the terminal shell in Orca's settings.",
  providerConfirmationRequired: 'Open the Agents panel and confirm the provider to launch this profile.',
  providerConfirmationChanged: 'The profile, provider, or workspace changed. Review the provider and confirm again.',
  launchExpired: 'The launch request expired. Review the profile and try again.',

  tabProviders: 'Providers',
  newProfileFor: (label) => `New ${label} profile`,
  newProvider: 'New provider',
  editProfileTitle: 'Edit profile',
  editProviderTitle: 'Edit provider',
  refreshAgents: 'Refresh agents',
  launch: (name) => `Launch ${name}`,
  confirmProviderLaunch: (name, provider) => `Launch ${name} through ${provider}?`,
  edit: (name) => `Edit ${name}`,
  addFavorite: (name) => `Pin ${name} to the status bar`,
  removeFavorite: (name) => `Unpin ${name} from the status bar`,
  lastBadge: 'Last used',
  unknownProvider: 'Unknown provider',
  noProfileForAgent: 'No profiles',
  collapseGroup: (label) => `Collapse ${label}`,
  expandGroup: (label) => `Expand ${label}`,
  profileCount: (count) => (count === 0 ? 'No profiles' : count === 1 ? '1 profile' : `${count} profiles`),
  noProviderHint: 'Create your first provider with +',
  detectingAgents: 'Detecting agents',
  detectFailedTitle: "Couldn't detect agents",
  noAgentTitle: 'No agents enabled',
  noAgentHint: "Enable an agent in Orca's settings (Agents).",
  settingsUnreadable: "Couldn't read Orca's settings: showing all installed agents.",
  launchFailedTitle: "Couldn't launch",
  loading: 'Loading',
  loadFailedTitle: "Couldn't load",
  retry: 'Retry',
  fieldInterfaceLanguage: 'Interface language',
  languageSaveFailed: 'Could not save the interface language.',

  fieldName: 'Name',
  fieldAvatar: 'Avatar',
  fieldProvider: 'Provider',
  fieldModel: 'Model',
  fieldEffort: 'Effort',
  fieldExtraArgs: 'Extra arguments',
  extraArgsPlaceholder: 'One argument per line',
  fieldBaseUrl: 'Base URL',
  fieldToken: 'Token',
  tokenPlaceholder: '$NAME',
  fieldExtraEnv: 'Extra variables',
  extraEnvPlaceholder: 'NAME=value, one per line',
  save: 'Save',
  cancel: 'Cancel',
  remove: 'Delete',
  avatarNone: 'None',
  agentIconLabel: (name) => `${name} (agent icon)`,
  providerNone: 'None (Anthropic account)',
  effortDefault: "Orca's default",
  efforts: {
    off: 'Off',
    minimal: 'Minimal',
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    xhigh: 'Extra high',
    max: 'Max',
    ultra: 'Ultra'
  }
}

const russianPlural = new Intl.PluralRules('ru')

const ru: Messages = {
  nameRequired: 'Укажите имя.',
  modelRequired: 'Укажите модель.',
  modelTaken: (name) => `Эта модель уже используется в профиле «${name}».`,
  providerNotFound: 'Поставщик не найден.',
  nameTaken: 'У этого агента уже есть профиль с таким именем.',
  agentUnknown: 'Неизвестный агент.',
  modelNotAccepted: 'Этот агент не поддерживает выбор модели.',
  effortNotSupported: 'Агент не поддерживает этот уровень рассуждений.',
  providerClaudeOnly: 'Выбор поставщика доступен только для Claude.',
  baseUrlRequired: 'Укажите URL.',
  baseUrlScheme: 'URL должен начинаться с http:// или https://.',
  baseUrlNoV1: 'Уберите /v1 в конце URL. Claude Code добавляет /v1/messages.',
  tokenRequired: 'Укажите токен.',
  envLine: (line) => `Строка ${line} должна иметь формат NAME=value.`,
  providerInUse: (names) => `Поставщик используется в профилях: ${names}.`,
  noWorkspace: 'Откройте рабочую область, чтобы запустить профиль агента.',
  routingNotTaken: 'Маршрутизация не применилась. Claude использует вашу учётную запись Anthropic. Закройте терминал.',
  noLastProfile: 'Вы ещё не запускали ни одного профиля агента.',
  profileNotFound: 'Профиль агента не найден.',
  profileNotApplied: (name) => `Профиль «${name}» не применился. Агент запущен с настройками Orca.`,
  agentDisabled: (label) => `Агент ${label} отключён в Orca.`,
  profileProviderMissing: (name) => `Поставщик профиля «${name}» не найден.`,
  launched: (name) => `Профиль «${name}» запущен.`,
  favoritesFull: (max) => `Лимит избранного: ${max}. Снимите звёздочку с одного из профилей.`,
  favoritesFullHidden: (max, names) =>
    `Лимит избранного: ${max}. Избранные профили отключённых агентов скрыты: ${names}. Включите агента, чтобы снять звёздочку.`,
  noFavoriteInSlot: (slot) => `На позиции ${slot} нет избранного профиля.`,
  favoriteTooltip: (name, agentLabel) => `Запустить ${name} (${agentLabel})`,
  secureEndpoint: 'Используйте HTTPS или HTTP на адресе обратной петли. Уберите учётные данные, параметры запроса и фрагмент из URL.',
  reservedEnv: 'Переменные маршрутизации зарезервированы. Для секретов используйте ссылки вида $NAME.',
  literalToken: 'Укажите ссылку вида $NAME или тестовое значение ollama.',
  envMissing: 'переменная отсутствует в оболочке, экспортируйте её в ~/.zshenv',
  envMissingWindows: 'добавьте переменную в настройки переменных среды вашей учётной записи Windows, затем выйдите из неё и войдите снова',
  providerShellUnsupported: 'Для работы с поставщиками в Windows выберите PowerShell в настройках терминала Orca.',
  providerConfirmationRequired: 'Откройте панель «Агенты» и подтвердите поставщика, чтобы запустить этот профиль.',
  providerConfirmationChanged: 'Профиль, поставщик или рабочая область изменились. Проверьте поставщика и подтвердите запуск снова.',
  launchExpired: 'Время ожидания запуска истекло. Проверьте профиль и повторите попытку.',

  tabProviders: 'Поставщики',
  newProfileFor: (label) => `Новый профиль агента ${label}`,
  newProvider: 'Новый поставщик',
  editProfileTitle: 'Редактирование профиля агента',
  editProviderTitle: 'Редактирование поставщика',
  refreshAgents: 'Обновить список агентов',
  launch: (name) => `Запустить ${name}`,
  confirmProviderLaunch: (name, provider) => `Запустить «${name}» через поставщика «${provider}»?`,
  edit: (name) => `Редактировать ${name}`,
  addFavorite: (name) => `Закрепить ${name} в строке состояния`,
  removeFavorite: (name) => `Открепить ${name} из строки состояния`,
  lastBadge: 'Последний запуск',
  unknownProvider: 'Неизвестный поставщик',
  noProfileForAgent: 'Нет профилей',
  collapseGroup: (label) => `Свернуть группу ${label}`,
  expandGroup: (label) => `Развернуть группу ${label}`,
  profileCount: (count) => {
    if (count === 0) return 'Нет профилей'
    const form = russianPlural.select(count)
    return `${count} ${form === 'one' ? 'профиль' : form === 'few' ? 'профиля' : 'профилей'}`
  },
  noProviderHint: 'Нажмите +, чтобы добавить поставщика.',
  detectingAgents: 'Поиск агентов',
  detectFailedTitle: 'Не удалось найти агентов',
  noAgentTitle: 'Нет включённых агентов',
  noAgentHint: 'Включите агента в Orca: Настройки → Агенты.',
  settingsUnreadable: 'Не удалось прочитать настройки Orca. Показаны все установленные агенты.',
  launchFailedTitle: 'Не удалось запустить профиль',
  loading: 'Загрузка',
  loadFailedTitle: 'Не удалось загрузить профили',
  retry: 'Повторить',
  fieldInterfaceLanguage: 'Язык интерфейса',
  languageSaveFailed: 'Не удалось сохранить язык интерфейса.',

  fieldName: 'Имя',
  fieldAvatar: 'Аватар',
  fieldProvider: 'Поставщик',
  fieldModel: 'Модель',
  fieldEffort: 'Уровень рассуждений',
  fieldExtraArgs: 'Дополнительные аргументы',
  extraArgsPlaceholder: 'По одному аргументу на строку',
  fieldBaseUrl: 'Базовый URL',
  fieldToken: 'Токен',
  tokenPlaceholder: '$NAME',
  fieldExtraEnv: 'Дополнительные переменные',
  extraEnvPlaceholder: 'NAME=value, по одной переменной на строку',
  save: 'Сохранить',
  cancel: 'Отмена',
  remove: 'Удалить',
  avatarNone: 'Без аватара',
  agentIconLabel: (name) => `${name} (значок агента)`,
  providerNone: 'Без поставщика (учётная запись Anthropic)',
  effortDefault: 'По умолчанию в Orca',
  efforts: {
    off: 'Отключён',
    minimal: 'Минимальный',
    low: 'Низкий',
    medium: 'Средний',
    high: 'Высокий',
    xhigh: 'Очень высокий',
    max: 'Максимальный',
    ultra: 'Ультра'
  }
}

export const MESSAGES: Record<Locale, Messages> = { ru, en, fr }

export function localeOf(tag: unknown): Locale {
  const language = typeof tag === 'string' ? tag.trim().toLowerCase().split(/[-_]/, 1)[0] : undefined
  return LOCALES.find((locale) => locale === language) ?? DEFAULT_LOCALE
}

export const messagesFor = (tag: unknown): Messages => MESSAGES[localeOf(tag)]

/** Without a plugin preference, keep the existing French interface on French Orca. */
export const automaticLocale = (tag: unknown): 'ru' | 'fr' => localeOf(tag) === 'fr' ? 'fr' : DEFAULT_LOCALE

export const effortLabel = (value: string, messages: Messages): string =>
  Object.hasOwn(messages.efforts, value) ? messages.efforts[value as EffortKey] : value

type MessageKey = Exclude<keyof Messages, 'efforts'>
type MessageArgs<K extends MessageKey> = Messages[K] extends (...args: infer A) => string ? A : []
type Notice = { [K in MessageKey]: { key: K; args: MessageArgs<K> } }[MessageKey]

/** A raw string is an external diagnostic. Plugin-owned messages carry their copy key and arguments. */
export type Feedback = string | Notice

export function notice<K extends MessageKey>(key: K, ...args: MessageArgs<K>): Notice {
  return { key, args } as Notice
}

export function formatFeedback(value: Feedback, messages: Messages): string {
  if (typeof value === 'string') return value
  const entry = messages[value.key]
  return typeof entry === 'string' ? entry : (entry as (...args: Array<number | string>) => string)(...value.args)
}

type ValidationKey =
  | 'nameRequired' | 'nameTaken' | 'agentUnknown' | 'modelRequired' | 'modelNotAccepted' | 'modelTaken'
  | 'effortNotSupported' | 'providerClaudeOnly' | 'providerNotFound' | 'baseUrlRequired' | 'baseUrlScheme'
  | 'secureEndpoint' | 'baseUrlNoV1' | 'tokenRequired' | 'literalToken' | 'reservedEnv'
  | 'profileNotFound' | 'favoritesFull' | 'providerInUse' | 'envLine'

export type ValidationCopy<T> = {
  [K in ValidationKey]: Messages[K] extends (...args: infer A) => string ? (...args: A) => T : T
}

/** The same validation rules can produce rendered text or feedback that can be translated later. */
export const validationNotices: ValidationCopy<Notice> = {
  nameRequired: notice('nameRequired'),
  nameTaken: notice('nameTaken'),
  agentUnknown: notice('agentUnknown'),
  modelRequired: notice('modelRequired'),
  modelNotAccepted: notice('modelNotAccepted'),
  modelTaken: (name) => notice('modelTaken', name),
  effortNotSupported: notice('effortNotSupported'),
  providerClaudeOnly: notice('providerClaudeOnly'),
  providerNotFound: notice('providerNotFound'),
  baseUrlRequired: notice('baseUrlRequired'),
  baseUrlScheme: notice('baseUrlScheme'),
  secureEndpoint: notice('secureEndpoint'),
  baseUrlNoV1: notice('baseUrlNoV1'),
  tokenRequired: notice('tokenRequired'),
  literalToken: notice('literalToken'),
  reservedEnv: notice('reservedEnv'),
  profileNotFound: notice('profileNotFound'),
  favoritesFull: (max) => notice('favoritesFull', max),
  providerInUse: (names) => notice('providerInUse', names),
  envLine: (line) => notice('envLine', line)
}
