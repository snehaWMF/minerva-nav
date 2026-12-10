<script setup lang="ts">
definePage({
  meta: {
    // title + description: left for the author to write.
    category: 'prototype',
    platform: 'web',
  },
})

/**
 * Fork of minimal-minerva-nav: ultra-minimal header (search only), a title
 * that opens every page and account action as chips, a lead trimmed to keep
 * the sections above the fold, and the infobox reduced to its image plus a
 * collapsed "Quick facts" section. A control panel beside the phone frame
 * picks the language.
 */
import { computed, nextTick, provide, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { CdxProgressBar } from '@wikimedia/codex'
import { cdxIconDownTriangle } from '@wikimedia/codex-icons'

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
import { wikiHostFromLang } from '@/config'

import { chipMessages } from './chipI18n'
import ControlPanel from './ControlPanel.vue'
import { transformLead } from './leadTransform'
import { langDir, randomTopArticle, randomTopArticleIn } from './randomTopArticle'
import UltraArticleTitle from './UltraArticleTitle.vue'
import UltraHeader from './UltraHeader.vue'

const route = useRoute()
const theme = useTheme()
const { titleFromQuery } = useWikiPageTitleQuery()
const { navigateToWikiPrototype, resolveWikiPrototypeUrl } = useWikiPrototypeNavigation()

/** Fresh loads (no `?title=`) read a random top-100 article from any of the 20 wikis. */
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
const messages = computed(() => chipMessages(lang.value))

const html = ref<string | null>(null)
const displayTitle = ref(requestedTitle.value)
const loading = ref(false)
const error = ref<string | null>(null)
const listenText = ref('')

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
 * Section headings use Codex's small down triangle (as a CSS mask, so it
 * survives ArticleRenderer re-drawing the chevron on every toggle). CSS rotates
 * it to point at the heading while collapsed.
 */
const H2_TRIANGLE = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">${cdxIconDownTriangle}</svg>`,
)}")`

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/** Lead paragraphs as plain text (no reference markers) for Listen. */
function leadText(root: HTMLElement): string {
  const lead = root.querySelector("section[data-mw-section-id='0']")
  if (!lead) return ''
  return Array.from(lead.querySelectorAll<HTMLElement>(':scope > p:not(.ultra-lead-truncated)'))
    .map((p) => {
      const clone = p.cloneNode(true) as HTMLElement
      clone.querySelectorAll('sup, style, .mw-ref').forEach((el) => el.remove())
      return clone.textContent?.trim() ?? ''
    })
    .filter(Boolean)
    .join('\n\n')
}

/**
 * After render: collapse every section (Minerva's mobile default), then
 * restructure and trim the lead so the section headings land above the fold.
 */
async function enhanceArticle(): Promise<void> {
  await nextTick()
  await nextFrame()
  const root = articleRef.value
  if (!root) return
  root
    .querySelectorAll<HTMLElement>(
      '.protowiki-mobile-h2:not(.protowiki-mobile-h2--collapsed):not(.protowiki-mobile-h2--static)',
    )
    .forEach((h2) => h2.click())
  await nextFrame()
  transformLead(root, {
    quickFactsLabel: messages.value.quickFacts,
    readMoreLabel: messages.value.readMore,
  })
  listenText.value = leadText(root)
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
    listenText.value = ''
    displayTitle.value = title
    try {
      const body = await fetchArticleBody(title, wikiHost, { signal })
      if (signal.aborted) return
      html.value = body.html
      displayTitle.value = body.liveTitle || title
      void enhanceArticle()
    } catch (err) {
      if (signal.aborted) return
      error.value = err instanceof Error ? err.message : String(err)
    } finally {
      if (!signal.aborted) loading.value = false
    }
  },
  { immediate: true },
)
</script>

<template>
  <ControlPanel :lang="lang" :title="displayTitle" @pick="pickArticle" />

  <MobileWrapper>
    <ChromeWrapper skin="mobile" :last-edited-notice="true">
      <template #header>
        <UltraHeader :theme="theme" :lang="lang" :dir="dir" />
      </template>

      <article
        ref="articleRef"
        class="article ultra-article"
        data-skin="mobile"
        :data-theme="theme"
        :style="{ '--ultra-h2-triangle': H2_TRIANGLE }"
      >
        <UltraArticleTitle
          :title="displayTitle"
          :lang="lang"
          :dir="dir"
          :listen-text="listenText"
        />

        <CdxProgressBar v-if="loading" inline aria-label="Loading article" />
        <ArticleLoadErrorMessage v-if="error" :error="error" />

        <ArticleRenderer
          v-if="html !== null"
          :key="`${lang}:${displayTitle}`"
          class="ultra-article__body"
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
/* Figma rev 6: 23px from the search field to the title; 16px side gutters. */
.ultra-article {
  padding: 23px var(--spacing-100, 16px) var(--spacing-100, 16px);
  background-color: var(--background-color-base, #fff);
}

.ultra-article__body {
  margin-top: 5px;
}

/* No per-section pencils (Figma section headers). */
.ultra-article[data-skin='mobile'] :deep(.mw-parser-output .protowiki-mobile-h2__edit) {
  display: none;
}

/* No rule under collapsed section headings — the list reads as one block. */
.ultra-article[data-skin='mobile'] :deep(.mw-parser-output .protowiki-mobile-h2--collapsed) {
  border-bottom: 0;
}

/*
 * Small triangle instead of the chevron: points at the heading text while
 * collapsed (right, or left on RTL wikis), down when expanded.
 */
.ultra-article[data-skin='mobile'] :deep(.mw-parser-output .protowiki-mobile-h2__chevron svg) {
  display: none;
}

.ultra-article[data-skin='mobile'] :deep(.mw-parser-output .protowiki-mobile-h2__chevron::before) {
  content: '';
  display: block;
  width: 16px;
  height: 16px;
  background-color: currentColor;
  -webkit-mask: var(--ultra-h2-triangle) center / contain no-repeat;
  mask: var(--ultra-h2-triangle) center / contain no-repeat;
  transition: transform 0.15s ease;
}

.ultra-article[data-skin='mobile']
  :deep(.mw-parser-output .protowiki-mobile-h2--collapsed .protowiki-mobile-h2__chevron::before) {
  transform: rotate(-90deg);
}

.ultra-article[data-skin='mobile']
  :deep(
    [dir='rtl'] .mw-parser-output .protowiki-mobile-h2--collapsed .protowiki-mobile-h2__chevron::before
  ) {
  transform: rotate(90deg);
}

/* Lead trimming (leadTransform.ts). */
.ultra-article :deep(.ultra-lead-hidden) {
  display: none !important;
}

.ultra-article :deep(.ultra-read-more) {
  display: inline;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-progressive, #36c);
  font: inherit;
  font-weight: var(--font-weight-bold, 700);
  cursor: pointer;
}

.ultra-article :deep(.ultra-read-more:hover) {
  text-decoration: underline;
}

/* Quick facts: the rest of the infobox, full width once opened. */
.ultra-article :deep(.ultra-quick-facts__body [class*='infobox']) {
  float: none;
  width: 100% !important;
  max-width: 100%;
  margin: 0 0 var(--spacing-100, 16px);
}
</style>
