<script setup lang="ts">
definePage({
  meta: {
    // title + description: left for the author to write.
    category: 'prototype',
    platform: 'web',
  },
})

import { computed, nextTick, provide, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { CdxProgressBar } from '@wikimedia/codex'

import ArticleLoadErrorMessage from '@/components/article/ArticleLoadErrorMessage.vue'
import ArticleRenderer from '@/components/article/ArticleRenderer.vue'
import { fetchArticleBody } from '@/components/article/shared/fetchArticleBody'
import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
import MobileWrapper from '@/components/MobileWrapper.vue'
import { provideChromeSearchHandlers } from '@/composables/useChromeSearch'
import {
  PROTOWIKI_ARTICLE_WIKI_HOST,
  PROTOWIKI_IN_ARTICLE_WIKI_LINK,
} from '@/composables/useInArticleWikiLinks'
import { useTheme } from '@/composables/useTheme'
import { useWikiPageTitleQuery } from '@/composables/useWikiPageTitleQuery'
import { useWikiPrototypeNavigation } from '@/composables/useWikiPrototypeNavigation'
import { VISUAL_EDITOR_TEMPLATE_PATH } from '@/composables/webTemplatePaths'
import { wikiHostFromLang } from '@/config'

import ControlPanel from './ControlPanel.vue'
import MinimalArticleTitle from './MinimalArticleTitle.vue'
import MinimalMinervaHeader from './MinimalMinervaHeader.vue'
import { langDir, randomTopArticle, randomTopArticleIn } from './randomTopArticle'

const route = useRoute()
const theme = useTheme()
const { titleFromQuery } = useWikiPageTitleQuery()
const { navigateToWikiPrototype, resolveWikiPrototypeUrl } = useWikiPrototypeNavigation()

/**
 * Every fresh load (no `?title=`) reads a random pick from the 100 most-viewed
 * articles on the 20 largest Wikipedias. The pick isn't written to the URL, so
 * a reload rolls again; search and in-article links do write `?title=&lang=`.
 */
const randomPick = randomTopArticle()

const langFromQuery = computed(() => {
  const value = route.query.lang
  return typeof value === 'string' && /^[a-z-]+$/.test(value) ? value : undefined
})

const lang = computed(() =>
  titleFromQuery.value ? (langFromQuery.value ?? 'en') : randomPick.lang,
)
const dir = computed(() => langDir(lang.value))
const host = computed(() => wikiHostFromLang(lang.value))
const requestedTitle = computed(() => titleFromQuery.value?.trim() || randomPick.title)

const html = ref<string | null>(null)
const displayTitle = ref(requestedTitle.value)
const loading = ref(false)
const error = ref<string | null>(null)

function go(title: string, targetLang: string): void {
  navigateToWikiPrototype(route.path, title, { lang: targetLang })
  window.scrollTo({ top: 0 })
}

/** Open a title on the wiki currently being read. */
function openTitle(title: string | null | undefined): void {
  const trimmed = title?.trim()
  if (trimmed) go(trimmed, lang.value)
}

/** Control panel: random top-100 article in `pickLang`, or in any wiki when null. */
function pickArticle(pickLang: string | null): void {
  const pick = pickLang
    ? randomTopArticleIn(pickLang, displayTitle.value)
    : randomTopArticle()
  if (pick) go(pick.title, pick.lang)
}

// Header search and in-article links stay inside this prototype.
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

/**
 * Minerva opens every section collapsed on mobile web (Figma shows History /
 * Performance closed). ArticleRenderer builds the accordions after it renders,
 * so wait a frame, then close any that are open via their own toggle.
 */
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
  <ControlPanel :lang="lang" :title="displayTitle" @pick="pickArticle" />

  <MobileWrapper>
    <ChromeWrapper skin="mobile" :last-edited-notice="true">
      <template #header>
        <MinimalMinervaHeader :theme="theme" :lang="lang" :dir="dir" />
      </template>

      <article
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

/* Edit lives in the title row now — no per-section pencils (Figma section headers). */
.minimal-article[data-skin='mobile'] :deep(.mw-parser-output .protowiki-mobile-h2__edit) {
  display: none;
}
</style>
