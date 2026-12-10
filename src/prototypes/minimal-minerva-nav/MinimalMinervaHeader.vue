<script setup lang="ts">
/**
 * Minimal Minerva header for logged-out readers (Figma "min min rev 3"):
 * no main-menu drawer — centred wordmark, account menu on the right, and an
 * always-visible search field underneath. Tapping the field opens Minerva's
 * full-screen search overlay.
 */
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { CdxSearchInput } from '@wikimedia/codex'

import MobileSearchOverlay from '@/components/search/MobileSearchOverlay.vue'
import { useWordmarkMainPageLink } from '@/composables/useWordmarkMainPageLink'
import type { Theme } from '@/theme'

import { chipMessages } from './chipI18n'
import MinimalUserMenu from './MinimalUserMenu.vue'
import wordmarkSrc from './wordmark-25.png'

const props = withDefaults(
  defineProps<{
    theme?: Theme
    /** Wiki being read — search runs against it and its placeholder is in its language. */
    lang?: string
    dir?: 'ltr' | 'rtl'
  }>(),
  { theme: undefined, lang: 'en', dir: 'ltr' },
)

const messages = computed(() => chipMessages(props.lang))

const mainPageLink = useWordmarkMainPageLink()
const searchOpen = ref(false)

function openSearch(event?: Event): void {
  // The inline field is a launcher; the overlay owns typing and suggestions.
  ;(event?.target as HTMLElement | undefined)?.blur?.()
  searchOpen.value = true
}
</script>

<template>
  <header class="minimal-header" data-skin="mobile" :data-theme="props.theme">
    <div class="minimal-header__bar">
      <!-- Invisible spacer the width of the account button (avatar + caret) keeps the wordmark centred. -->
      <span class="minimal-header__spacer" aria-hidden="true" />

      <RouterLink class="minimal-header__brand" :to="mainPageLink" aria-label="Visit the main page">
        <img class="minimal-header__wordmark" :src="wordmarkSrc" alt="Wikipedia" />
      </RouterLink>

      <div class="minimal-header__account">
        <MinimalUserMenu />
      </div>
    </div>

    <div class="minimal-header__search" :lang="props.lang" :dir="props.dir" @click="openSearch">
      <CdxSearchInput
        model-value=""
        :placeholder="messages.searchPlaceholder"
        aria-label="Search Wikipedia"
        @focus="openSearch"
        @keydown.enter.prevent="openSearch"
      />
    </div>
  </header>

  <MobileSearchOverlay
    v-if="searchOpen"
    :theme="props.theme"
    :lang="props.lang"
    :dir="props.dir"
    :placeholder="messages.searchOverlayPlaceholder"
    @close="searchOpen = false"
  />
</template>

<style scoped>
.minimal-header {
  padding: var(--spacing-150, 24px) var(--spacing-100, 16px) 0;
  background-color: var(--background-color-base, #fff);
}

/* Figma: 32px controls, 12px gap before the search field. */
.minimal-header__bar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding-bottom: var(--spacing-75, 12px);
}

.minimal-header__spacer {
  flex: 0 0 48px;
  height: 32px;
}

.minimal-header__brand {
  display: flex;
  align-items: center;
  height: 32px;
  text-decoration: none;
}

.minimal-header__wordmark {
  display: block;
  width: auto;
  height: 20px;
}

/* The wordmark is black type on transparent — flip it for dark mode, keep the blue piece. */
.minimal-header[data-theme='dark'] .minimal-header__wordmark {
  filter: invert(1) hue-rotate(180deg);
}

.minimal-header__account {
  position: relative;
  display: flex;
  flex: 0 0 48px;
  justify-content: flex-end;
}

.minimal-header__account :deep(.cdx-button) {
  color: var(--color-subtle, #54595d);
}

/*
 * RTL wikis: ProtoWiki loads Codex's LTR stylesheet only, so mirror the search
 * icon and its padding by hand (Codex's RTL build would do this).
 */
.minimal-header__search[dir='rtl'] :deep(.cdx-text-input__start-icon) {
  right: 9px;
  left: auto;
}

.minimal-header__search[dir='rtl'] :deep(.cdx-text-input__input) {
  padding-right: 36px;
  padding-left: 8px;
}

/* Figma: white field, muted border, 4px radius (Codex default border is darker). */
.minimal-header__search :deep(.cdx-text-input__input) {
  border-color: var(--border-color-muted, #dadde3);
  border-radius: 4px;
  background-color: var(--background-color-base, #fff);
  cursor: text;
}
</style>
