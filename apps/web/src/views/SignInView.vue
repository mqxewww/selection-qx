<script setup lang="ts">
  import { parseResponse } from "hono/client";
  import { ref } from "vue";
  import { useRoute, useRouter } from "vue-router";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseCard from "~web/components/BaseCard.vue";
  import BaseField from "~web/components/BaseField.vue";
  import { useApi } from "~web/composables/useApi";
  import { user } from "~web/domains/auth/session";
  import { client } from "~web/libs/client";

  const route = useRoute();
  const router = useRouter();
  const { loading, error, run } = useApi();
  const login = ref("");
  const password = ref("");

  async function submit() {
    user.value = await run(() =>
      parseResponse(
        client.api.auth["sign-in"].$post({
          json: { login: login.value, password: password.value },
        }),
      ),
    );
    const redirect = route.query.redirect;
    router.replace(typeof redirect === "string" ? redirect : "/");
  }
</script>

<template>
  <div class="mx-auto flex max-w-sm flex-col gap-8">
    <div class="flex flex-col items-center gap-3 text-center">
      <img src="/favicon.svg" alt="" class="size-12" />
      <h1 class="font-display text-page-title text-ink-strong">SelectionQX</h1>
      <p class="text-ink-muted">
        Connectez-vous avec l'identifiant fourni par votre administrateur.
      </p>
    </div>
    <BaseCard>
      <form class="flex flex-col gap-6 p-6" @submit.prevent="submit">
        <BaseField v-slot="field" label="Identifiant" required>
          <input
            v-bind="field"
            v-model="login"
            class="control"
            autocomplete="username"
            autocapitalize="none"
            spellcheck="false"
            required
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Mot de passe"
          helper="À la première connexion, saisissez le code à usage unique."
          required
        >
          <input
            v-bind="field"
            v-model="password"
            type="password"
            class="control"
            autocomplete="current-password"
            required
          />
        </BaseField>
        <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
        <BaseButton type="submit" variant="primary" :loading>Se connecter</BaseButton>
      </form>
    </BaseCard>
  </div>
</template>
