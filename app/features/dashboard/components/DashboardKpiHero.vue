<script setup lang="ts">
import MetricTooltip from '~/features/dashboard/components/shared/MetricTooltip.vue'
import type { DashboardKpi, DashboardPeriod, DashboardTone, MetricKey } from '~/features/dashboard/types/dashboard.types'
import { TONE_SOFT, TONE_STROKE, TONE_TEXT } from '~/features/dashboard/utils/dashboard.util'

/**
 * Indicador principal del Dashboard (maqueta UX-07): Cumplimiento en tiempo (TCT). A la izquierda el valor grande, su
 * variación, la barra 0–100 % con la marca de la meta y las pills; a la derecha la tendencia con la meta punteada.
 */
const props = defineProps<{
  kpi: DashboardKpi
  /** «vs semana anterior»… (vacío sin comparativa). */
  compareLabel?: string
  /** Periodo activo (para «Hace 8 semanas» / «Esta semana»); `null` = rango personalizado. */
  period?: DashboardPeriod | null
}>()

const { t } = useI18n()

const metric = computed(() => props.kpi.key as MetricKey)
const tone = computed<DashboardTone>(() => (props.kpi.tone === 'neutral' ? 'good' : props.kpi.tone))

/** Valor numérico (0–100) para la barra; `null` sin datos. */
const numericValue = computed(() => {
  const parsed = Number.parseFloat(props.kpi.value.replace(',', '.'))
  return Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), 100) : null
})

/** Tendencia en escala fija 0–100 % (la meta queda a su altura real). Los `null` cortan la línea. */
const VIEW_W = 400
const VIEW_H = 120
const PAD = 6
function yOf(value: number) {
  return PAD + (1 - Math.min(Math.max(value, 0), 100) / 100) * (VIEW_H - PAD * 2)
}
const trendSegments = computed(() => {
  const series = props.kpi.series
  if (series.length < 2) {
    return []
  }
  const step = VIEW_W / (series.length - 1)
  const segments: string[] = []
  let current: string[] = []
  series.forEach((value, index) => {
    if (value == null) {
      if (current.length > 1) {
        segments.push(current.join(' '))
      }
      current = []
      return
    }
    current.push(`${(index * step).toFixed(1)},${yOf(value).toFixed(1)}`)
  })
  if (current.length > 1) {
    segments.push(current.join(' '))
  }
  return segments
})
const goalY = computed(() => (props.kpi.goal != null ? yOf(props.kpi.goal) : null))

const trendStart = computed(() =>
  props.period
    ? t(`dashboard.hero.trendStart.${props.period}`, { n: Math.max(props.kpi.series.length - 1, 1) })
    : t('dashboard.hero.trendStart.custom'),
)
const trendEnd = computed(() => (props.period ? t(`dashboard.hero.trendEnd.${props.period}`) : t('dashboard.hero.trendEnd.custom')))
</script>

<template>
  <section class="grid grid-cols-1 items-center gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-6 landscape-phone:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] landscape-phone:gap-4 landscape-phone:rounded-[14px] landscape-phone:p-3!">
    <div class="flex min-w-0 flex-col gap-2.5 landscape-phone:gap-1.5">
      <div class="flex items-center gap-2">
        <span
          class="grid size-8 shrink-0 place-items-center rounded-[10px]"
          :class="TONE_SOFT[tone]"
        >
          <UIcon name="i-lucide-target" class="size-[18px]" />
        </span>
        <h2 class="text-sm font-semibold leading-5">
          <MetricTooltip :metric="metric">
            {{ t('dashboard.kpis.tct.label') }}
          </MetricTooltip>
        </h2>
      </div>

      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          class="font-mono text-4xl font-medium leading-[48px] tabular-nums sm:text-[44px] landscape-phone:text-3xl! landscape-phone:leading-9"
          :class="TONE_TEXT[kpi.tone]"
        >{{ kpi.value }}</span>
        <span
          v-if="kpi.delta"
          class="font-mono text-[13px]"
          :class="kpi.delta.tone === 'danger' ? 'text-danger' : kpi.delta.tone === 'neutral' ? 'text-muted-foreground' : 'text-aeto-teal-dark'"
        >{{ kpi.delta.value }}<template v-if="compareLabel"> {{ compareLabel }}</template></span>
      </div>

      <!-- Barra 0–100 % con la marca de la meta -->
      <div
        v-if="numericValue != null"
        class="flex flex-col gap-1.5"
      >
        <div class="relative h-2.5 rounded-full bg-input">
          <span
            class="absolute inset-y-0 left-0 rounded-full"
            :style="{ width: `${numericValue}%`, backgroundColor: TONE_STROKE[tone] }"
          />
          <span
            v-if="kpi.goal != null"
            class="absolute -inset-y-1 w-0.5 bg-foreground"
            :style="{ left: `${kpi.goal}%` }"
            aria-hidden="true"
          />
        </div>
        <div class="relative h-4 text-xs text-muted-foreground">
          <span class="absolute left-0">0 %</span>
          <span
            v-if="kpi.goal != null && kpi.goal > 12 && kpi.goal < 88"
            class="absolute -translate-x-full pr-2"
            :style="{ left: `${kpi.goal}%` }"
          >{{ t('dashboard.hero.goalMark', { goal: kpi.goal }) }}</span>
          <span class="absolute right-0">100 %</span>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        <span
          v-if="kpi.badge"
          class="inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold"
          :class="TONE_SOFT[kpi.badge.tone]"
        >
          {{ t(kpi.badge.labelKey, kpi.badge.params ?? {}) }}
        </span>
        <span class="inline-flex h-6 items-center rounded-full bg-input px-2.5 text-xs font-medium text-muted-foreground">
          {{ t('dashboard.hero.description') }}
        </span>
      </div>
    </div>

    <!-- Tendencia con la meta punteada -->
    <figure
      v-if="trendSegments.length"
      class="m-0 flex min-w-0 flex-col gap-1.5"
    >
      <svg
        :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
        preserveAspectRatio="none"
        class="block h-24 w-full sm:h-[120px] landscape-phone:h-20!"
        role="img"
        :aria-label="t('dashboard.hero.trendAria')"
      >
        <line
          v-if="goalY != null"
          x1="0"
          :y1="goalY"
          :x2="VIEW_W"
          :y2="goalY"
          stroke="currentColor"
          class="text-foreground/50"
          stroke-width="1"
          stroke-dasharray="4 4"
          vector-effect="non-scaling-stroke"
        />
        <line
          x1="0"
          :y1="VIEW_H - 1"
          :x2="VIEW_W"
          :y2="VIEW_H - 1"
          stroke="currentColor"
          class="text-border"
          stroke-width="1"
          vector-effect="non-scaling-stroke"
        />
        <polyline
          v-for="(points, index) in trendSegments"
          :key="index"
          :points="points"
          fill="none"
          :stroke="TONE_STROKE[tone]"
          stroke-width="2"
          stroke-linejoin="round"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      <figcaption class="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{{ trendStart }}</span>
        <span
          v-if="kpi.goal != null"
          class="max-sm:hidden"
        >{{ t('dashboard.hero.goalLine', { goal: kpi.goal }) }}</span>
        <span>{{ trendEnd }}</span>
      </figcaption>
    </figure>
  </section>
</template>
