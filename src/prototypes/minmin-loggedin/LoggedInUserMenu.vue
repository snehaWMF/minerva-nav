<script setup lang="ts">
/**
 * Logged-in user menu (production Minerva's account menu): username, then
 * Talk, Sandbox, Saved, Dashboard, Watchlist, Contributions and Log out.
 * Self-identified readers get only Saved, Watchlist and Log out (no notifications).
 * Links open the wiki being read; Log out switches the prototype to logged out.
 */
import { computed, ref } from 'vue'
import { CdxButton, CdxIcon, CdxPopover } from '@wikimedia/codex'
import {
  cdxIconBookmarkList,
  cdxIconDownTriangle,
  cdxIconHome,
  cdxIconLogOut,
  cdxIconSandbox,
  cdxIconUserAvatar,
  cdxIconUserAvatarOutline,
  cdxIconUserContributions,
  cdxIconUserTalk,
  cdxIconViewCompact,
  cdxIconWatchlist,
} from '@wikimedia/codex-icons'

import { wikiHostFromLang } from '@/config'

import { chipSettings } from './settings'

const props = withDefaults(defineProps<{ username?: string; lang?: string }>(), {
  username: 'Readerperson',
  lang: 'en',
})

const open = ref(false)
const triggerRef = ref<InstanceType<typeof CdxButton> | null>(null)

const wiki = computed(() => `https://${wikiHostFromLang(props.lang)}/wiki/`)
const userSlug = computed(() => encodeURIComponent(props.username.replace(/ /g, '_')))

/** Editing tools: hidden from self-identified readers for now. */
const EDITOR_ONLY = new Set(['Talk', 'Sandbox', 'Dashboard', 'Contributions'])

const links = computed(() =>
  [
    { label: 'Talk', icon: cdxIconUserTalk, href: `${wiki.value}User_talk:${userSlug.value}` },
    { label: 'Sandbox', icon: cdxIconSandbox, href: `${wiki.value}User:${userSlug.value}/sandbox` },
    { label: 'Saved', icon: cdxIconBookmarkList, href: `${wiki.value}Special:ReadingLists` },
    { label: 'Dashboard', icon: cdxIconViewCompact, href: `${wiki.value}Special:Homepage` },
    { label: 'Watchlist', icon: cdxIconWatchlist, href: `${wiki.value}Special:Watchlist` },
    {
      label: 'Contributions',
      icon: cdxIconUserContributions,
      href: `${wiki.value}Special:Contributions/${userSlug.value}`,
    },
  ].filter((link) => chipSettings.audience === 'editor' || !EDITOR_ONLY.has(link.label)),
)

function logOut(): void {
  open.value = false
  chipSettings.loggedIn = false
}
</script>

<template>
  <CdxButton
    ref="triggerRef"
    class="loggedin-user-menu__trigger"
    weight="quiet"
    :aria-label="`${props.username}: account menu`"
    aria-haspopup="menu"
    :aria-expanded="open"
    @click="open = !open"
  >
    <CdxIcon :icon="cdxIconUserAvatarOutline" />
    <CdxIcon class="loggedin-user-menu__caret" :icon="cdxIconDownTriangle" size="x-small" />
  </CdxButton>

  <CdxPopover
    v-model:open="open"
    class="loggedin-user-menu__popover"
    :anchor="triggerRef"
    placement="bottom-end"
    :render-in-place="true"
  >
    <ul class="loggedin-user-menu__list" role="menu">
      <li role="none">
        <a
          class="loggedin-user-menu__item loggedin-user-menu__item--user"
          role="menuitem"
          :href="`${wiki}User:${userSlug}`"
          target="_blank"
          rel="noopener"
        >
          <!-- Home icon here unless the header already surfaces a home link. -->
          <CdxIcon :icon="chipSettings.homeButton ? cdxIconUserAvatar : cdxIconHome" />
          <span>{{ props.username }}</span>
        </a>
      </li>
      <li v-for="link in links" :key="link.label" role="none">
        <a class="loggedin-user-menu__item" role="menuitem" :href="link.href" target="_blank" rel="noopener">
          <CdxIcon :icon="link.icon" />
          <span>{{ link.label }}</span>
        </a>
      </li>
      <li role="none">
        <button type="button" class="loggedin-user-menu__item" role="menuitem" @click="logOut">
          <CdxIcon :icon="cdxIconLogOut" />
          <span>Log out</span>
        </button>
      </li>
    </ul>
  </CdxPopover>
</template>

<style>
/* Unscoped — CdxPopover's root doesn't carry this component's scope attribute. */
.cdx-popover.loggedin-user-menu__popover {
  min-width: 0;
  width: auto;
  padding: 0;
}
</style>

<style scoped>
.loggedin-user-menu__trigger.cdx-button {
  gap: 2px;
  padding-inline: var(--spacing-25, 4px);
}

.loggedin-user-menu__caret {
  color: var(--color-subtle, #54595d);
  /* The triangle sits low in its box: centre it on the avatar. */
  transform: translateY(-0.5px);
}

.loggedin-user-menu__list {
  margin: 0;
  padding: 1px;
  list-style: none;
}

/* Matches Codex MenuItem: 8px block, 12px start, 20px end, 8px icon gap. */
.loggedin-user-menu__item {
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

.loggedin-user-menu__item:visited {
  color: var(--color-base, #202122);
}

.loggedin-user-menu__item--user {
  font-weight: var(--font-weight-bold, 700);
}

.loggedin-user-menu__item:hover {
  background-color: var(--background-color-interactive-subtle-hover, #eaecf0);
  color: var(--color-base, #202122);
  text-decoration: none;
}

.loggedin-user-menu__item :deep(.cdx-icon) {
  color: var(--color-base, #202122);
}
</style>
