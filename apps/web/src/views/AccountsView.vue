<script setup lang="ts">
  import { Pencil, Plus, RotateCcwKey } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { onMounted, ref } from "vue";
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
  import { roleLabels, user } from "~web/domains/auth/session";
  import { client } from "~web/libs/client";

  const toast = useToast();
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
    toast.success("Compte modifié.");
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
      <h1 class="font-display text-page-title text-ink-strong">Comptes</h1>
      <BaseButton variant="primary" @click="openForm(null)"><Plus />Créer un compte</BaseButton>
    </div>

    <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
    <BaseSkeleton v-else-if="loading && !accounts.length" class="h-44 w-full rounded-md" />
    <BaseTable v-else>
      <thead>
        <tr>
          <th scope="col">Nom</th>
          <th scope="col">Identifiant</th>
          <th scope="col">Rôle</th>
          <th scope="col">Statut</th>
          <th scope="col"><span class="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="account in accounts" :key="account.id">
          <td>{{ account.lastName }} {{ account.firstName }}</td>
          <td class="font-mono text-code">{{ account.login }}</td>
          <td>{{ roleLabels[account.role] }}</td>
          <td>
            <BaseBadge v-if="!account.active">Désactivé</BaseBadge>
            <BaseBadge v-else-if="account.mustChangePassword" tone="warning">
              Première connexion à faire
            </BaseBadge>
            <BaseBadge v-else tone="success">Actif</BaseBadge>
          </td>
          <td class="text-right whitespace-nowrap">
            <BaseButton
              variant="ghost"
              size="icon"
              :aria-label="`Modifier le compte de ${account.firstName} ${account.lastName}`"
              @click="openForm(account)"
            >
              <Pencil />
            </BaseButton>
            <BaseButton
              v-if="account.id !== user?.id"
              variant="ghost"
              size="icon"
              :aria-label="`Réinitialiser le compte de ${account.firstName} ${account.lastName}`"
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
    <BaseModal v-model:open="resetOpen" title="Réinitialiser le compte" :error="resetError">
      <p>
        {{ resetTarget?.firstName }} {{ resetTarget?.lastName }} recevra un nouveau code à usage
        unique. Son mot de passe actuel ne fonctionnera plus et ses sessions ouvertes seront
        fermées.
      </p>
      <template #actions>
        <BaseButton @click="resetOpen = false">Annuler</BaseButton>
        <BaseButton variant="danger" :loading="resetting" @click="reset">Réinitialiser</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
