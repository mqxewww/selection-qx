<script setup lang="ts">
  import { KeyRound, LogOut, Menu, Moon, Sun, X } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { computed, ref, useTemplateRef } from "vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import { useApi } from "~web/composables/useApi";
  import { useToast } from "~web/composables/useToast";
  import { user } from "~web/domains/auth/session";
  import { client } from "~web/libs/client";
  import { locale, setLocale } from "~web/libs/i18n";

  const links = computed(() => [
    { to: "/courses", label: "pages.courses" },
    { to: "/trash", label: "pages.trash" },
    ...(user.value?.role === "admin" ? [{ to: "/accounts", label: "pages.accounts" }] : []),
  ]);
  const menuOpen = ref(false);
  const menuButton = useTemplateRef("menuButton");
  function closeMenu() {
    if (!menuOpen.value) return;
    menuOpen.value = false;
    menuButton.value?.$el.focus();
  }

  const toast = useToast();
  const { loading: signingOut, error, run } = useApi();

  async function signOut() {
    try {
      await run(() => parseResponse(client.api.auth["sign-out"].$post()));
      user.value = null;
    } catch {
      if (error.value) toast.error(error.value);
    }
  }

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

  // Two languages: the switcher offers the other one, named in itself.
  const otherLocale = computed(() => (locale.value === "fr" ? "en" : "fr"));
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
        :aria-label="$t('app.mainNav')"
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
            @keydown.esc="closeMenu"
          >
            {{ $t(link.label) }}
          </a>
        </RouterLink>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <span class="mr-2 text-ink-muted max-sm:hidden"
          >{{ user?.firstName }} {{ user?.lastName }}</span
        >
        <BaseButton
          variant="ghost"
          size="icon"
          :aria-label="$t('app.changePassword')"
          @click="$router.push('/password')"
        >
          <KeyRound />
        </BaseButton>
        <BaseButton
          variant="ghost"
          size="icon"
          :aria-label="$t('app.signOut')"
          :loading="signingOut"
          @click="signOut"
        >
          <LogOut />
        </BaseButton>
        <BaseButton
          variant="ghost"
          size="icon"
          :aria-label="$t(dark ? 'app.lightTheme' : 'app.darkTheme')"
          @click="toggleTheme"
        >
          <Sun v-if="dark" />
          <Moon v-else />
        </BaseButton>
        <BaseButton
          variant="ghost"
          size="icon"
          :lang="otherLocale"
          :aria-label="$t(`languages.${otherLocale}`)"
          @click="setLocale(otherLocale)"
        >
          <span class="text-label font-medium uppercase" aria-hidden="true">{{ otherLocale }}</span>
        </BaseButton>
        <BaseButton
          ref="menuButton"
          variant="ghost"
          size="icon"
          class="sm:hidden"
          :aria-label="$t('app.menu')"
          aria-controls="main-nav"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
          @keydown.esc="closeMenu"
        >
          <X v-if="menuOpen" />
          <Menu v-else />
        </BaseButton>
      </div>
    </div>
  </header>
</template>
