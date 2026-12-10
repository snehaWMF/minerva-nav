<script setup lang="ts">
/**
 * Logged-out user menu: the avatar in the header opens a small popover with
 * Sign in, Donate and Settings — the items that used to live in the main menu.
 */
import { ref } from 'vue'
import { CdxButton, CdxDialog, CdxField, CdxIcon, CdxPopover, CdxRadio } from '@wikimedia/codex'
import {
  cdxIconDownTriangle,
  cdxIconHeart,
  cdxIconSettings,
  cdxIconUserAvatar,
  cdxIconUserAvatarOutline,
} from '@wikimedia/codex-icons'

import { useConfig } from '@/composables/useConfig'
import { CONFIG_THEME_MENU_ITEMS } from '@/config'

const open = ref(false)
const settingsOpen = ref(false)
const triggerRef = ref<InstanceType<typeof CdxButton> | null>(null)

const { theme } = useConfig()

const DONATE_URL =
  'https://donate.wikimedia.org/?wmf_source=donate&wmf_medium=sidebar&wmf_campaign=en.wikipedia.org&uselang=en'
const SIGN_IN_URL = 'https://en.wikipedia.org/wiki/Special:UserLogin'

function openSettings(): void {
  open.value = false
  settingsOpen.value = true
}
</script>

<template>
  <CdxButton
    ref="triggerRef"
    class="minimal-user-menu__trigger"
    weight="quiet"
    aria-label="Account and settings"
    aria-haspopup="menu"
    :aria-expanded="open"
    @click="open = !open"
  >
    <!-- Same outline avatar + caret as the logged-in menu. -->
    <CdxIcon :icon="cdxIconUserAvatarOutline" />
    <!-- Production Minerva's small expand caret beside the avatar. -->
    <CdxIcon class="minimal-user-menu__caret" :icon="cdxIconDownTriangle" size="x-small" />
  </CdxButton>

  <CdxPopover
    v-model:open="open"
    class="minimal-user-menu__popover"
    :anchor="triggerRef"
    placement="bottom-end"
    :render-in-place="true"
  >
    <ul class="minimal-user-menu__list" role="menu">
      <li role="none">
        <a class="minimal-user-menu__item" role="menuitem" :href="SIGN_IN_URL" target="_blank" rel="noopener">
          <CdxIcon :icon="cdxIconUserAvatar" />
          <span>Sign in</span>
        </a>
      </li>
      <li role="none">
        <a class="minimal-user-menu__item" role="menuitem" :href="DONATE_URL" target="_blank" rel="noopener">
          <CdxIcon :icon="cdxIconHeart" />
          <span>Donate</span>
        </a>
      </li>
      <li role="none">
        <button type="button" class="minimal-user-menu__item" role="menuitem" @click="openSettings">
          <CdxIcon :icon="cdxIconSettings" />
          <span>Settings</span>
        </button>
      </li>
    </ul>
  </CdxPopover>

  <CdxDialog
    v-model:open="settingsOpen"
    title="Settings"
    :use-close-button="true"
    class="minimal-user-menu__settings"
  >
    <CdxField :is-fieldset="true">
      <template #label>Color</template>
      <CdxRadio
        v-for="item in CONFIG_THEME_MENU_ITEMS"
        :key="item.value"
        v-model="theme"
        name="minmin-loggedout-theme"
        :input-value="item.value"
      >
        {{ item.label }}
      </CdxRadio>
    </CdxField>
  </CdxDialog>
</template>

<style>
/*
 * Figma: compact popover hugging its three rows (no padding around the menu).
 * Unscoped — CdxPopover's root doesn't carry this component's scope attribute.
 */
.cdx-popover.minimal-user-menu__popover {
  min-width: 0;
  width: auto;
  padding: 0;
}
</style>

<style scoped>
/* Avatar + caret sit tight together, like production's account button. */
.minimal-user-menu__trigger.cdx-button {
  gap: 2px;
  padding-inline: var(--spacing-25, 4px);
}

.minimal-user-menu__caret {
  color: var(--color-subtle, #54595d);
  /* Matches the logged-in caret: the triangle sits low in its box. */
  transform: translateY(-0.5px);
}

.minimal-user-menu__list {
  margin: 0;
  padding: 1px;
  list-style: none;
}

/* Matches Codex MenuItem: 8px block, 12px start, 20px end, 8px icon gap. */
.minimal-user-menu__item {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: var(--spacing-50, 8px);
  width: 100%;
  padding: var(--spacing-50, 8px) var(--spacing-125, 20px) var(--spacing-50, 8px)
    var(--spacing-75, 12px);
  border: 0;
  background: var(--background-color-interactive-transparent, transparent);
  color: var(--color-base, #202122);
  font-family: var(--font-family-base);
  font-size: var(--font-size-medium, 14px);
  line-height: var(--line-height-small, 20px);
  text-align: start;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}

.minimal-user-menu__item:visited {
  color: var(--color-base, #202122);
}

.minimal-user-menu__item:hover {
  background-color: var(--background-color-interactive-subtle-hover, #eaecf0);
  color: var(--color-base, #202122);
  text-decoration: none;
}

.minimal-user-menu__item :deep(.cdx-icon) {
  color: var(--color-base, #202122);
}
</style>
