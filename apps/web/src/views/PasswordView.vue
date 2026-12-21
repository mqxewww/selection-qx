<script setup lang="ts">
  import { parseResponse } from "hono/client";
  import { nextTick, ref, useTemplateRef } from "vue";
  import { useRouter } from "vue-router";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseCard from "~web/components/BaseCard.vue";
  import BaseField from "~web/components/BaseField.vue";
  import { useApi } from "~web/composables/useApi";
  import { useToast } from "~web/composables/useToast";
  import { user } from "~web/domains/auth/session";
  import { client } from "~web/libs/client";

  const router = useRouter();
  const toast = useToast();
  const { loading, error, run } = useApi();
  // Read once: the flag turns false when the request succeeds, before leaving the page.
  const firstSignIn = user.value?.mustChangePassword ?? false;
  const currentPassword = ref("");
  const newPassword = ref("");
  const confirmation = ref("");
  const mismatch = ref(false);
  const confirmationInput = useTemplateRef("confirmationInput");

  async function submit() {
    mismatch.value = newPassword.value !== confirmation.value;
    if (mismatch.value) {
      // Once the error is rendered, so the field is read with it.
      await nextTick();
      confirmationInput.value?.focus();
      return;
    }
    user.value = await run(() =>
      parseResponse(
        client.api.auth.password.$put({
          json: {
            currentPassword: firstSignIn ? undefined : currentPassword.value,
            newPassword: newPassword.value,
          },
        }),
      ),
    );
    toast.success("Mot de passe enregistré.");
    router.push("/");
  }
</script>

<template>
  <div class="mx-auto flex max-w-sm flex-col gap-8">
    <div class="flex flex-col gap-2">
      <h1 class="font-display text-page-title text-ink-strong">
        {{ firstSignIn ? "Choisir un mot de passe" : "Changer mon mot de passe" }}
      </h1>
      <p v-if="firstSignIn" class="text-ink-muted">
        Le code à usage unique ne sert qu'à la première connexion : choisissez votre mot de passe
        pour continuer.
      </p>
    </div>
    <BaseCard>
      <form class="flex flex-col gap-6 p-6" @submit.prevent="submit">
        <!-- Lets password managers attach the new password to the right account. -->
        <input
          type="text"
          name="username"
          :value="user?.login"
          autocomplete="username"
          hidden
          readonly
        />
        <BaseField v-if="!firstSignIn" v-slot="field" label="Mot de passe actuel" required>
          <input
            v-bind="field"
            v-model="currentPassword"
            type="password"
            class="control"
            autocomplete="current-password"
            required
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Nouveau mot de passe"
          helper="10 caractères minimum."
          required
        >
          <input
            v-bind="field"
            v-model="newPassword"
            type="password"
            class="control"
            autocomplete="new-password"
            minlength="10"
            required
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Confirmation"
          :error="mismatch ? 'Les deux mots de passe sont différents.' : null"
          required
        >
          <input
            v-bind="field"
            ref="confirmationInput"
            v-model="confirmation"
            type="password"
            class="control"
            autocomplete="new-password"
            required
          />
        </BaseField>
        <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
        <div class="flex justify-end gap-2">
          <BaseButton v-if="!firstSignIn" @click="router.push('/')">Annuler</BaseButton>
          <BaseButton type="submit" variant="primary" :loading>Enregistrer</BaseButton>
        </div>
      </form>
    </BaseCard>
  </div>
</template>
