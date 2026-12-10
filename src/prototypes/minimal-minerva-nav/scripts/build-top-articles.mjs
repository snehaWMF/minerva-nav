#!/usr/bin/env node
/**
 * Builds the static article pool for the minimal-minerva-nav prototype:
 *
 *  1. The 20 largest Wikipedia language editions by content-article count
 *     (Action API `meta=siteinfo&siprop=statistics`).
 *  2. The 100 most-viewed articles in each, for one calendar month
 *     (Wikimedia Pageviews API `top` endpoint, user agent only), with the
 *     Main Page, every non-article namespace and adult content removed.
 *
 * Writes `../topArticles.ts`. Re-run to refresh:
 *   node src/prototypes/minimal-minerva-nav/scripts/build-top-articles.mjs [YYYY-MM]
 * Month defaults to the last full calendar month.
 */
import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, '..', 'topArticles.ts')
const EXCLUDED_OUT = join(HERE, 'excluded-adult-titles.txt')

const USER_AGENT =
  'ProtoWiki/0.4 (https://github.com/wikimedia/ProtoWiki) minimal-minerva-nav data script'

const WIKI_COUNT = 20
const ARTICLES_PER_WIKI = 100

/** Every edition that has plausibly been in the top 20 by article count. */
const CANDIDATES = [
  'en', 'ceb', 'de', 'fr', 'sv', 'nl', 'ru', 'es', 'it', 'arz', 'pl', 'ja', 'zh', 'uk',
  'vi', 'war', 'ar', 'pt', 'fa', 'ca', 'id', 'sr', 'ko', 'no', 'ce', 'fi', 'tr', 'hu',
  'cs', 'tt', 'sh', 'ro', 'zh-min-nan', 'eu', 'ms', 'eo', 'he', 'hy', 'da', 'bg', 'uz',
  'azb', 'cy', 'sk', 'simple', 'et', 'be', 'kk', 'min', 'el', 'hr', 'lt', 'gl', 'ur',
]

const RTL = new Set(['ar', 'arz', 'fa', 'he', 'ur', 'azb', 'ckb', 'ps', 'yi', 'sd'])

async function getJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
    if (res.ok) return res.json()
    if (res.status === 404) return null
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)))
  }
  throw new Error(`Failed: ${url}`)
}

function lastFullMonth() {
  const now = new Date()
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

async function siteInfo(lang) {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`)
  url.search = new URLSearchParams({
    action: 'query',
    meta: 'siteinfo',
    siprop: 'general|statistics|namespaces|namespacealiases',
    format: 'json',
    formatversion: '2',
  }).toString()
  const data = await getJson(url)
  const q = data.query
  const prefixes = new Set()
  for (const ns of Object.values(q.namespaces)) {
    if (ns.id === 0) continue
    for (const name of [ns.name, ns.canonical]) if (name) prefixes.add(name.toLowerCase())
  }
  for (const alias of q.namespacealiases) {
    if (alias.id !== 0) prefixes.add(alias.alias.toLowerCase())
  }
  return {
    lang,
    name: q.general.sitename,
    articles: q.statistics.articles,
    mainPage: q.general.mainpage,
    nsPrefixes: prefixes,
  }
}

function isArticle(title, site) {
  if (title === '-' || title === site.mainPage) return false
  const colon = title.indexOf(':')
  if (colon > 0 && site.nsPrefixes.has(title.slice(0, colon).toLowerCase())) return false
  return true
}

/*
 * Adult-content filter. Top-viewed lists pick up search-engine traffic for
 * porn terms, and the random pool is shown to readers, so drop:
 *  - articles whose Wikidata item is one of ADULT_ITEMS, or points at one via
 *    instance of / subclass of / occupation / genre / main subject / field of work;
 *  - titles matching ADULT_TITLE_PATTERNS (catches search-term pages and
 *    redirects that the Wikidata check can't see).
 */
const ADULT_ITEMS = new Set([
  'Q291', // pornography
  'Q488111', // pornographic actor
  'Q1079215', // AV idol (Japanese adult video performer)
  'Q185529', // pornographic film
  'Q599558', // erotic film
  'Q11074464', // adult website
  'Q3244962', // pornographic magazine
  'Q7230210', // pornographic video game
  'Q172067', // hentai
  'Q1027930', // webcam model
  'Q5873', // sexual intercourse
  // Sex acts and practices. Deliberately NOT orientation, identity, anatomy,
  // sex education or animal behaviour (homosexuality, lesbian, adolescent
  // sexuality, sex organ, biological sex, homosexual behaviour in animals…).
  'Q608', // human sexual behavior (catches oral/anal sex, masturbation, positions…)
  'Q8394', // sex position (69, woman on top, …)
  'Q8396', // masturbation
  'Q782623', // autoeroticism
  'Q2122', // oral sex
  'Q8398', // anal sex
  'Q484744', // anal eroticism
  'Q1840469', // non-penetrative sex
  'Q47469908', // same-sex sexual practices (the acts, not homosexuality Q6636)
  'Q1974238', // erotic massage
  'Q57772282', // domination and submission practice (BDSM)
  'Q178059', // paraphilia
])
const ADULT_PROPERTIES = ['P31', 'P279', 'P136', 'P921', 'P101']
/**
 * Occupation (P106) only counts when adult work is a real share of what the
 * person does — Sylvester Stallone lists "pornographic actor" (one early film)
 * among eight occupations and shouldn't be dropped.
 */
const ADULT_OCCUPATION_SHARE = 1 / 3

function claimIds(entity, prop) {
  return [
    ...new Set(
      (entity.claims?.[prop] ?? [])
        .map((claim) => claim.mainsnak?.datavalue?.value?.id)
        .filter(Boolean),
    ),
  ]
}

/** Substrings — unambiguous in any context. */
const ADULT_SUBSTRINGS = [
  'porn', 'xnxx', 'xvideos', 'xhamster', 'hentai', 'onlyfans leak',
  'порно', 'بورنو', 'إباحي', 'اباحي', 'پورن', '色情', 'ポルノ', 'アダルトビデオ',
  'av女優', 'phim sex', 'khiêu dâm',
]
/** Whole titles only — these words are also inside ordinary titles ("Sussex"). */
const ADULT_EXACT = new Set([
  'sex', 'sexo', 'seks', 'sexe', 'секс', 'سكس', 'سكيس', 'نيك', 'سکس', 'セックス', '性交',
  'xxx', '.xxx',
])

function adultTitle(title) {
  const t = title.toLowerCase().trim()
  return ADULT_EXACT.has(t) || ADULT_SUBSTRINGS.some((s) => t.includes(s))
}

async function adultItems(qids) {
  const flagged = new Set()
  if (!qids.length) return flagged
  const url = new URL('https://www.wikidata.org/w/api.php')
  url.search = new URLSearchParams({
    action: 'wbgetentities',
    ids: qids.join('|'),
    props: 'claims',
    format: 'json',
  }).toString()
  const data = await getJson(url)
  for (const [qid, entity] of Object.entries(data?.entities ?? {})) {
    if (ADULT_ITEMS.has(qid)) {
      flagged.add(qid)
      continue
    }
    if (ADULT_PROPERTIES.some((prop) => claimIds(entity, prop).some((id) => ADULT_ITEMS.has(id)))) {
      flagged.add(qid)
      continue
    }
    const occupations = claimIds(entity, 'P106')
    const adultOccupations = occupations.filter((id) => ADULT_ITEMS.has(id)).length
    if (adultOccupations && adultOccupations / occupations.length >= ADULT_OCCUPATION_SHARE) {
      flagged.add(qid)
    }
  }
  return flagged
}

/**
 * Ask the wiki which titles are existing main-namespace pages (catches
 * namespace aliases siteinfo doesn't list, and deleted pages), following
 * redirects to the Wikidata item of the page they land on.
 * Returns title → Wikidata QID (or null) for the titles that pass.
 */
async function existingArticles(lang, titles) {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`)
  url.search = new URLSearchParams({
    action: 'query',
    titles: titles.join('|'),
    redirects: '1',
    prop: 'pageprops',
    ppprop: 'wikibase_item',
    format: 'json',
    formatversion: '2',
  }).toString()
  const data = await getJson(url)
  const normalized = new Map((data.query.normalized ?? []).map((n) => [n.from, n.to]))
  const redirects = new Map((data.query.redirects ?? []).map((r) => [r.from, r.to]))
  const byTitle = new Map(data.query.pages.map((p) => [p.title, p]))
  const ok = new Map()
  for (const title of titles) {
    const norm = normalized.get(title) ?? title
    const page = byTitle.get(redirects.get(norm) ?? norm)
    if (page && page.ns === 0 && !page.missing && !page.invalid) {
      ok.set(title, page.pageprops?.wikibase_item ?? null)
    }
  }
  return ok
}

/** Titles dropped by the adult filter, for the run log. */
const excluded = []

async function topArticles(site, month) {
  const [year, mm] = month.split('-')
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${site.lang}.wikipedia/all-access/${year}/${mm}/all-days`
  const data = await getJson(url)
  const rows = (data?.items?.[0]?.articles ?? [])
    .map((row) => ({ title: row.article.replace(/_/g, ' '), views: row.views }))
    .filter((row) => isArticle(row.title, site))

  const kept = []
  for (let i = 0; i < rows.length && kept.length < ARTICLES_PER_WIKI; i += 50) {
    const batch = rows.slice(i, i + 50)
    const ok = await existingArticles(site.lang, batch.map((r) => r.title))
    const qids = [...new Set([...ok.values()].filter(Boolean))]
    const flagged = await adultItems(qids)
    for (const row of batch) {
      if (!ok.has(row.title)) continue
      const qid = ok.get(row.title)
      if (adultTitle(row.title) || (qid && flagged.has(qid))) {
        excluded.push(`${site.lang}: ${row.title}${qid ? ` (${qid})` : ''}`)
        continue
      }
      kept.push(row)
    }
  }
  return kept.slice(0, ARTICLES_PER_WIKI)
}

async function main() {
  const month = process.argv[2] ?? lastFullMonth()

  const sites = []
  for (const lang of CANDIDATES) {
    try {
      sites.push(await siteInfo(lang))
    } catch (err) {
      console.warn(`skip ${lang}: ${err.message}`)
    }
  }
  sites.sort((a, b) => b.articles - a.articles)
  const top = sites.slice(0, WIKI_COUNT)
  console.log(top.map((s) => `${s.lang} ${s.articles}`).join('\n'))

  const articles = {}
  for (const site of top) {
    articles[site.lang] = await topArticles(site, month)
    console.log(`${site.lang}: ${articles[site.lang].length} articles`)
  }

  const wikis = top.map((s) => ({
    lang: s.lang,
    name: s.name,
    articles: s.articles,
    dir: RTL.has(s.lang) ? 'rtl' : 'ltr',
  }))

  const body = `/* eslint-disable */
// Generated by scripts/build-top-articles.mjs — do not edit by hand.
// Wikis: 20 largest Wikipedias by article count (fetched ${new Date().toISOString().slice(0, 10)}).
// Articles: top ${ARTICLES_PER_WIKI} by user pageviews in ${month}, Main Page and non-article namespaces removed,
// adult content filtered out (${excluded.length} titles; see ADULT_* in the script).

export interface TopWiki {
  lang: string
  name: string
  /** Content-article count when the list was built. */
  articles: number
  dir: 'ltr' | 'rtl'
}

export interface TopArticle {
  title: string
  /** User pageviews in PAGEVIEWS_MONTH. */
  views: number
}

export const PAGEVIEWS_MONTH = ${JSON.stringify(month)}

export const TOP_WIKIS: TopWiki[] = ${JSON.stringify(wikis, null, 2)}

export const TOP_ARTICLES: Record<string, TopArticle[]> = ${JSON.stringify(articles, null, 2)}
`
  await writeFile(OUT, body)
  await writeFile(
    EXCLUDED_OUT,
    `# Adult-content titles dropped from the ${month} pool (lang: title (Wikidata item))\n${excluded.join('\n')}\n`,
  )
  console.log(`excluded ${excluded.length} adult titles → ${EXCLUDED_OUT}`)
  console.log(`wrote ${OUT}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
