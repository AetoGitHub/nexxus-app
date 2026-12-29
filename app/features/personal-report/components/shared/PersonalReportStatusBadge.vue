<script setup lang="ts">
import type { PersonalReportStatus } from '~/features/personal-report/types/personal-report-api.types'

defineProps<{
  status: PersonalReportStatus
}>()

const { t } = useI18n({ useScope: 'local' })

const COLOR = {
  pending: 'warning',
  accepted: 'success',
  rejected: 'error',
} as const

const ICON: Record<PersonalReportStatus, string> = {
  pending: 'i-lucide-clock',
  accepted: 'i-lucide-circle-check',
  rejected: 'i-lucide-circle-x',
}
</script>

<template>
  <UBadge
    :color="COLOR[status]"
    variant="subtle"
    :icon="ICON[status]"
    :label="t(status)"
  />
</template>

<i18n lang="yaml">
en:
  pending: Pending
  accepted: Accepted
  rejected: Rejected
es:
  pending: Pendiente
  accepted: Aceptado
  rejected: Rechazado
</i18n>
