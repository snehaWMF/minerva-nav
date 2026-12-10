import type { MenuButtonItemData } from '@wikimedia/codex'
import {
  cdxIconArticleRedirect,
  cdxIconEdit,
  cdxIconHistory,
  cdxIconInfoFilled,
  cdxIconLink,
  cdxIconLogoWikidata,
  cdxIconQuotes,
  cdxIconStar,
  cdxIconUnStar,
} from '@wikimedia/codex-icons'

/**
 * Items in the logged-in "⋯" menu under the article title (production
 * Minerva's page-tools overflow). Values that start with `http` open that
 * page; `watch` and `edit` are handled in MinimalArticleTitle.
 */
export function moreOptions(opts: {
  host: string
  title: string
  watched: boolean
  lastRevId: number | null
  wikidataId: string | null
  /** Self-identified readers: "1,220 revisions", opening the page history. */
  revisions?: { label: string; href: string } | null
}): MenuButtonItemData[] {
  const page = encodeURIComponent(opts.title.replace(/ /g, '_'))
  const wiki = `https://${opts.host}/wiki/`
  const w = `https://${opts.host}/w/index.php?title=${page}`
  const items: MenuButtonItemData[] = [
    {
      value: 'watch',
      label: opts.watched ? 'Unwatch' : 'Watch',
      icon: opts.watched ? cdxIconUnStar : cdxIconStar,
    },
    { value: 'edit', label: 'Edit full page', icon: cdxIconEdit },
    ...(opts.revisions
      ? [{ value: opts.revisions.href, label: opts.revisions.label, icon: cdxIconHistory }]
      : []),
    { value: `${wiki}Special:WhatLinksHere/${page}`, label: 'What links here', icon: cdxIconArticleRedirect },
    {
      value: opts.lastRevId ? `${w}&oldid=${opts.lastRevId}` : `${wiki}${page}`,
      label: 'Permanent link',
      icon: cdxIconLink,
    },
    { value: `${w}&action=info`, label: 'Page information', icon: cdxIconInfoFilled },
    { value: `${wiki}Special:CiteThisPage?page=${page}`, label: 'Cite this page', icon: cdxIconQuotes },
  ]
  if (opts.wikidataId) {
    items.push({
      value: `https://www.wikidata.org/wiki/${opts.wikidataId}`,
      label: 'Wikidata item',
      icon: cdxIconLogoWikidata,
    })
  }
  return items
}
