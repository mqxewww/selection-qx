<script setup lang="ts">
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import type { IssuedCode } from "~web/domains/accounts/account";

  const open = defineModel<boolean>("open", { required: true });
  const { issued } = defineProps<{ issued: IssuedCode | null }>();
</script>

<template>
  <BaseModal v-model:open="open" :title="$t('accountCode.title')">
    <template v-if="issued">
      <p>
        {{ $t("accountCode.intro", { name: `${issued.user.firstName} ${issued.user.lastName}` }) }}
      </p>
      <dl class="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-3">
        <dt class="text-label text-ink-muted">{{ $t("accounts.login") }}</dt>
        <dd class="font-mono text-code text-ink-strong select-all">{{ issued.user.login }}</dd>
        <dt class="text-label text-ink-muted">{{ $t("accountCode.code") }}</dt>
        <dd class="font-mono text-stat text-ink-strong select-all">{{ issued.code }}</dd>
      </dl>
      <BaseCallout tone="warning">{{ $t("accountCode.warning") }}</BaseCallout>
    </template>
    <template #actions>
      <BaseButton variant="primary" @click="open = false">{{ $t("accountCode.done") }}</BaseButton>
    </template>
  </BaseModal>
</template>
