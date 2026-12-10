<script setup lang="ts">
/**
 * Production Minerva's logged-out user menu (en.m.wikipedia.org, Dec 2026):
 * outlined avatar + expand chevron in the header; tapping drops a 200px list
 * with "Create account" and "Log in". Used by the Control and minmin v1 arms in
 * the stock Minerva header's `#user-menu` slot.
 *
 * A plain <button> rather than CdxButton: the stock header squares every
 * `.cdx-button` on its right to 40px, and production's trigger is 60px wide.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CdxIcon } from '@wikimedia/codex'
import {
  cdxIconExpand,
  cdxIconLogIn,
  cdxIconUserAvatar,
  cdxIconUserAvatarOutline,
} from '@wikimedia/codex-icons'

import { wikiHostFromLang } from '@/config'

const props = defineProps<{
  /** Article being read — production's links return to it after sign-in. */
  title: string
  /** Wiki being read. */
  lang: string
}>()

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)

function specialUrl(page: string): string {
  const url = new URL(`https://${wikiHostFromLang(props.lang)}/w/index.php`)
  url.searchParams.set('title', page)
  url.searchParams.set('returnto', props.title)
  return url.href
}

const createAccountUrl = computed(() => specialUrl('Special:CreateAccount'))
const logInUrl = computed(() => specialUrl('Special:UserLogin'))

function onDocumentPointer(event: Event): void {
  if (open.value && !rootRef.value?.contains(event.target as Node)) open.value = false
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointer)
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointer)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="rootRef" class="production-user-menu">
    <button
      type="button"
      class="production-user-menu__toggle"
      aria-label="User menu"
      aria-haspopup="true"
      :aria-expanded="open"
      @click="open = !open"
    >
      <CdxIcon :icon="cdxIconUserAvatarOutline" />
      <CdxIcon class="production-user-menu__chevron" :icon="cdxIconExpand" size="small" />
    </button>

    <ul v-if="open" class="production-user-menu__list">
      <li>
        <a class="production-user-menu__item" :href="createAccountUrl" target="_blank" rel="noopener">
          <CdxIcon :icon="cdxIconUserAvatar" />
          <span class="production-user-menu__label">Create account</span>
        </a>
      </li>
      <li>
        <a class="production-user-menu__item" :href="logInUrl" target="_blank" rel="noopener">
          <CdxIcon :icon="cdxIconLogIn" />
          <span class="production-user-menu__label">Log in</span>
        </a>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.production-user-menu {
  position: relative;
}

/* Production: 60 × 44 quiet toggle, 11px inline padding, 20px avatar + 16px chevron. */
.production-user-menu__toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 60px;
  height: 44px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: var(--border-radius-base, 2px);
  background: var(--background-color-interactive-transparent, transparent);
  color: var(--color-subtle, #54595d);
  cursor: pointer;
}

.production-user-menu__toggle:hover {
  background-color: var(--background-color-interactive-subtle-hover, #eaecf0);
}

.production-user-menu__toggle:focus-visible {
  border-color: var(--border-color-progressive--focus, #36c);
  outline: none;
  box-shadow: inset 0 0 0 1px var(--box-shadow-color-progressive--focus, #36c);
}

.production-user-menu__chevron {
  width: 16px;
  min-width: 16px;
  height: 16px;
  min-height: 16px;
}

/* Production dropdown: 200px, 44px below the toggle's top, 2px radius, two-layer shadow. */
.production-user-menu__list {
  position: absolute;
  top: 44px;
  right: 0;
  z-index: 2;
  box-sizing: border-box;
  width: 200px;
  margin: 0;
  padding: 0;
  list-style: none;
  border-radius: var(--border-radius-base, 2px);
  background-color: var(--background-color-base, #fff);
  box-shadow:
    0 5px 17px 0 rgba(0, 0, 0, 0.24),
    0 0 1px 0 #a2a9b1;
}

/* Reset ProtoWiki's global list-item spacing so rows stack at 44px like production. */
.production-user-menu__list > li {
  margin: 0;
  padding: 0;
}

[dir='rtl'] .production-user-menu__list {
  right: auto;
  left: 0;
}

/* Rows: 44px tall, 12px / 14px padding, 6px icon gap, 20px subtle icon. */
.production-user-menu__item {
  display: flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 44px;
  padding: 12px 14px;
  color: var(--color-subtle, #54595d);
  text-decoration: none;
}

.production-user-menu__item:hover {
  background-color: var(--background-color-interactive-subtle-hover, #eaecf0);
  text-decoration: none;
}

.production-user-menu__item :deep(.cdx-icon) {
  color: var(--color-subtle, #54595d);
}

/* Production label: bold 14px / 1.4, subtle colour. */
.production-user-menu__label {
  color: var(--color-subtle, #54595d);
  font-family: var(--font-family-base);
  font-size: var(--font-size-small, 14px);
  font-weight: var(--font-weight-bold, 700);
  line-height: 1.4;
}
</style>
