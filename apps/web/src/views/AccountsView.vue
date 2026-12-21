<script setup lang="ts">
  import { Pencil, Plus, RotateCcwKey } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { onMounted, ref } from "vue";
  import { useI18n } from "vue-i18n";
  import BaseBadge from "~web/components/BaseBadge.vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import BaseSkeleton from "~web/components/BaseSkeleton.vue";
  import BaseTable from "~web/components/BaseTable.vue";
  import { useApi } from "~web/composables/useApi";
  import { useToast } from "~web/composables/useToast";
  import AccountCodeModal from "~web/domains/accounts/AccountCodeModal.vue";
  import AccountFormModal from "~web/domains/accounts/AccountFormModal.vue";
  import type { Account, IssuedCode } from "~web/domains/accounts/account";
  import { user } from "~web/domains/auth/session";
  import { client } from "~web/libs/client";

  const toast = useToast();
  const { t } = useI18n();
  const { loading, error, run } = useApi();
  const accounts = ref<Account[]>([]);

  async function load() {
    accounts.value = await run(() => parseResponse(client.api.users.$get()));
  }
  onMounted(load);

  const formOpen = ref(false);
  const editing = ref<Account | null>(null);
  function openForm(account: Account | null) {
    editing.value = account;
    formOpen.value = true;
  }

  const codeOpen = ref(false);
  const issued = ref<IssuedCode | null>(null);
  function showCode(result: IssuedCode) {
    issued.value = result;
    codeOpen.value = true;
    load();
  }

  function onUpdated(account: Account) {
    if (account.id === user.value?.id) user.value = account;
    toast.success(t("accounts.saved"));
    load();
  }

  const resetOpen = ref(false);
  const resetTarget = ref<Account | null>(null);
  const { loading: resetting, error: resetError, run: runReset } = useApi();
  function confirmReset(account: Account) {
    resetTarget.value = account;
    resetError.value = null;
    resetOpen.value = true;
  }
  async function reset() {
    const id = String(resetTarget.value?.id);
    const result = await runReset(() =>
      parseResponse(client.api.users[":id"].reset.$post({ param: { id } })),
    );
    resetOpen.value = false;
    showCode(result);
  }
</script>

<template>
  <div class="flex flex-col gap-8">
    <div class="flex items-center justify-between gap-4">
      <h1 class="font-display text-page-title text-ink-strong">{{ $t("pages.accounts") }}</h1>
      <BaseButton variant="primary" @click="openForm(null)">
        <Plus />{{ $t("accounts.create") }}
      </BaseButton>
    </div>

    <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
    <BaseSkeleton v-else-if="loading && !accounts.length" class="h-44 w-full rounded-md" />
    <BaseTable v-else>
      <thead>
        <tr>
          <th scope="col">{{ $t("common.lastName") }}</th>
          <th scope="col">{{ $t("accounts.login") }}</th>
          <th scope="col">{{ $t("accounts.role") }}</th>
          <th scope="col">{{ $t("accounts.status") }}</th>
          <th scope="col"><span class="sr-only">{{ $t("common.actions") }}</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="account in accounts" :key="account.id">
          <td>{{ account.lastName }} {{ account.firstName }}</td>
          <td class="font-mono text-code">{{ account.login }}</td>
          <td>{{ $t(`roles.${account.role}`) }}</td>
          <td>
            <BaseBadge v-if="!account.active">{{ $t("accounts.disabled") }}</BaseBadge>
            <BaseBadge v-else-if="account.mustChangePassword" tone="warning">
              {{ $t("accounts.firstSignInPending") }}
            </BaseBadge>
            <BaseBadge v-else tone="success">{{ $t("accounts.active") }}</BaseBadge>
          </td>
          <td class="text-right whitespace-nowrap">
            <BaseButton
              variant="ghost"
              size="icon"
              :aria-label="
                $t('accounts.editOne', { name: `${account.firstName} ${account.lastName}` })
              "
              @click="openForm(account)"
            >
              <Pencil />
            </BaseButton>
            <BaseButton
              v-if="account.id !== user?.id"
              variant="ghost"
              size="icon"
              :aria-label="
                $t('accounts.resetOne', { name: `${account.firstName} ${account.lastName}` })
              "
              @click="confirmReset(account)"
            >
              <RotateCcwKey />
            </BaseButton>
          </td>
        </tr>
      </tbody>
    </BaseTable>

    <AccountFormModal
      v-model:open="formOpen"
      :account="editing"
      @created="showCode"
      @updated="onUpdated"
    />
    <AccountCodeModal v-model:open="codeOpen" :issued />
    <BaseModal v-model:open="resetOpen" :title="$t('accounts.resetTitle')" :error="resetError">
      <p>
        {{
          $t("accounts.resetText", { name: `${resetTarget?.firstName} ${resetTarget?.lastName}` })
        }}
      </p>
      <template #actions>
        <BaseButton @click="resetOpen = false">{{ $t("common.cancel") }}</BaseButton>
        <BaseButton variant="danger" :loading="resetting" @click="reset">
          {{ $t("accounts.reset") }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
