<script setup lang="ts">
import PersonalReportStatusBadge from '~/features/personal-report/components/shared/PersonalReportStatusBadge.vue'
import type { PersonalReportView } from '~/features/personal-report/types/personal-report.types'

/** Encabezado de la hoja: franja con el logo (línea teal a todo lo ancho), título, persona · semana y generación. */
defineProps<{
  view: PersonalReportView
}>()

const { t } = useI18n({ useScope: 'local' })
</script>

<template>
  <header>
    <div class="flex items-center justify-between gap-3 border-b-2 border-aeto-teal px-5 py-4 sm:px-7">
      <NexxusLogo
        force-light
        class="h-8 w-36"
      />
      <PersonalReportStatusBadge :status="view.status" />
    </div>

    <div class="space-y-1 px-5 pt-6 sm:px-7">
      <h1 class="text-xl font-semibold text-foreground sm:text-[22px]">
        {{ t('title') }}
      </h1>
      <p class="text-sm text-muted-foreground sm:text-base">
        {{ t('subtitle', { name: view.personName, from: view.weekFrom, to: view.weekTo }) }}
      </p>
      <p class="font-mono text-xs text-muted-foreground">
        {{ t('generated', { date: view.generatedAt }) }}
      </p>
    </div>
  </header>
</template>

<i18n lang="yaml">
en:
  title: Weekly Activity Report
  subtitle: "{name} · Week of {from} to {to}"
  generated: "Generated: {date}"
es:
  title: Reporte de Actividades Semanal
  subtitle: "{name} · Semana del {from} al {to}"
  generated: "Generado: {date}"
</i18n>
