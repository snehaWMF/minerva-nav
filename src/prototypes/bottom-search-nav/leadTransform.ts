import { mobileH2ChevronSvg } from '@/components/article/shared/mobileH2CodexIcons'

/**
 * Ultra-minimal lead section, applied to the rendered parser output:
 *
 *  0. Hatnotes / disambiguation notices above the first paragraph are removed.
 *  1. The infobox's main image moves to just after the first paragraph, as a
 *     standard thumbnail; every thumbnail is sized to the content width,
 *     capped at 30% of the viewport height.
 *  2. The rest of the infobox collapses into an h2-style "Quick facts" section
 *     at the end of the lead.
 *  3. The lead text is cut so the first article sections are visible above the
 *     fold, ending in "… Read more" that restores the rest.
 */

export interface LeadTransformOptions {
  quickFactsLabel: string
  readMoreLabel: string
  /** Viewport height covered by floating UI at the bottom (the search bar). */
  bottomInset?: number
  /** How many section headings (after Quick facts) must fit above the fold. */
  sectionsAboveFold?: number
}

const HIDDEN = 'ultra-lead-hidden'
/** Smallest image that counts as "the" infobox image (skips flags and icons). */
const MIN_IMAGE_WIDTH = 100

function isInfobox(el: Element): boolean {
  const cls = typeof el.className === 'string' ? el.className : ''
  return (el.tagName === 'TABLE' || el.tagName === 'DIV') && /infobox/i.test(cls)
}

function firstParagraph(section: Element): HTMLElement | null {
  for (const child of Array.from(section.children)) {
    if (
      child.tagName === 'P' &&
      !child.classList.contains('mw-empty-elt') &&
      (child.textContent ?? '').trim().length > 0
    ) {
      return child as HTMLElement
    }
  }
  return null
}

function findInfoboxImage(infobox: HTMLElement): HTMLImageElement | null {
  for (const img of Array.from(infobox.querySelectorAll('img'))) {
    const width = Number(img.getAttribute('width') ?? img.width ?? 0)
    if (width >= MIN_IMAGE_WIDTH) return img
  }
  return null
}

function findCaption(infobox: HTMLElement, img: HTMLImageElement): string {
  const explicit = infobox.querySelector('.infobox-caption, .legend, figcaption, .caption')
  if (explicit?.textContent?.trim()) return explicit.textContent.trim()
  // Many infoboxes put the caption in the same cell, after the image.
  const cell = img.closest('td, th, div')
  const text = cell?.textContent?.trim() ?? ''
  return text.length > 0 && text.length < 300 ? text : ''
}

/**
 * Lift the image out of the infobox into a standard wiki thumbnail — the same
 * Parsoid markup as the article's own images, so the skin's thumbnail styles
 * (frame, centring, caption) apply to it too.
 */
function extractLeadImage(infobox: HTMLElement): HTMLElement | null {
  const img = findInfoboxImage(infobox)
  if (!img) return null

  const figure = document.createElement('figure')
  figure.setAttribute('typeof', 'mw:File/Thumb')
  figure.className = 'mw-default-size ultra-lead-image'

  // A span, not the original file-page link: a tap shouldn't leave the prototype.
  const wrapper = document.createElement('span')
  const clone = img.cloneNode(true) as HTMLImageElement
  clone.removeAttribute('style')
  clone.classList.add('mw-file-element')
  clone.loading = 'eager'
  wrapper.appendChild(clone)
  figure.appendChild(wrapper)

  const rawCaption = findCaption(infobox, img)
  const caption = rawCaption.replace(/\[\d+\]/g, '').trim()
  if (caption) {
    const figcaption = document.createElement('figcaption')
    figcaption.textContent = caption
    figure.appendChild(figcaption)
  }

  // Drop the image (and its row, when the row holds nothing else) from Quick facts.
  const row = img.closest('tr')
  const rowText = (row?.textContent ?? '').replace(rawCaption, '').trim()
  if (row && rowText.length < 40) row.remove()
  else (img.closest('[typeof^="mw:File"], figure, a') ?? img).remove()

  return figure
}

/** Thumbnails may be at most this share of the viewport height. */
const MAX_IMAGE_VIEWPORT_SHARE = 0.3
/** Wikimedia's standard thumbnail widths — other widths aren't served. */
const THUMB_BUCKETS = [250, 330, 500, 960, 1280, 1920]

/** Every block image: thumbnails, framed and frameless figures. */
const THUMB_SELECTOR = [
  'figure[typeof~="mw:File/Thumb"]',
  'figure[typeof~="mw:File/Frame"]',
  'figure[typeof~="mw:File/Frameless"]',
  'figure[typeof~="mw:File"]',
].join(', ')

function px(value: string): number {
  return parseFloat(value) || 0
}

/** Horizontal space the thumbnail frame adds around the image itself. */
function frameWidth(figure: HTMLElement, img: HTMLImageElement): number {
  let extra = 0
  for (const el of [figure, img.parentElement, img]) {
    if (!el || (el !== figure && !figure.contains(el))) continue
    const cs = getComputedStyle(el)
    extra += px(cs.paddingLeft) + px(cs.paddingRight)
    extra += px(cs.borderLeftWidth) + px(cs.borderRightWidth)
    if (el === img) extra += px(cs.marginLeft) + px(cs.marginRight)
  }
  return extra
}

/** Swap in a larger standard-width thumbnail when the image is shown bigger. */
function upgradeSource(img: HTMLImageElement, displayWidth: number): void {
  const fileWidth = Number(img.getAttribute('data-file-width')) || Infinity
  const src = img.getAttribute('src') ?? ''
  if (!/\/thumb\//.test(src) || !/\/\d+px-/.test(src)) return
  const needed = displayWidth * (window.devicePixelRatio || 1)
  const bucket = THUMB_BUCKETS.find((b) => b >= needed) ?? THUMB_BUCKETS[THUMB_BUCKETS.length - 1]
  if (bucket >= fileWidth) return // the srcset already tops out at the original
  img.setAttribute('src', src.replace(/\/\d+px-/, `/${bucket}px-`))
  img.removeAttribute('srcset')
}

/**
 * Size article images from their width/height attributes, so the layout is
 * right before images load: every image spans the full content width, cropped
 * to 30% of the viewport height when taller. Galleries, tables and Quick facts
 * keep their own layout.
 */
export function sizeThumbnails(root: HTMLElement, contentWidth: number): void {
  const maxHeight = window.innerHeight * MAX_IMAGE_VIEWPORT_SHARE
  for (const figure of Array.from(root.querySelectorAll<HTMLElement>(THUMB_SELECTOR))) {
    if (figure.closest('.gallery, .ultra-quick-facts, table')) continue
    const img = figure.querySelector<HTMLImageElement>('img')
    const w = Number(img?.getAttribute('width'))
    const h = Number(img?.getAttribute('height'))
    if (!img || !w || !h) continue

    const maxWidth = contentWidth - frameWidth(figure, img)
    // Every image spans the full content width; anything taller than the
    // height cap is cropped (from the upper part, where faces usually are).
    const width = Math.round(maxWidth)
    const height = Math.round(Math.min((h * maxWidth) / w, maxHeight))
    img.style.objectFit = 'cover'
    img.style.objectPosition = 'center 25%'
    img.style.width = `${width}px`
    img.style.height = `${height}px`
    img.style.maxWidth = 'none'
    if (width > w) upgradeSource(img, width)

    // Centred on its own line, like a lead image, instead of floated.
    figure.style.float = 'none'
    figure.style.clear = 'both'
    figure.style.marginInline = 'auto'
  }
}

/**
 * Hatnotes and disambiguation notices ("For other uses, see …") that sit
 * between the title and the first paragraph. Class names differ per wiki.
 */
const NOTE_SELECTOR = [
  '.hatnote',
  '.dablink',
  '.rellink',
  '.homonymie',
  '.bandeau-homonymie',
  '.hinweisbaustein',
  '.disambig',
  '[class*="hatnote"]',
  '[class*="disambig"]',
  '[role="note"]',
].join(', ')

function suppressLeadNotes(lead: HTMLElement): void {
  for (const child of Array.from(lead.children)) {
    if (
      child.tagName === 'P' &&
      !child.classList.contains('mw-empty-elt') &&
      (child.textContent ?? '').trim()
    ) {
      break // reached the article text
    }
    if (child.matches(NOTE_SELECTOR)) {
      child.remove()
      continue
    }
    // Notes wrapped in a container that holds nothing else.
    const inner = child.querySelector(NOTE_SELECTOR)
    if (inner && inner.textContent?.trim() === child.textContent?.trim()) child.remove()
  }
}

/** Collapsed h2-style section, built with the same classes as the article's own. */
function buildQuickFacts(infobox: HTMLElement, label: string): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = 'ultra-quick-facts'

  const h2 = document.createElement('h2')
  h2.className =
    'protowiki-mobile-h2 protowiki-mobile-h2--ready protowiki-mobile-h2--collapsed ultra-quick-facts__heading'
  h2.setAttribute('aria-expanded', 'false')
  h2.setAttribute('tabindex', '0')

  const chevron = document.createElement('span')
  chevron.className = 'protowiki-mobile-h2__chevron'
  chevron.setAttribute('aria-hidden', 'true')
  chevron.innerHTML = mobileH2ChevronSvg(true)

  const text = document.createElement('span')
  text.className = 'protowiki-mobile-h2__label'
  text.textContent = label

  h2.append(chevron, text)

  const body = document.createElement('div')
  body.className =
    'protowiki-mobile-section-body protowiki-mobile-section-body--collapsed ultra-quick-facts__body'
  body.appendChild(infobox)

  const toggle = () => {
    const collapsed = body.classList.toggle('protowiki-mobile-section-body--collapsed')
    h2.classList.toggle('protowiki-mobile-h2--collapsed', collapsed)
    h2.setAttribute('aria-expanded', String(!collapsed))
    chevron.innerHTML = mobileH2ChevronSvg(collapsed)
  }
  h2.addEventListener('click', toggle)
  h2.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      toggle()
    }
  })

  wrap.append(h2, body)
  return wrap
}

/** Clone of `el` keeping only its first `chars` characters of text. */
export function truncatedClone(el: HTMLElement, chars: number): HTMLElement {
  const clone = el.cloneNode(true) as HTMLElement
  // The original is hidden while candidates are measured — don't inherit that.
  clone.classList.remove(HIDDEN)
  const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT)
  let seen = 0
  let node: Node | null
  while ((node = walker.nextNode())) {
    const length = node.textContent?.length ?? 0
    if (seen + length >= chars) {
      const range = document.createRange()
      range.setStart(node, Math.max(0, chars - seen))
      range.setEndAfter(clone.lastChild as Node)
      range.deleteContents()
      break
    }
    seen += length
  }
  return clone
}

/**
 * End `el` with an inline "Read more" button. With `ellipsis` (the text was
 * cut) trailing punctuation goes and "…" marks the cut; without it (the text
 * is complete and more content follows) the button just follows the last word.
 */
export function appendReadMore(
  el: HTMLElement,
  label: string,
  onClick: () => void,
  ellipsis = true,
): void {
  if (ellipsis) {
    // Trim trailing spaces / punctuation so the ellipsis sits on the last word.
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let last: Text | null = null
    let node: Node | null
    while ((node = walker.nextNode())) if (node.textContent?.trim()) last = node as Text
    if (last) last.textContent = (last.textContent ?? '').replace(/[\s,;:.、。،]+$/u, '')
    el.append('… ')
  } else {
    el.append(' ')
  }
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'ultra-read-more'
  button.textContent = label
  button.addEventListener('click', onClick)
  el.appendChild(button)
}

/** Word boundary at or before `n` (scripts without spaces keep `n`). */
export function wordBoundary(text: string, n: number): number {
  const space = text.lastIndexOf(' ', n)
  return space > n - 30 && space > 0 ? space : n
}

function visibleChildren(section: Element, exclude: Element | null): HTMLElement[] {
  return Array.from(section.children).filter(
    (el): el is HTMLElement =>
      el !== exclude &&
      el instanceof HTMLElement &&
      !['STYLE', 'LINK', 'META', 'SCRIPT'].includes(el.tagName) &&
      getComputedStyle(el).display !== 'none',
  )
}

/**
 * Restructure the lead and truncate it. Call once the section headings are
 * collapsed (their height decides where the fold is).
 */
export function transformLead(root: HTMLElement, options: LeadTransformOptions): void {
  const lead = root.querySelector<HTMLElement>("section[data-mw-section-id='0']")
  if (!lead || lead.dataset.ultraLead) return
  lead.dataset.ultraLead = 'done'

  suppressLeadNotes(lead)

  // 1 + 2: image after the first paragraph, the rest of the infobox into Quick facts.
  const infobox = Array.from(lead.children).find(isInfobox) as HTMLElement | undefined
  let quickFacts: HTMLElement | null = null
  if (infobox) {
    const image = extractLeadImage(infobox)
    const first = firstParagraph(lead)
    if (image) {
      if (first) first.insertAdjacentElement('afterend', image)
      else lead.prepend(image)
    }
    quickFacts = buildQuickFacts(infobox, options.quickFactsLabel)
    lead.appendChild(quickFacts)
  }

  // Before measuring the fold: images take their final size now.
  sizeThumbnails(root, lead.clientWidth)

  // 3: where must the fold be? Bottom of the Nth section heading after the lead.
  const headings = Array.from(
    root.querySelectorAll<HTMLElement>(
      "section:not([data-mw-section-id='0']) > .protowiki-mobile-h2",
    ),
  ).slice(0, options.sectionsAboveFold ?? 2)
  const target = headings.at(-1) ?? quickFacts
  if (!target) return

  // A little clearance so the last heading's bottom border isn't clipped.
  const fold = window.innerHeight - (options.bottomInset ?? 0) - 12
  const overflow = target.getBoundingClientRect().bottom + window.scrollY - fold
  if (overflow <= 0) return

  const leadTop = lead.getBoundingClientRect().top + window.scrollY
  const leadEnd = (quickFacts?.getBoundingClientRect().top ?? lead.getBoundingClientRect().bottom) + window.scrollY
  const minimum = 80 // never cut below ~3 lines
  const budget = Math.max(minimum, leadEnd - leadTop - overflow)

  /*
   * The infobox image always stays visible: it's pinned out of the truncation,
   * and anything above it must leave room for it under the fold.
   */
  const image = lead.querySelector<HTMLElement>(':scope > .ultra-lead-image')
  const imageHeight = image
    ? image.getBoundingClientRect().height + parseFloat(getComputedStyle(image).marginBottom)
    : 0
  const budgetFor = (el: Element) =>
    image && el.compareDocumentPosition(image) & Node.DOCUMENT_POSITION_FOLLOWING
      ? budget - imageHeight
      : budget

  const kids = visibleChildren(lead, quickFacts).filter((el) => el !== image)
  const cutIndex = kids.findIndex(
    (el) => el.getBoundingClientRect().bottom + window.scrollY - leadTop > budgetFor(el),
  )
  if (cutIndex < 0) return

  const hidden: HTMLElement[] = []
  let inserted: HTMLElement | null = null
  const restore = () => {
    inserted?.remove()
    hidden.forEach((el) => el.classList.remove(HIDDEN))
  }

  const fitsBudget = (el: HTMLElement) =>
    el.getBoundingClientRect().bottom + window.scrollY - leadTop <= budgetFor(el)

  const cut = kids[cutIndex]
  let cutStart = cutIndex
  if (cut.tagName === 'P') {
    // Binary-search the longest prefix (plus "… Read more") that fits.
    const text = cut.textContent ?? ''
    let lo = 0
    let hi = text.length
    let best = -1
    cut.classList.add(HIDDEN)
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      const candidate = truncatedClone(cut, wordBoundary(text, mid))
      appendReadMore(candidate, options.readMoreLabel, restore)
      cut.insertAdjacentElement('beforebegin', candidate)
      const ok = fitsBudget(candidate)
      candidate.remove()
      if (ok) {
        best = mid
        lo = mid + 1
      } else {
        hi = mid - 1
      }
    }
    cut.classList.remove(HIDDEN)
    if (best > 20) {
      inserted = truncatedClone(cut, wordBoundary(text, best))
      appendReadMore(inserted, options.readMoreLabel, restore)
      inserted.classList.add('ultra-lead-truncated')
      cut.insertAdjacentElement('beforebegin', inserted)
    }
  }

  if (!inserted) {
    // The cut lands on an image / table / short block: end the last paragraph
    // that still shows instead, or add a lone "Read more".
    const prev = kids.slice(0, cutIndex).reverse().find((el) => el.tagName === 'P')
    if (prev) {
      cutStart = kids.indexOf(prev)
      inserted = prev.cloneNode(true) as HTMLElement
      inserted.classList.add('ultra-lead-truncated')
      appendReadMore(inserted, options.readMoreLabel, restore)
      prev.insertAdjacentElement('beforebegin', inserted)
    } else {
      inserted = document.createElement('p')
      inserted.className = 'ultra-lead-truncated'
      appendReadMore(inserted, options.readMoreLabel, restore)
      cut.insertAdjacentElement('beforebegin', inserted)
    }
  }

  for (const el of kids.slice(cutStart)) {
    el.classList.add(HIDDEN)
    hidden.push(el)
  }
}

/** Rough listening time for a text-to-speech read of `text`. */
export function estimateListenSeconds(text: string, lang: string): number {
  const cjk = /^(zh|ja)/.test(lang)
  const units = cjk ? text.replace(/\s/g, '').length : text.split(/\s+/).filter(Boolean).length
  const perMinute = cjk ? 300 : 160
  return Math.max(1, Math.round((units / perMinute) * 60))
}
