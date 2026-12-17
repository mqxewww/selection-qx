<script setup lang="ts">
  import { ClipboardList, Plus, Search } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { computed, onMounted, ref } from "vue";
  import BaseBadge from "~web/components/BaseBadge.vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseCard from "~web/components/BaseCard.vue";
  import BaseEmptyState from "~web/components/BaseEmptyState.vue";
  import BaseSelect from "~web/components/BaseSelect.vue";
  import BaseSkeleton from "~web/components/BaseSkeleton.vue";
  import BaseTable from "~web/components/BaseTable.vue";
  import { useApi } from "~web/composables/useApi";
  import { type ApplicationSummary, canEditGrids } from "~web/domains/applications/application";
  import type { Course } from "~web/domains/courses/course";
  import { client } from "~web/libs/client";

  const course = defineModel<Course>("course", { required: true });
  const base = `/courses/${course.value.id}/applications`;
  const editable = computed(() => canEditGrids.value && !course.value.archivedAt);

  const { error, run } = useApi();
  const applications = ref<ApplicationSummary[]>();
  onMounted(async () => {
    applications.value = await run(() =>
      parseResponse(
        client.api.courses[":courseId"].applications.$get({
          param: { courseId: String(course.value.id) },
        }),
      ),
    );
  });

  type Compare = (a: ApplicationSummary, b: ApplicationSummary) => number;
  const byName: Compare = (a, b) =>
    a.lastName.localeCompare(b.lastName, "fr") || a.firstName.localeCompare(b.firstName, "fr");
  const sorts = {
    // Incomplete grids, without a score, come last.
    score: {
      label: "score",
      compare: (a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || byName(a, b),
    },
    name: { label: "nom", compare: byName },
    number: { label: "numéro", compare: (a, b) => a.number - b.number },
  } satisfies Record<string, { label: string; compare: Compare }>;
  const sort = ref<keyof typeof sorts>("score");
  const search = ref("");

  const normalize = (text: string) =>
    text
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  const shown = computed(() => {
    const query = normalize(search.value.trim());
    return (applications.value ?? [])
      .filter((a) => normalize(`${a.number} ${a.lastName} ${a.firstName}`).includes(query))
      .sort(sorts[sort.value].compare);
  });
</script>

<template>
  <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
  <BaseSkeleton v-else-if="!applications" class="h-64 w-full rounded-md" />
  <div v-else class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <div class="relative w-full sm:w-72">
        <Search
          class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
        />
        <input
          v-model="search"
          type="search"
          class="pl-9 control"
          aria-label="Rechercher par numéro ou nom"
          placeholder="Numéro ou nom"
        />
      </div>
      <BaseSelect v-model="sort" aria-label="Trier par">
        <option v-for="(option, key) in sorts" :key :value="key">
          Trier par {{ option.label }}
        </option>
      </BaseSelect>
      <RouterLink v-if="editable" v-slot="{ navigate }" :to="`${base}/new`" custom>
        <BaseButton variant="primary" class="sm:ml-auto" @click="navigate">
          <Plus />Nouvelle candidature
        </BaseButton>
      </RouterLink>
    </div>

    <BaseCard v-if="!applications.length">
      <BaseEmptyState
        :icon="ClipboardList"
        title="Aucune candidature"
        :description="
          editable
            ? 'Ajoutez une candidature pour remplir sa grille d\'évaluation.'
            : 'Les candidatures évaluées apparaîtront ici.'
        "
      />
    </BaseCard>
    <p v-else-if="!shown.length" class="text-ink-muted">
      Aucune candidature ne correspond à « {{ search }} ».
    </p>
    <BaseTable v-else>
      <thead>
        <tr>
          <th scope="col" class="text-right">N°</th>
          <th scope="col">Candidat</th>
          <th scope="col" class="text-right">Score</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="application in shown" :key="application.id">
          <td class="w-16 text-right tabular-nums max-sm:hidden">{{ application.number }}</td>
          <td>
            <RouterLink
              :to="`${base}/${application.id}`"
              class="font-medium text-ink-strong hover:underline"
            >
              {{ application.lastName }} {{ application.firstName }}
            </RouterLink>
          </td>
          <td class="text-right tabular-nums">
            <BaseBadge v-if="application.score === null">À compléter</BaseBadge>
            <template v-else>{{ application.score }}</template>
          </td>
        </tr>
      </tbody>
    </BaseTable>
  </div>
</template>
