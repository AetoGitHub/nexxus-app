<script setup lang="ts">
import MetricTooltip from '~/features/dashboard/components/shared/MetricTooltip.vue'
import { TONE_TEXT, TONE_TOP_BORDER } from '~/features/dashboard/utils/dashboard.util'
import type { PersonalReportKpiView } from '~/features/personal-report/types/personal-report.types'

/** Los 4 KPI de la semana (TCT, TC, IUR, TPR) con su meta y, al lado, el veredicto. */
defineProps<{
  kpis: PersonalReportKpiView[]
  verdict: string
}>()

const { t } = useI18n({ useScope: 'local' })
</script>

<template>
  <section class="grid gap-3 md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
    <div class="grid grid-cols-2 gap-2.5">
      <article
        v-for="kpi in kpis"
        :key="kpi.key"
        class="flex min-h-[92px] min-w-0 flex-col gap-0.5 rounded-lg border border-t-2 border-border bg-card px-3.5 py-3"
        :class="TONE_TOP_BORDER[kpi.tone]"
      >
        <h3 class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <MetricTooltip :metric="kpi.key">
            {{ kpi.key.toUpperCase() }}
          </MetricTooltip>
        </h3>
        <span
          class="font-mono text-2xl font-semibold leading-8 tabular-nums"
          :class="TONE_TEXT[kpi.tone]"
        >{{ kpi.value }}</span>
        <span
          v-if="kpi.goal != null"
          class="text-[11px] text-muted-foreground"
        >{{ t('goal', { goal: kpi.goal }) }}</span>
      </article>
    </div>

    <aside class="rounded-lg border-l-4 border-aeto-teal bg-aeto-teal/10 p-4">
      <p class="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground">
        <UIcon name="i-lucide-sparkles" class="size-4 text-aeto-teal-dark" />
        {{ t('verdict') }}
      </p>
      <p class="text-sm leading-relaxed text-foreground">
        {{ verdict || '—' }}
      </p>
    </aside>
  </section>
</template>

<i18n lang="yaml">
en:
  goal: "Goal ≥{goal}%"
  verdict: Verdict
es:
  goal: "Meta ≥{goal}%"
  verdict: Veredicto
</i18n>
