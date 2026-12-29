<script setup lang="ts">
import PersonalReportGenerateModal from '~/features/personal-report/components/PersonalReportGenerateModal.vue'
import PersonalReportStatusBadge from '~/features/personal-report/components/shared/PersonalReportStatusBadge.vue'
import { useGeneratePersonalReport } from '~/features/personal-report/composables/usePersonalReportMutations'
import { usePersonalReports } from '~/features/personal-report/composables/usePersonalReports'
import type { GeneratePersonalReportPayload, PersonalReportStatus } from '~/features/personal-report/types/personal-report-api.types'
import { formatDateTime, formatReportWeek } from '~/features/personal-report/utils/personal-report-adapter.util'
import { personalReportErrorMessage } from '~/features/personal-report/utils/personal-report-error.util'

// Cualquier usuario ve sus propios reportes: solo pide sesión.
definePageMeta({ middleware: ['auth'] })

const { t, locale } = useI18n({ useScope: 'local' })
const toast = useToast()
const { user } = useAuth()
const { can } = usePermissions()

useSeoMeta({ title: () => t('title') })

const reportsQuery = usePersonalReports(() => ({ user: user.value?.id ?? null }))

/** Pendientes primero; dentro de cada grupo, la semana más reciente arriba (como llegan del backend). */
const STATUS_ORDER: Record<PersonalReportStatus, number> = { pending: 0, rejected: 1, accepted: 1 }
const rows = computed(() =>
  [...reportsQuery.reports.value]
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
    .map(report => ({
      id: report.id,
      week: formatReportWeek(report, locale.value),
      status: report.status,
      respondedAt: report.responded_at ? formatDateTime(report.responded_at, locale.value) : null,
    })),
)

const listError = computed(() =>
  reportsQuery.error.value ? personalReportErrorMessage(reportsQuery.error.value, t('noAccess')) : '',
)

const generate = useGeneratePersonalReport()
const generateOpen = ref(false)
const canGenerateOthers = computed(() => can('report', 'generate'))

async function runGenerate(payload: GeneratePersonalReportPayload = {}) {
  try {
    const report = await generate.mutateAsync(payload)
    generateOpen.value = false
    await navigateTo(`/reportes-semanales/${report.id}`)
  }
  catch (error) {
    toast.add({
      title: t('generateError'),
      description: personalReportErrorMessage(error, t('noAccess')),
      color: 'error',
      icon: 'i-lucide-circle-alert',
    })
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-xl font-semibold text-foreground">
          {{ t('title') }}
        </h1>
        <p class="text-sm text-muted-foreground">
          {{ t('subtitle') }}
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-if="canGenerateOthers"
          color="neutral"
          variant="outline"
          icon="i-lucide-user-search"
          :label="t('generateOther')"
          :disabled="generate.isPending.value"
          @click="generateOpen = true"
        />
        <UButton
          icon="i-lucide-file-plus"
          :label="t('generateMine')"
          :loading="generate.isPending.value && !generateOpen"
          :disabled="generate.isPending.value"
          @click="runGenerate()"
        />
      </div>
    </header>

    <div
      v-if="reportsQuery.isPending.value"
      class="space-y-2"
    >
      <USkeleton
        v-for="n in 4"
        :key="n"
        class="h-14 w-full rounded-xl"
      />
    </div>

    <div
      v-else-if="listError"
      class="flex flex-col items-start gap-2 rounded-lg border border-error/30 bg-error/10 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <p class="text-error">
        {{ listError }}
      </p>
      <UButton
        color="neutral"
        variant="outline"
        size="xs"
        icon="i-lucide-refresh-cw"
        :label="t('retry')"
        @click="reportsQuery.refetch()"
      />
    </div>

    <p
      v-else-if="!rows.length"
      class="rounded-xl border border-dashed border-border px-3 py-10 text-center text-sm text-muted-foreground"
    >
      {{ t('empty') }}
    </p>

    <ul
      v-else
      class="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
    >
      <li
        v-for="row in rows"
        :key="row.id"
      >
        <NuxtLink
          :to="`/reportes-semanales/${row.id}`"
          class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/50"
        >
          <UIcon
            name="i-lucide-calendar-range"
            class="size-5 shrink-0 text-aeto-teal-dark"
          />
          <div class="min-w-0 flex-1">
            <p class="font-medium text-foreground">
              {{ t('week', { week: row.week }) }}
            </p>
            <p class="text-xs text-muted-foreground">
              {{ row.respondedAt ? t('respondedOn', { date: row.respondedAt }) : t('notResponded') }}
            </p>
          </div>
          <PersonalReportStatusBadge :status="row.status" />
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4 text-muted-foreground"
          />
        </NuxtLink>
      </li>
    </ul>

    <PersonalReportGenerateModal
      v-model:open="generateOpen"
      :loading="generate.isPending.value"
      @generate="runGenerate"
    />
  </div>
</template>

<i18n lang="yaml">
en:
  title: My weekly reports
  subtitle: Review each week's report and accept or reject it.
  generateMine: Generate this week's report
  generateOther: Generate for another person
  generateError: Couldn't generate the report
  week: "Week {week}"
  respondedOn: "Answered on {date}"
  notResponded: Not answered yet
  empty: You don't have weekly reports yet.
  noAccess: You don't have access to this report
  retry: Retry
es:
  title: Mis reportes semanales
  subtitle: Revisa el reporte de cada semana y acéptalo o recházalo.
  generateMine: Generar reporte de esta semana
  generateOther: Generar para otra persona
  generateError: No se pudo generar el reporte
  week: "Semana {week}"
  respondedOn: "Respondido el {date}"
  notResponded: Sin responder
  empty: Todavía no tienes reportes semanales.
  noAccess: No tienes acceso a este reporte
  retry: Reintentar
</i18n>
