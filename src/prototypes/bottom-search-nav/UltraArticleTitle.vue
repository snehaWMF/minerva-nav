<script setup lang="ts">
/**
 * Ultra-minimal title row (Figma "min min rev 6" / "rev 7"): the title and a
 * caret. Tapping either reveals the chips — the page tags plus everything
 * that used to live in the header menus (listen, donate, sign in, settings).
 */
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { CdxButton, CdxDialog, CdxField, CdxIcon, CdxRadio } from '@wikimedia/codex'
import {
  cdxIconDownTriangle,
  cdxIconHeart,
  cdxIconLanguage,
  cdxIconPause,
  cdxIconSettings,
  cdxIconShare,
  cdxIconSpeechBubbles,
  cdxIconStar,
  cdxIconUpTriangle,
  cdxIconUserAvatar,
  cdxIconVolumeUp,
} from '@wikimedia/codex-icons'

import { useConfig } from '@/composables/useConfig'
import { CONFIG_THEME_MENU_ITEMS, wikiHostFromLang } from '@/config'

import { chipMessages, formatChipMessage } from './chipI18n'
import { fetchArticleTags, type ArticleTagData } from './fetchArticleTags'
import { estimateListenSeconds } from './leadTransform'

const props = defineProps<{
  title: string
  lang: string
  dir?: 'ltr' | 'rtl'
  /** Lead text for Listen (read aloud with the browser's speech synthesis). */
  listenText?: string
  /** Mock counts — no public signal for these. */
  shareCount?: number
  donationCount?: number
}>()

const expanded = ref(false)
const chipsId = `ultra-chips-${useId()}`
const tags = ref<ArticleTagData | null>(null)
const languagesOpen = ref(false)
const settingsOpen = ref(false)
const shareNote = ref('')
const speaking = ref(false)
const { theme } = useConfig()
/** Declared before the immediate watcher below, which calls stopSpeaking(). */
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

let controller: AbortController | null = null
watch(
  () => [props.title, props.lang] as const,
  async ([title, lang]) => {
    controller?.abort()
    controller = new AbortController()
    tags.value = null
    expanded.value = false
    stopSpeaking()
    if (!title) return
    try {
      tags.value = await fetchArticleTags(title, lang, controller.signal)
    } catch {
      /* chips are decoration — leave them off on failure */
    }
  },
  { immediate: true },
)

const messages = computed(() => chipMessages(props.lang))
const host = computed(() => wikiHostFromLang(props.lang))
const wikiBase = computed(() => `https://${host.value}/wiki/`)
const pagePath = computed(() => encodeURIComponent(props.title.replace(/ /g, '_')))
const talkUrl = computed(() => `${wikiBase.value}Talk:${pagePath.value}`)
const signInUrl = computed(() => `${wikiBase.value}Special:UserLogin`)
const donateUrl = computed(
  () =>
    `https://donate.wikimedia.org/?wmf_source=donate&wmf_medium=sidebar&wmf_campaign=${host.value}&uselang=${props.lang}`,
)
const qualityLabel = computed(() =>
  tags.value?.quality === 'featured' ? messages.value.featuredArticle : messages.value.goodArticle,
)
const qualityUrl = computed(() =>
  tags.value?.quality === 'featured'
    ? `${wikiBase.value}Wikipedia:Featured_articles`
    : `${wikiBase.value}Wikipedia:Good_articles`,
)

function label(message: string, n: number): string {
  return formatChipMessage(message, n, props.lang)
}

/** m:ss in the wiki's digits, like the Figma "11:11". */
const listenDuration = computed(() => {
  const seconds = estimateListenSeconds(props.listenText ?? '', props.lang)
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  const fmt = (n: number, pad = false) => {
    try {
      return n.toLocaleString(props.lang, { minimumIntegerDigits: pad ? 2 : 1 })
    } catch {
      return String(n).padStart(pad ? 2 : 1, '0')
    }
  }
  return `${fmt(m)}:${fmt(s, true)}`
})

function stopSpeaking(): void {
  if (canSpeak) window.speechSynthesis.cancel()
  speaking.value = false
}

function toggleListen(): void {
  if (!canSpeak || !props.listenText) return
  if (speaking.value) {
    stopSpeaking()
    return
  }
  const utterance = new SpeechSynthesisUtterance(props.listenText)
  utterance.lang = props.lang
  utterance.onend = () => (speaking.value = false)
  utterance.onerror = () => (speaking.value = false)
  window.speechSynthesis.speak(utterance)
  speaking.value = true
}

onBeforeUnmount(stopSpeaking)

async function share(): Promise<void> {
  const url = `${wikiBase.value}${pagePath.value}`
  try {
    if (navigator.share) {
      await navigator.share({ title: props.title, url })
      return
    }
    await navigator.clipboard.writeText(url)
    shareNote.value = messages.value.copied
    setTimeout(() => (shareNote.value = ''), 2000)
  } catch {
    /* user dismissed the share sheet */
  }
}

const CHIP_LINK =
  'cdx-button cdx-button--fake-button cdx-button--fake-button--enabled cdx-button--size-small cdx-button--action-progressive cdx-button--weight-quiet ultra-title__chip'
</script>

<template>
  <div class="ultra-title" :lang="props.lang" :dir="props.dir">
    <div class="ultra-title__row">
      <h1 class="ultra-title__heading" @click="expanded = !expanded">{{ props.title }}</h1>
      <CdxButton
        class="ultra-title__toggle"
        :class="{ 'ultra-title__toggle--expanded': expanded }"
        weight="quiet"
        :aria-expanded="expanded"
        :aria-controls="chipsId"
        aria-label="Page tools"
        @click="expanded = !expanded"
      >
        <CdxIcon :icon="expanded ? cdxIconUpTriangle : cdxIconDownTriangle" />
      </CdxButton>
    </div>

    <div v-show="expanded" :id="chipsId" class="ultra-title__chips">
      <template v-if="tags">
        <CdxButton
          v-if="tags.languages.length"
          class="ultra-title__chip"
          size="small"
          action="progressive"
          weight="quiet"
          @click="languagesOpen = true"
        >
          <CdxIcon :icon="cdxIconLanguage" />
          {{ label(messages.languages, tags.languages.length) }}
        </CdxButton>

        <a v-if="tags.discussions" :class="CHIP_LINK" :href="talkUrl" target="_blank" rel="noopener">
          <CdxIcon :icon="cdxIconSpeechBubbles" />
          {{ label(messages.discussions, tags.discussions) }}
        </a>

        <a v-if="tags.quality" :class="CHIP_LINK" :href="qualityUrl" target="_blank" rel="noopener">
          <CdxIcon :icon="cdxIconStar" />
          {{ qualityLabel }}
        </a>
      </template>

      <CdxButton class="ultra-title__chip" size="small" action="progressive" weight="quiet" @click="share">
        <CdxIcon :icon="cdxIconShare" />
        {{ shareNote || label(messages.shares, props.shareCount ?? 25) }}
      </CdxButton>

      <CdxButton
        v-if="canSpeak && props.listenText"
        class="ultra-title__chip"
        size="small"
        action="progressive"
        weight="quiet"
        :aria-pressed="speaking"
        @click="toggleListen"
      >
        <CdxIcon :icon="speaking ? cdxIconPause : cdxIconVolumeUp" />
        <span dir="ltr">{{ listenDuration }}</span>
      </CdxButton>

      <a :class="CHIP_LINK" :href="donateUrl" target="_blank" rel="noopener" :aria-label="messages.donate">
        <CdxIcon :icon="cdxIconHeart" />
        {{ label(messages.donations, props.donationCount ?? 250) }}
      </a>

      <a :class="CHIP_LINK" :href="signInUrl" target="_blank" rel="noopener">
        <CdxIcon :icon="cdxIconUserAvatar" />
        {{ messages.signIn }}
      </a>

      <CdxButton
        class="ultra-title__chip"
        size="small"
        action="progressive"
        weight="quiet"
        @click="settingsOpen = true"
      >
        <CdxIcon :icon="cdxIconSettings" />
        {{ messages.settings }}
      </CdxButton>
    </div>

    <CdxDialog
      v-model:open="languagesOpen"
      :title="messages.languagesHeading"
      :use-close-button="true"
      :lang="props.lang"
      :dir="props.dir"
    >
      <ul class="ultra-title__languages">
        <li v-for="link in tags?.languages ?? []" :key="link.lang">
          <a :href="link.url" target="_blank" rel="noopener" :lang="link.lang">{{ link.autonym }}</a>
          <span class="ultra-title__language-title" :lang="link.lang">{{ link.title }}</span>
        </li>
      </ul>
    </CdxDialog>

    <CdxDialog
      v-model:open="settingsOpen"
      :title="messages.settings"
      :use-close-button="true"
      :lang="props.lang"
      :dir="props.dir"
    >
      <CdxField :is-fieldset="true">
        <template #label>Color</template>
        <CdxRadio
          v-for="item in CONFIG_THEME_MENU_ITEMS"
          :key="item.value"
          v-model="theme"
          name="ultra-minimal-theme"
          :input-value="item.value"
        >
          {{ item.label }}
        </CdxRadio>
      </CdxField>
    </CdxDialog>
  </div>
</template>

<style scoped>
.ultra-title {
  padding-bottom: var(--spacing-50, 8px);
}

.ultra-title__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-50, 8px);
  padding-bottom: var(--spacing-50, 8px);
}

/* Figma: Minerva h1 — serif 27.2px / 36px, emphasized colour. Tappable. */
.ultra-title__heading {
  margin: 0;
  padding: 0;
  border: 0;
  font-family: var(--font-family-serif, 'Linux Libertine', 'Georgia', 'Times', serif);
  font-size: 1.7rem;
  font-weight: var(--font-weight-normal, 400);
  line-height: 36px;
  color: var(--color-emphasized, #101418);
  word-break: break-word;
  cursor: pointer;
  flex: 1 1 auto;
  min-width: 0;
}

.ultra-title__toggle.cdx-button {
  flex-shrink: 0;
  color: var(--color-base, #202122);
}

/* Figma rev 7: open state uses Codex's active quiet-button fill. */
.ultra-title__toggle--expanded.cdx-button {
  background-color: var(--background-color-progressive-subtle, #f1f4fd);
}

.ultra-title__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-50, 8px);
}

/* Figma chip: small quiet progressive button, subtle fill, muted border, 4px radius. */
.ultra-title__chip.cdx-button {
  gap: var(--spacing-25, 4px);
  min-height: 24px;
  padding: 1px var(--spacing-25, 6px);
  border: 1px solid var(--border-color-muted, #dadde3);
  border-radius: 4px;
  background-color: var(--background-color-interactive-subtle, #f8f9fa);
  font-size: var(--font-size-x-small, 12px);
  font-weight: var(--font-weight-normal, 400);
  line-height: var(--line-height-small, 20px);
  text-decoration: none;
}

.ultra-title__chip :deep(.cdx-icon),
.ultra-title__chip :deep(.cdx-icon svg) {
  min-width: 14px;
  min-height: 14px;
  width: 14px;
  height: 14px;
}

.ultra-title__languages {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ultra-title__languages li {
  display: flex;
  flex-direction: column;
  padding: var(--spacing-50, 8px) 0;
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.ultra-title__language-title {
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
}
</style>
