<template>
  <!-- shortcut: scrolls horizontally below 640px instead of DESIGN.md's stacked rows, upgrade with the
       application list (4.4) once its key columns are known. -->
  <div class="overflow-x-auto rounded-md bg-surface ring-1 ring-hairline">
    <table
      class="w-full text-left [&_tbody_tr]:border-t [&_tbody_tr]:border-hairline [&_tbody_tr:hover]:bg-surface-raised [&_td]:h-11 [&_td]:px-4 [&_td]:text-ink [&_th]:h-10 [&_th]:px-4 [&_th]:text-label [&_th]:text-ink-muted"
    >
      <slot />
    </table>
  </div>
</template>
