<script setup lang="ts">
import { TONE_BG, TONE_TEXT } from '~/features/dashboard/utils/dashboard.util'
import type { PersonalReportDayView } from '~/features/personal-report/types/personal-report.types'

/**
 * «Actividad por día»: una columna por día con total, % (TCT) y barra. El mejor día va resaltado en teal y los que
 * quedan bajo la meta de TCT en rojo claro.
 */
defineProps<{
  days: PersonalReportDayView[]
}>()

const { t } = useI18n({ useScope: 'local' })
</script>

<template>
  <section class="space-y-2">
    <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {{ t('title') }}
    </h3>
    <div
      v-if="days.length"
      class="flex overflow-x-auto rounded-lg border border-border bg-card"
    >
      <div
        v-for="day in days"
        :key="day.date"
        class="flex min-w-[92px] flex-1 flex-col items-center gap-1 border-r border-border px-2 pb-2.5 pt-3 last:border-r-0"
        :class="day.best ? 'bg-aeto-teal/10' : day.belowGoal ? 'bg-red-500/10' : ''"
        :title="day.best ? t('best') : day.belowGoal ? t('belowGoal') : undefined"
      >
        <span class="text-sm text-muted-foreground">{{ day.label }}</span>
        <span class="text-base font-semibold tabular-nums text-foreground">{{ day.total }}</span>
        <span
          class="font-mono text-xs tabular-nums"
          :class="TONE_TEXT[day.tone]"
        >{{ day.percent }}</span>
        <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            class="h-full rounded-full transition-[width]"
            :class="TONE_BG[day.tone === 'neutral' ? 'good' : day.tone]"
            :style="{ width: `${day.bar}%` }"
          />
        </div>
      </div>
    </div>
    <p
      v-else
      class="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground"
    >
      {{ t('empty') }}
    </p>
  </section>
</template>

<i18n lang="yaml">
en:
  title: Activity by day
  best: Best day of the week
  belowGoal: Below the TCT goal
  empty: No activity this week
es:
  title: Actividad por día
  best: Mejor día de la semana
  belowGoal: Por debajo de la meta de TCT
  empty: Sin actividad en la semana
</i18n>
