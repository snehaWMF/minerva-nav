import { appendReadMore, truncatedClone, wordBoundary } from './leadTransform'

/**
 * Section outline: an opened section shows only its opening paragraph (cut
 * to a few lines, ending in "… Read more"), then its sub-sections as a list of
 * collapsed H3–H6 headings — so readers can jump to the heading with the
 * strongest scent. Opening a sub-heading does the same one level down.
 *
 * Parsoid nests sub-sections: `<section><h3>…</h3>…blocks…<section><h4>…`.
 */

/** Shared with leadTransform — CSS hides it. */
const HIDDEN = 'ultra-lead-hidden'
/** Lines of the opening paragraph shown before "Read more". */
const OPENING_LINES = 5

const SKIP_TAGS = new Set(['SECTION', 'STYLE', 'LINK', 'META', 'SCRIPT', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'])

function isTextParagraph(el: Element): boolean {
  return (
    el.tagName === 'P' &&
    !el.classList.contains('mw-empty-elt') &&
    (el.textContent ?? '').trim().length > 0
  )
}

/** A section's own blocks: everything but headings and nested sections. */
function ownBlocks(container: HTMLElement): HTMLElement[] {
  return Array.from(container.children).filter(
    (el): el is HTMLElement =>
      el instanceof HTMLElement &&
      !SKIP_TAGS.has(el.tagName) &&
      !el.classList.contains('mw-heading') &&
      !el.classList.contains('mw-empty-elt') &&
      !el.classList.contains('ultra-sub-body') &&
      !el.classList.contains('ultra-lead-truncated'),
  )
}

/**
 * Show only the opening paragraph of `container`'s own content, cut to
 * OPENING_LINES with "… Read more" (or whole, followed by "Read more", when
 * it's short but more follows). Everything else waits for "Read more".
 *
 * Only sections that contain sub-sections are trimmed — the point is to get
 * the sub-headings into view. A section with no sub-sections shows in full.
 * Runs once, while the section is visible (it measures).
 */
export function trimOpening(container: HTMLElement, readMoreLabel: string): void {
  if (container.dataset.ultraTrimmed) return
  container.dataset.ultraTrimmed = 'done'

  // H2 bodies hold their sub-sections directly; a sub-section's body div sits
  // beside them inside its <section>.
  const owner = container.classList.contains('ultra-sub-body') ? container.parentElement : container
  if (!owner?.querySelector(':scope > section')) return

  const blocks = ownBlocks(container)
  const opening = blocks.find(isTextParagraph)
  if (!opening) return
  const rest = blocks.filter((el) => el !== opening)

  const hidden: HTMLElement[] = []
  let shown: HTMLElement | null = null
  const restore = () => {
    shown?.remove()
    hidden.forEach((el) => el.classList.remove(HIDDEN))
  }

  const lineHeight = parseFloat(getComputedStyle(opening).lineHeight) || 26
  const maxHeight = lineHeight * OPENING_LINES + 2
  const fits = (el: HTMLElement) => el.getBoundingClientRect().height <= maxHeight

  if (fits(opening)) {
    if (!rest.length) return // the whole section is this one paragraph
    shown = opening.cloneNode(true) as HTMLElement
    appendReadMore(shown, readMoreLabel, restore, false)
  } else {
    // Longest prefix (plus "… Read more") that fits in OPENING_LINES.
    const text = opening.textContent ?? ''
    let lo = 0
    let hi = text.length
    let best = 0
    opening.classList.add(HIDDEN)
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      const candidate = truncatedClone(opening, wordBoundary(text, mid))
      appendReadMore(candidate, readMoreLabel, restore)
      opening.insertAdjacentElement('beforebegin', candidate)
      const ok = fits(candidate)
      candidate.remove()
      if (ok) {
        best = mid
        lo = mid + 1
      } else {
        hi = mid - 1
      }
    }
    opening.classList.remove(HIDDEN)
    shown = truncatedClone(opening, wordBoundary(text, best))
    appendReadMore(shown, readMoreLabel, restore)
  }

  shown.classList.add('ultra-lead-truncated')
  opening.insertAdjacentElement('beforebegin', shown)
  for (const el of [opening, ...rest]) {
    el.classList.add(HIDDEN)
    hidden.push(el)
  }
}

function headingOf(section: Element): HTMLElement | null {
  for (const child of Array.from(section.children)) {
    if (/^H[3-6]$/.test(child.tagName)) return child as HTMLElement
    if (child.classList.contains('mw-heading')) {
      return child.querySelector<HTMLElement>('h3, h4, h5, h6')
    }
    if (child.tagName === 'SECTION') return null
  }
  return null
}

/**
 * Turn every sub-section under `container` (any depth) into a collapsed
 * heading. A heading hides only its section's own blocks, so the nested
 * headings below it stay listed. Headings with no own content are plain labels.
 */
export function outlineSubsections(container: HTMLElement, readMoreLabel: string): void {
  for (const section of Array.from(container.querySelectorAll<HTMLElement>('section'))) {
    if (section.dataset.ultraOutline) continue
    const heading = headingOf(section)
    if (!heading) continue
    section.dataset.ultraOutline = 'done'

    const headingBlock = heading.parentElement === section ? heading : (heading.parentElement as HTMLElement)
    const blocks = ownBlocks(section)

    // Depth below the H2 section (1 = H3 level), so headings indent by nesting
    // rather than by tag — some articles skip heading levels.
    let depth = 0
    for (let el: Element | null = section; el && el !== container; el = el.parentElement) {
      if (el.tagName === 'SECTION') depth++
    }
    heading.style.setProperty('--ultra-depth', String(depth))
    heading.classList.add('ultra-sub-h')
    // One label holding all the heading's own content (text, links, empty
    // anchor spans) — so the row is exactly [triangle, label] and the gap
    // between them is the same for every heading, like the H2s.
    const label = document.createElement('span')
    label.className = 'ultra-sub-h__label'
    label.append(...Array.from(heading.childNodes))
    heading.append(label)

    if (!blocks.length) {
      heading.classList.add('ultra-sub-h--static')
      continue
    }

    const body = document.createElement('div')
    body.className = 'ultra-sub-body ultra-sub-body--collapsed'
    headingBlock.insertAdjacentElement('afterend', body)
    blocks.forEach((el) => body.appendChild(el))

    const chevron = document.createElement('span')
    chevron.className = 'ultra-sub-h__chevron'
    chevron.setAttribute('aria-hidden', 'true')
    heading.prepend(chevron)
    heading.classList.add('ultra-sub-h--collapsed')
    heading.setAttribute('aria-expanded', 'false')
    heading.setAttribute('tabindex', '0')

    const toggle = () => {
      const collapsed = body.classList.toggle('ultra-sub-body--collapsed')
      heading.classList.toggle('ultra-sub-h--collapsed', collapsed)
      heading.setAttribute('aria-expanded', String(!collapsed))
      if (!collapsed) trimOpening(body, readMoreLabel)
    }
    heading.addEventListener('click', (e) => {
      // Links inside a heading still work.
      if ((e.target as HTMLElement).closest('a')) return
      toggle()
    })
    heading.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        toggle()
      }
    })
  }
}

/**
 * H2 sections: ArticleRenderer owns their accordion, so watch for a heading
 * being opened and trim that section's opening the first time it shows.
 * Returns a cleanup function.
 */
export function watchH2Sections(root: HTMLElement, readMoreLabel: () => string): () => void {
  const check = (target: EventTarget | null) => {
    const h2 = (target as HTMLElement | null)?.closest?.('section > .protowiki-mobile-h2')
    if (!h2) return
    requestAnimationFrame(() => {
      if (h2.classList.contains('protowiki-mobile-h2--collapsed')) return
      const body = h2.nextElementSibling
      if (body instanceof HTMLElement && body.classList.contains('protowiki-mobile-section-body')) {
        trimOpening(body, readMoreLabel())
      }
    })
  }
  const onClick = (e: Event) => check(e.target)
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') check(e.target)
  }
  root.addEventListener('click', onClick)
  root.addEventListener('keydown', onKey)
  return () => {
    root.removeEventListener('click', onClick)
    root.removeEventListener('keydown', onKey)
  }
}
