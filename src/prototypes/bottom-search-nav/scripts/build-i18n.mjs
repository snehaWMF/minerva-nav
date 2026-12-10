#!/usr/bin/env node
/**
 * Builds `../chipMessages.ts`: the title-row chip labels and search placeholders
 * for every wiki in TOP_WIKIS, taken from the real translations wherever they
 * exist so the prototype reads like production:
 *
 *  - MediaWiki interface messages (translatewiki.net), fetched from each wiki
 *    with `meta=allmessages&amlang=<lang>`. A message that comes back identical
 *    to English for a non-English wiki is treated as untranslated.
 *  - "Good article" / "Featured article": the Wikidata badge items' labels.
 *  - "N shares": no MediaWiki message exists — hand translations in SHARES below.
 *
 * Run after build-top-articles.mjs:
 *   node src/prototypes/bottom-search-nav/scripts/build-i18n.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, '..', 'chipMessages.ts')
const TOP = join(HERE, '..', 'topArticles.ts')

const USER_AGENT =
  'ProtoWiki/0.4 (https://github.com/wikimedia/ProtoWiki) bottom-search-nav data script'

/** Our key → MediaWiki message. */
const MW_MESSAGES = {
  languages: 'minerva-page-tags-language-switcher', // {{PLURAL:$1|$1 language|$1 languages}}
  discussions: 'minerva-page-tags-talkpage', // {{PLURAL:$1|$1 discussion|$1 discussions}}
  languagesHeading: 'minerva-page-actions-language-switcher', // Languages
  searchPlaceholder: 'search', // Search
  searchOverlayPlaceholder: 'mobile-frontend-placeholder', // Search Wikipedia
  copied: 'mw-widgets-copytextlayout-copy-success', // Copied to clipboard.
  readMore: 'minimal-minerva-lead-section-read-more', // Read more
  quickFacts: 'mobile-frontend-quick-facts', // Quick facts
  signIn: 'mobile-frontend-main-menu-login', // Log in (en overridden to Figma's "Sign in")
  settings: 'mobile-frontend-main-menu-settings', // Settings
  donate: 'sitesupport', // Donate
  mainPage: 'mainpage-description', // Main page
  edit: 'edit', // Edit
}

/** Same wording as `languages`; older, so translated in more languages. */
const LANGUAGES_FALLBACK = 'vector-language-button-label'

/** Fetched parsed (they use {{GRAMMAR}} / {{SITENAME}}, and take no arguments). */
const PARSED = new Set(['searchPlaceholder', 'searchOverlayPlaceholder', 'donate', 'mainPage'])

/**
 * Hand translations where translatewiki has none, the fallback is another
 * language (ce → Russian), or the upstream text is broken (zh hard-codes "1").
 * Needs review by native speakers.
 */
const OVERRIDES = {
  en: { signIn: 'Sign in' },
  ceb: {
    readMore: 'Basaha pa',
    quickFacts: 'Dalian nga kasayuran',
    discussions: '{{PLURAL:$1|$1 ka panaghisgot|$1 ka panaghisgot}}',
    copied: 'Nakopya na sa clipboard.',
  },
  sv: {
    discussions: '{{PLURAL:$1|$1 diskussion|$1 diskussioner}}',
    readMore: 'Läs mer',
    quickFacts: 'Snabbfakta',
  },
  ru: { quickFacts: 'Краткие сведения' },
  pl: { quickFacts: 'Najważniejsze informacje' },
  uk: { quickFacts: 'Короткі відомості' },
  fa: { readMore: 'ادامه مطلب', quickFacts: 'اطلاعات اجمالی' },
  es: { discussions: '{{PLURAL:$1|$1 discusión|$1 discusiones}}' },
  arz: { goodArticle: 'مقاله كويسه' },
  zh: { discussions: '$1条讨论' },
  ja: { discussions: '$1件の議論' },
  vi: { discussions: '$1 thảo luận', featuredArticle: 'Bài viết chọn lọc' },
  war: {
    discussions: '{{PLURAL:$1|$1 nga hiruhimangraw|$1 nga hiruhimangraw}}',
    languagesHeading: 'Mga pinulongan',
    copied: 'Nakopya ha clipboard.',
    goodArticle: 'Maupay nga artikulo',
    featuredArticle: 'Pinili nga artikulo',
    readMore: 'Basaha pa',
    quickFacts: 'Dalikyat nga kasayuran',
  },
  ce: {
    languages: '$1 мотт',
    discussions: '$1 дийцаре',
    readMore: 'Кхин а деша',
    quickFacts: 'Коьрта хаамаш',
  },
}

const BADGES = { goodArticle: 'Q17437798', featuredArticle: 'Q17437796' }

/**
 * "N shares" — hand-translated (no MediaWiki message). MediaWiki PLURAL syntax;
 * forms follow CLDR order for the language (e.g. ru: one|few|many).
 * Needs review by native speakers.
 */
const SHARES = {
  en: '{{PLURAL:$1|$1 share|$1 shares}}',
  ceb: '{{PLURAL:$1|$1 ka share|$1 ka share}}',
  de: '{{PLURAL:$1|$1-mal geteilt|$1-mal geteilt}}',
  fr: '{{PLURAL:$1|$1 partage|$1 partages}}',
  sv: '{{PLURAL:$1|$1 delning|$1 delningar}}',
  nl: '{{PLURAL:$1|$1 keer gedeeld|$1 keer gedeeld}}',
  es: '{{PLURAL:$1|$1 vez compartido|$1 veces compartido}}',
  ru: '{{PLURAL:$1|$1 репост|$1 репоста|$1 репостов}}',
  it: '{{PLURAL:$1|$1 condivisione|$1 condivisioni}}',
  pl: '{{PLURAL:$1|$1 udostępnienie|$1 udostępnienia|$1 udostępnień}}',
  arz: '{{PLURAL:$1|مفيش مشاركات|مشاركة واحدة|مشاركتين|$1 مشاركات|$1 مشاركة|$1 مشاركة}}',
  zh: '$1次分享',
  ja: '$1件のシェア',
  uk: '{{PLURAL:$1|$1 поширення|$1 поширення|$1 поширень}}',
  ar: '{{PLURAL:$1|لا مشاركات|مشاركة واحدة|مشاركتان|$1 مشاركات|$1 مشاركة|$1 مشاركة}}',
  vi: '$1 lượt chia sẻ',
  war: '{{PLURAL:$1|$1 nga pagpaambit|$1 nga pagpaambit}}',
  pt: '{{PLURAL:$1|$1 compartilhamento|$1 compartilhamentos}}',
  fa: '$1 اشتراک‌گذاری',
  ce: '{{PLURAL:$1|$1 декъар|$1 декъар}}',
}

/** "N donations" — hand-translated like SHARES. Needs native-speaker review. */
const DONATIONS = {
  en: '{{PLURAL:$1|$1 donation|$1 donations}}',
  ceb: '{{PLURAL:$1|$1 ka donasyon|$1 ka donasyon}}',
  de: '{{PLURAL:$1|$1 Spende|$1 Spenden}}',
  fr: '{{PLURAL:$1|$1 don|$1 dons}}',
  sv: '{{PLURAL:$1|$1 donation|$1 donationer}}',
  nl: '{{PLURAL:$1|$1 donatie|$1 donaties}}',
  es: '{{PLURAL:$1|$1 donación|$1 donaciones}}',
  ru: '{{PLURAL:$1|$1 пожертвование|$1 пожертвования|$1 пожертвований}}',
  it: '{{PLURAL:$1|$1 donazione|$1 donazioni}}',
  pl: '{{PLURAL:$1|$1 darowizna|$1 darowizny|$1 darowizn}}',
  arz: '{{PLURAL:$1|مفيش تبرعات|تبرع واحد|تبرعين|$1 تبرعات|$1 تبرع|$1 تبرع}}',
  zh: '$1笔捐款',
  ja: '$1件の寄付',
  uk: '{{PLURAL:$1|$1 пожертва|$1 пожертви|$1 пожертв}}',
  ar: '{{PLURAL:$1|لا تبرعات|تبرع واحد|تبرعان|$1 تبرعات|$1 تبرعًا|$1 تبرع}}',
  vi: '$1 lượt quyên góp',
  war: '{{PLURAL:$1|$1 nga donasyon|$1 nga donasyon}}',
  pt: '{{PLURAL:$1|$1 doação|$1 doações}}',
  fa: '$1 کمک مالی',
  ce: '$1 сагӀа',
}

async function getJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
    if (res.ok) return res.json()
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)))
  }
  throw new Error(`Failed: ${url}`)
}

async function allMessages(lang, names, parsed) {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`)
  url.search = new URLSearchParams({
    action: 'query',
    meta: 'allmessages',
    ammessages: names.join('|'),
    amlang: lang,
    ...(parsed ? { amenableparser: '1' } : {}),
    format: 'json',
    formatversion: '2',
  }).toString()
  const data = await getJson(url)
  return Object.fromEntries(data.query.allmessages.map((m) => [m.name, m.content ?? null]))
}

/** Raw messages (PLURAL kept) merged with parsed ones for PARSED keys. */
async function wikiMessages(lang) {
  const rawNames = [
    ...Object.entries(MW_MESSAGES).filter(([k]) => !PARSED.has(k)).map(([, n]) => n),
    LANGUAGES_FALLBACK,
  ]
  const parsedNames = Object.entries(MW_MESSAGES).filter(([k]) => PARSED.has(k)).map(([, n]) => n)
  const [raw, parsed] = await Promise.all([
    allMessages(lang, rawNames, false),
    allMessages(lang, parsedNames, true),
  ])
  return { ...raw, ...parsed }
}

async function badgeLabels(langs) {
  const url = new URL('https://www.wikidata.org/w/api.php')
  url.search = new URLSearchParams({
    action: 'wbgetentities',
    ids: Object.values(BADGES).join('|'),
    props: 'labels',
    languages: langs.join('|'),
    format: 'json',
  }).toString()
  return (await getJson(url)).entities
}

function capitalizeFirst(text, lang) {
  return text.charAt(0).toLocaleUpperCase(lang) + text.slice(1)
}

async function main() {
  const top = await readFile(TOP, 'utf8')
  const wikis = JSON.parse(top.match(/TOP_WIKIS: TopWiki\[\] = (\[[\s\S]*?\n\])/)[1])
  const langs = wikis.map((w) => w.lang)

  const english = await wikiMessages('en')
  const badges = await badgeLabels(langs)
  const untranslated = []
  const handTranslated = []
  const messages = {}

  for (const wiki of wikis) {
    const raw = wiki.lang === 'en' ? english : await wikiMessages(wiki.lang)
    const entry = {}
    const override = OVERRIDES[wiki.lang] ?? {}
    for (const [key, name] of Object.entries(MW_MESSAGES)) {
      let text = raw[name] ?? english[name]
      if (
        key === 'languages' &&
        text === english[name] &&
        raw[LANGUAGES_FALLBACK] &&
        raw[LANGUAGES_FALLBACK] !== english[LANGUAGES_FALLBACK]
      ) {
        text = raw[LANGUAGES_FALLBACK]
      }
      if (override[key]) {
        handTranslated.push(`${wiki.lang}: ${key}`)
        entry[key] = override[key]
        continue
      }
      if (wiki.lang !== 'en' && text === english[name]) untranslated.push(`${wiki.lang}: ${name}`)
      text = text
        .replace(/\{\{SITENAME\}\}/g, wiki.name)
        .replace(/<[^>]+>/g, '')
        .trim()
      entry[key] = text
    }
    for (const [key, qid] of Object.entries(BADGES)) {
      if (override[key]) {
        handTranslated.push(`${wiki.lang}: ${key}`)
        entry[key] = override[key]
        continue
      }
      const label = badges[qid]?.labels?.[wiki.lang]?.value
      if (!label) untranslated.push(`${wiki.lang}: ${key} (Wikidata ${qid})`)
      entry[key] = capitalizeFirst(label ?? badges[qid].labels.en.value, wiki.lang)
    }
    entry.shares = SHARES[wiki.lang] ?? SHARES.en
    entry.donations = DONATIONS[wiki.lang] ?? DONATIONS.en
    if (wiki.lang !== 'en') handTranslated.push(`${wiki.lang}: shares`, `${wiki.lang}: donations`)
    messages[wiki.lang] = entry
    console.log(wiki.lang, JSON.stringify(entry))
  }

  const body = `/* eslint-disable */
// Generated by scripts/build-i18n.mjs — do not edit by hand.
// MediaWiki messages (translatewiki.net) + Wikidata badge labels; "shares" and HAND_TRANSLATED are not.
// Message syntax is MediaWiki's: {{PLURAL:$1|…}} and $1 — format with formatChipMessage().

export interface ChipMessages {
  languages: string
  discussions: string
  languagesHeading: string
  searchPlaceholder: string
  searchOverlayPlaceholder: string
  copied: string
  readMore: string
  quickFacts: string
  signIn: string
  settings: string
  donate: string
  mainPage: string
  edit: string
  donations: string
  goodArticle: string
  featuredArticle: string
  shares: string
}

/** Still English when the list was built (identical in English, or no translation anywhere). */
export const UNTRANSLATED: string[] = ${JSON.stringify(untranslated, null, 2)}

/** Hand-translated (OVERRIDES / SHARES in the script) — needs native-speaker review. */
export const HAND_TRANSLATED: string[] = ${JSON.stringify(handTranslated, null, 2)}

export const CHIP_MESSAGES: Record<string, ChipMessages> = ${JSON.stringify(messages, null, 2)}
`
  await writeFile(OUT, body)
  console.log(`\nuntranslated (English fallback):\n${untranslated.join('\n') || '(none)'}`)
  console.log(`wrote ${OUT}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
