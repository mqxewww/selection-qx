<script setup lang="ts">
  import { Menu, Moon, Sun, X } from "@lucide/vue";
  import { ref } from "vue";
  import BaseButton from "~web/components/BaseButton.vue";

  // "Corbeille" (4.6), "Comptes" for admins and the user menu (4.1) come with their features.
  const links = [{ to: "/courses", label: "Formations" }];
  const menuOpen = ref(false);

  // index.html applies the stored choice before the first paint; without one, the system decides.
  const root = document.documentElement;
  const dark = ref(
    root.dataset.theme
      ? root.dataset.theme === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches,
  );

  function toggleTheme() {
    dark.value = !dark.value;
    root.dataset.theme = dark.value ? "dark" : "light";
    localStorage.setItem("theme", root.dataset.theme);
  }
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-hairline bg-canvas/80 backdrop-blur">
    <div class="mx-auto flex h-14 max-w-6xl items-center gap-6 px-6">
      <RouterLink
        to="/"
        class="flex items-center gap-2 font-display text-section-title text-ink-strong"
      >
        <img src="/favicon.svg" alt="" class="size-6" />
        SelectionQX
      </RouterLink>

      <nav
        id="main-nav"
        aria-label="Navigation principale"
        class="flex gap-6 max-sm:absolute max-sm:inset-x-0 max-sm:top-14 max-sm:flex-col max-sm:gap-0 max-sm:border-b max-sm:border-hairline max-sm:bg-canvas max-sm:px-6"
        :class="{ 'max-sm:hidden': !menuOpen }"
      >
        <RouterLink
          v-for="link in links"
          :key="link.to"
          v-slot="{ href, navigate, isActive }"
          :to="link.to"
          custom
        >
          <a
            :href
            :aria-current="isActive ? 'page' : undefined"
            class="flex h-14 items-center font-medium text-ink-muted hover:text-ink aria-[current=page]:text-ink-strong aria-[current=page]:shadow-[inset_0_-2px_var(--color-primary)]"
            @click="
              menuOpen = false;
              navigate($event);
            "
          >
            {{ link.label }}
          </a>
        </RouterLink>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <BaseButton
          variant="ghost"
          size="icon"
          :aria-label="dark ? 'Passer au thème clair' : 'Passer au thème sombre'"
          @click="toggleTheme"
        >
          <Sun v-if="dark" />
          <Moon v-else />
        </BaseButton>
        <BaseButton
          variant="ghost"
          size="icon"
          class="sm:hidden"
          aria-label="Menu"
          aria-controls="main-nav"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
        >
          <X v-if="menuOpen" />
          <Menu v-else />
        </BaseButton>
      </div>
    </div>
  </header>
</template>
