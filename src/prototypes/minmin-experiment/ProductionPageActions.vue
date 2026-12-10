<script setup lang="ts">
/**
 * Production Minerva's logged-out page-actions toolbar (en.m.wikipedia.org,
 * Dec 2026) for the Control arm: Language on the start side, then Download,
 * Save, Edit and Share — five 44px quiet icon buttons on a 48px row.
 *
 * Logged out, Save opens ReadingLists' "Save articles" bottom sheet asking the
 * reader to create an account or log in. Language opens the article's real
 * interlanguage list (same dialog the minmin arms use). Download is inert, as
 * in the stock ProtoWiki toolbar.
 */
import { computed, ref, watch } from 'vue'
import { CdxButton, CdxDialog, CdxIcon, CdxPopover } from '@wikimedia/codex'
import {
  cdxIconBookmarkOutline,
  cdxIconDownload,
  cdxIconEdit,
  cdxIconLanguage,
  cdxIconShare,
} from '@wikimedia/codex-icons'

import { wikiHostFromLang } from '@/config'

import { chipMessages } from './chipI18n'
import { fetchArticleTags, type ArticleLanguage } from './fetchArticleTags'

const props = defineProps<{
  title: string
  lang: string
  dir?: 'ltr' | 'rtl'
}>()

const emit = defineEmits<{ edit: [] }>()

const languages = ref<ArticleLanguage[]>([])
const languagesOpen = ref(false)
const saveOpen = ref(false)
const saveButtonRef = ref<InstanceType<typeof CdxButton> | null>(null)

let controller: AbortController | null = null
watch(
  () => [props.title, props.lang] as const,
  async ([title, lang]) => {
    controller?.abort()
    controller = new AbortController()
    languages.value = []
    saveOpen.value = false
    if (!title) return
    try {
      languages.value = (await fetchArticleTags(title, lang, controller.signal)).languages
    } catch {
      /* leave the list empty */
    }
  },
  { immediate: true },
)

const host = computed(() => wikiHostFromLang(props.lang))
const pageName = computed(() => props.title.replace(/ /g, '_'))
const messages = computed(() => chipMessages(props.lang))

function specialUrl(page: string, extra: Record<string, string> = {}): string {
  const url = new URL(`https://${host.value}/w/index.php`)
  url.searchParams.set('title', page)
  url.searchParams.set('returnto', pageName.value)
  for (const [key, value] of Object.entries(extra)) url.searchParams.set(key, value)
  return url.href
}

/** Production's CTA links, campaign params included. */
const createAccountUrl = computed(() =>
  specialUrl('Special:CreateAccount', {
    returntoquery: 'readingListsAccountCreationCta=1',
    type: 'signup',
    campaign: 'account-creation-reading-list-cta',
  }),
)
const logInUrl = computed(() => specialUrl('Special:UserLogin'))

/** ReadingLists' illustration, served from the wiki like production. */
const SAVE_ILLUSTRATION =
  'https://en.wikipedia.org/w/extensions/ReadingLists/resources/assets/cta-dialog-illustration.svg'

async function share(): Promise<void> {
  const url = `https://${host.value}/wiki/${encodeURIComponent(pageName.value)}`
  try {
    if (navigator.share) {
      await navigator.share({ title: props.title, url })
      return
    }
    await navigator.clipboard.writeText(url)
  } catch {
    /* share sheet dismissed */
  }
}
</script>

<template>
  <nav class="production-page-actions" aria-label="Page actions">
    <ul class="production-page-actions__list">
      <li class="production-page-actions__item production-page-actions__item--language">
        <CdxButton weight="quiet" size="large" aria-label="Language" @click="languagesOpen = true">
          <CdxIcon :icon="cdxIconLanguage" />
        </CdxButton>
      </li>
      <li class="production-page-actions__item">
        <CdxButton weight="quiet" size="large" aria-label="Download PDF">
          <CdxIcon :icon="cdxIconDownload" />
        </CdxButton>
      </li>
      <li class="production-page-actions__item">
        <CdxButton
          ref="saveButtonRef"
          weight="quiet"
          size="large"
          aria-label="Save"
          aria-haspopup="dialog"
          :aria-expanded="saveOpen"
          @click="saveOpen = !saveOpen"
        >
          <CdxIcon :icon="cdxIconBookmarkOutline" />
        </CdxButton>
      </li>
      <li class="production-page-actions__item">
        <CdxButton weight="quiet" size="large" aria-label="Edit" @click="emit('edit')">
          <CdxIcon :icon="cdxIconEdit" />
        </CdxButton>
      </li>
      <li class="production-page-actions__item">
        <CdxButton weight="quiet" size="large" aria-label="Share this page" @click="share">
          <CdxIcon :icon="cdxIconShare" />
        </CdxButton>
      </li>
    </ul>

    <CdxPopover
      v-model:open="saveOpen"
      class="production-save-cta"
      :anchor="saveButtonRef"
      title="Save articles"
      :use-close-button="true"
      use-bottom-sheet="always"
    >
      <p class="production-save-cta__text">Please log in or create an account to get started.</p>
      <div
        class="production-save-cta__illustration"
        :style="{ backgroundImage: `url(${SAVE_ILLUSTRATION})` }"
        aria-hidden="true"
      />
      <template #footer>
        <div class="production-save-cta__actions">
          <a
            class="cdx-button cdx-button--fake-button cdx-button--fake-button--enabled cdx-button--weight-primary cdx-button--action-progressive"
            :href="createAccountUrl"
            target="_blank"
            rel="noopener"
          >
            Create account
          </a>
          <a
            class="cdx-button cdx-button--fake-button cdx-button--fake-button--enabled"
            :href="logInUrl"
            target="_blank"
            rel="noopener"
          >
            Log in
          </a>
        </div>
      </template>
    </CdxPopover>

    <CdxDialog
      v-model:open="languagesOpen"
      :title="messages.languagesHeading"
      :lang="props.lang"
      :dir="props.dir"
      :use-close-button="true"
    >
      <ul class="production-page-actions__languages">
        <li v-for="link in languages" :key="link.lang">
          <a :href="link.url" target="_blank" rel="noopener" :lang="link.lang">
            {{ link.autonym }}
          </a>
          <span class="production-page-actions__language-title" :lang="link.lang">{{ link.title }}</span>
        </li>
      </ul>
    </CdxDialog>
  </nav>
</template>

<style>
/*
 * Bottom sheet: Codex pins it to the viewport; keep it inside the 412px phone
 * column on wide screens. Unscoped — CdxPopover's root is teleported.
 */
.cdx-popover--bottom-sheet.production-save-cta {
  box-sizing: border-box;
  width: 100%;
  max-width: 412px;
  margin-inline: auto;
}

/* Production: 16px / 22px call to action, 16px gap below. */
.production-save-cta__text {
  margin: 0 0 var(--spacing-100, 16px);
  font-size: var(--font-size-medium, 16px);
  line-height: 22px;
}

/* Production: 160px tall, centred, 24px above. */
.production-save-cta__illustration {
  height: 160px;
  margin-top: var(--spacing-150, 24px);
  background-position: center;
  background-repeat: no-repeat;
}

/* Production: full-width buttons stacked 12px apart. */
.production-save-cta__actions {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-75, 12px);
  width: 100%;
}

.production-save-cta__actions .cdx-button {
  max-width: none;
}
</style>

<style scoped>
/* Production: 48px row between a muted top rule and a subtle bottom rule. */
.production-page-actions {
  margin-top: -1px;
  border-top: 1px solid var(--border-color-muted, #dadde3);
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

/* Buttons overhang the 16px gutter by 12px each side, as in production. */
.production-page-actions__list {
  display: flex;
  margin: 0 -12px;
  padding: 0;
  list-style: none;
}

.production-page-actions__item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 48px;
  margin: 0;
  padding: 0;
}

.production-page-actions__item--language {
  flex: 1;
  justify-content: flex-start;
}

.production-page-actions__item :deep(.cdx-button) {
  color: var(--color-subtle, #54595d);
}

.production-page-actions__languages {
  margin: 0;
  padding: 0;
  list-style: none;
}

.production-page-actions__languages li {
  display: flex;
  flex-direction: column;
  padding: var(--spacing-50, 8px) 0;
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.production-page-actions__language-title {
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
}
</style>
