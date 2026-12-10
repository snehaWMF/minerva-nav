<script setup lang="ts">
/**
 * Ultra-minimal header (Figma "min min rev 6"): the Wikipedia "W" as a quiet
 * icon button (to the Main Page) beside a search field. Tapping the field
 * opens Minerva's full-screen search overlay for the wiki being read.
 */
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { CdxIcon, CdxTextInput } from '@wikimedia/codex'
import { cdxIconLogoWikipedia } from '@wikimedia/codex-icons'

import MobileSearchOverlay from '@/components/search/MobileSearchOverlay.vue'
import { useWordmarkMainPageLink } from '@/composables/useWordmarkMainPageLink'
import type { Theme } from '@/theme'

import { chipMessages } from './chipI18n'

const props = withDefaults(
  defineProps<{ theme?: Theme; lang?: string; dir?: 'ltr' | 'rtl' }>(),
  { theme: undefined, lang: 'en', dir: 'ltr' },
)

const messages = computed(() => chipMessages(props.lang))
const mainPageLink = useWordmarkMainPageLink()

/** Codex quiet icon-only button, as a link (it navigates). */
const W_BUTTON_CLASSES =
  'cdx-button cdx-button--fake-button cdx-button--fake-button--enabled cdx-button--action-default cdx-button--weight-quiet cdx-button--size-large cdx-button--icon-only'
const searchOpen = ref(false)

function openSearch(event?: Event): void {
  ;(event?.target as HTMLElement | undefined)?.blur?.()
  searchOpen.value = true
}
</script>

<template>
  <header class="ultra-header" data-skin="mobile" :data-theme="props.theme">
    <div class="ultra-header__bar" :lang="props.lang" :dir="props.dir">
      <RouterLink
        :class="['ultra-header__home', W_BUTTON_CLASSES]"
        :to="mainPageLink"
        :aria-label="messages.mainPage"
        :title="messages.mainPage"
      >
        <CdxIcon :icon="cdxIconLogoWikipedia" />
      </RouterLink>

      <div class="ultra-header__search" @click="openSearch">
        <!-- A plain search-type field: no magnifier icon, the W carries the brand. -->
        <CdxTextInput
          model-value=""
          input-type="search"
          :placeholder="messages.searchOverlayPlaceholder"
          :aria-label="messages.searchOverlayPlaceholder"
          @focus="openSearch"
          @keydown.enter.prevent="openSearch"
        />
      </div>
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
/* Figma rev 6: 25px above the field, 16px sides, no bar or border. */
.ultra-header {
  padding: var(--spacing-150, 24px) var(--spacing-100, 16px) 0;
  background-color: var(--background-color-base, #fff);
}

.ultra-header__search :deep(.cdx-text-input__input) {
  border-color: var(--border-color-muted, #dadde3);
  border-radius: 4px;
  background-color: var(--background-color-base, #fff);
  cursor: text;
}

/* W button + search field on one row; the field takes the rest of the width. */
.ultra-header__bar {
  display: flex;
  align-items: center;
  gap: var(--spacing-50, 8px);
}

.ultra-header__search {
  flex: 1 1 auto;
  min-width: 0;
}

/* Quiet and subtle: low-emphasis icon colour, no fill until hover. */
.ultra-header__home.cdx-button {
  flex-shrink: 0;
  color: var(--color-subtle, #54595d);
  text-decoration: none;
}

.ultra-header__home.cdx-button:hover {
  color: var(--color-base, #202122);
  text-decoration: none;
}

/*
 * Large button; the W is 10px taller than Codex's 20px medium icon. The icon
 * is square, so width follows height and the aspect ratio holds.
 */
.ultra-header__home.cdx-button :deep(.cdx-icon) {
  width: 30px;
  height: 30px;
  min-width: 30px;
  min-height: 30px;
}

.ultra-header__home.cdx-button :deep(.cdx-icon svg) {
  width: 30px;
  height: 30px;
  /*
   * Optical centring: the W's ink sits ~0.75px below the middle of its square
   * icon box at this size, so lift it to line up with the search field's centre.
   */
  transform: translateY(-0.75px);
}
</style>
