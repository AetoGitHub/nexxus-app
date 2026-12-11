<script setup lang="ts">
/** Historial de suspensiones de un usuario: inicio, fin («Vigente» si sigue suspendido), motivo y quién lo hizo. */
import { useUserSuspensions } from '~/features/users/composables/useUserSuspension'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  profileId: number | null
  name: string
}>()

const { t, locale } = useI18n()
const { data: suspensions, isPending, isError, error, refetch } = useUserSuspensions(
  () => props.profileId,
  open,
)

const dateFormatter = computed(() => new Intl.DateTimeFormat(locale.value, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
}))

function formatDate(value: string | null | undefined): string {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateFormatter.value.format(date)
}

function orDash(value: string | null | undefined): string {
  return value?.trim() ? value : '—'
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('configuration.user.suspension.historyTitle', { name })"
    :ui="{ content: 'sm:max-w-3xl' }"
  >
    <template #body>
      <div
        v-if="isPending"
        class="grid gap-2"
      >
        <USkeleton
          v-for="n in 3"
          :key="n"
          class="h-10"
        />
      </div>

      <UAlert
        v-else-if="isError"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :title="t('configuration.user.suspension.historyError')"
        :description="parseFetchError(error)"
        :actions="[{
          label: t('configuration.user.list.retry'),
          color: 'neutral',
          variant: 'outline',
          icon: 'i-lucide-refresh-cw',
          onClick: () => { void refetch() },
        }]"
      />

      <div
        v-else-if="!suspensions?.length"
        class="flex flex-col items-center justify-center py-10 text-center"
      >
        <UIcon
          name="i-lucide-history"
          class="mb-2 text-3xl text-dimmed"
        />
        <p class="text-sm text-muted">
          {{ t('configuration.user.suspension.historyEmpty') }}
        </p>
      </div>

      <div
        v-else
        class="overflow-x-auto rounded-lg border border-default"
      >
        <table class="w-full min-w-[640px] text-sm">
          <thead class="bg-elevated/60 text-left text-xs text-muted">
            <tr>
              <th class="px-3 py-2 font-medium">{{ t('configuration.user.suspension.columns.start') }}</th>
              <th class="px-3 py-2 font-medium">{{ t('configuration.user.suspension.columns.end') }}</th>
              <th class="px-3 py-2 font-medium">{{ t('configuration.user.suspension.columns.reason') }}</th>
              <th class="px-3 py-2 font-medium">{{ t('configuration.user.suspension.columns.suspendedBy') }}</th>
              <th class="px-3 py-2 font-medium">{{ t('configuration.user.suspension.columns.reactivatedBy') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr
              v-for="item in suspensions"
              :key="item.id"
            >
              <td class="whitespace-nowrap px-3 py-2.5">{{ formatDate(item.started_at) }}</td>
              <td class="whitespace-nowrap px-3 py-2.5">
                <UBadge
                  v-if="!item.ended_at"
                  color="error"
                  variant="subtle"
                  size="sm"
                  :label="t('configuration.user.suspension.current')"
                />
                <template v-else>{{ formatDate(item.ended_at) }}</template>
              </td>
              <td class="max-w-64 px-3 py-2.5 whitespace-pre-line wrap-break-word">{{ orDash(item.reason) }}</td>
              <td class="whitespace-nowrap px-3 py-2.5">{{ orDash(item.suspended_by_name) }}</td>
              <td class="whitespace-nowrap px-3 py-2.5">{{ orDash(item.reactivated_by_name) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </UModal>
</template>
