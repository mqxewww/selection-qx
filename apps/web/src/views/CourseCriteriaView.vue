<script setup lang="ts">
  import { GripVertical, ListChecks, Pencil, Plus, Trash2 } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { computed, onMounted, ref } from "vue";
  import { useI18n } from "vue-i18n";
  import BaseBadge from "~web/components/BaseBadge.vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseCard from "~web/components/BaseCard.vue";
  import BaseEmptyState from "~web/components/BaseEmptyState.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import BaseSkeleton from "~web/components/BaseSkeleton.vue";
  import { useApi } from "~web/composables/useApi";
  import { useReorder } from "~web/composables/useReorder";
  import { useToast } from "~web/composables/useToast";
  import { type Course, canManageCourses } from "~web/domains/courses/course";
  import CriterionFormModal from "~web/domains/criteria/CriterionFormModal.vue";
  import { type Criterion, maxScore } from "~web/domains/criteria/criterion";
  import { TRASH_DAYS } from "~web/domains/trash/trash";
  import { client } from "~web/libs/client";

  const course = defineModel<Course>("course", { required: true });
  const toast = useToast();
  const { t } = useI18n();
  const param = { courseId: String(course.value.id) };
  const editable = computed(() => canManageCourses.value && !course.value.archivedAt);

  const { error, run } = useApi();
  const criteria = ref<Criterion[]>();
  async function load() {
    criteria.value = await run(() =>
      parseResponse(client.api.courses[":courseId"].criteria.$get({ param })),
    );
  }
  onMounted(load);

  const { run: runOrder } = useApi();
  const reorder = useReorder(
    () => criteria.value ?? [],
    async () => {
      const ids = (criteria.value ?? []).map((criterion) => criterion.id);
      try {
        await runOrder(() =>
          parseResponse(
            client.api.courses[":courseId"].criteria.order.$put({ param, json: { ids } }),
          ),
        );
      } catch {
        toast.error(t("criteria.orderFailed"));
        await load();
      }
    },
  );

  const formOpen = ref(false);
  const edited = ref<Criterion | null>(null);
  function openForm(criterion: Criterion | null) {
    edited.value = criterion;
    formOpen.value = true;
  }
  function onSaved(saved: Criterion) {
    const list = criteria.value ?? [];
    const index = list.findIndex((criterion) => criterion.id === saved.id);
    if (index === -1) list.push(saved);
    else list[index] = saved;
    toast.success(t(index === -1 ? "criteria.added" : "criteria.saved"));
  }

  const deleteOpen = ref(false);
  const deleted = ref<Criterion>();
  const { loading: deleting, error: deleteError, run: runDelete } = useApi();
  function confirmDelete(criterion: Criterion) {
    deleted.value = criterion;
    deleteError.value = null;
    deleteOpen.value = true;
  }
  async function remove() {
    const { id } = deleted.value as Criterion;
    await runDelete(() =>
      parseResponse(
        client.api.courses[":courseId"].criteria[":criterionId"].$delete({
          param: { ...param, criterionId: String(id) },
        }),
      ),
    );
    criteria.value = criteria.value?.filter((criterion) => criterion.id !== id);
    deleteOpen.value = false;
    toast.success(t("criteria.deleted"));
  }
</script>

<template>
  <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
  <BaseSkeleton v-else-if="!criteria" class="h-64 w-full rounded-md" />
  <div v-else class="flex flex-col gap-4">
    <div class="flex items-center justify-between gap-4">
      <i18n-t keypath="criteria.maxScore" tag="p" class="text-ink-muted">
        <template #score>
          <span class="font-medium text-ink-strong tabular-nums">{{ maxScore(criteria) }}</span>
        </template>
      </i18n-t>
      <BaseButton v-if="editable" variant="primary" @click="openForm(null)">
        <Plus />{{ $t("criteria.add") }}
      </BaseButton>
    </div>

    <BaseCard>
      <BaseEmptyState
        v-if="!criteria.length"
        :icon="ListChecks"
        :title="$t('criteria.none')"
        :description="$t(editable ? 'criteria.noneManager' : 'criteria.noneOther')"
      />
      <ol v-else class="divide-y divide-hairline">
        <li
          v-for="(criterion, index) in criteria"
          :key="criterion.id"
          class="flex items-start gap-3 p-4"
          :class="{
            'relative z-10 bg-surface-raised shadow-lg ring-1 ring-hairline':
              reorder.dragged.value === index,
          }"
          :style="reorder.rowStyle(index)"
        >
          <button
            v-if="editable"
            type="button"
            class="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-ink-subtle hover:text-ink active:cursor-grabbing"
            :aria-label="$t('criteria.move', { title: criterion.title })"
            @pointerdown="reorder.onPointerDown($event, index)"
            @keydown="reorder.onKeyDown($event, index)"
          >
            <GripVertical class="size-4" />
          </button>
          <div class="flex min-w-0 flex-1 flex-col gap-2 py-1">
            <h2 class="text-card-title text-ink-strong">{{ criterion.title }}</h2>
            <ul class="flex flex-wrap gap-1.5" :aria-label="$t('criteria.marks')">
              <li v-for="mark in criterion.marks" :key="mark.id">
                <BaseBadge>
                  {{ mark.label }}
                  <span class="text-ink-strong tabular-nums">{{ mark.value }}</span>
                </BaseBadge>
              </li>
            </ul>
          </div>
          <div v-if="editable" class="flex shrink-0 gap-1">
            <BaseButton
              variant="ghost"
              size="icon"
              :aria-label="$t('criteria.editOne', { title: criterion.title })"
              @click="openForm(criterion)"
            >
              <Pencil />
            </BaseButton>
            <BaseButton
              variant="ghost"
              size="icon"
              :aria-label="$t('criteria.deleteOne', { title: criterion.title })"
              @click="confirmDelete(criterion)"
            >
              <Trash2 />
            </BaseButton>
          </div>
        </li>
      </ol>
    </BaseCard>

    <CriterionFormModal
      v-model:open="formOpen"
      :course-id="course.id"
      :criterion="edited"
      @saved="onSaved"
    />
    <BaseModal v-model:open="deleteOpen" :title="$t('criteria.deleteTitle')" :error="deleteError">
      <p>{{ $t("criteria.deleteText", { title: deleted?.title ?? "", days: TRASH_DAYS }) }}</p>
      <template #actions>
        <BaseButton @click="deleteOpen = false">{{ $t("common.cancel") }}</BaseButton>
        <BaseButton variant="danger" :loading="deleting" @click="remove">
          {{ $t("common.delete") }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
