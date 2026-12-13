import { assert, test } from 'orca/testing'
import { automaticLocale, effortLabel, formatFeedback, LOCALES, localeOf, MESSAGES, messagesFor, notice, type Messages } from './copy'

/** Chemins de toutes les entrées, objets imbriqués compris (`efforts.high`). */
function paths(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, entry]) =>
    typeof entry === 'object' && entry !== null ? paths(entry, `${prefix}${key}.`) : [`${prefix}${key}:${typeof entry}`]
  )
}

test('all dictionaries have exactly the same keys, functions included', () => {
  const [reference, ...others] = LOCALES.map((locale) => paths(MESSAGES[locale]).sort())
  assert.ok(reference && reference.length > 0)
  for (const other of others) assert.deepEqual(other, reference)
})

/** Appelle chaque fonction du dictionnaire avec des arguments d'exemple. */
function everyText(messages: Messages): string[] {
  const sample = (entry: unknown): string[] => {
    if (typeof entry === 'string') return [entry]
    // Un nom pour les libellés, un nombre pour les compteurs : chaque fonction n'en prend qu'un.
    if (typeof entry === 'function') return ['Name', 0, 1, 3].map((arg) => String((entry as (arg: unknown) => string)(arg)))
    if (typeof entry === 'object' && entry !== null) return Object.values(entry).flatMap(sample)
    return []
  }
  return sample(messages)
}

test('no text is empty and none carries an em dash, in any language', () => {
  for (const locale of LOCALES) {
    for (const text of everyText(MESSAGES[locale])) {
      assert.ok(text.trim() !== '', `${locale}: empty text`)
      assert.ok(!text.includes('—'), `${locale}: em dash in "${text}"`)
    }
  }
})

test('the missing-variable text can be spliced into a shell parameter expansion in every language', () => {
  for (const locale of LOCALES) {
    const text = MESSAGES[locale].envMissing
    assert.ok(text.trim() !== '', `${locale}: empty`)
    // Ces caractères fermeraient l'expansion `"${NOM:?…}"` ou en ouvriraient une autre.
    for (const forbidden of ['"', '}', '$', '`', '\\']) assert.ok(!text.includes(forbidden), `${locale}: "${forbidden}" in "${text}"`)
  }
})

test('the profile count is pluralised correctly in each language', () => {
  assert.deepEqual([0, 1, 2, 5, 11, 12, 14, 21, 22, 25, 111].map(MESSAGES.ru.profileCount), [
    'Нет профилей', '1 профиль', '2 профиля', '5 профилей', '11 профилей', '12 профилей',
    '14 профилей', '21 профиль', '22 профиля', '25 профилей', '111 профилей'
  ])
  assert.deepEqual([0, 1, 2, 12].map(MESSAGES.en.profileCount), ['No profiles', '1 profile', '2 profiles', '12 profiles'])
  assert.deepEqual([0, 1, 2, 12].map(MESSAGES.fr.profileCount), ['Aucun profil', '1 profil', '2 profils', '12 profils'])
})

test('normalizes known language tags and falls back to Russian', () => {
  for (const tag of ['fr', 'fr-FR', 'fr-CA', 'fr_BE', 'FR-fr']) assert.equal(localeOf(tag), 'fr', tag)
  for (const tag of ['en', 'en-US', ' EN_gb ']) assert.equal(localeOf(tag), 'en', tag)
  for (const tag of ['ru', 'ru-RU', 'de-DE', 'es-ES', 'zh-Hans', 'frisian', '', null]) {
    assert.equal(localeOf(tag), 'ru')
  }
  assert.equal(messagesFor('fr-FR'), MESSAGES.fr)
  assert.equal(messagesFor('ja-JP'), MESSAGES.ru)
  assert.equal(automaticLocale('fr-CA'), 'fr')
  assert.equal(automaticLocale('en-US'), 'ru')
})

test('translates feedback late and preserves technical values and external messages', () => {
  const name = 'Opus / opus-v1'
  const feedback = notice('modelTaken', name)
  assert.equal(formatFeedback(feedback, MESSAGES.ru), 'Эта модель уже используется в профиле «Opus / opus-v1».')
  assert.equal(formatFeedback(feedback, MESSAGES.en), 'Model already used by "Opus / opus-v1".')
  assert.equal(formatFeedback('host error', MESSAGES.ru), 'host error')
  assert.equal(effortLabel('high', MESSAGES.ru), 'Высокий')
  assert.equal(effortLabel('custom', MESSAGES.ru), 'custom')
  assert.equal(effortLabel('toString', MESSAGES.ru), 'toString')
})
