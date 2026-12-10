<script setup lang="ts">
/**
 * Facilitator controls, drawn in the gutter beside the phone frame (wide
 * screens only — it never shows inside the prototype). Switch the experiment
 * arm, pick a language to load a random article from that wiki's top-100
 * list, or roll again.
 */
import { computed } from 'vue'
import { CdxButton, CdxField, CdxIcon, CdxSelect } from '@wikimedia/codex'
import { cdxIconReload } from '@wikimedia/codex-icons'

import { ARMS, type Arm } from './arms'
import { PAGEVIEWS_MONTH, TOP_ARTICLES, TOP_WIKIS } from './topArticles'

const props = defineProps<{ lang: string; title: string; arm: Arm }>()

const emit = defineEmits<{
  /** Load a random top article; `null` = any language. */
  pick: [lang: string | null]
  /** Switch experiment arm — the article stays the same. */
  'update:arm': [arm: Arm]
}>()

const armItems = ARMS.map(({ value, label, description }) => ({ value, label, description }))

const selectedArm = computed({
  get: () => props.arm,
  set: (arm: Arm) => emit('update:arm', arm),
})

/** Autonyms + English names, so a facilitator can find a language either way. */
const LANGUAGE_NAMES: Record<string, [string, string]> = {
  en: ['English', 'English'],
  ceb: ['Sinugboanong Binisaya', 'Cebuano'],
  de: ['Deutsch', 'German'],
  fr: ['Français', 'French'],
  sv: ['Svenska', 'Swedish'],
  nl: ['Nederlands', 'Dutch'],
  es: ['Español', 'Spanish'],
  ru: ['Русский', 'Russian'],
  it: ['Italiano', 'Italian'],
  pl: ['Polski', 'Polish'],
  arz: ['مصرى', 'Egyptian Arabic'],
  zh: ['中文', 'Chinese'],
  ja: ['日本語', 'Japanese'],
  uk: ['Українська', 'Ukrainian'],
  ar: ['العربية', 'Arabic'],
  vi: ['Tiếng Việt', 'Vietnamese'],
  war: ['Winaray', 'Waray'],
  pt: ['Português', 'Portuguese'],
  fa: ['فارسی', 'Persian'],
  ce: ['Нохчийн', 'Chechen'],
}

const menuItems = computed(() =>
  TOP_WIKIS.map((wiki) => {
    const [autonym, english] = LANGUAGE_NAMES[wiki.lang] ?? [wiki.lang, wiki.lang]
    return {
      value: wiki.lang,
      label: autonym === english ? autonym : `${autonym} — ${english}`,
      description: `${wiki.lang}.wikipedia.org · ${wiki.articles.toLocaleString('en')} articles`,
    }
  }),
)

const selected = computed({
  get: () => props.lang,
  set: (lang: string) => emit('pick', lang),
})

const MONTH_LABEL = new Date(`${PAGEVIEWS_MONTH}-01T00:00:00Z`).toLocaleDateString('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** Where the current article sits in its wiki's list, when it came from it. */
const rank = computed(() => {
  const list = TOP_ARTICLES[props.lang] ?? []
  const index = list.findIndex((a) => a.title === props.title)
  if (index < 0) return null
  return { position: index + 1, views: list[index].views }
})
</script>

<template>
  <aside class="control-panel" aria-label="Prototype controls">
    <h2 class="control-panel__title">Prototype controls</h2>

    <CdxField class="control-panel__arm">
      <template #label>Experiment arm</template>
      <template #help-text>Same article, different chrome.</template>
      <CdxSelect v-model:selected="selectedArm" :menu-items="armItems" default-label="Choose an arm" />
    </CdxField>

    <CdxField>
      <template #label>Language</template>
      <template #help-text>Loads a random article from that wiki's 100 most-viewed.</template>
      <CdxSelect v-model:selected="selected" :menu-items="menuItems" default-label="Choose a language" />
    </CdxField>

    <div class="control-panel__actions">
      <CdxButton @click="emit('pick', props.lang)">
        <CdxIcon :icon="cdxIconReload" />
        Another article
      </CdxButton>
      <CdxButton weight="quiet" action="progressive" @click="emit('pick', null)">
        Random language
      </CdxButton>
    </div>

    <p class="control-panel__meta">
      <template v-if="rank">
        #{{ rank.position }} on {{ props.lang }}.wikipedia.org in {{ MONTH_LABEL }} ·
        {{ rank.views.toLocaleString('en') }} views
      </template>
      <template v-else>Not from the top-100 list (reached by search or a link).</template>
    </p>
  </aside>
</template>

<style scoped>
.control-panel {
  position: fixed;
  top: var(--spacing-150, 24px);
  left: var(--spacing-150, 24px);
  z-index: 10;
  box-sizing: border-box;
  width: 280px;
  padding: var(--spacing-100, 16px);
  border: 1px solid var(--border-color-subtle, #c8ccd1);
  border-radius: var(--border-radius-base, 2px);
  background-color: var(--background-color-base, #fff);
  color: var(--color-base, #202122);
  box-shadow: var(--box-shadow-medium, 0 2px 4px rgba(0, 0, 0, 0.1));
}

/* Only when the gutter beside the 412px phone column can hold it. */
@media (max-width: 1000px) {
  .control-panel {
    display: none;
  }
}

.control-panel__title {
  margin: 0 0 var(--spacing-75, 12px);
  font-family: var(--font-family-base);
  font-size: var(--font-size-medium, 16px);
  font-weight: var(--font-weight-bold, 700);
  line-height: var(--line-height-small, 1.375);
}

.control-panel__arm {
  padding-bottom: var(--spacing-75, 12px);
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.control-panel :deep(.cdx-select-vue) {
  width: 100%;
}

.control-panel__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-50, 8px);
  margin-top: var(--spacing-75, 12px);
}

.control-panel__meta {
  margin: var(--spacing-75, 12px) 0 0;
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
  line-height: var(--line-height-small, 1.375);
}
</style>
