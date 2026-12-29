<script setup lang="ts">
import PersonalReportCompletedTable from '~/features/personal-report/components/PersonalReportCompletedTable.vue'
import PersonalReportDays from '~/features/personal-report/components/PersonalReportDays.vue'
import PersonalReportHeader from '~/features/personal-report/components/PersonalReportHeader.vue'
import PersonalReportIndicators from '~/features/personal-report/components/PersonalReportIndicators.vue'
import PersonalReportKpis from '~/features/personal-report/components/PersonalReportKpis.vue'
import PersonalReportSignCard from '~/features/personal-report/components/PersonalReportSignCard.vue'
import { usePersonalReportDetail } from '~/features/personal-report/composables/usePersonalReportDetail'
import { useRespondPersonalReport } from '~/features/personal-report/composables/usePersonalReportMutations'
import type { RespondPersonalReportPayload } from '~/features/personal-report/types/personal-report-api.types'
import { buildPersonalReportView } from '~/features/personal-report/utils/personal-report-adapter.util'
import {
  isPersonalReportForbidden,
  personalReportErrorMessage,
} from '~/features/personal-report/utils/personal-report-error.util'

// Cualquier usuario ve sus propios reportes (los ajenos, con permiso de ver reportes: lo valida el backend).
definePageMeta({ middleware: ['auth'] })

const { t, locale } = useI18n({ useScope: 'local' })
const route = useRoute()
const toast = useToast()
const { user } = useAuth()

const reportId = computed(() => {
  const id = Number(route.params.id)
  return Number.isInteger(id) && id > 0 ? id : null
})

const detail = usePersonalReportDetail(reportId)
const view = computed(() => (detail.data.value ? buildPersonalReportView(detail.data.value, locale.value) : null))

useSeoMeta({
  title: () => (view.value ? `${t('title')} · ${view.value.personName}` : t('title')),
})

const errorMessage = computed(() => {
  if (reportId.value == null) {
    return t('noAccess')
  }
  return detail.error.value ? personalReportErrorMessage(detail.error.value, t('noAccess')) : ''
})

// Reporte ajeno sin `task.can_report_individual` (403/404): aviso y de regreso a «Mis reportes».
watch(
  () => detail.error.value,
  (error) => {
    if (isPersonalReportForbidden(error)) {
      toast.add({ title: t('forbidden'), color: 'error', icon: 'i-lucide-lock' })
      void navigateTo('/reportes-semanales', { replace: true })
    }
  },
  { immediate: true },
)

/** ¿Es el reporte de quien lo ve? Los de otra persona son solo lectura, aunque tenga permisos. */
const isOwn = computed(() => view.value != null && view.value.profileId === user.value?.id)

/** Solo la persona del reporte responde, y solo mientras está pendiente. */
const canRespond = computed(() => isOwn.value && view.value?.status === 'pending')

/** «Volver»: a «Reportes del equipo» si es de otra persona. */
const backTo = computed(() =>
  view.value && !isOwn.value ? { path: '/reportes-semanales', query: { tab: 'team' } } : '/reportes-semanales',
)

const respond = useRespondPersonalReport()

async function onRespond(payload: RespondPersonalReportPayload) {
  if (reportId.value == null) {
    return
  }
  try {
    await respond.mutateAsync({ id: reportId.value, ...payload })
    toast.add({
      title: payload.status === 'accepted' ? t('acceptedToast') : t('rejectedToast'),
      color: payload.status === 'accepted' ? 'success' : 'warning',
      icon: payload.status === 'accepted' ? 'i-lucide-circle-check' : 'i-lucide-circle-x',
    })
  }
  catch (error) {
    toast.add({
      title: t('respondError'),
      description: personalReportErrorMessage(error, t('noAccess')),
      color: 'error',
      icon: 'i-lucide-circle-alert',
    })
    // Pudo haberse respondido en otra pestaña: se pinta el estado real.
    void detail.refetch()
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-[920px] space-y-5 p-4 md:py-6">
    <UButton
      :to="backTo"
      color="neutral"
      variant="ghost"
      icon="i-lucide-arrow-left"
      :label="view && !isOwn ? t('backTeam') : t('back')"
      class="-ms-2"
    />

    <div
      v-if="reportId != null && detail.isPending.value && !errorMessage"
      class="space-y-4"
      role="status"
    >
      <USkeleton class="h-24 w-full rounded-xl" />
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <USkeleton
          v-for="n in 4"
          :key="n"
          class="h-28 rounded-xl"
        />
      </div>
      <USkeleton class="h-32 w-full rounded-xl" />
      <USkeleton class="h-64 w-full rounded-xl" />
    </div>

    <div
      v-else-if="errorMessage"
      class="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-4 py-12 text-center"
      role="alert"
    >
      <UIcon
        name="i-lucide-lock"
        class="size-8 text-muted-foreground"
      />
      <p class="text-foreground">
        {{ errorMessage }}
      </p>
      <UButton
        to="/reportes-semanales"
        color="neutral"
        variant="outline"
        :label="t('back')"
      />
    </div>

    <template v-else-if="view">
      <!-- Hoja del reporte: siempre blanca (documento), aunque la app esté en oscuro. -->
      <article class="light overflow-hidden rounded-2xl bg-white text-foreground shadow-xl ring-1 ring-black/5">
        <PersonalReportHeader :view="view" />
        <div class="space-y-6 px-5 pb-7 pt-5 sm:px-7">
          <PersonalReportKpis
            :kpis="view.kpis"
            :verdict="view.verdict"
          />
          <div class="space-y-4">
            <h2 class="text-base font-semibold text-foreground">
              {{ t('summary') }}
            </h2>
            <PersonalReportDays :days="view.days" />
            <PersonalReportIndicators :indicators="view.indicators" />
          </div>
          <PersonalReportCompletedTable :tasks="view.tasks" />
        </div>
      </article>

      <PersonalReportSignCard
        :view="view"
        :can-respond="canRespond"
        :loading="respond.isPending.value"
        @respond="onRespond"
      />
    </template>
  </div>
</template>

<i18n lang="yaml">
en:
  title: Weekly report
  back: My reports
  backTeam: Team reports
  summary: Week summary
  noAccess: You don't have access to this report
  forbidden: You don't have permission for this action
  acceptedToast: Report accepted
  rejectedToast: Report rejected
  respondError: Couldn't save your answer
es:
  title: Reporte semanal
  back: Mis reportes
  backTeam: Reportes del equipo
  summary: Resumen de la semana
  noAccess: No tienes acceso a este reporte
  forbidden: No tienes permiso para esta acción
  acceptedToast: Reporte aceptado
  rejectedToast: Reporte rechazado
  respondError: No se pudo guardar tu respuesta
</i18n>
