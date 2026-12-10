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
import ArticleWrapper from '@/components/article/ArticleWrapper.vue'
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

import { DEFAULT_ARM, isArm, type Arm } from './arms'
import ControlPanel from './ControlPanel.vue'
import MinimalArticleTitle from './MinimalArticleTitle.vue'
import MinimalMinervaHeader from './MinimalMinervaHeader.vue'
import ProductionPageActions from './ProductionPageActions.vue'
import ProductionUserMenu from './ProductionUserMenu.vue'
import { langDir, randomTopArticle, randomTopArticleIn } from './randomTopArticle'

const route = useRoute()
const router = useRouter()
const theme = useTheme()

/**
 * Experiment arm from `?arm=` (control | v1 | v2). Switching keeps `?title=` /
 * `?lang=`, so the same article renders in each arm. A fresh load with no
 * `?title=` still rolls a random article; switching arms then reuses that pick.
 */
const arm = computed<Arm>(() => (isArm(route.query.arm) ? route.query.arm : DEFAULT_ARM))

function setArm(next: Arm): void {
  const query: Record<string, string> = { ...(route.query as Record<string, string>), arm: next }
  // Pin the random pick so the arm switch doesn't re-roll the article.
  if (!titleFromQuery.value) {
    query.title = displayTitle.value
    query.lang = lang.value
  }
  router.replace({ path: route.path, query })
}

/**
 * Every arm is the logged-out reader experience. The chrome reads that from the
 * global ProtoWiki user setting, so switch it to logged out while this
 * prototype is open and put the facilitator's setting back on the way out.
 */
const { user } = useConfig()
const previousUser = user.value
user.value = 'logged-out'
onBeforeUnmount(() => {
  user.value = previousUser
})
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
  // Route query (incl. `?arm=`) carries over.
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

// Each arm mounts its own ArticleRenderer, so re-collapse after a switch.
watch(arm, () => {
  if (html.value !== null) collapseSections()
})

function onEdit(): void {
  navigateToWikiPrototype(VISUAL_EDITOR_TEMPLATE_PATH, displayTitle.value, { lang: lang.value })
}
</script>

<template>
  <ControlPanel
    :lang="lang"
    :title="displayTitle"
    :arm="arm"
    @pick="pickArticle"
    @update:arm="setArm"
  />

  <MobileWrapper>
    <!-- Control: production Minerva, logged out — stock ProtoWiki chrome + article header. -->
    <ChromeWrapper
      v-if="arm === 'control'"
      class="minmin-chrome"
      skin="mobile"
      :last-edited-notice="true"
    >
      <template #user-menu>
        <ProductionUserMenu :title="displayTitle" :lang="lang" />
      </template>

      <div ref="articleRef" class="control-article">
        <ArticleWrapper
          :title="displayTitle"
          :lang="lang"
          :dir="dir"
          skin="mobile"
          :theme="theme"
          saved-pages-route=""
          @edit-click="onEdit"
        >
          <!-- Stock toolbar is hidden below; this is production's logged-out one. -->
          <ProductionPageActions :title="displayTitle" :lang="lang" :dir="dir" @edit="onEdit" />

          <CdxProgressBar v-if="loading" inline aria-label="Loading article" />
          <ArticleLoadErrorMessage v-if="error" :error="error" />

          <ArticleRenderer
            v-if="html !== null"
            :key="`control:${lang}:${displayTitle}`"
            :lang="lang"
            :dir="dir"
          >
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div v-html="html" />
          </ArticleRenderer>
        </ArticleWrapper>
      </div>
    </ChromeWrapper>

    <!--
      Treatment A (minmin v1) keeps the production Minerva header; Treatment B
      (minmin v2) swaps in the minimal header with the search field. Both use
      the minimal title row — v1 with the languages + discussions chips only.
    -->
    <ChromeWrapper v-else class="minmin-chrome" skin="mobile" :last-edited-notice="true">
      <template v-if="arm === 'v2'" #header>
        <MinimalMinervaHeader :theme="theme" :lang="lang" :dir="dir" />
      </template>
      <template v-else #user-menu>
        <ProductionUserMenu :title="displayTitle" :lang="lang" />
      </template>

      <article
        ref="articleRef"
        class="article minimal-article"
        :class="{ 'minimal-article--v1': arm === 'v1' }"
        data-skin="mobile"
        :data-theme="theme"
      >
        <MinimalArticleTitle
          :title="displayTitle"
          :lang="lang"
          :dir="dir"
          :chips="arm"
          @edit="onEdit"
        />

        <CdxProgressBar v-if="loading" inline aria-label="Loading article" />
        <ArticleLoadErrorMessage v-if="error" :error="error" />

        <ArticleRenderer
          v-if="html !== null"
          :key="`${arm}:${lang}:${displayTitle}`"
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
/*
 * Logged-out production Minerva has no notifications bell; ProtoWiki's stock
 * Minerva header always draws one. Hide it here (control + v1 headers).
 */
.minmin-chrome :deep(.minerva-chrome-header__right [aria-label='Notifications']) {
  display: none;
}

/* Control: ProductionPageActions replaces the stock logged-out toolbar. */
.control-article :deep(.article-header__icon-toolbar) {
  display: none;
}

/* Figma: 32px from the search field to the title; 16px side gutters. */
.minimal-article {
  padding: var(--spacing-200, 32px) var(--spacing-100, 16px) var(--spacing-100, 16px);
  background-color: var(--background-color-base, #fff);
}

/* v1 Figma (1332:2911): title sits 20px under the 55px Minerva header bar. */
.minimal-article--v1 {
  padding-top: var(--spacing-125, 20px);
}

.minimal-article__body {
  margin-top: var(--spacing-100, 16px);
}

/* Edit lives in the title row now — no per-section pencils (Figma section headers). */
.minimal-article[data-skin='mobile'] :deep(.mw-parser-output .protowiki-mobile-h2__edit) {
  display: none;
}
</style>
