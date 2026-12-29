import type { DashboardTone } from '~/features/dashboard/types/dashboard.types'
import { LOAD_STATUS_TONE, NO_DATA, formatPercent } from '~/features/dashboard/utils/dashboard.util'
import type {
  PersonalReport,
  PersonalReportComparable,
  PersonalReportDay,
} from '~/features/personal-report/types/personal-report-api.types'
import type {
  PersonalReportComparisonView,
  PersonalReportDayView,
  PersonalReportView,
} from '~/features/personal-report/types/personal-report.types'

/** Distancia a la meta (en puntos) que todavía cuenta como «cerca» (ámbar) y no como rojo. */
const NEAR_GOAL_MARGIN = 15

/** `YYYY-MM-DD` como fecha local: `new Date('2026-12-27')` la tomaría en UTC y en México caería un día antes. */
function parseDay(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year!, (month ?? 1) - 1, day ?? 1)
}

/** `27/12` */
function formatDayMonth(date: Date, locale: string): string {
  return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })
}

/** `02/01/2027` */
function formatFullDate(date: Date, locale: string): string {
  return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Fecha y hora local de un ISO: `29/12/2026, 2:31:09 p.m.`. */
export function formatDateTime(iso: string | null | undefined, locale: string): string {
  if (!iso) {
    return NO_DATA
  }
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? NO_DATA : date.toLocaleString(locale)
}

/** Número con hasta 1 decimal, sin ceros sobrantes (`2.0` → `2`). */
function formatNumber(value: number | null | undefined, unit = ''): string {
  return value == null ? NO_DATA : `${Number(value.toFixed(1)) + 0}${unit}`
}

/** `3.8h`: TPR siempre con 1 decimal. */
function formatTpr(value: number | null | undefined): string {
  return value == null ? NO_DATA : `${value.toFixed(1)}h`
}

/** Verde si alcanza la meta; ámbar si está cerca; rojo si no. Sin valor o sin meta no juzga. */
export function goalTone(value: number | null | undefined, goal: number | null | undefined): DashboardTone {
  if (value == null) {
    return 'neutral'
  }
  if (goal == null) {
    return 'good'
  }
  if (value >= goal) {
    return 'excellent'
  }
  return value >= goal - NEAR_GOAL_MARGIN ? 'warning' : 'danger'
}

function clampBar(value: number | null | undefined): number {
  return value == null ? 0 : Math.min(100, Math.max(0, value))
}

function comparisonOf(indicator: PersonalReportComparable): PersonalReportComparisonView | null {
  if (!indicator.direction || indicator.delta == null) {
    return null
  }
  return { direction: indicator.direction, amount: formatNumber(Math.abs(indicator.delta)) }
}

/** Lunes a viernes siempre; sábado y domingo solo si tuvieron tareas. */
function buildDays(daily: PersonalReportDay[], tctGoal: number | null, locale: string): PersonalReportDayView[] {
  const visible = daily.filter((day) => {
    const weekday = parseDay(day.date).getDay()
    return (weekday !== 0 && weekday !== 6) || (day.total ?? 0) > 0
  })
  const best = visible.reduce<PersonalReportDay | null>(
    (top, day) => (day.tct != null && (top?.tct == null || day.tct > top.tct) ? day : top),
    null,
  )

  return visible.map((day) => {
    const label = parseDay(day.date).toLocaleDateString(locale, { weekday: 'short' }).replace('.', '')
    return {
      date: day.date,
      label: label.charAt(0).toUpperCase() + label.slice(1),
      total: day.total == null ? NO_DATA : String(day.total),
      percent: formatPercent(day.tct),
      bar: clampBar(day.tct),
      tone: goalTone(day.tct, tctGoal),
      best: best != null && day.date === best.date,
      belowGoal: day.tct != null && tctGoal != null && day.tct < tctGoal,
    }
  })
}

export function buildPersonalReportView(report: PersonalReport, locale: string): PersonalReportView {
  const { metrics } = report
  const { kpis, indicators } = metrics
  const start = parseDay(metrics.start || report.period_start)
  const end = parseDay(metrics.end || report.period_end)
  const tctSeries = (indicators.tct.series ?? []).map(point => point.value)

  return {
    id: report.id,
    profileId: report.profile,
    personName: report.profile_name || metrics.person?.name || '',
    username: metrics.person?.username ?? '',
    weekFrom: formatDayMonth(start, locale),
    weekTo: formatFullDate(end, locale),
    periodShort: `${formatDayMonth(start, locale)} – ${formatDayMonth(end, locale)}`,
    generatedAt: formatDateTime(metrics.generated_at, locale),
    kpis: [
      { key: 'tct', value: formatPercent(kpis.tct.value), tone: goalTone(kpis.tct.value, kpis.tct.goal), goal: kpis.tct.goal },
      { key: 'tc', value: formatPercent(kpis.tc.value), tone: goalTone(kpis.tc.value, kpis.tc.goal), goal: kpis.tc.goal },
      { key: 'iur', value: formatPercent(kpis.iur.value), tone: goalTone(kpis.iur.value, kpis.iur.goal), goal: kpis.iur.goal },
      { key: 'tpr', value: formatTpr(kpis.tpr.value), tone: kpis.tpr.value == null ? 'neutral' : 'good', goal: null },
    ],
    verdict: metrics.verdict ?? '',
    days: buildDays(metrics.daily ?? [], kpis.tct.goal, locale),
    indicators: {
      tct: {
        value: formatPercent(indicators.tct.value),
        tone: goalTone(indicators.tct.value, indicators.tct.goal),
        goal: indicators.tct.goal,
        series: tctSeries,
      },
      tc: {
        value: formatPercent(indicators.tc.value),
        tone: goalTone(indicators.tc.value, indicators.tc.goal),
        goal: indicators.tc.goal,
        series: tctSeries,
      },
      created: { value: formatNumber(indicators.created.value), comparison: comparisonOf(indicators.created) },
      completed: { value: formatNumber(indicators.completed.value), comparison: comparisonOf(indicators.completed) },
      overdue: { value: formatNumber(indicators.overdue.value), alert: (indicators.overdue.value ?? 0) > 0 },
      resolution: { value: formatNumber(indicators.tpr_days.value, 'd') },
      weightedLoad: {
        value: indicators.weighted_load.points == null || indicators.weighted_load.capacity == null
          ? NO_DATA
          : `${formatNumber(indicators.weighted_load.points)}/${formatNumber(indicators.weighted_load.capacity)}`,
        bar: clampBar(indicators.weighted_load.percentage),
        tone: 'good',
      },
      pendingLoad: {
        value: indicators.pending_load.available == null || indicators.pending_load.capacity == null
          ? NO_DATA
          : `${formatNumber(indicators.pending_load.available)}/${formatNumber(indicators.pending_load.capacity)}`,
        bar: clampBar(indicators.pending_load.percentage),
        tone: indicators.pending_load.status ? LOAD_STATUS_TONE[indicators.pending_load.status] : 'neutral',
        status: indicators.pending_load.status,
      },
    },
    tasks: (metrics.completed_tasks ?? []).map((task, index) => ({
      id: task.id,
      index: index + 1,
      name: task.short_description,
      project: task.project?.name ?? null,
      kind: task.kind,
      date: task.finish_at ? formatDayMonth(new Date(task.finish_at), locale) : NO_DATA,
      days: task.resolution_days == null ? NO_DATA : `${Math.round(task.resolution_days)}d`,
      onTime: task.on_time,
    })),
    status: report.status,
    respondedAt: report.responded_at ? formatDateTime(report.responded_at, locale) : null,
    responseComment: report.response_comment ?? '',
    folio: `NX-FRM-${end.getFullYear()}-${String(report.id).padStart(4, '0')}`,
  }
}

/** Extremos de una semana `YYYY-MM-DD`: `{ from: '20/12', to: '26/12/2026' }`. */
export function formatWeekBounds(start: string, end: string, locale: string): { from: string, to: string } {
  return { from: formatDayMonth(parseDay(start), locale), to: formatFullDate(parseDay(end), locale) }
}

/** Etiqueta de la semana en listas: «27/12 – 02/01/2027». */
export function formatReportWeek(report: Pick<PersonalReport, 'period_start' | 'period_end'>, locale: string): string {
  return `${formatDayMonth(parseDay(report.period_start), locale)} – ${formatFullDate(parseDay(report.period_end), locale)}`
}
