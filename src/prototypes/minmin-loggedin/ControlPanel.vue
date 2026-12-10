<script setup lang="ts">
/**
 * Prototype settings, drawn in the gutter beside the phone frame (wide
 * screens only — it never shows inside the prototype).
 */
import { computed } from 'vue'
import { CdxCheckbox, CdxField, CdxRadio } from '@wikimedia/codex'

import { chipSettings } from './settings'

const props = defineProps<{ title: string }>()
const emit = defineEmits<{ 'pick-title': [title: string] }>()

/** Real English Wikipedia articles: the default, and one with a very long title. */
const DEFAULT_TITLE = 'Chamber music'
const LONG_TITLE =
  'Night of the Day of the Dawn of the Son of the Bride of the Return of the Revenge of the Terror of the Attack of the Evil, Mutant, Alien, Flesh Eating, Hellbound, Zombified Living Dead'

const longTitle = computed({
  get: () => props.title === LONG_TITLE,
  set: (on: boolean) => emit('pick-title', on ? LONG_TITLE : DEFAULT_TITLE),
})

const account = computed({
  get: () => (chipSettings.loggedIn ? 'in' : 'out'),
  set: (value: string) => (chipSettings.loggedIn = value === 'in'),
})

const saved = computed({
  get: () => (chipSettings.saved ? 'saved' : 'unsaved'),
  set: (value: string) => (chipSettings.saved = value === 'saved'),
})
</script>

<template>
  <aside class="control-panel" aria-label="Prototype settings">
    <h2 class="control-panel__title">Prototype settings</h2>

    <!-- Label kept for screen readers only. -->
    <CdxField :is-fieldset="true" :hide-label="true" class="control-panel__group">
      <template #label>Account</template>
      <CdxRadio v-model="account" name="minmin-account" input-value="out">Logged out</CdxRadio>
      <CdxRadio v-model="account" name="minmin-account" input-value="in">Logged in</CdxRadio>
      <div v-if="chipSettings.loggedIn" class="control-panel__sub">
        <CdxRadio v-model="saved" name="minmin-saved" input-value="saved">Article saved</CdxRadio>
        <CdxRadio v-model="saved" name="minmin-saved" input-value="unsaved">Article not saved</CdxRadio>
        <div class="control-panel__divided">
          <CdxRadio v-model="chipSettings.audience" name="minmin-audience" input-value="reader">
            Self-identified readers
          </CdxRadio>
          <CdxRadio v-model="chipSettings.audience" name="minmin-audience" input-value="editor">
            Users who have edited
          </CdxRadio>
        </div>
        <div class="control-panel__divided">
          <CdxCheckbox v-model="chipSettings.homeButton">Surface link to home</CdxCheckbox>
          <CdxCheckbox v-model="chipSettings.ellipsisUserMenu">Ellipsis instead of user menu</CdxCheckbox>
        </div>
      </div>
    </CdxField>

    <CdxCheckbox v-model="chipSettings.searchOnlyOnScroll">Only search on scroll up</CdxCheckbox>
    <CdxCheckbox v-model="chipSettings.imageCarousel">Image carousel</CdxCheckbox>
    <CdxCheckbox v-model="longTitle">Long article title</CdxCheckbox>
  </aside>
</template>

<style scoped>
.control-panel {
  position: fixed;
  top: var(--spacing-150, 24px);
  right: var(--spacing-150, 24px);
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

/* Saved / Unsaved sit indented under "Logged in". */
.control-panel__sub {
  padding-inline-start: var(--spacing-150, 24px);
}

/* Groups under "Logged in" (saved, audience, other options), split by a rule. */
.control-panel__divided {
  margin-top: var(--spacing-75, 12px);
  padding-top: var(--spacing-75, 12px);
  border-top: 1px solid var(--border-color-subtle, #c8ccd1);
}

.control-panel__group {
  padding-bottom: var(--spacing-75, 12px);
  margin-bottom: var(--spacing-75, 12px);
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.control-panel__title {
  margin: 0 0 var(--spacing-75, 12px);
  font-family: var(--font-family-base);
  font-size: var(--font-size-medium, 16px);
  font-weight: var(--font-weight-bold, 700);
  line-height: var(--line-height-small, 1.375);
}
</style>
