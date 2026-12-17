<template>
  <!-- Below 640px, rows stack: cells that are not key figures get `max-sm:hidden` from the caller. -->
  <div class="overflow-x-auto rounded-md bg-surface ring-1 ring-hairline">
    <table
      class="w-full text-left [&_tbody_tr]:border-t [&_tbody_tr]:border-hairline [&_tbody_tr:hover]:bg-surface-raised [&_td]:h-11 [&_td]:px-4 [&_td]:text-ink max-sm:[&_td]:h-auto [&_th]:h-10 [&_th]:px-4 [&_th]:text-label [&_th]:text-ink-muted max-sm:[&_thead]:hidden max-sm:[&_tr]:flex max-sm:[&_tr]:flex-wrap max-sm:[&_tr]:items-center max-sm:[&_tr]:justify-between max-sm:[&_tr]:py-3"
    >
      <slot />
    </table>
  </div>
</template>
