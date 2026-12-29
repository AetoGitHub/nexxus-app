<script setup lang="ts">
import DashboardTrendLine from '~/features/dashboard/components/shared/DashboardTrendLine.vue'
import MetricTooltip from '~/features/dashboard/components/shared/MetricTooltip.vue'
import type { MetricKey } from '~/features/dashboard/types/dashboard.types'
import { NO_DATA, TONE_BG, TONE_TEXT, TONE_TOP_BORDER } from '~/features/dashboard/utils/dashboard.util'
import type {
  PersonalReportComparisonView,
  PersonalReportIndicatorsView,
} from '~/features/personal-report/types/personal-report.types'

/** «Indicadores de la semana»: 8 tarjetas. */
const props = defineProps<{
  indicators: PersonalReportIndicatorsView
}>()

const { t } = useI18n({ useScope: 'local' })

const ARROW: Record<PersonalReportComparisonView['direction'], string> = {
  up: 'i-lucide-arrow-up',
  down: 'i-lucide-arrow-down',
  flat: 'i-lucide-arrow-right',
}

const goalCards = computed(() => [
  { key: 'tct', metric: 'tct' as MetricKey, ...props.indicators.tct },
  { key: 'tc', metric: 'tc' as MetricKey, ...props.indicators.tc },
])

const countCards = computed(() => [
  { key: 'created', metric: 'tasks_created' as MetricKey, ...props.indicators.created },
  { key: 'completed', metric: 'completed' as MetricKey, ...props.indicators.completed },
])
</script>

<template>
  <section class="space-y-2">
    <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {{ t('title') }}
    </h3>

    <div class="grid grid-cols-2 gap-2.5 md:grid-cols-4">
      <!-- TCT y Puntualidad: valor + meta + sparkline -->
      <article
        v-for="card in goalCards"
        :key="card.key"
        class="flex min-w-0 flex-col gap-1 rounded-lg border border-t-2 border-border bg-card px-3.5 py-3"
        :class="TONE_TOP_BORDER[card.tone]"
      >
        <h4 class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <MetricTooltip :metric="card.metric">
            {{ t(card.key) }}
          </MetricTooltip>
        </h4>
        <div class="flex items-end justify-between gap-3">
          <span
            class="font-mono text-[22px] font-semibold leading-8 tabular-nums"
            :class="TONE_TEXT[card.tone]"
          >{{ card.value }}</span>
          <DashboardTrendLine
            v-if="card.series.length > 1"
            :series="card.series"
            :tone="card.tone === 'neutral' ? 'good' : card.tone"
            :height="24"
            class="max-w-24 flex-1"
          />
        </div>
        <span
          v-if="card.goal != null"
          class="font-mono text-xs text-muted-foreground"
        >{{ t('goal', { goal: card.goal }) }}</span>
      </article>

      <!-- Creadas y Completadas: valor + comparación contra la semana anterior -->
      <article
        v-for="card in countCards"
        :key="card.key"
        class="flex min-w-0 flex-col gap-1 rounded-lg border border-t-2 border-border border-t-aeto-teal bg-card px-3.5 py-3"
      >
        <h4 class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <MetricTooltip :metric="card.metric">
            {{ t(card.key) }}
          </MetricTooltip>
        </h4>
        <span class="font-mono text-[22px] font-semibold leading-8 tabular-nums text-aeto-teal-dark">{{ card.value }}</span>
        <span
          v-if="card.comparison"
          class="flex items-center gap-1 text-xs text-aeto-teal-dark"
        >
          <UIcon :name="ARROW[card.comparison.direction]" class="size-3.5" />
          {{ t('vsPrevious', { amount: card.comparison.amount }) }}
        </span>
      </article>

      <!-- Vencidas -->
      <article
        class="flex min-w-0 flex-col gap-1 rounded-lg border border-t-2 border-border bg-card px-3.5 py-3"
        :class="indicators.overdue.alert ? 'border-t-red-600' : 'border-t-aeto-teal'"
      >
        <h4 class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <MetricTooltip metric="overdue">
            {{ t('overdue') }}
          </MetricTooltip>
        </h4>
        <span
          class="font-mono text-[22px] font-semibold leading-8 tabular-nums"
          :class="indicators.overdue.alert ? 'text-red-600 dark:text-red-500' : 'text-aeto-teal-dark'"
        >{{ indicators.overdue.value }}</span>
      </article>

      <!-- Tiempo de resolución -->
      <article class="flex min-w-0 flex-col gap-1 rounded-lg border border-t-2 border-border border-t-aeto-teal bg-card px-3.5 py-3">
        <h4 class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {{ t('resolution') }}
        </h4>
        <span class="font-mono text-[22px] font-semibold leading-8 tabular-nums text-aeto-teal-dark">{{ indicators.resolution.value }}</span>
      </article>

      <!-- Carga productiva -->
      <article class="flex min-w-0 flex-col gap-2 rounded-lg border border-t-2 border-border border-t-aeto-teal bg-card px-3.5 py-3">
        <h4 class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <MetricTooltip metric="weighted_load">
            {{ t('weightedLoad') }}
          </MetricTooltip>
        </h4>
        <span class="font-mono text-[22px] font-semibold leading-8 tabular-nums text-aeto-teal-dark">
          {{ indicators.weightedLoad.value }}<span
            v-if="indicators.weightedLoad.value !== NO_DATA"
            class="ms-1 text-base"
          >{{ t('pts') }}</span>
        </span>
        <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            class="h-full rounded-full"
            :class="TONE_BG[indicators.weightedLoad.tone]"
            :style="{ width: `${indicators.weightedLoad.bar}%` }"
          />
        </div>
      </article>

      <!-- Carga pendiente -->
      <article
        class="flex min-w-0 flex-col gap-2 rounded-lg border border-t-2 border-border bg-card px-3.5 py-3"
        :class="TONE_TOP_BORDER[indicators.pendingLoad.tone]"
      >
        <h4 class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <MetricTooltip metric="pending_load">
            {{ t('pendingLoad') }}
          </MetricTooltip>
        </h4>
        <span
          class="font-mono text-[22px] font-semibold leading-8 tabular-nums"
          :class="TONE_TEXT[indicators.pendingLoad.tone]"
        >
          {{ indicators.pendingLoad.value }}<span
            v-if="indicators.pendingLoad.value !== NO_DATA"
            class="ms-1 text-base"
          >{{ t('pts') }}</span>
        </span>
        <span
          v-if="indicators.pendingLoad.status"
          class="text-xs font-semibold uppercase"
          :class="TONE_TEXT[indicators.pendingLoad.tone]"
        >{{ t(`loadStatus.${indicators.pendingLoad.status}`) }}</span>
        <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            class="h-full rounded-full"
            :class="TONE_BG[indicators.pendingLoad.tone === 'neutral' ? 'good' : indicators.pendingLoad.tone]"
            :style="{ width: `${indicators.pendingLoad.bar}%` }"
          />
        </div>
      </article>
    </div>
  </section>
</template>

<i18n lang="yaml">
en:
  title: Week indicators
  tct: TCT
  tc: Punctuality
  created: Tasks created
  completed: Completed
  overdue: Overdue
  resolution: Resolution time
  weightedLoad: Productive load
  pendingLoad: Pending load
  goal: "Goal ≥{goal}%"
  vsPrevious: "{amount} vs prev. week"
  pts: pts
  loadStatus:
    available: Available
    at_limit: At limit
    saturated: Saturated
es:
  title: Indicadores de la semana
  tct: TCT
  tc: Puntualidad
  created: Tareas creadas
  completed: Completadas
  overdue: Vencidas
  resolution: T. resolución
  weightedLoad: Carga productiva
  pendingLoad: Carga pendiente
  goal: "Meta ≥{goal}%"
  vsPrevious: "{amount} vs sem. ant."
  pts: pts
  loadStatus:
    available: Disponible
    at_limit: Al límite
    saturated: Saturado
</i18n>
