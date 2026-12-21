<script setup lang="ts">
  import { RotateCcw, Trash2 } from "@lucide/vue";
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
  import BaseTable from "~web/components/BaseTable.vue";
  import { useApi } from "~web/composables/useApi";
  import { useToast } from "~web/composables/useToast";
  import { formatDateTime } from "~web/domains/applications/application";
  import { user } from "~web/domains/auth/session";
  import { purgeDate, TRASH_DAYS, type TrashItem } from "~web/domains/trash/trash";
  import { client } from "~web/libs/client";

  const toast = useToast();
  const { t } = useI18n();
  const isAdmin = computed(() => user.value?.role === "admin");
  const itemParam = (item: TrashItem) => ({ kind: item.kind, id: String(item.id) });

  const { error, run } = useApi();
  const items = ref<TrashItem[]>();
  async function load() {
    items.value = await run(() => parseResponse(client.api.trash.$get()));
  }
  onMounted(load);

  // A restore can make others restorable (a course and its trashed items): reload the list.
  const restoring = ref<TrashItem>();
  const { error: restoreError, run: runRestore } = useApi();
  async function restore(item: TrashItem) {
    restoring.value = item;
    try {
      await runRestore(() =>
        parseResponse(client.api.trash[":kind"][":id"].restore.$post({ param: itemParam(item) })),
      );
      toast.success(t(`trash.restored.${item.kind}`));
      await load();
    } catch {
      if (restoreError.value) toast.error(restoreError.value);
    } finally {
      restoring.value = undefined;
    }
  }

  /** The item to delete for good, or `"all"` to empty the trash. */
  const deleting = ref<TrashItem | "all">();
  const deleteOpen = ref(false);
  const { loading: deleteLoading, error: deleteError, run: runDelete } = useApi();
  function confirmDelete(target: TrashItem | "all") {
    deleting.value = target;
    deleteError.value = null;
    deleteOpen.value = true;
  }
  async function deleteForever() {
    const target = deleting.value;
    if (!target) return;
    await runDelete(() =>
      parseResponse(
        target === "all"
          ? client.api.trash.$delete()
          : client.api.trash[":kind"][":id"].$delete({ param: itemParam(target) }),
      ),
    );
    deleteOpen.value = false;
    toast.success(t(target === "all" ? "trash.emptied" : "trash.deletedForever"));
    await load();
  }
</script>

<template>
  <div class="flex flex-col gap-8">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="font-display text-page-title text-ink-strong">{{ $t("pages.trash") }}</h1>
        <p class="text-ink-muted">{{ $t("trash.retention", { days: TRASH_DAYS }) }}</p>
      </div>
      <BaseButton v-if="isAdmin && items?.length" @click="confirmDelete('all')">
        <Trash2 />{{ $t("trash.empty") }}
      </BaseButton>
    </div>

    <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
    <BaseSkeleton v-else-if="!items" class="h-64 w-full rounded-md" />
    <BaseCard v-else-if="!items.length">
      <BaseEmptyState
        :icon="Trash2"
        :title="$t('trash.isEmpty')"
        :description="$t('trash.isEmptyHelp')"
      />
    </BaseCard>
    <BaseTable v-else>
      <thead>
        <tr>
          <th scope="col">{{ $t("trash.item") }}</th>
          <th scope="col">{{ $t("trash.course") }}</th>
          <th scope="col">{{ $t("trash.deletion") }}</th>
          <th scope="col"><span class="sr-only">{{ $t("common.actions") }}</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in items" :key="`${item.kind}-${item.id}`">
          <td class="py-2">
            <div class="flex flex-col">
              <span class="text-label text-ink-muted">{{ $t(`trash.kinds.${item.kind}`) }}</span>
              <span class="font-medium text-ink-strong">{{ item.name }}</span>
            </div>
          </td>
          <td class="py-2 max-sm:w-full">
            <div v-if="item.course" class="flex flex-wrap items-center gap-2">
              {{ item.course.title }}
              <BaseBadge v-if="item.course.deleted">{{ $t("trash.inTrash") }}</BaseBadge>
              <BaseBadge v-else-if="item.course.archived">{{ $t("common.archived") }}</BaseBadge>
            </div>
          </td>
          <td class="py-2 max-sm:hidden">
            <div class="flex flex-col">
              <span>
                {{
                  $t("common.byOn", { date: formatDateTime(item.deletedAt), name: item.deletedBy })
                }}
              </span>
              <span class="text-label text-ink-muted">
                {{ $t("trash.purgedOn", { date: purgeDate(item) }) }}
              </span>
            </div>
          </td>
          <td class="w-px py-2">
            <div class="flex justify-end gap-1">
              <p v-if="item.course?.deleted" class="max-w-36 text-right text-label text-ink-muted">
                {{ $t("trash.restoreCourseFirst") }}
              </p>
              <p
                v-else-if="item.course?.archived"
                class="max-w-36 text-right text-label text-ink-muted"
              >
                {{ $t("trash.unarchiveCourseFirst") }}
              </p>
              <BaseButton v-else size="sm" :loading="restoring === item" @click="restore(item)">
                <RotateCcw />{{ $t("trash.restore") }}
              </BaseButton>
              <BaseButton
                v-if="isAdmin"
                variant="ghost"
                size="icon"
                :aria-label="$t('trash.deleteOne', { name: item.name })"
                @click="confirmDelete(item)"
              >
                <Trash2 />
              </BaseButton>
            </div>
          </td>
        </tr>
      </tbody>
    </BaseTable>

    <BaseModal
      v-model:open="deleteOpen"
      :title="$t(deleting === 'all' ? 'trash.empty' : 'trash.deleteForever')"
      :error="deleteError"
    >
      <p v-if="deleting === 'all'">{{ $t("trash.emptyText") }}</p>
      <p v-else-if="deleting">
        {{
          $t(deleting.kind === "course" ? "trash.deleteCourseText" : "trash.deleteText", {
            name: deleting.name,
          })
        }}
      </p>
      <template #actions>
        <BaseButton @click="deleteOpen = false">{{ $t("common.cancel") }}</BaseButton>
        <BaseButton variant="danger" :loading="deleteLoading" @click="deleteForever">
          {{ $t("trash.deleteForever") }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
