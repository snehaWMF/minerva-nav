<script setup lang="ts">
definePage({
  meta: {
    // title + description: left for the author to write.
    category: 'prototype',
    platform: 'web',
  },
})

import { computed, nextTick, onBeforeUnmount, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CdxProgressBar } from '@wikimedia/codex'

import ArticleLoadErrorMessage from '@/components/article/ArticleLoadErrorMessage.vue'
import ArticleRenderer from '@/components/article/ArticleRenderer.vue'
import { fetchArticleBody } from '@/components/article/shared/fetchArticleBody'
import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
import MobileWrapper from '@/components/MobileWrapper.vue'
import { provideChromeSearchHandlers } from '@/composables/useChromeSearch'
import { useConfig } from '@/composables/useConfig'
import {
  PROTOWIKI_ARTICLE_WIKI_HOST,
  PROTOWIKI_IN_ARTICLE_WIKI_LINK,
} from '@/composables/useInArticleWikiLinks'
import { useTheme } from '@/composables/useTheme'
import { useWikiPageTitleQuery } from '@/composables/useWikiPageTitleQuery'
import { useWikiPrototypeNavigation } from '@/composables/useWikiPrototypeNavigation'
import { VISUAL_EDITOR_TEMPLATE_PATH } from '@/composables/webTemplatePaths'
import { wikiHostFromLang } from '@/config'

import { collections } from './collections'
import ControlPanel from './ControlPanel.vue'
import ImageCarousel from './ImageCarousel.vue'
import MinimalArticleTitle from './MinimalArticleTitle.vue'
import MinimalMinervaHeader from './MinimalMinervaHeader.vue'
import SavedCollection from './SavedCollection.vue'
import { langDir } from './randomTopArticle'
import { chipSettings } from './settings'

const route = useRoute()
const router = useRouter()
const theme = useTheme()

/**
 * Keep ProtoWiki's global user in step with the panel's Logged in / Logged out
 * setting, and put the facilitator's setting back on the way out.
 */
const { user } = useConfig()
const previousUser = user.value
watch(
  () => chipSettings.loggedIn,
  (loggedIn) => {
    if (loggedIn && user.value === 'logged-out') user.value = 'experienced'
    else if (!loggedIn) user.value = 'logged-out'
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  user.value = previousUser
})

const { titleFromQuery } = useWikiPageTitleQuery()
const { navigateToWikiPrototype, resolveWikiPrototypeUrl } = useWikiPrototypeNavigation()

/** Default article matches the mock: Chamber music on English Wikipedia. */
const DEFAULT_TITLE = 'Chamber music'

const langFromQuery = computed(() => {
  const value = route.query.lang
  return typeof value === 'string' && /^[a-z-]+$/.test(value) ? value : undefined
})

const lang = computed(() => langFromQuery.value ?? 'en')
const dir = computed(() => langDir(lang.value))
const host = computed(() => wikiHostFromLang(lang.value))
const requestedTitle = computed(() => titleFromQuery.value?.trim() || DEFAULT_TITLE)

const html = ref<string | null>(null)
const displayTitle = ref(requestedTitle.value)
const loading = ref(false)
const error = ref<string | null>(null)

/** Open a title on the wiki currently being read (leaving any collection page). */
function openTitle(title: string | null | undefined): void {
  const trimmed = title?.trim()
  if (!trimmed) return
  if (openCollection.value) {
    const { collection: _, ...rest } = route.query
    void router.push({ path: route.path, query: { ...rest, title: trimmed, lang: lang.value } })
  } else {
    navigateToWikiPrototype(route.path, trimmed, { lang: lang.value })
  }
  window.scrollTo({ top: 0 })
}

/** `?collection=music`: show that collection under Saved instead of the article. */
const openCollection = computed(() => {
  const id = route.query.collection
  return typeof id === 'string' ? (collections.find((c) => c.id === id) ?? null) : null
})

function showCollection(id: string): void {
  void router.push({ path: route.path, query: { ...route.query, collection: id } })
  window.scrollTo({ top: 0 })
}

provideChromeSearchHandlers({
  onSelect: openTitle,
  onSubmit: ({ title }) => openTitle(title),
})
provide(PROTOWIKI_ARTICLE_WIKI_HOST, host)
provide(PROTOWIKI_IN_ARTICLE_WIKI_LINK, {
  navigate: openTitle,
  resolveUrl: (title) => resolveWikiPrototypeUrl(route.path, title, { lang: lang.value }),
})

const articleRef = ref<HTMLElement | null>(null)

/** Minerva opens every section collapsed on mobile web. */
async function collapseSections(): Promise<void> {
  await nextTick()
  requestAnimationFrame(() => {
    articleRef.value
      ?.querySelectorAll<HTMLElement>(
        '.protowiki-mobile-h2:not(.protowiki-mobile-h2--collapsed):not(.protowiki-mobile-h2--static)',
      )
      .forEach((h2) => h2.click())
  })
}

let controller: AbortController | null = null
watch(
  [requestedTitle, host],
  async ([title, wikiHost]) => {
    controller?.abort()
    controller = new AbortController()
    const { signal } = controller
    loading.value = true
    error.value = null
    html.value = null
    displayTitle.value = title
    try {
      const body = await fetchArticleBody(title, wikiHost, { signal })
      if (signal.aborted) return
      html.value = body.html
      displayTitle.value = body.liveTitle || title
      collapseSections()
    } catch (err) {
      if (signal.aborted) return
      error.value = err instanceof Error ? err.message : String(err)
    } finally {
      if (!signal.aborted) loading.value = false
    }
  },
  { immediate: true },
)

function onEdit(): void {
  navigateToWikiPrototype(VISUAL_EDITOR_TEMPLATE_PATH, displayTitle.value, { lang: lang.value })
}
</script>

<template>
  <ControlPanel :title="displayTitle" @pick-title="openTitle" />

  <MobileWrapper>
    <ChromeWrapper class="minmin-chrome" skin="mobile" :last-edited-notice="!openCollection">
      <template #header>
        <MinimalMinervaHeader :theme="theme" :lang="lang" :dir="dir" />
      </template>

      <SavedCollection
        v-if="openCollection"
        :collection="openCollection"
        :lang="lang"
        :dir="dir"
        @open-article="openTitle"
      />

      <article
        v-else
        ref="articleRef"
        class="article minimal-article"
        data-skin="mobile"
        :data-theme="theme"
      >
        <MinimalArticleTitle
          :title="displayTitle"
          :lang="lang"
          :dir="dir"
          @edit="onEdit"
          @open-collection="showCollection"
        />

        <ImageCarousel
          v-if="chipSettings.imageCarousel"
          :title="displayTitle"
          :lang="lang"
          :dir="dir"
        />

        <CdxProgressBar v-if="loading" inline aria-label="Loading article" />
        <ArticleLoadErrorMessage v-if="error" :error="error" />

        <ArticleRenderer
          v-if="html !== null"
          :key="`${lang}:${displayTitle}`"
          class="minimal-article__body"
          :lang="lang"
          :dir="dir"
        >
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div v-html="html" />
        </ArticleRenderer>
      </article>
    </ChromeWrapper>
  </MobileWrapper>
</template>

<style scoped>
/* Figma: 32px from the search field to the title; 16px side gutters. */
.minimal-article {
  padding: var(--spacing-200, 32px) var(--spacing-100, 16px) var(--spacing-100, 16px);
  background-color: var(--background-color-base, #fff);
}

.minimal-article__body {
  margin-top: var(--spacing-100, 16px);
}

/* Edit lives in the title row — no per-section pencils. */
.minimal-article[data-skin='mobile'] :deep(.mw-parser-output .protowiki-mobile-h2__edit) {
  display: none;
}
</style>
