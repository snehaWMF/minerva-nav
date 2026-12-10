<script setup lang="ts">
/**
 * Article title row for the minimal header: title with Save + Edit on the right,
 * then a wrap of chips in place of the Minerva tab strip and page-actions
 * toolbar: languages, discussions, quality, collection, shares and "⋯".
 * Logged out (`settings.ts`) drops the collection chip and "⋯".
 */
import { computed, nextTick, ref, watch } from 'vue'
import { CdxButton, CdxDialog, CdxIcon, CdxMenuButton, CdxPopover } from '@wikimedia/codex'
import {
  cdxIconBookmark,
  cdxIconBookmarkList,
  cdxIconBookmarkOutline,
  cdxIconEdit,
  cdxIconEllipsis,
  cdxIconHistory,
  cdxIconLanguage,
  cdxIconShare,
  cdxIconSpeechBubbles,
  cdxIconStar,
} from '@wikimedia/codex-icons'

import { wikiHostFromLang } from '@/config'

import { chipMessages, formatChipMessage } from './chipI18n'
import { collectionsFor, FALLBACK_COLLECTION } from './collections'
import { fetchArticleTags, type ArticleTagData } from './fetchArticleTags'
import { moreOptions } from './moreOptions'
import { chipSettings } from './settings'

const props = defineProps<{
  title: string
  /** Wiki language being read (e.g. `fr` → fr.wikipedia.org). */
  lang: string
  dir?: 'ltr' | 'rtl'
}>()

const emit = defineEmits<{ edit: []; 'open-collection': [id: string] }>()

const tags = ref<ArticleTagData | null>(null)
/**
 * Collections this article is in (setting on). An article in none of the mock
 * lists falls back to "Reading list" so the chip always shows when it's on.
 */
const inCollections = computed(() => {
  if (!chipSettings.loggedIn || !chipSettings.saved) return []
  const found = collectionsFor(props.title, props.lang)
  return found.length ? found : [FALLBACK_COLLECTION]
})
const saved = computed(() => inCollections.value.length > 0)
const moreSelection = ref<string | null>(null)

/** Mock watch state — toggles the menu's Watch / Unwatch item. */
const watched = ref(false)

const moreItems = computed(() =>
  moreOptions({
    host: host.value,
    title: props.title,
    watched: watched.value,
    lastRevId: tags.value?.lastRevId ?? null,
    wikidataId: tags.value?.wikidataId ?? null,
    // Self-identified readers: revisions sit in "⋯" rather than as a chip.
    revisions:
      chipSettings.audience === 'reader' && revisionsLabel.value
        ? { label: revisionsLabel.value, href: historyUrl.value }
        : null,
  }),
)

/**
 * Codex keeps the "⋯" menu inside the browser window, not the 412px phone
 * column, so on open slide it sideways to stay within the title block.
 */
const moreRef = ref<HTMLElement | null>(null)
const moreShift = ref(0)

function placeMore(): void {
  let tries = 0
  const measure = (): void => {
    const btn = moreRef.value?.querySelector('button')?.getBoundingClientRect()
    const menu = moreRef.value?.querySelector<HTMLElement>('.cdx-menu')
    const column = rootRef.value?.getBoundingClientRect()
    if (!btn || !menu || !column) return
    const width = menu.offsetWidth
    // The menu renders a frame or two after the click; wait until it has a size.
    if (!width) {
      if (tries++ < 10) requestAnimationFrame(measure)
      return
    }
    // Where the menu would sit with no shift, then the shift that lands it inside.
    const base = menu.getBoundingClientRect().left - moreShift.value
    const left = Math.max(column.left, Math.min(btn.left, column.right - width))
    moreShift.value = left - base
  }
  nextTick(() => requestAnimationFrame(measure))
  // Codex positions the menu asynchronously; check again once it has settled.
  setTimeout(measure, 100)
}

function onMoreSelect(value: string | null): void {
  if (value === 'watch') watched.value = !watched.value
  else if (value === 'edit') emit('edit')
  else if (value?.startsWith('http')) window.open(value, '_blank', 'noopener')
  moreSelection.value = null
}

/** Logged in: "1,220 revisions", or "30,000+ revisions" when the API caps the count. */
const revisionsLabel = computed(() => {
  const r = tags.value?.revisions
  if (!r) return ''
  const n = r.count.toLocaleString(props.lang)
  if (r.capped) return `${n}+ revisions`
  return r.count === 1 ? `${n} revision` : `${n} revisions`
})
const historyUrl = computed(
  () => `https://${host.value}/w/index.php?title=${encodeURIComponent(props.title.replace(/ /g, '_'))}&action=history`,
)
const languagesOpen = ref(false)
const qualityOpen = ref(false)
const qualityChipRef = ref<InstanceType<typeof CdxButton> | null>(null)
const rootRef = ref<HTMLElement | null>(null)
const qualityPlacement = ref<'bottom-start' | 'bottom-end' | 'bottom'>('bottom-start')
const shareNote = ref('')
/** Mock share count — there's no public signal for this. */
const SHARE_COUNT = 2

let controller: AbortController | null = null
watch(
  () => [props.title, props.lang] as const,
  async ([title, lang]) => {
    controller?.abort()
    controller = new AbortController()
    tags.value = null
    qualityOpen.value = false
    if (!title) return
    try {
      tags.value = await fetchArticleTags(title, lang, controller.signal)
    } catch {
      /* chips are decoration — leave them off on failure */
    }
  },
  { immediate: true },
)

const host = computed(() => wikiHostFromLang(props.lang))
const wikiBase = computed(() => `https://${host.value}/wiki/`)
const talkUrl = computed(() => `${wikiBase.value}Talk:${encodeURIComponent(props.title.replace(/ /g, '_'))}`)
/** Chip labels in the language of the wiki being read. */
const messages = computed(() => chipMessages(props.lang))
const qualityLabel = computed(() =>
  tags.value?.quality === 'featured'
    ? messages.value.featuredArticle
    : messages.value.goodArticle,
)
/** Placeholder copy for the quality popover — real content TBD. */
const QUALITY_POPOVER_TEXT =
  'Placeholder: a short explanation of what this rating means and how editors decide it goes here.'
const QUALITY_POPOVER_CTA = { label: 'Learn more', actionType: 'progressive' as const }
/** Matches the popover's CSS max-width below. */
const QUALITY_POPOVER_WIDTH = 320

/**
 * Codex's popover only keeps itself inside the viewport, not the phone
 * column, so pick the side with room: open rightward from the chip, else
 * leftward, else centred.
 */
function toggleQuality(): void {
  const chip = (qualityChipRef.value?.$el as HTMLElement | undefined)?.getBoundingClientRect()
  const column = rootRef.value?.getBoundingClientRect()
  if (chip && column) {
    const rtl = props.dir === 'rtl'
    const roomAfter = rtl ? chip.right - column.left : column.right - chip.left
    const roomBefore = rtl ? column.right - chip.left : chip.right - column.left
    qualityPlacement.value =
      roomAfter >= QUALITY_POPOVER_WIDTH
        ? 'bottom-start'
        : roomBefore >= QUALITY_POPOVER_WIDTH
          ? 'bottom-end'
          : 'bottom'
  }
  qualityOpen.value = !qualityOpen.value
}

function label(message: string, n: number): string {
  return formatChipMessage(message, n, props.lang)
}

async function share(): Promise<void> {
  const url = `${wikiBase.value}${encodeURIComponent(props.title.replace(/ /g, '_'))}`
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
</script>

<template>
  <!-- lang + dir here flip the whole block for RTL wikis: title to the right,
       Save / Edit to the left, chips flowing from the right. -->
  <div ref="rootRef" class="minimal-title" :lang="props.lang" :dir="props.dir">
    <div class="minimal-title__row">
      <h1 class="minimal-title__heading">
        {{ props.title }}
      </h1>
      <div class="minimal-title__actions">
        <CdxButton weight="quiet" :aria-label="saved ? 'Saved' : 'Save'">
          <CdxIcon :icon="saved ? cdxIconBookmark : cdxIconBookmarkOutline" />
        </CdxButton>
        <CdxButton weight="quiet" aria-label="Edit page" @click="emit('edit')">
          <CdxIcon :icon="cdxIconEdit" />
        </CdxButton>
      </div>
    </div>

    <div v-if="tags" class="minimal-title__tags">
      <CdxButton
        v-if="tags.languages.length"
        class="minimal-title__tag"
        size="small"
        action="progressive"
        weight="quiet"
        @click="languagesOpen = true"
      >
        <CdxIcon :icon="cdxIconLanguage" />
        {{ label(messages.languages, tags.languages.length) }}
      </CdxButton>

      <a
        v-if="tags.discussions"
        class="cdx-button cdx-button--fake-button cdx-button--fake-button--enabled cdx-button--size-small cdx-button--action-progressive cdx-button--weight-quiet minimal-title__tag"
        :href="talkUrl"
        target="_blank"
        rel="noopener"
      >
        <CdxIcon :icon="cdxIconSpeechBubbles" />
        {{ label(messages.discussions, tags.discussions) }}
      </a>

      <!-- Logged in: edit history. -->
      <a
        v-if="chipSettings.loggedIn && chipSettings.audience === 'editor' && tags.revisions"
        class="cdx-button cdx-button--fake-button cdx-button--fake-button--enabled cdx-button--size-small cdx-button--action-progressive cdx-button--weight-quiet minimal-title__tag"
        :href="historyUrl"
        target="_blank"
        rel="noopener"
      >
        <CdxIcon :icon="cdxIconHistory" />
        {{ revisionsLabel }}
      </a>

      <CdxButton
        ref="qualityChipRef"
        class="minimal-title__tag"
        size="small"
        action="progressive"
        weight="quiet"
        aria-haspopup="dialog"
        :aria-expanded="qualityOpen"
        @click="toggleQuality"
      >
        <CdxIcon :icon="cdxIconStar" />
        {{ qualityLabel }}
      </CdxButton>

      <!-- Logged in: which of the reader's collections this article is in. -->
      <CdxButton
        v-for="c in inCollections"
        :key="c.id"
        class="minimal-title__tag"
        size="small"
        action="progressive"
        weight="quiet"
        :aria-label="`In collection ${c.name}`"
        @click="emit('open-collection', c.id)"
      >
        <CdxIcon :icon="cdxIconBookmarkList" />
        {{ c.name }}
      </CdxButton>

      <CdxButton
        class="minimal-title__tag"
        size="small"
        action="progressive"
        weight="quiet"
        @click="share"
      >
        <CdxIcon :icon="cdxIconShare" />
        {{ shareNote || label(messages.shares, SHARE_COUNT) }}
      </CdxButton>

      <span
        v-if="chipSettings.loggedIn"
        ref="moreRef"
        class="minimal-title__more-wrap"
        :style="{ '--more-shift': `${moreShift}px` }"
        @click.capture="placeMore"
        @keydown.capture="placeMore"
      >
        <CdxMenuButton
          v-model:selected="moreSelection"
          class="minimal-title__more"
          :menu-items="moreItems"
          aria-label="More options"
          @update:selected="onMoreSelect"
        >
          <CdxIcon :icon="cdxIconEllipsis" />
        </CdxMenuButton>
      </span>
    </div>

    <CdxPopover
      v-model:open="qualityOpen"
      class="minimal-title__quality-popover"
      :anchor="qualityChipRef"
      :title="qualityLabel"
      :icon="cdxIconStar"
      :use-close-button="true"
      :primary-action="QUALITY_POPOVER_CTA"
      :placement="qualityPlacement"
      :render-in-place="true"
      @primary="qualityOpen = false"
    >
      {{ QUALITY_POPOVER_TEXT }}
    </CdxPopover>

    <CdxDialog
      v-model:open="languagesOpen"
      :title="messages.languagesHeading"
      :lang="props.lang"
      :dir="props.dir"
      :use-close-button="true"
    >
      <ul class="minimal-title__languages">
        <li v-for="link in tags?.languages ?? []" :key="link.lang">
          <a :href="link.url" target="_blank" rel="noopener" :lang="link.lang">
            {{ link.autonym }}
          </a>
          <span class="minimal-title__language-title" :lang="link.lang">{{ link.title }}</span>
        </li>
      </ul>
    </CdxDialog>
  </div>
</template>

<style>
/*
 * Keep the quality popover inside the 412px phone column (Codex's 512px max
 * would spill into the gutter). !important beats the inline max-width Codex's
 * floating-ui sizing writes. Unscoped — CdxPopover's root doesn't carry this
 * component's scope attribute.
 */
.cdx-popover.minimal-title__quality-popover {
  max-width: min(320px, calc(100vw - 32px)) !important;
}
</style>

<style scoped>
.minimal-title {
  padding-bottom: var(--spacing-50, 8px);
}

.minimal-title__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--spacing-50, 8px);
  padding-bottom: var(--spacing-50, 8px);
}

/* Figma: Georgia-family serif, 27.2px / 36px, emphasized colour (Minerva h1). */
.minimal-title__heading {
  margin: 0;
  padding: 0;
  border: 0;
  font-family: var(--font-family-serif, 'Linux Libertine', 'Georgia', 'Times', serif);
  font-size: 1.7rem;
  font-weight: var(--font-weight-normal, 400);
  line-height: 36px;
  color: var(--color-emphasized, #101418);
  word-break: break-word;
}

.minimal-title__actions {
  display: flex;
  flex-shrink: 0;
  gap: 6px;
  padding-top: 2px;
}

/* Same subtle gray as the header's account button. */
.minimal-title__actions :deep(.cdx-button) {
  color: var(--color-subtle, #54595d);
}

.minimal-title__tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-50, 8px);
}

/*
 * Figma chip: Codex small quiet progressive button with a subtle fill, muted
 * border and 4px radius; 12px caption text and a 14px icon.
 */
.minimal-title__tag.cdx-button {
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

/* Ellipsis: bare progressive icon, no chip fill (mock). */
/* The menu button's trigger is a plain CdxButton (not a toggle button). */
/* The 24px "⋯" button sits in a row as tall as the chips: centre it on them. */
.minimal-title__more-wrap {
  display: flex;
  align-items: center;
}

/* Codex's menu-button box takes the text line height; shrink it to the button. */
.minimal-title__more.cdx-menu-button {
  display: flex;
  flex-direction: column;
}

.minimal-title__more > :deep(.cdx-button) {
  min-width: 24px;
  min-height: 24px;
  padding: 0 var(--spacing-25, 4px);
  color: var(--color-progressive, #36c);
}

.minimal-title__more > :deep(.cdx-button:hover) {
  color: var(--color-progressive--hover, #3056a9);
}

.minimal-title__more :deep(.cdx-menu) {
  min-width: 200px;
  max-width: calc(100vw - 32px);
}

/*
 * Slide the menu back inside the phone column (see placeMore). !important
 * beats the inline transform Codex's floating-ui writes; 3px matches its offset.
 */
.minimal-title__more-wrap :deep(.cdx-menu) {
  width: max-content !important;
  max-width: min(320px, calc(100vw - 32px)) !important;
  transform: translate(var(--more-shift, 0px), 3px) !important;
}

.minimal-title__tag :deep(.cdx-icon) {
  min-width: 14px;
  min-height: 14px;
  width: 14px;
  height: 14px;
}

.minimal-title__tag :deep(.cdx-icon svg) {
  width: 14px;
  height: 14px;
}

.minimal-title__languages {
  margin: 0;
  padding: 0;
  list-style: none;
}

.minimal-title__languages li {
  display: flex;
  flex-direction: column;
  padding: var(--spacing-50, 8px) 0;
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.minimal-title__language-title {
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
}
</style>
