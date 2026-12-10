/**
 * Prototype settings. Logged out drops "⋯" and the collection chip (so the
 * bookmark is empty) and uses the logged-out account menu.
 */
import { reactive } from 'vue'

export const chipSettings = reactive({
  loggedIn: true,
  /** Logged in only: article is saved (filled bookmark + collection chip) or not. */
  saved: true,
  /** Logged in only: the header's user menu opens from "⋯" instead of the avatar. */
  ellipsisUserMenu: false,
  /**
   * Logged in only. 'reader' (self-identified reader): notifications move into
   * the user menu and revisions into the blue "⋯". 'editor': bell + chip as before.
   */
  audience: 'reader' as 'reader' | 'editor',
  /** Logged in only: illustrative home button in the header (goes nowhere). */
  homeButton: false,
  /** Both account states: the bar that slides down on scroll-up holds only the search field. */
  searchOnlyOnScroll: true,
  /** Image carousel between the title row and the article (both account states). */
  imageCarousel: false,
})
