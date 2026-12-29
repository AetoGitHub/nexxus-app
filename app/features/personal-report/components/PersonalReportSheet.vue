<script setup lang="ts">
import PersonalReportCompletedTable from '~/features/personal-report/components/PersonalReportCompletedTable.vue'
import PersonalReportDays from '~/features/personal-report/components/PersonalReportDays.vue'
import PersonalReportHeader from '~/features/personal-report/components/PersonalReportHeader.vue'
import PersonalReportIndicators from '~/features/personal-report/components/PersonalReportIndicators.vue'
import PersonalReportKpis from '~/features/personal-report/components/PersonalReportKpis.vue'
import type { PersonalReportView } from '~/features/personal-report/types/personal-report.types'

/**
 * Hoja del «Reporte de Actividades Semanal» (solo lectura): encabezado, KPIs y veredicto, actividad por día,
 * indicadores y «Hechas en la semana». Siempre blanca (documento), aunque la app esté en oscuro.
 */
defineProps<{
  view: PersonalReportView
}>()

const { t } = useI18n({ useScope: 'local' })
</script>

<template>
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
</template>

<i18n lang="yaml">
en:
  summary: Week summary
es:
  summary: Resumen de la semana
</i18n>
