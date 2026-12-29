import type { DashboardTone } from '~/features/dashboard/types/dashboard.types'
import type {
  PersonalReportLoadStatus,
  PersonalReportStatus,
  PersonalReportTaskKind,
} from '~/features/personal-report/types/personal-report-api.types'

/** Modelo de vista del reporte personal: todo ya formateado (los `null` llegan como `—`). */

export type PersonalReportKpiKey = 'tct' | 'tc' | 'iur' | 'tpr'

export interface PersonalReportKpiView {
  key: PersonalReportKpiKey
  value: string
  tone: DashboardTone
  /** Meta en número; null = sin línea de meta (TPR). */
  goal: number | null
}

export interface PersonalReportDayView {
  date: string
  /** «Lun», «Mar»… */
  label: string
  total: string
  percent: string
  /** Ancho de la barra, 0–100. */
  bar: number
  tone: DashboardTone
  best: boolean
  belowGoal: boolean
}

export interface PersonalReportComparisonView {
  direction: 'up' | 'down' | 'flat'
  amount: string
}

export interface PersonalReportLoadView {
  value: string
  bar: number
  tone: DashboardTone
}

export interface PersonalReportIndicatorsView {
  tct: { value: string, tone: DashboardTone, goal: number | null, series: (number | null)[] }
  tc: { value: string, tone: DashboardTone, goal: number | null, series: (number | null)[] }
  created: { value: string, comparison: PersonalReportComparisonView | null }
  completed: { value: string, comparison: PersonalReportComparisonView | null }
  overdue: { value: string, alert: boolean }
  resolution: { value: string }
  weightedLoad: PersonalReportLoadView
  pendingLoad: PersonalReportLoadView & { status: PersonalReportLoadStatus | null }
}

export interface PersonalReportTaskView {
  id: number
  index: number
  name: string
  project: string | null
  kind: PersonalReportTaskKind
  date: string
  days: string
  onTime: boolean | null
}

export interface PersonalReportView {
  id: number
  profileId: number
  personName: string
  username: string
  /** «Semana del 27/12 al 02/01/2027» (sin el prefijo: lo pone la traducción). */
  weekFrom: string
  weekTo: string
  /** Período corto «27/12 – 02/01» (firma y texto legal). */
  periodShort: string
  generatedAt: string
  kpis: PersonalReportKpiView[]
  verdict: string
  days: PersonalReportDayView[]
  indicators: PersonalReportIndicatorsView
  tasks: PersonalReportTaskView[]
  status: PersonalReportStatus
  respondedAt: string | null
  responseComment: string
  /** Folio de la firma: `NX-FRM-2026-0012`. */
  folio: string
}
