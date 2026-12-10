<script setup lang="ts">
/**
 * One of the reader's collections under Saved (production Minerva's reading
 * list page): "Saved / Music", private lock, All items / Collections tabs,
 * and the saved articles, newest first. Descriptions and thumbnails come from
 * each article's REST summary. "All items", "Collections" and the gear are
 * illustrative only.
 */
import { ref, watch } from 'vue'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconLock, cdxIconSettings } from '@wikimedia/codex-icons'

import { wikimediaApiFetchHeaders, wikiHostFromLang } from '@/config'

import type { Collection } from './collections'

const props = defineProps<{ collection: Collection; lang: string; dir?: 'ltr' | 'rtl' }>()
const emit = defineEmits<{ 'open-article': [title: string] }>()

interface Item {
  title: string
  description: string
  thumbnail: string | null
}

const items = ref<Item[]>([])

let controller: AbortController | null = null
watch(
  () => [props.collection.id, props.lang] as const,
  async () => {
    controller?.abort()
    controller = new AbortController()
    const { signal } = controller
    const host = wikiHostFromLang(props.lang)
    // Mock data lists oldest first; the page sorts most recent first.
    const titles = [...props.collection.articles]
      .filter((key) => key.startsWith(`${props.lang}:`))
      .map((key) => key.slice(props.lang.length + 1))
      .reverse()
    items.value = titles.map((title) => ({ title, description: '', thumbnail: null }))
    const results = await Promise.all(
      titles.map(async (title) => {
        try {
          const res = await fetch(
            `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`,
            { signal, headers: wikimediaApiFetchHeaders('minmin-loggedin') },
          )
          if (!res.ok) return null
          const data = await res.json()
          return {
            title: data.title ?? title,
            description: data.description ?? '',
            thumbnail: data.thumbnail?.source ?? null,
          }
        } catch {
          return null
        }
      }),
    )
    if (signal.aborted) return
    items.value = titles.map((title, i) => results[i] ?? { title, description: '', thumbnail: null })
  },
  { immediate: true },
)
</script>

<template>
  <section class="saved-collection" :lang="props.lang" :dir="props.dir">
    <h1 class="saved-collection__title">
      Saved / {{ props.collection.name }}
      <CdxIcon class="saved-collection__lock" :icon="cdxIconLock" size="small" aria-label="Private" />
    </h1>

    <div class="saved-collection__tabs">
      <!-- Illustrative only. -->
      <a class="saved-collection__tab" href="#" @click.prevent>All items</a>
      <a class="saved-collection__tab" href="#" @click.prevent>Collections</a>
      <CdxButton class="saved-collection__settings" weight="quiet" aria-label="Collection settings">
        <CdxIcon :icon="cdxIconSettings" />
      </CdxButton>
    </div>

    <p class="saved-collection__sort">Sorted by most recent</p>

    <ul class="saved-collection__list">
      <li v-for="item in items" :key="item.title" class="saved-collection__item">
        <a class="saved-collection__link" href="#" @click.prevent="emit('open-article', item.title)">
          <span class="saved-collection__thumb">
            <img v-if="item.thumbnail" :src="item.thumbnail" alt="" loading="lazy" />
          </span>
          <span class="saved-collection__text">
            <span class="saved-collection__name">{{ item.title }}</span>
            <span v-if="item.description" class="saved-collection__desc">{{ item.description }}</span>
          </span>
        </a>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.saved-collection {
  padding: var(--spacing-200, 32px) var(--spacing-100, 16px) var(--spacing-100, 16px);
  background-color: var(--background-color-base, #fff);
  color: var(--color-base, #202122);
  font-family: var(--font-family-base);
}

/* Heading style: sans bold, x-large. */
.saved-collection__title {
  margin: 0;
  font-family: var(--font-family-base);
  font-size: var(--font-size-x-large, 20px);
  font-weight: var(--font-weight-bold, 700);
  line-height: var(--line-height-x-large, 1.5);
}

.saved-collection__lock {
  margin-inline-start: var(--spacing-25, 4px);
  color: var(--color-subtle, #54595d);
  vertical-align: -1px;
}

.saved-collection__tabs {
  display: flex;
  align-items: center;
  gap: var(--spacing-150, 24px);
  margin-top: var(--spacing-75, 12px);
}

.saved-collection__tab {
  color: var(--color-progressive, #36c);
  font-size: var(--font-size-medium, 16px);
  font-weight: var(--font-weight-bold, 700);
  line-height: var(--line-height-medium, 1.625);
  text-decoration: none;
}

.saved-collection__settings.cdx-button {
  margin-inline-start: auto;
  color: var(--color-subtle, #54595d);
}

.saved-collection__sort {
  margin: var(--spacing-100, 16px) 0 0;
  font-size: var(--font-size-small, 14px);
  line-height: var(--line-height-small, 1.375);
}

.saved-collection__list {
  margin: var(--spacing-75, 12px) 0 0;
  padding: 0;
  list-style: none;
}

.saved-collection__item {
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.saved-collection__link {
  display: flex;
  align-items: flex-start;
  gap: var(--spacing-75, 12px);
  padding: var(--spacing-75, 12px) 0;
  color: inherit;
  text-decoration: none;
}

.saved-collection__thumb {
  flex: none;
  width: 72px;
  height: 72px;
  overflow: hidden;
  border-radius: var(--border-radius-base, 2px);
  background-color: var(--background-color-interactive-subtle, #f8f9fa);
}

.saved-collection__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.saved-collection__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding-top: var(--spacing-25, 4px);
}

.saved-collection__name {
  font-size: var(--font-size-medium, 16px);
  font-weight: var(--font-weight-bold, 700);
  line-height: var(--line-height-medium, 1.625);
}

.saved-collection__desc {
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-medium, 16px);
  line-height: var(--line-height-medium, 1.625);
}
</style>
