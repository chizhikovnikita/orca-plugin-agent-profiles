// Contrat panneau <-> worker, déclaré une fois par fusion de déclarations sur `orca` (gabarit worker-panel d'Orca).
import type { Feedback, InterfaceLanguage, LanguageState } from './copy'
import type { Inventory } from './inventory'
import type { FieldErrors, Profile, Provider, Store } from './store'

export type SaveResult = { ok: true; store: Store } | { ok: false; errors: FieldErrors<Feedback> }
export type DeleteResult = { ok: true; store: Store } | { ok: false; error: Feedback }
export type LaunchResult = { ok: true } | { ok: false; reason: Feedback }
export type LaunchInput = {
  profileId: string
  confirmation?: { providerId: string; name: string; baseUrl: string; workspaceId: string }
}

declare module 'orca' {
  interface PluginRequests {
    /** Host locale announcement for French compatibility and the initial Russian default. */
    'locale.set': { input: { locale: string }; output: LanguageState }
    'interfaceLanguage.set': { input: { interfaceLanguage: InterfaceLanguage }; output: LanguageState }
    'store.get': { output: Store }
    'profile.save': { input: { profile: Profile }; output: SaveResult }
    'profile.delete': { input: { profileId: string }; output: DeleteResult }
    'provider.save': { input: { provider: Provider }; output: SaveResult }
    'provider.delete': { input: { providerId: string }; output: DeleteResult }
    'profile.launch': { input: LaunchInput; output: LaunchResult }
    /** Épingle ou retire un profil de la barre d'état ; refuse au-delà de `MAX_FAVORITES`. */
    'profile.favorite': { input: { profileId: string; favorite: boolean }; output: DeleteResult }
    'agents.list': { output: Inventory }
    'agents.refresh': { output: Inventory }
    /** Chemins relatifs à la racine du plugin : `avatars/…` puis `agent-icons/…`. */
    'avatars.list': { output: { files: string[] } }
  }
  interface PluginPanelEvents {
    'language.changed': LanguageState
    'store.changed': Store
    'agents.changed': Inventory
  }
}
