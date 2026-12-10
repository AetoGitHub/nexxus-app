<script setup lang="ts">
import DashboardTrendLine from '~/features/dashboard/components/shared/DashboardTrendLine.vue'
import MetricTooltip from '~/features/dashboard/components/shared/MetricTooltip.vue'
import type { DashboardKpi, DashboardTone, MetricKey } from '~/features/dashboard/types/dashboard.types'
import { NO_DATA, TONE_SOFT, TONE_TEXT } from '~/features/dashboard/utils/dashboard.util'

/**
 * Tarjeta de KPI (maqueta UX-07): ícono · nombre + código, valor grande con su variación, tendencia, pill contra la meta y
 * una línea de contexto al pie.
 */
const props = defineProps<{
  kpi: DashboardKpi
}>()

const { t } = useI18n()

/** La tarjeta de tareas creadas usa la llave `created` en sus etiquetas y `tasks_created` en el tooltip. */
const metric = computed<MetricKey>(() => (props.kpi.key === 'created' ? 'tasks_created' : props.kpi.key as MetricKey))

const ICONS: Record<string, string> = {
  tc: 'i-lucide-circle-check',
  created: 'i-lucide-list-checks',
  iur: 'i-lucide-triangle-alert',
  tpr: 'i-lucide-clock',
  ica: 'i-lucide-gauge',
}

/** Color del ícono: el del semáforo; en TPR (sin meta) teal. */
const iconTone = computed<DashboardTone>(() => (props.kpi.tone === 'neutral' ? 'good' : props.kpi.tone))

/** Variación en el color de si fue mejor o peor. */
const DELTA_TEXT: Record<DashboardTone, string> = {
  neutral: 'text-muted-foreground',
  excellent: 'text-aeto-teal-dark',
  good: 'text-aeto-teal-dark',
  warning: 'text-warning-text',
  danger: 'text-danger',
}
</script>

<template>
  <article class="flex min-w-0 flex-col gap-2 rounded-[14px] border border-border bg-card p-3.5 landscape-phone:gap-1.5 landscape-phone:p-2.5">
    <header class="flex items-start gap-2">
      <span
        class="grid size-7 shrink-0 place-items-center rounded-lg"
        :class="TONE_SOFT[iconTone]"
      >
        <UIcon :name="ICONS[kpi.key] ?? 'i-lucide-chart-column'" class="size-4" />
      </span>
      <div class="min-w-0">
        <h3 class="truncate text-xs font-semibold leading-4 text-foreground">
          <MetricTooltip :metric="metric">
            {{ t(`dashboard.kpis.${kpi.key}.title`) }}
          </MetricTooltip>
        </h3>
        <span class="font-mono text-[11px] text-muted-foreground">{{ t(`dashboard.kpis.${kpi.key}.code`) }}</span>
      </div>
    </header>

    <div class="flex items-baseline justify-between gap-2">
      <span
        class="font-mono text-2xl font-medium leading-[30px] tabular-nums"
        :class="TONE_TEXT[kpi.tone]"
        :title="kpi.key === 'tpr' && kpi.value === NO_DATA ? t('dashboard.kpis.tpr.empty') : undefined"
      >{{ kpi.value }}</span>
      <span
        v-if="kpi.delta"
        class="shrink-0 font-mono text-xs tabular-nums"
        :class="DELTA_TEXT[kpi.delta.tone]"
      >{{ kpi.delta.value }}</span>
    </div>

    <DashboardTrendLine
      v-if="kpi.series.length"
      :series="kpi.series"
      :tone="kpi.tone === 'neutral' ? 'good' : kpi.tone"
      :height="32"
      class="w-full"
    />

    <span
      v-if="kpi.badge"
      class="inline-flex h-[22px] items-center self-start rounded-full px-2 text-xs font-semibold"
      :class="TONE_SOFT[kpi.badge.tone]"
    >
      {{ t(kpi.badge.labelKey, kpi.badge.params ?? {}) }}
    </span>

    <p
      v-if="kpi.detail && kpi.key === 'created'"
      class="text-xs leading-4 text-muted-foreground"
    >
      {{ t(kpi.detail.labelKey, kpi.detail.params) }}
    </p>
    <p
      v-else-if="kpi.foot"
      class="text-xs leading-4 text-muted-foreground"
    >
      {{ t(kpi.foot.labelKey, kpi.foot.params) }}
    </p>
  </article>
</template>
