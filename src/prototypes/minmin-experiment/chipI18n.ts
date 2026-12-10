import { CHIP_MESSAGES, type ChipMessages } from './chipMessages'

/** Chip + search strings for a wiki language, falling back to English. */
export function chipMessages(lang: string): ChipMessages {
  return CHIP_MESSAGES[lang] ?? CHIP_MESSAGES.en
}

/** CLDR order — MediaWiki maps PLURAL forms onto a language's categories in this order. */
const CATEGORY_ORDER: Intl.LDMLPluralRule[] = ['zero', 'one', 'two', 'few', 'many', 'other']

function pluralForm(forms: string[], n: number, lang: string): string {
  // Explicit forms first: {{PLURAL:$1|…|100=99+ items}}
  for (const form of forms) {
    const match = form.match(/^\s*(\d+)=(.*)$/s)
    if (match && Number(match[1]) === n) return match[2]
  }
  const plain = forms.filter((f) => !/^\s*\d+=/.test(f))
  if (!plain.length) return ''
  let rules: Intl.PluralRules
  try {
    rules = new Intl.PluralRules(lang)
  } catch {
    rules = new Intl.PluralRules('en')
  }
  const categories = CATEGORY_ORDER.filter((c) =>
    rules.resolvedOptions().pluralCategories.includes(c),
  )
  const index = categories.indexOf(rules.select(n))
  return plain[Math.min(Math.max(index, 0), plain.length - 1)]
}

/**
 * Format a MediaWiki-style message: `{{PLURAL:$1|…}}` picks the form for `n`
 * in `lang`, then `$1` becomes `n` in the language's own digits.
 */
export function formatChipMessage(message: string, n: number, lang: string): string {
  let number: string
  try {
    number = n.toLocaleString(lang)
  } catch {
    number = n.toLocaleString('en')
  }
  return message
    .replace(/\{\{PLURAL:\$1\|([^}]*)\}\}/gi, (_, body: string) =>
      pluralForm(body.split('|'), n, lang),
    )
    .replace(/\$1/g, number)
    .trim()
}
