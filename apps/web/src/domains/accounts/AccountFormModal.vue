<script setup lang="ts">
  import { parseResponse } from "hono/client";
  import { computed, reactive, useId, watch } from "vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseField from "~web/components/BaseField.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import BaseSelect from "~web/components/BaseSelect.vue";
  import { useApi } from "~web/composables/useApi";
  import type { Account, IssuedCode } from "~web/domains/accounts/account";
  import { type Role, roles, user } from "~web/domains/auth/session";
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
    :title="$t(account ? 'accountForm.edit' : 'accountForm.create')"
    :error
    wide
  >
    <form id="account-form" class="flex flex-col gap-6" @submit.prevent="submit">
      <BaseField v-slot="field" :label="$t('common.lastName')" required>
        <input
          v-bind="field"
          v-model="form.lastName"
          class="control"
          maxlength="100"
          required
          data-autofocus
        />
      </BaseField>
      <BaseField v-slot="field" :label="$t('common.firstName')" required>
        <input v-bind="field" v-model="form.firstName" class="control" maxlength="100" required />
      </BaseField>
      <BaseField
        v-slot="field"
        :label="$t('accounts.role')"
        :helper="isSelf ? $t('accountForm.ownRole') : undefined"
        required
      >
        <BaseSelect v-bind="field" v-model="form.role" :disabled="isSelf">
          <option v-for="role in roles" :key="role" :value="role">{{ $t(`roles.${role}`) }}</option>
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
          {{ $t("accountForm.activeLabel") }}
        </label>
        <p :id="activeHelperId" class="text-label text-ink-muted">
          {{ $t(isSelf ? "accountForm.ownActive" : "accountForm.activeHelper") }}
        </p>
      </div>
      <p v-else class="text-ink-muted">{{ $t("accountForm.loginHelp") }}</p>
    </form>
    <template #actions>
      <BaseButton @click="open = false">{{ $t("common.cancel") }}</BaseButton>
      <BaseButton type="submit" form="account-form" variant="primary" :loading>
        {{ $t(account ? "common.save" : "accountForm.submitCreate") }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
