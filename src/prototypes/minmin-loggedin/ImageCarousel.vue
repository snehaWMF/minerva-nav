<script setup lang="ts">
/**
 * Image carousel above the article (production Minerva's image browsing):
 * a swipeable row of the article's images with two-line captions, and a
 * "Hide" button. Images come from the REST media-list API; the lead
 * (infobox) image is skipped, as in production.
 */
import { ref, watch } from 'vue'
import { CdxIcon } from '@wikimedia/codex'
import { cdxIconEyeClosed } from '@wikimedia/codex-icons'

import { wikimediaApiFetchHeaders, wikiHostFromLang } from '@/config'

const props = defineProps<{ title: string; lang: string; dir?: 'ltr' | 'rtl' }>()

interface CarouselImage {
  src: string
  caption: string
  file: string
}

const MAX_IMAGES = 12
/** Like production, articles with fewer images than this get no carousel. */
const MIN_IMAGES = 3

const images = ref<CarouselImage[]>([])
const hidden = ref(false)

async function loadImages(title: string, host: string, signal: AbortSignal): Promise<CarouselImage[]> {
  const res = await fetch(
    `https://${host}/api/rest_v1/page/media-list/${encodeURIComponent(title.replace(/ /g, '_'))}`,
    { signal, headers: wikimediaApiFetchHeaders('minmin-loggedin') },
  )
  if (!res.ok) return []
  const data = await res.json()
  return (data.items ?? [])
    // Captioned images only: uncaptioned ones are usually decoration
    // (quote-box portraits, audio-file icons), and every card shows a caption.
    .filter(
      (it: any) =>
        it.type === 'image' &&
        it.showInGallery &&
        !it.leadImage &&
        it.srcset?.length &&
        it.caption?.text?.trim(),
    )
    .map((it: any) => ({
      src: `https:${it.srcset[0].src}`,
      caption: it.caption.text,
      file: it.title,
    }))
}

let controller: AbortController | null = null
watch(
  () => [props.title, props.lang] as const,
  async ([title, lang]) => {
    controller?.abort()
    controller = new AbortController()
    images.value = []
    hidden.value = false
    if (!title) return
    try {
      const host = wikiHostFromLang(lang)
      images.value = (await loadImages(title, host, controller.signal)).slice(0, MAX_IMAGES)
    } catch {
      /* decoration — leave the carousel off on failure */
    }
  },
  { immediate: true },
)
</script>

<template>
  <section
    v-if="images.length >= MIN_IMAGES && !hidden"
    class="image-carousel"
    :lang="props.lang"
    :dir="props.dir"
    aria-label="Images in this article"
  >
    <ul class="image-carousel__track">
      <li v-for="image in images" :key="image.file" class="image-carousel__card">
        <img class="image-carousel__image" :src="image.src" :alt="image.caption" loading="lazy" />
        <p v-if="image.caption" class="image-carousel__caption">{{ image.caption }}</p>
      </li>
    </ul>

    <button type="button" class="image-carousel__hide" @click="hidden = true">
      <CdxIcon :icon="cdxIconEyeClosed" size="small" />
      Hide
    </button>
  </section>
</template>

<style scoped>
.image-carousel {
  position: relative;
  margin-block: var(--spacing-50, 8px) var(--spacing-75, 12px);
}

/* Full-bleed to the phone edge on the end side so the next card peeks in. */
.image-carousel__track {
  display: flex;
  gap: var(--spacing-50, 8px);
  margin: 0 calc(-1 * var(--spacing-100, 16px)) 0 0;
  padding: 0 var(--spacing-100, 16px) 0 0;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  list-style: none;
}

.image-carousel[dir='rtl'] .image-carousel__track {
  margin: 0 0 0 calc(-1 * var(--spacing-100, 16px));
  padding: 0 0 0 var(--spacing-100, 16px);
}

.image-carousel__track::-webkit-scrollbar {
  display: none;
}

.image-carousel__card {
  display: flex;
  flex: 0 0 180px;
  flex-direction: column;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--border-color-subtle, #c8ccd1);
  border-radius: var(--border-radius-base, 2px);
  background-color: var(--background-color-interactive-subtle, #f8f9fa);
  scroll-snap-align: start;
}

.image-carousel__image {
  display: block;
  width: 100%;
  height: 120px;
  object-fit: cover;
  background-color: var(--background-color-neutral, #eaecf0);
}

.image-carousel__caption {
  display: -webkit-box;
  margin: 0;
  padding: var(--spacing-50, 8px) var(--spacing-75, 12px);
  overflow: hidden;
  color: var(--color-base, #202122);
  font-size: var(--font-size-small, 14px);
  line-height: var(--line-height-small, 22px);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

/* Top-end corner of the visible strip, over the images. */
.image-carousel__hide {
  position: absolute;
  top: var(--spacing-50, 8px);
  inset-inline-end: var(--spacing-50, 8px);
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-25, 4px);
  padding: var(--spacing-25, 4px) var(--spacing-50, 8px);
  border: 0;
  border-radius: var(--border-radius-base, 2px);
  background-color: var(--background-color-interactive-subtle, #f8f9fa);
  color: var(--color-base, #202122);
  font-family: var(--font-family-base);
  font-size: var(--font-size-small, 14px);
  line-height: var(--line-height-small, 22px);
  cursor: pointer;
}

.image-carousel__hide:hover {
  background-color: var(--background-color-interactive-subtle-hover, #eaecf0);
}
</style>
