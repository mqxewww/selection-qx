<script setup lang="ts">
  import { Lock, Pencil, Trash2 } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
  import { useI18n } from "vue-i18n";
  import { useRoute, useRouter } from "vue-router";
  import BaseBadge from "~web/components/BaseBadge.vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseCard from "~web/components/BaseCard.vue";
  import BaseField from "~web/components/BaseField.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import BaseSkeleton from "~web/components/BaseSkeleton.vue";
  import { useApi } from "~web/composables/useApi";
  import { useToast } from "~web/composables/useToast";
  import {
    type Application,
    canEditGrids,
    formatDateTime,
    grade,
    LOCK_RENEW_MS,
  } from "~web/domains/applications/application";
  import { user } from "~web/domains/auth/session";
  import type { Course } from "~web/domains/courses/course";
  import { type Criterion, maxScore } from "~web/domains/criteria/criterion";
  import { TRASH_DAYS } from "~web/domains/trash/trash";
  import { client } from "~web/libs/client";

  const course = defineModel<Course>("course", { required: true });
  const router = useRouter();
  const toast = useToast();
  const { t } = useI18n();
  const listPath = `/courses/${course.value.id}/applications`;
  const courseParam = { courseId: String(course.value.id) };
  // None on the new grid page.
  const applicationId = useRoute().params.applicationId as string | undefined;
  const param = { ...courseParam, applicationId: String(applicationId) };
  const api = client.api.courses[":courseId"].applications;

  const canEdit = computed(() => canEditGrids.value && !course.value.archivedAt);
  const editing = ref(!applicationId && canEdit.value);

  const criteria = ref<Criterion[]>();
  const application = ref<Application>();
  const form = reactive({
    lastName: "",
    firstName: "",
    comment: "",
    // Selected mark id by criterion id.
    marks: {} as Record<number, number | undefined>,
  });
  function fill(from: Application) {
    form.lastName = from.lastName;
    form.firstName = from.firstName;
    form.comment = from.comment;
    form.marks = Object.fromEntries(from.marks.map((mark) => [mark.criterionId, mark.markId]));
  }
  const result = computed(() => grade(criteria.value ?? [], form.marks));

  const { error: loadError, run: runLoad } = useApi();
  onMounted(async () => {
    [criteria.value, application.value] = await runLoad(() =>
      Promise.all([
        parseResponse(client.api.courses[":courseId"].criteria.$get({ param: courseParam })),
        applicationId ? parseResponse(api[":applicationId"].$get({ param })) : undefined,
      ]),
    );
    if (application.value) fill(application.value);
  });

  // The grid lock: taken by "Modifier", renewed while editing, released by saving or leaving.
  const lockedByOther = computed(() => {
    const lock = application.value?.lock;
    return !editing.value && lock && lock.userId !== user.value?.id ? lock : null;
  });
  const takeLock = () => parseResponse(api[":applicationId"].lock.$post({ param }));
  const releaseLock = () =>
    // keepalive: the request still goes out when the tab is closing.
    api[":applicationId"].lock.$delete({ param }, { init: { keepalive: true } }).catch(() => {});

  const { loading: locking, error: lockError, run: runLock } = useApi();
  const { error: renewError, run: runRenew } = useApi();
  let renewTimer: ReturnType<typeof setInterval> | undefined;

  async function edit() {
    application.value = await runLock(takeLock);
    fill(application.value);
    editing.value = true;
    renewTimer = setInterval(() => runRenew(takeLock).catch(() => {}), LOCK_RENEW_MS);
  }
  function stopEditing() {
    clearInterval(renewTimer);
    editing.value = false;
    renewError.value = null;
  }
  function cancel() {
    if (!application.value) return router.push(listPath);
    stopEditing();
    fill(application.value);
    releaseLock();
  }
  onBeforeUnmount(() => {
    if (editing.value && application.value) releaseLock();
    clearInterval(renewTimer);
  });

  const { loading: saving, error: saveError, run: runSave } = useApi();
  async function save() {
    const json = {
      ...form,
      marks: (criteria.value ?? []).flatMap(({ id }) => {
        const markId = form.marks[id];
        return markId ? [{ criterionId: id, markId }] : [];
      }),
    };
    const saved = await runSave(() =>
      parseResponse(
        applicationId
          ? api[":applicationId"].$put({ param, json })
          : api.$post({ param: courseParam, json }),
      ),
    );
    // Saving released the lock.
    stopEditing();
    toast.success(
      applicationId
        ? t("application.saved")
        : t("application.createdToast", { number: saved.number }),
    );
    router.push(listPath);
  }

  const deleteOpen = ref(false);
  const { loading: deleting, error: deleteError, run: runDelete } = useApi();
  function confirmDelete() {
    deleteError.value = null;
    deleteOpen.value = true;
  }
  async function remove() {
    // Deleting needs the lock too.
    await runDelete(async () => {
      await takeLock();
      await parseResponse(api[":applicationId"].$delete({ param }));
    });
    stopEditing();
    deleteOpen.value = false;
    toast.success(t("application.deleted"));
    router.push(listPath);
  }

  const panelError = computed(
    () => saveError.value ?? (editing.value ? renewError.value : lockError.value),
  );
</script>

<template>
  <BaseCallout v-if="loadError" tone="error" role="alert">{{ loadError }}</BaseCallout>
  <BaseSkeleton
    v-else-if="!criteria || (applicationId && !application)"
    class="h-96 w-full rounded-md"
  />
  <div v-else class="flex flex-col gap-6">
    <h2 class="font-display text-section-title text-ink-strong">
      <template v-if="application">
        {{
          $t("application.title", {
            number: application.number,
            name: `${application.lastName} ${application.firstName}`,
          })
        }}
      </template>
      <template v-else>{{ $t("applications.new") }}</template>
    </h2>

    <BaseCallout v-if="lockedByOther" :icon="Lock">
      {{ $t("application.lockedBy", { name: lockedByOther.name }) }}
    </BaseCallout>

    <div class="grid items-start gap-8 lg:grid-cols-[1fr_320px]">
      <form id="application-form" class="min-w-0" @submit.prevent="save">
        <fieldset :disabled="!editing" class="flex min-w-0 flex-col gap-6">
          <BaseCard class="grid gap-4 p-4 sm:grid-cols-2">
            <BaseField v-slot="field" :label="$t('common.lastName')" required>
              <input
                v-bind="field"
                v-model="form.lastName"
                class="control"
                maxlength="100"
                required
              />
            </BaseField>
            <BaseField v-slot="field" :label="$t('common.firstName')" required>
              <input
                v-bind="field"
                v-model="form.firstName"
                class="control"
                maxlength="100"
                required
              />
            </BaseField>
          </BaseCard>

          <BaseCard>
            <p v-if="!criteria.length" class="p-4 text-ink-muted">
              {{ $t("application.noCriteria") }}
            </p>
            <ol v-else class="divide-y divide-hairline">
              <li v-for="criterion in criteria" :key="criterion.id" class="p-4">
                <fieldset>
                  <legend class="mb-3 flex items-center gap-2 text-card-title text-ink-strong">
                    {{ criterion.title }}
                    <BaseBadge v-if="form.marks[criterion.id] === undefined">
                      {{ $t("application.noMark") }}
                    </BaseBadge>
                  </legend>
                  <div class="flex flex-wrap gap-2">
                    <label
                      v-for="mark in criterion.marks"
                      :key="mark.id"
                      class="inline-flex h-9 cursor-pointer items-center gap-2 rounded-sm px-3 ring-1 ring-hairline-control ring-inset has-checked:bg-primary/10 has-checked:ring-primary hover:has-enabled:not-has-checked:bg-surface-raised has-disabled:cursor-default"
                    >
                      <input
                        v-model="form.marks[criterion.id]"
                        type="radio"
                        class="size-4 accent-primary"
                        :name="`criterion-${criterion.id}`"
                        :value="mark.id"
                      />
                      {{ mark.label }}
                      <span class="text-ink-muted tabular-nums">{{ mark.value }}</span>
                    </label>
                  </div>
                </fieldset>
              </li>
            </ol>
          </BaseCard>

          <BaseCard class="p-4">
            <BaseField v-slot="field" :label="$t('application.comment')">
              <textarea
                v-bind="field"
                v-model="form.comment"
                class="control"
                rows="4"
                maxlength="5000"
              />
            </BaseField>
          </BaseCard>
        </fieldset>
      </form>

      <BaseCard>
        <dl class="flex flex-col gap-4 p-4">
          <div class="flex flex-col gap-1">
            <dt class="text-label text-ink-muted">{{ $t("application.score") }}</dt>
            <dd v-if="result.score !== null" class="text-stat text-ink-strong tabular-nums">
              {{ result.score }}
              <span class="text-body text-ink-muted">/ {{ maxScore(criteria) }}</span>
            </dd>
            <dd v-else class="flex flex-wrap items-center gap-2">
              <BaseBadge>{{ $t("application.incomplete") }}</BaseBadge>
              <span class="text-label text-ink-muted">
                {{ $t("application.missingCount", result.missing) }}
              </span>
            </dd>
          </div>
          <template v-if="application">
            <div class="flex flex-col gap-1">
              <dt class="text-label text-ink-muted">{{ $t("application.created") }}</dt>
              <dd>
                {{
                  $t("common.byOn", {
                    date: formatDateTime(application.createdAt),
                    name: application.createdBy,
                  })
                }}
              </dd>
            </div>
            <div class="flex flex-col gap-1">
              <dt class="text-label text-ink-muted">{{ $t("application.updated") }}</dt>
              <dd>
                {{
                  $t("common.byOn", {
                    date: formatDateTime(application.updatedAt),
                    name: application.updatedBy,
                  })
                }}
              </dd>
            </div>
          </template>
          <p v-else class="text-ink-muted">{{ $t("application.numberOnSave") }}</p>
        </dl>
        <div v-if="canEdit" class="flex flex-col gap-4 border-t border-hairline p-4">
          <BaseCallout v-if="panelError" tone="error" role="alert">{{ panelError }}</BaseCallout>
          <div class="flex flex-wrap gap-2">
            <template v-if="editing">
              <BaseButton type="submit" form="application-form" variant="primary" :loading="saving">
                {{ $t("common.save") }}
              </BaseButton>
              <BaseButton @click="cancel">{{ $t("common.cancel") }}</BaseButton>
            </template>
            <template v-else>
              <BaseButton variant="primary" :loading="locking" @click="edit">
                <Pencil />{{ $t("common.edit") }}
              </BaseButton>
              <BaseButton v-if="application" @click="confirmDelete">
                <Trash2 />{{ $t("common.delete") }}
              </BaseButton>
            </template>
          </div>
        </div>
      </BaseCard>
    </div>

    <BaseModal
      v-model:open="deleteOpen"
      :title="$t('application.deleteTitle')"
      :error="deleteError"
    >
      <p>
        {{
          $t("application.deleteText", {
            name: `${application?.firstName} ${application?.lastName}`,
            days: TRASH_DAYS,
          })
        }}
      </p>
      <template #actions>
        <BaseButton @click="deleteOpen = false">{{ $t("common.cancel") }}</BaseButton>
        <BaseButton variant="danger" :loading="deleting" @click="remove">
          {{ $t("common.delete") }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
