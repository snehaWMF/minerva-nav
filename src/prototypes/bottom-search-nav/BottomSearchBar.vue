<script lang="ts">
/** Viewport height the bar covers (field + gap below it) — keeps it out of "above the fold". */
export const BOTTOM_SEARCH_INSET = 64
</script>

<script setup lang="ts">
/**
 * Search as a floating bar pinned to the bottom of the viewport, with a
 * floating Edit button beside it. Both slide away while the reader scrolls
 * down and slide back up from the bottom edge as soon as they scroll up.
 * Tapping the field opens Minerva's full-screen search.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CdxButton, CdxIcon, CdxSearchInput } from '@wikimedia/codex'
import { cdxIconEdit, cdxIconLogoWikipedia } from '@wikimedia/codex-icons'

import MobileSearchOverlay from '@/components/search/MobileSearchOverlay.vue'
import type { Theme } from '@/theme'

import { chipMessages } from './chipI18n'

const props = withDefaults(
  defineProps<{ theme?: Theme; lang?: string; dir?: 'ltr' | 'rtl' }>(),
  { theme: undefined, lang: 'en', dir: 'ltr' },
)

const emit = defineEmits<{ edit: [] }>()

const messages = computed(() => chipMessages(props.lang))
const searchOpen = ref(false)
const visible = ref(true)

function openSearch(event?: Event): void {
  ;(event?.target as HTMLElement | undefined)?.blur?.()
  searchOpen.value = true
}

/** Ignore jitter smaller than this (px) before deciding the scroll direction. */
const SCROLL_THRESHOLD = 8
/** Always show the bar this close to the top of the page. */
const TOP_ZONE = 48

let lastY = 0
let ticking = false

function onScroll(): void {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    ticking = false
    const y = window.scrollY
    const delta = y - lastY
    if (y < TOP_ZONE) visible.value = true
    else if (delta > SCROLL_THRESHOLD) visible.value = false
    else if (delta < -SCROLL_THRESHOLD) visible.value = true
    else return // too small to count; keep measuring from the same point
    lastY = y
  })
}

onMounted(() => {
  lastY = window.scrollY
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <div
    class="bottom-search"
    :class="{ 'bottom-search--hidden': !visible && !searchOpen }"
    :lang="props.lang"
    :dir="props.dir"
    :data-theme="props.theme"
    @focusin="visible = true"
  >
    <div class="bottom-search__field" @click="openSearch">
      <!-- The Wikipedia W in place of the search icon. -->
      <CdxSearchInput
        model-value=""
        :start-icon="cdxIconLogoWikipedia"
        :placeholder="messages.searchOverlayPlaceholder"
        :aria-label="messages.searchOverlayPlaceholder"
        @focus="openSearch"
        @keydown.enter.prevent="openSearch"
      />
    </div>

    <!-- Floating action button: edit this page. Quiet + neutral, floating like the field. -->
    <CdxButton
      class="bottom-search__edit"
      action="default"
      weight="quiet"
      :aria-label="messages.edit"
      :title="messages.edit"
      @click="emit('edit')"
    >
      <CdxIcon :icon="cdxIconEdit" />
    </CdxButton>
  </div>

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
/*
 * Pinned to the viewport bottom, as wide as the phone column (MobileWrapper's
 * max width), floating 16px above the edge (plus the device's safe area).
 */
.bottom-search {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 5;
  box-sizing: border-box;
  max-width: var(--mobile-wrapper-max-width, 412px);
  margin-inline: auto;
  display: flex;
  align-items: center;
  gap: var(--spacing-50, 8px);
  padding: 0 var(--spacing-100, 16px) calc(var(--spacing-100, 16px) + env(safe-area-inset-bottom, 0px));
  pointer-events: none; /* only the field and the button take taps */
  /* One floating shadow for the field and the edit button. */
  --bottom-search-shadow: 0 4px 12px rgba(0, 0, 0, 0.14), 0 1px 3px rgba(0, 0, 0, 0.1);
  transition: transform 250ms cubic-bezier(0.2, 0, 0, 1);
}

.bottom-search--hidden {
  /* Fully below the viewport edge, including the 16px float gap and shadow. */
  transform: translateY(calc(100% + 8px));
}

@media (prefers-reduced-motion: reduce) {
  .bottom-search {
    transition: none;
  }
}

.bottom-search__field {
  flex: 1 1 auto;
  min-width: 0;
  pointer-events: auto;
  border-radius: var(--border-radius-base, 2px);
  box-shadow: var(--bottom-search-shadow);
}

.bottom-search__field :deep(.cdx-text-input__input) {
  min-height: 40px;
  border-color: var(--border-color-muted, #dadde3);
  border-radius: var(--border-radius-base, 2px);
  background-color: var(--background-color-base, #fff);
  padding-inline-start: 40px;
  cursor: text;
}

/* The W is the brand mark here, so it takes full text colour. */
.bottom-search__field :deep(.cdx-text-input__start-icon) {
  color: var(--color-base, #202122);
  left: 13px;
}

/*
 * Quiet neutral button, but floating: it gets the field's own surface (white,
 * muted border), shadow, 2px corners and height, so the two read as one bar.
 */
.bottom-search__edit.cdx-button {
  border: 1px solid var(--border-color-muted, #dadde3);
  background-color: var(--background-color-base, #fff);
  color: var(--color-base, #202122);
  flex-shrink: 0;
  width: 40px;
  min-width: 40px;
  height: 40px;
  min-height: 40px;
  padding: 0;
  pointer-events: auto;
  border-radius: var(--border-radius-base, 2px);
  box-shadow: var(--bottom-search-shadow);
}

.bottom-search__edit.cdx-button:hover {
  background-color: var(--background-color-interactive-subtle-hover, #eaecf0);
}

.bottom-search__edit.cdx-button:active {
  background-color: var(--background-color-interactive-subtle-active, #dadde3);
}

/* RTL wikis: Codex's RTL stylesheet isn't loaded, so mirror the icon by hand. */
.bottom-search[dir='rtl'] .bottom-search__field :deep(.cdx-text-input__start-icon) {
  right: 13px;
  left: auto;
}

.bottom-search[dir='rtl'] .bottom-search__field :deep(.cdx-text-input__input) {
  padding-right: 40px;
  padding-left: 12px;
}
</style>
