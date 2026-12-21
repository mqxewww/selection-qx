<script setup lang="ts">
  import { parseResponse } from "hono/client";
  import { computed, reactive, useId, watch } from "vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseField from "~web/components/BaseField.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import BaseSelect from "~web/components/BaseSelect.vue";
  import { useApi } from "~web/composables/useApi";
  import type { Account, IssuedCode } from "~web/domains/accounts/account";
  import { type Role, roleLabels, user } from "~web/domains/auth/session";
  import { client } from "~web/libs/client";

  const open = defineModel<boolean>("open", { required: true });
  /** The account to edit; none to create one. */
  const { account } = defineProps<{ account?: Account | null }>();
  const emit = defineEmits<{ created: [IssuedCode]; updated: [Account] }>();

  const { loading, error, run } = useApi();
  const form = reactive({ firstName: "", lastName: "", role: "evaluator" as Role, active: true });
  // The server refuses it too: an admin keeps their own role and stays active.
  const isSelf = computed(() => account?.id === user.value?.id);
  const activeHelperId = useId();

  watch(open, (isOpen) => {
    if (!isOpen) return;
    error.value = null;
    const { firstName = "", lastName = "", role = "evaluator", active = true } = account ?? {};
    Object.assign(form, { firstName, lastName, role, active });
  });

  async function submit() {
    if (account) {
      const { firstName, lastName, role, active } = form;
      emit(
        "updated",
        await run(() =>
          parseResponse(
            client.api.users[":id"].$patch({
              param: { id: String(account.id) },
              json: { firstName, lastName, role, active },
            }),
          ),
        ),
      );
    } else {
      const { firstName, lastName, role } = form;
      emit(
        "created",
        await run(() =>
          parseResponse(client.api.users.$post({ json: { firstName, lastName, role } })),
        ),
      );
    }
    open.value = false;
  }
</script>

<template>
  <BaseModal
    v-model:open="open"
    :title="account ? 'Modifier le compte' : 'Créer un compte'"
    :error
    wide
  >
    <form id="account-form" class="flex flex-col gap-6" @submit.prevent="submit">
      <BaseField v-slot="field" label="Nom" required>
        <input
          v-bind="field"
          v-model="form.lastName"
          class="control"
          maxlength="100"
          required
          data-autofocus
        />
      </BaseField>
      <BaseField v-slot="field" label="Prénom" required>
        <input v-bind="field" v-model="form.firstName" class="control" maxlength="100" required />
      </BaseField>
      <BaseField
        v-slot="field"
        label="Rôle"
        :helper="isSelf ? 'Vous ne pouvez pas changer votre propre rôle.' : undefined"
        required
      >
        <BaseSelect v-bind="field" v-model="form.role" :disabled="isSelf">
          <option v-for="(label, role) in roleLabels" :key="role" :value="role">{{ label }}</option>
        </BaseSelect>
      </BaseField>
      <div v-if="account" class="flex flex-col gap-1.5">
        <label class="flex cursor-pointer items-center gap-2 has-disabled:cursor-default">
          <input
            v-model="form.active"
            type="checkbox"
            class="size-4 accent-primary"
            :disabled="isSelf"
            :aria-describedby="activeHelperId"
          />
          Compte actif
        </label>
        <p :id="activeHelperId" class="text-label text-ink-muted">
          {{
            isSelf
              ? "Vous ne pouvez pas désactiver votre propre compte."
              : "Décochez pour désactiver le compte. La personne ne pourra plus se connecter."
          }}
        </p>
      </div>
      <p v-else class="text-ink-muted">
        L'identifiant est généré à partir du prénom et du nom, avec un code à usage unique pour la
        première connexion.
      </p>
    </form>
    <template #actions>
      <BaseButton @click="open = false">Annuler</BaseButton>
      <BaseButton type="submit" form="account-form" variant="primary" :loading>
        {{ account ? "Enregistrer" : "Créer le compte" }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
