import { atom, read } from 'orca'
import { DEFAULT_LOCALE, MESSAGES, type LanguageState, type Messages } from './copy'

export const panelLanguage = atom<LanguageState | null>(null)

const locale = () => read(panelLanguage)?.locale ?? DEFAULT_LOCALE
export const copy = (): Messages => MESSAGES[locale()]

/** Sort by the current interface language, with names such as 9 and 10 in natural order. */
export const byName = (a: string, b: string): number =>
  a.localeCompare(b, locale(), { sensitivity: 'base', numeric: true })
