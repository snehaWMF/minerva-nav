<script setup lang="ts">
/**
 * Minimal Minerva header with a search field underneath that opens Minerva's
 * full-screen search overlay.
 *   Logged in: wordmark on the left; home, notifications and the account menu
 *   on the right, as outline icons.
 *   Logged out: wordmark centred, account menu on the right (no home).
 *
 * Scroll behaviour: the header scrolls away with the page. Scrolling back up
 * slides in a compact fixed bar (logged in: search joins the right-hand icons;
 * logged out: search on the left). Back at the very top the bar goes and the
 * full search field shows.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { CdxButton, CdxIcon, CdxSearchInput } from '@wikimedia/codex'
import { cdxIconBellOutline, cdxIconHome, cdxIconSearch } from '@wikimedia/codex-icons'

import MobileSearchOverlay from '@/components/search/MobileSearchOverlay.vue'
import { useWordmarkMainPageLink } from '@/composables/useWordmarkMainPageLink'
import { wikiHostFromLang } from '@/config'
import type { Theme } from '@/theme'

import { chipMessages } from './chipI18n'
import LoggedInUserMenu from './LoggedInUserMenu.vue'
import LoggedOutUserMenu from './LoggedOutUserMenu.vue'
import NotificationBadge from './NotificationBadge.vue'
import { chipSettings, UNREAD_NOTIFICATIONS } from './settings'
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

/** Logged in: the bell opens the wiki's notifications page. */
const notificationsUrl = computed(
  () => `https://${wikiHostFromLang(props.lang)}/wiki/Special:Notifications`,
)

const mainPageLink = useWordmarkMainPageLink()
const searchOpen = ref(false)

function openSearch(event?: Event): void {
  // The inline field is a launcher; the overlay owns typing and suggestions.
  ;(event?.target as HTMLElement | undefined)?.blur?.()
  searchOpen.value = true
}

const headerRef = ref<HTMLElement | null>(null)
/** Compact bar is showing. */
const barVisible = ref(false)
/** At the very top — the bar leaves without sliding so the field takes its place. */
const atTop = ref(true)

/** Ignore tiny scroll jitter. */
const SCROLL_THRESHOLD = 4
let lastY = 0

function onScroll(): void {
  const y = window.scrollY
  const delta = y - lastY
  const headerHeight = headerRef.value?.offsetHeight ?? 0
  atTop.value = y <= 1
  if (atTop.value) {
    barVisible.value = false
  } else if (delta < -SCROLL_THRESHOLD && y > headerHeight) {
    barVisible.value = true
  } else if (delta > SCROLL_THRESHOLD) {
    barVisible.value = false
  }
  if (Math.abs(delta) > SCROLL_THRESHOLD || atTop.value) lastY = y
}

onMounted(() => {
  lastY = window.scrollY
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <!-- Compact bar: slides down on scroll-up, gone at the very top. -->
  <div
    class="minimal-header__sticky"
    :class="{
      'minimal-header__sticky--visible': barVisible,
      'minimal-header__sticky--instant': atTop,
    }"
    data-skin="mobile"
    :data-theme="props.theme"
    :aria-hidden="!barVisible"
    :inert="!barVisible || undefined"
  >
    <!-- "Only search on scroll up": the bar is just the search field. -->
    <div
      v-if="chipSettings.searchOnlyOnScroll"
      class="minimal-header__search"
      :lang="props.lang"
      :dir="props.dir"
      @click="openSearch"
    >
      <CdxSearchInput
        model-value=""
        :placeholder="messages.searchPlaceholder"
        aria-label="Search Wikipedia"
        @focus="openSearch"
        @keydown.enter.prevent="openSearch"
      />
    </div>

    <div v-else class="minimal-header__bar minimal-header__bar--compact">
      <!-- Wordmark on the left in both account states; search sits with the account icons. -->
      <RouterLink class="minimal-header__brand" :to="mainPageLink" aria-label="Visit the main page">
        <img class="minimal-header__wordmark" :src="wordmarkSrc" alt="Wikipedia" />
      </RouterLink>

      <div class="minimal-header__account">
        <CdxButton weight="quiet" aria-label="Search Wikipedia" @click="openSearch">
          <CdxIcon :icon="cdxIconSearch" />
        </CdxButton>
        <template v-if="chipSettings.loggedIn">
          <!-- Illustrative only: no destination yet. -->
          <CdxButton v-if="chipSettings.homeButton" weight="quiet" aria-label="Home">
            <CdxIcon :icon="cdxIconHome" />
          </CdxButton>
          <!-- Self-identified readers have no notifications. -->
          <a
            v-if="chipSettings.audience === 'editor'"
            class="cdx-button cdx-button--fake-button cdx-button--fake-button--enabled cdx-button--weight-quiet cdx-button--icon-only minimal-header__notifications"
            :href="notificationsUrl"
            target="_blank"
            rel="noopener"
            :aria-label="
              chipSettings.notifications
                ? `Notifications, ${UNREAD_NOTIFICATIONS} unread`
                : 'Notifications'
            "
          >
            <CdxIcon class="minimal-header__bell" :icon="cdxIconBellOutline" />
            <NotificationBadge v-if="chipSettings.notifications" :count="UNREAD_NOTIFICATIONS" />
          </a>
          <!-- Own box, so the menu Codex draws beside the button can't push the icons. -->
          <span class="minimal-header__menu"><LoggedInUserMenu :lang="props.lang" /></span>
        </template>
        <span v-else class="minimal-header__menu"><LoggedOutUserMenu /></span>
      </div>
    </div>
  </div>

  <header ref="headerRef" class="minimal-header" data-skin="mobile" :data-theme="props.theme">
    <div class="minimal-header__bar">
      <RouterLink class="minimal-header__brand" :to="mainPageLink" aria-label="Visit the main page">
        <img class="minimal-header__wordmark" :src="wordmarkSrc" alt="Wikipedia" />
      </RouterLink>

      <div class="minimal-header__account">
        <template v-if="chipSettings.loggedIn">
          <!-- Illustrative only: no destination yet. -->
          <CdxButton v-if="chipSettings.homeButton" weight="quiet" aria-label="Home">
            <CdxIcon :icon="cdxIconHome" />
          </CdxButton>
          <!-- Self-identified readers have no notifications. -->
          <a
            v-if="chipSettings.audience === 'editor'"
            class="cdx-button cdx-button--fake-button cdx-button--fake-button--enabled cdx-button--weight-quiet cdx-button--icon-only minimal-header__notifications"
            :href="notificationsUrl"
            target="_blank"
            rel="noopener"
            :aria-label="
              chipSettings.notifications
                ? `Notifications, ${UNREAD_NOTIFICATIONS} unread`
                : 'Notifications'
            "
          >
            <CdxIcon class="minimal-header__bell" :icon="cdxIconBellOutline" />
            <NotificationBadge v-if="chipSettings.notifications" :count="UNREAD_NOTIFICATIONS" />
          </a>
          <!-- Own box, so the menu Codex draws beside the button can't push the icons. -->
          <span class="minimal-header__menu"><LoggedInUserMenu :lang="props.lang" /></span>
        </template>
        <span v-else class="minimal-header__menu"><LoggedOutUserMenu /></span>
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

/* Fixed over the phone column (MobileWrapper's 412px), hidden above the viewport. */
.minimal-header__sticky {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: 50;
  box-sizing: border-box;
  max-width: 412px;
  margin-inline: auto;
  padding: var(--spacing-50, 8px) var(--spacing-100, 16px);
  background-color: var(--background-color-base, #fff);
  transform: translateY(-100%);
  visibility: hidden;
  transition:
    transform 200ms ease,
    visibility 0s linear 200ms;
}

.minimal-header__sticky--visible {
  transform: translateY(0);
  visibility: visible;
  transition:
    transform 200ms ease,
    visibility 0s;
}

/* At the very top: swap straight to the full header, no slide. */
.minimal-header__sticky--instant {
  transition: none;
}

.minimal-header__bar--compact {
  align-items: center;
  padding-bottom: 0;
}

.minimal-header__sticky[data-theme='dark'] .minimal-header__wordmark {
  filter: invert(1) hue-rotate(180deg);
}

.minimal-header__brand {
  display: flex;
  flex-shrink: 0;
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
  flex: 1 1 0;
  align-items: center;
  justify-content: flex-end;
  gap: var(--spacing-12, 2px);
}

/* Holds a user menu and its popover, so opening it adds nothing to the icon row. */
.minimal-header__menu {
  position: relative;
  display: flex;
  align-items: center;
}

.minimal-header__account :deep(.cdx-button) {
  color: var(--color-subtle, #54595d);
}

/*
 * Optical alignment. The bell's body ends at y=16 of 20 with only a small
 * clapper below, so it reads high beside the home and avatar icons: drop it 1px.
 */
.minimal-header__notifications {
  position: relative;
  /* Codex buttons clip their content; the badge pokes out of the corner. */
  overflow: visible;
}

.minimal-header__bell {
  transform: translateY(1px);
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
