<script setup lang="ts">
import { FetchError } from 'ofetch'
import { useCompanyWeeklyReports } from '~/features/personal-report/composables/useCompanyWeeklyReports'
import { formatDateTime, formatWeekBounds } from '~/features/personal-report/utils/personal-report-adapter.util'

/**
 * «Generar reportes de la semana» (managers con `task.can_report_individual_created`): reporte de la semana que acaba
 * de terminar para todas las personas de la empresa seleccionada, una vez por semana; cada una recibe una
 * notificación. Ya generados, el botón queda deshabilitado con la fecha y cuántos se hicieron.
 */
const { t, locale } = useI18n({ useScope: 'local' })
const toast = useToast()
const { user } = useAuth()

const { status, generate } = useCompanyWeeklyReports(true)

const companyName = computed(() => user.value?.selected_company?.name ?? '')
const data = computed(() => status.data.value ?? null)

const week = computed(() => {
  if (!data.value) {
    return ''
  }
  const { from, to } = formatWeekBounds(data.value.period_start, data.value.period_end, locale.value)
  return t('week', { from, to })
})

const generatedText = computed(() =>
  data.value?.generated
    ? t('generated', { date: formatDateTime(data.value.generated_at, locale.value), count: data.value.reports_count })
    : '',
)

const isGenerating = computed(() => generate.isPending.value)
const canClick = computed(() => !!data.value && !data.value.generated && !isGenerating.value)

const confirmOpen = ref(false)

async function runGenerate() {
  confirmOpen.value = false
  try {
    const result = await generate.mutateAsync()
    toast.add({
      title: t('success', { count: result.reports_count }),
      color: 'success',
      icon: 'i-lucide-circle-check',
    })
  }
  catch (error) {
    toast.add({
      title: t('error'),
      // 400 «ya se generaron»: el mensaje viene en `status` (lo lee parseFetchError).
      description: error instanceof FetchError && error.status === 403 ? t('forbidden') : parseFetchError(error),
      color: 'error',
      icon: 'i-lucide-circle-alert',
    })
    // Se vuelve a pedir el estado (p. ej. otro manager ya los generó).
    void status.refetch()
  }
}
</script>

<template>
  <div class="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
    <div class="flex min-w-0 items-start gap-3">
      <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-aeto-teal/10 text-aeto-teal-dark">
        <UIcon
          name="i-lucide-files"
          class="size-5"
        />
      </span>
      <div class="min-w-0">
        <p class="font-medium text-foreground">
          {{ t('title') }}
        </p>
        <USkeleton
          v-if="status.isPending.value"
          class="mt-1 h-4 w-48"
        />
        <p
          v-else-if="status.isError.value"
          class="text-sm text-error"
        >
          {{ t('loadError') }}
        </p>
        <template v-else>
          <p class="text-sm text-muted-foreground">
            {{ week }}
          </p>
          <p
            v-if="generatedText"
            class="text-xs text-muted-foreground"
          >
            {{ generatedText }}
          </p>
        </template>
      </div>
    </div>

    <UButton
      v-if="status.isError.value"
      color="neutral"
      variant="outline"
      icon="i-lucide-refresh-cw"
      :label="t('retry')"
      class="justify-center"
      @click="status.refetch()"
    />
    <UButton
      v-else
      :icon="data?.generated ? 'i-lucide-check' : 'i-lucide-send'"
      :label="isGenerating ? t('generating') : data?.generated ? t('alreadyGenerated') : t('button')"
      :loading="isGenerating"
      :disabled="!canClick"
      class="justify-center sm:min-w-56"
      @click="confirmOpen = true"
    />

    <UModal
      v-model:open="confirmOpen"
      :title="t('confirmTitle')"
      :description="week"
    >
      <template #body>
        <p class="text-sm text-foreground">
          {{ t('confirm', { company: companyName || t('yourCompany') }) }}
        </p>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            :label="t('cancel')"
            @click="confirmOpen = false"
          />
          <UButton
            icon="i-lucide-send"
            :label="t('continue')"
            @click="runGenerate"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<i18n lang="yaml">
en:
  title: Weekly reports for the whole company
  button: Generate this week's reports
  generating: Generating reports…
  alreadyGenerated: Already generated
  week: "Week from {from} to {to}"
  generated: "Generated on {date} · {count} reports"
  confirmTitle: Generate this week's reports
  confirm: "This week's report will be generated for everyone in {company} and they'll be notified. It can only be done once a week. Continue?"
  yourCompany: your company
  cancel: Cancel
  continue: Continue
  success: "{count} reports were generated"
  error: Couldn't generate the reports
  forbidden: You don't have permission for this action
  loadError: Couldn't check this week's reports
  retry: Retry
es:
  title: Reportes semanales de toda la empresa
  button: Generar reportes de la semana
  generating: Generando reportes…
  alreadyGenerated: Ya generados
  week: "Semana del {from} al {to}"
  generated: "Generados el {date} · {count} reportes"
  confirmTitle: Generar reportes de la semana
  confirm: "Se generará el reporte de la semana para todas las personas de {company} y se les notificará. Solo se puede hacer una vez por semana. ¿Continuar?"
  yourCompany: tu empresa
  cancel: Cancelar
  continue: Continuar
  success: "Se generaron {count} reportes"
  error: No se pudieron generar los reportes
  forbidden: No tienes permiso para esta acción
  loadError: No se pudo consultar los reportes de esta semana
  retry: Reintentar
</i18n>
