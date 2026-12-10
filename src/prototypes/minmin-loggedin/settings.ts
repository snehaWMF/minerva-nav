/**
 * Prototype settings. Logged out drops "⋯" and the collection chip (so the
 * bookmark is empty) and uses the logged-out account menu.
 */
import { reactive } from 'vue'

/** Unread notifications count shown when `notifications` is on. */
export const UNREAD_NOTIFICATIONS = 3

export const chipSettings = reactive({
  loggedIn: true,
  /** Logged in only: article is saved (filled bookmark + collection chip) or not. */
  saved: true,
  /**
   * Logged in, users who have edited only: unread count on the header bell.
   * Self-identified readers have no notifications.
   */
  notifications: false,
  /**
   * Logged in only. 'reader' (self-identified reader): no notifications, a
   * shorter user menu, and revisions in the blue "⋯". 'editor': bell + chip as before.
   */
  audience: 'reader' as 'reader' | 'editor',
  /** Logged in only: illustrative home button in the header (goes nowhere). */
  homeButton: false,
  /** Both account states: the bar that slides down on scroll-up holds only the search field. */
  searchOnlyOnScroll: true,
  /** Image carousel between the title row and the article (both account states). */
  imageCarousel: false,
})
