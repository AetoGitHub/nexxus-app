/**
 * Reporte personal semanal (`/api/reports/personal/`): una persona, una empresa y una semana (domingo a sábado).
 * Las métricas quedan congeladas al generarlo. Cualquier número puede venir en `null` (persona sin tareas).
 */

export type PersonalReportStatus = 'pending' | 'accepted' | 'rejected'

export type PersonalReportDirection = 'up' | 'down' | 'flat'

export type PersonalReportTaskKind = 'manual' | 'auto' | 'recurrent'

export type PersonalReportLoadStatus = 'available' | 'at_limit' | 'saturated'

export interface PersonalReportGoalValue {
  value: number | null
  goal: number | null
}

export interface PersonalReportDay {
  /** `YYYY-MM-DD` */
  date: string
  total: number | null
  completed: number | null
  tct: number | null
}

export interface PersonalReportComparable {
  value: number | null
  previous: number | null
  delta: number | null
  direction: PersonalReportDirection | null
}

export interface PersonalReportIndicators {
  tct: PersonalReportComparable & { goal: number | null, series: { start: string, value: number | null }[] }
  tc: PersonalReportComparable & { goal: number | null }
  created: PersonalReportComparable
  completed: PersonalReportComparable
  overdue: { value: number | null }
  tpr_days: { value: number | null }
  weighted_load: {
    points: number | null
    points_done: number | null
    capacity: number | null
    percentage: number | null
  }
  pending_load: {
    points: number | null
    capacity: number | null
    available: number | null
    percentage: number | null
    status: PersonalReportLoadStatus | null
  }
}

export interface PersonalReportCompletedTask {
  id: number
  short_description: string
  project: { id: number, name: string } | null
  kind: PersonalReportTaskKind
  finish_at: string | null
  limit_date: string | null
  resolution_days: number | null
  on_time: boolean | null
}

export interface PersonalReportMetrics {
  start: string
  end: string
  compare_start: string
  compare_end: string
  generated_at: string
  person: { id: number, name: string, username: string }
  kpis: {
    tct: PersonalReportGoalValue
    tc: PersonalReportGoalValue
    iur: PersonalReportGoalValue
    /** `value` en horas; `goal` siempre null. */
    tpr: PersonalReportGoalValue
  }
  verdict: string
  /** 7 días, de domingo a sábado. */
  daily: PersonalReportDay[]
  indicators: PersonalReportIndicators
  completed_tasks: PersonalReportCompletedTask[]
}

export interface PersonalReport {
  id: number
  company: number
  profile: number
  profile_name: string
  period_start: string
  period_end: string
  status: PersonalReportStatus
  /** true → la persona no puede usar la plataforma hasta responderlo (403 `must_answer_report`). */
  required?: boolean
  responded_at: string | null
  response_comment: string
  metrics: PersonalReportMetrics
}

/** POST generate/: todo opcional. Sin `user`, el del usuario en sesión; sin `date`, la semana actual. */
export interface GeneratePersonalReportPayload {
  user?: number
  company?: number
  /** `YYYY-MM-DD`: cualquier día de la semana deseada. */
  date?: string
  force?: boolean
}

/** GET/POST `generate_company/`: reportes de la compañía de la semana que acaba de terminar. */
export interface CompanyWeeklyReportsStatus {
  company: number
  /** `YYYY-MM-DD` (domingo) */
  period_start: string
  /** `YYYY-MM-DD` (sábado) */
  period_end: string
  generated: boolean
  generated_at: string | null
  generated_by: number | null
  reports_count: number
}

export interface RespondPersonalReportPayload {
  status: Exclude<PersonalReportStatus, 'pending'>
  /** Obligatorio al rechazar. */
  comment: string
}
