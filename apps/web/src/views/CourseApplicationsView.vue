<script setup lang="ts">
  import { ClipboardList, Download, Plus, Search } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { computed, onMounted, ref } from "vue";
  import { useI18n } from "vue-i18n";
  import BaseBadge from "~web/components/BaseBadge.vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseCard from "~web/components/BaseCard.vue";
  import BaseEmptyState from "~web/components/BaseEmptyState.vue";
  import BaseSelect from "~web/components/BaseSelect.vue";
  import BaseSkeleton from "~web/components/BaseSkeleton.vue";
  import BaseTable from "~web/components/BaseTable.vue";
  import { useApi } from "~web/composables/useApi";
  import { useToast } from "~web/composables/useToast";
  import {
    type ApplicationSummary,
    canEditGrids,
    outcomeTones,
  } from "~web/domains/applications/application";
  import { type Course, formatCapacity } from "~web/domains/courses/course";
  import type { Criterion } from "~web/domains/criteria/criterion";
  import { client } from "~web/libs/client";
  import { formatNumber, locale } from "~web/libs/i18n";

  const course = defineModel<Course>("course", { required: true });
  const base = `/courses/${course.value.id}/applications`;
  const param = { courseId: String(course.value.id) };
  const api = client.api.courses[":courseId"];
  const editable = computed(() => canEditGrids.value && !course.value.archivedAt);
  const toast = useToast();
  const { t } = useI18n();

  const { error, run } = useApi();
  const applications = ref<ApplicationSummary[]>();
  const criteria = ref<Criterion[]>([]);
  onMounted(async () => {
    [applications.value, criteria.value] = await run(() =>
      Promise.all([
        parseResponse(api.applications.$get({ param })),
        parseResponse(api.criteria.$get({ param })),
      ]),
    );
  });

  type Compare = (a: ApplicationSummary, b: ApplicationSummary) => number;
  const byName: Compare = (a, b) =>
    a.lastName.localeCompare(b.lastName, locale.value) ||
    a.firstName.localeCompare(b.firstName, locale.value);
  const sorts = {
    // Incomplete grids have no rank: by name among themselves.
    rank: (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || byName(a, b),
    name: byName,
    number: (a, b) => a.number - b.number,
  } satisfies Record<string, Compare>;
  const sort = ref<keyof typeof sorts>("rank");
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
      .sort(sorts[sort.value]);
  });
  const ranked = computed(() => shown.value.filter((a) => a.rank !== null));
  const incomplete = computed(() => shown.value.filter((a) => a.rank === null));

  // On every application, not only the searched ones.
  const accepted = computed(
    () => applications.value?.filter((a) => a.outcome === "accepted").length ?? 0,
  );
  const waiting = computed(
    () => applications.value?.filter((a) => a.outcome === "waiting").length ?? 0,
  );
  const exceededBy = computed(() => accepted.value - course.value.capacity);

  const missingTitles = (application: ApplicationSummary) =>
    criteria.value
      .filter((criterion) => application.missing.includes(criterion.id))
      .map((criterion) => criterion.title)
      .join(", ");

  const { loading: exporting, error: exportError, run: runExport } = useApi();
  async function exportCsv() {
    try {
      const res = await runExport(async () => {
        const res = await api.applications.export.$get({ param });
        // Throws the server's error.
        if (!res.ok) await parseResponse(res);
        return res;
      });
      const name = /filename\*=UTF-8''(.+)$/.exec(res.headers.get("Content-Disposition") ?? "");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await res.blob());
      link.download = name?.[1]
        ? decodeURIComponent(name[1])
        : t("applications.exportFallbackName");
      link.click();
      // Later, as FileSaver.js does: some browsers cancel a download whose URL is revoked at once.
      setTimeout(() => URL.revokeObjectURL(link.href), 40_000);
    } catch {
      if (exportError.value) toast.error(exportError.value);
    }
  }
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
          :aria-label="$t('applications.search')"
          :placeholder="$t('applications.searchPlaceholder')"
        />
      </div>
      <BaseSelect v-model="sort" :aria-label="$t('applications.sort')">
        <option v-for="(_, key) in sorts" :key :value="key">
          {{ $t(`applications.sortBy.${key}`) }}
        </option>
      </BaseSelect>
      <div class="flex gap-3 sm:ml-auto">
        <BaseButton
          v-if="applications.length"
          variant="outline"
          :loading="exporting"
          @click="exportCsv"
        >
          <Download />{{ $t("applications.export") }}
        </BaseButton>
        <RouterLink v-if="editable" v-slot="{ navigate }" :to="`${base}/new`" custom>
          <BaseButton variant="primary" @click="navigate">
            <Plus />{{ $t("applications.new") }}
          </BaseButton>
        </RouterLink>
      </div>
    </div>

    <BaseCard v-if="!applications.length">
      <BaseEmptyState
        :icon="ClipboardList"
        :title="$t('applications.none')"
        :description="$t(editable ? 'applications.noneEditor' : 'applications.noneOther')"
      />
    </BaseCard>
    <template v-else>
      <p class="text-ink-muted tabular-nums">
        {{
          $t("applications.summary", {
            accepted: t("applications.acceptedCount", { n: formatNumber(accepted) }, accepted),
            capacity: formatCapacity(course),
            waiting: formatNumber(waiting),
          })
        }}
      </p>
      <BaseCallout v-if="exceededBy > 0" tone="warning">
        {{ $t("applications.capacityExceeded", { n: formatNumber(exceededBy) }) }}
      </BaseCallout>

      <p v-if="!shown.length" class="text-ink-muted">
        {{ $t("applications.noMatch", { search }) }}
      </p>
      <BaseTable v-if="ranked.length">
        <thead>
          <tr>
            <th scope="col" class="text-right">{{ $t("applications.rank") }}</th>
            <th scope="col" class="text-right">{{ $t("applications.number") }}</th>
            <th scope="col">{{ $t("applications.applicant") }}</th>
            <th scope="col" class="text-right">{{ $t("applications.score") }}</th>
            <th scope="col">{{ $t("applications.outcome") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="application in ranked" :key="application.id">
            <td class="w-16 text-right tabular-nums">{{ application.rank }}</td>
            <td class="w-16 text-right tabular-nums max-sm:hidden">{{ application.number }}</td>
            <td class="max-sm:flex-1">
              <RouterLink
                :to="`${base}/${application.id}`"
                class="font-medium text-ink-strong hover:underline"
              >
                {{ application.lastName }} {{ application.firstName }}
              </RouterLink>
            </td>
            <td class="text-right tabular-nums max-sm:hidden">{{ application.score }}</td>
            <td class="w-36">
              <BaseBadge v-if="application.outcome" :tone="outcomeTones[application.outcome]">
                {{ $t(`outcomes.${application.outcome}`) }}
              </BaseBadge>
            </td>
          </tr>
        </tbody>
      </BaseTable>

      <section v-if="incomplete.length" class="flex flex-col gap-3" aria-labelledby="incomplete">
        <h2 id="incomplete" class="text-card-title text-ink-strong">
          {{ $t("applications.incomplete") }}
          <span class="text-ink-muted tabular-nums">({{ formatNumber(incomplete.length) }})</span>
        </h2>
        <p class="text-ink-muted">{{ $t("applications.incompleteHelp") }}</p>
        <BaseTable>
          <thead>
            <tr>
              <th scope="col" class="text-right">{{ $t("applications.number") }}</th>
              <th scope="col">{{ $t("applications.applicant") }}</th>
              <th scope="col">{{ $t("applications.missingCriteria") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="application in incomplete" :key="application.id">
              <td class="w-16 text-right tabular-nums max-sm:hidden">{{ application.number }}</td>
              <td>
                <RouterLink
                  :to="`${base}/${application.id}`"
                  class="font-medium text-ink-strong hover:underline"
                >
                  {{ application.lastName }} {{ application.firstName }}
                </RouterLink>
              </td>
              <td class="text-ink-muted max-sm:w-full">{{ missingTitles(application) }}</td>
            </tr>
          </tbody>
        </BaseTable>
      </section>
    </template>
  </div>
</template>
