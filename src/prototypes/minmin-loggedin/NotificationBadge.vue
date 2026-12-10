<script setup lang="ts">
/**
 * Unread-notifications count, as Minerva's Echo badge: a small red pill over
 * the top end of an icon. Codex has no badge component. The parent must be
 * `position: relative`. Decorative: the parent's label carries the count.
 */
defineProps<{ count: number }>()
</script>

<template>
  <span class="notification-badge" aria-hidden="true">{{ count > 99 ? '99+' : count }}</span>
</template>

<style scoped>
.notification-badge {
  position: absolute;
  /* Clear of most of the icon, as Minerva's badge. */
  top: 1px;
  inset-inline-end: -3px;
  box-sizing: border-box;
  min-width: 16px;
  height: 16px;
  padding-inline: 4px;
  border-radius: 8px;
  background-color: var(--background-color-destructive, #d73333);
  color: var(--color-inverted-fixed, #fff);
  font-family: var(--font-family-base);
  font-size: 11px;
  font-weight: var(--font-weight-bold, 700);
  line-height: 16px;
  text-align: center;
  pointer-events: none;
}
</style>
