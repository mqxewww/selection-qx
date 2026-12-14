<script setup lang="ts">
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import type { IssuedCode } from "~web/domains/accounts/account";

  const open = defineModel<boolean>("open", { required: true });
  const { issued } = defineProps<{ issued: IssuedCode | null }>();
</script>

<template>
  <BaseModal v-model:open="open" title="Code à usage unique">
    <template v-if="issued">
      <p>
        Transmettez ces informations à {{ issued.user.firstName }} {{ issued.user.lastName }}. À sa
        première connexion, la personne choisira son mot de passe.
      </p>
      <dl class="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-3">
        <dt class="text-label text-ink-muted">Identifiant</dt>
        <dd class="font-mono text-code text-ink-strong select-all">{{ issued.user.login }}</dd>
        <dt class="text-label text-ink-muted">Code</dt>
        <dd class="font-mono text-stat text-ink-strong select-all">{{ issued.code }}</dd>
      </dl>
      <BaseCallout tone="warning"
        >Ce code ne sera plus affiché après la fermeture de cette fenêtre.</BaseCallout
      >
    </template>
    <template #actions>
      <BaseButton variant="primary" @click="open = false">J'ai noté le code</BaseButton>
    </template>
  </BaseModal>
</template>
