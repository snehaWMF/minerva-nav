/**
 * Mock collections: the reader's own named lists. Display only — the title
 * row shows a chip for each list the current article is in.
 */

export interface Collection {
  id: string
  name: string
  /** `lang:Title` keys. */
  articles: Set<string>
}

function articleKey(title: string, lang: string): string {
  return `${lang}:${title.replace(/_/g, ' ')}`
}

export const collections: Collection[] = [
  {
    id: 'music',
    name: 'Music',
    articles: new Set(['en:Chamber music', 'en:String quartet', 'en:Sonata']),
  },
  { id: 'later', name: 'To read later', articles: new Set() },
  { id: 'art', name: 'Art history', articles: new Set(['en:Surrealism', 'en:Dada']) },
  {
    id: 'zombie',
    name: 'Zombie movies list',
    articles: new Set([
      'en:Night of the Day of the Dawn of the Son of the Bride of the Return of the Revenge of the Terror of the Attack of the Evil, Mutant, Alien, Flesh Eating, Hellbound, Zombified Living Dead',
    ]),
  },
]

/** Shown when the collection chip is on but the article is in none of the lists above. */
export const FALLBACK_COLLECTION: Collection = {
  id: 'reading-list',
  name: 'Reading list',
  articles: new Set(),
}

export function collectionsFor(title: string, lang: string): Collection[] {
  const key = articleKey(title, lang)
  return collections.filter((c) => c.articles.has(key))
}
