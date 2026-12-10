import { wikimediaApiFetchHeaders } from '@/config'

export interface ArticleLanguage {
  lang: string
  autonym: string
  title: string
  url: string
}

export interface ArticleTagData {
  languages: ArticleLanguage[]
  /** Level-2 topics on the talk page; `null` when there is no talk page. */
  discussions: number | null
  quality: 'featured' | 'good' | null
  /** Edit count from the REST history API; `capped` when it hit the API's limit. */
  revisions: { count: number; capped: boolean } | null
  /** Latest revision id, for "Permanent link". */
  lastRevId: number | null
  /** Wikidata item id (e.g. Q12345), for "Wikidata item". */
  wikidataId: string | null
}

const EMPTY: ArticleTagData = {
  languages: [],
  discussions: null,
  quality: null,
  revisions: null,
  lastRevId: null,
  wikidataId: null,
}

async function getJson(url: URL, signal?: AbortSignal): Promise<any> {
  const res = await fetch(url, {
    signal,
    headers: wikimediaApiFetchHeaders('minmin-loggedin'),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function actionApi(host: string, params: Record<string, string>): URL {
  const url = new URL(`https://${host}/w/api.php`)
  for (const [key, value] of Object.entries({
    format: 'json',
    formatversion: '2',
    origin: '*',
    ...params,
  })) {
    url.searchParams.set(key, value)
  }
  return url
}

/** Wikidata sitelink badges — the same signal every language uses for its stars. */
const FEATURED_BADGES = new Set(['Q17437796', 'Q17506997']) // featured article, featured list
const GOOD_BADGES = new Set(['Q17437798', 'Q51759403']) // good article, good list

async function fetchQuality(
  title: string,
  lang: string,
  signal?: AbortSignal,
): Promise<ArticleTagData['quality']> {
  const site = `${lang.replace(/-/g, '_')}wiki`
  const data = await getJson(
    actionApi('www.wikidata.org', {
      action: 'wbgetentities',
      sites: site,
      titles: title,
      props: 'sitelinks',
      sitefilter: site,
    }),
    signal,
  )
  const entity: any = Object.values(data?.entities ?? {})[0]
  const badges: string[] = entity?.sitelinks?.[site]?.badges ?? []
  if (badges.some((b) => FEATURED_BADGES.has(b))) return 'featured'
  if (badges.some((b) => GOOD_BADGES.has(b))) return 'good'
  return null
}

/**
 * Real signals for the title-row chips: interlanguage links, talk-page topic
 * count, and Good / Featured status (Wikidata sitelink badges).
 */
export async function fetchArticleTags(
  title: string,
  lang: string,
  signal?: AbortSignal,
): Promise<ArticleTagData> {
  const trimmed = title.trim()
  if (!trimmed) return EMPTY
  const host = `${lang}.wikipedia.org`

  const pageQuery = getJson(
    actionApi(host, {
      action: 'query',
      titles: trimmed,
      redirects: '1',
      prop: 'langlinks|info|pageprops',
      ppprop: 'wikibase_item',
      lllimit: 'max',
      llprop: 'url|autonym',
    }),
    signal,
  )

  const talkQuery = getJson(
    actionApi(host, {
      action: 'parse',
      page: `Talk:${trimmed}`,
      redirects: '1',
      prop: 'sections',
    }),
    signal,
  ).catch(() => null)

  const qualityQuery = fetchQuality(trimmed, lang, signal).catch(() => null)

  const revisionsQuery = getJson(
    new URL(
      `https://${host}/w/rest.php/v1/page/${encodeURIComponent(trimmed.replace(/ /g, '_'))}/history/counts/edits`,
    ),
    signal,
  ).catch(() => null)

  const [page, talk, quality, edits] = await Promise.all([
    pageQuery,
    talkQuery,
    qualityQuery,
    revisionsQuery,
  ])
  const info = page?.query?.pages?.[0] ?? {}

  const languages: ArticleLanguage[] = (info.langlinks ?? []).map((link: any) => ({
    lang: link.lang,
    autonym: link.autonym || link.lang,
    title: link.title,
    url: link.url,
  }))

  const sections: any[] | undefined = talk?.parse?.sections
  const discussions = sections
    ? sections.filter((s) => String(s.toclevel) === '1').length
    : null

  const revisions =
    typeof edits?.count === 'number' ? { count: edits.count, capped: !!edits.limit } : null

  return {
    languages,
    discussions,
    quality,
    revisions,
    lastRevId: info.lastrevid ?? null,
    wikidataId: info.pageprops?.wikibase_item ?? null,
  }
}
