import type {
  ApiDirection,
  DashboardApiCompare,
  DashboardApiPeriod,
} from '~/features/dashboard/types/dashboard-api.types'

/** Semáforo de un indicador: `excellent` ≥ meta, `good` bueno, `warning` atención, `danger` crítico, `neutral` sin juicio. */
export type DashboardTone = 'neutral' | 'excellent' | 'good' | 'warning' | 'danger'

export type DashboardDirection = NonNullable<ApiDirection>

/** Periodos que se eligen con los botones; el rango personalizado va aparte (`DashboardDateRange`). */
export type DashboardPeriod = Exclude<DashboardApiPeriod, 'custom'>

/** Rango personalizado (`YYYY-MM-DD`, inclusivo). */
export interface DashboardDateRange {
  start: string
  end: string
}

/** `mine` = solo las tareas donde el usuario está asignado (`my_tasks=true`); `team` = todo el equipo. */
export type DashboardScope = 'mine' | 'team'

export type DashboardCompare = DashboardApiCompare

export interface DashboardBadge {
  /** Clave i18n del texto (ej. `dashboard.badges.aboveTarget`). */
  labelKey: string
  params?: Record<string, string | number>
  tone: DashboardTone
}

export interface DashboardDelta {
  /** Texto ya formateado (ej. `+8pp`, `-0.8h`). */
  value: string
  direction: DashboardDirection
  tone: DashboardTone
}

/** Indicador con valor, variación y tendencia (tarjetas de KPI y el principal). */
export interface DashboardKpi {
  /** Identifica el texto en `dashboard.kpis.<key>`. */
  key: string
  /** Ya formateado; `—` cuando no hay datos. */
  value: string
  tone: DashboardTone
  badge?: DashboardBadge
  /** `null` cuando no se compara o no hay con qué comparar. */
  delta: DashboardDelta | null
  /** Meta que se muestra junto a la variación (`meta ≥85%`). */
  goal?: number
  /** Conteo crudo bajo el valor (TC: «70 de 468»); `labelKey` es la clave i18n. */
  detail?: { labelKey: string, params: Record<string, string | number> }
  /** Los `null` cortan la línea. */
  series: (number | null)[]
  /** Texto chico al pie de la tarjeta (maqueta UX-07); `labelKey` es la clave i18n. */
  foot?: { labelKey: string, params: Record<string, string | number> }
  /** Valor crudo de la variación (para textos como «28 menos que…»). */
  rawDelta?: number | null
}

/** Métricas con tooltip: cada una tiene `title` y `description` en `dashboard.metrics.<llave>`. */
export type MetricKey =
  | 'tct' | 'tc' | 'tc_worked' | 'iur' | 'tpr' | 'ica' | 'tasks_created'
  | 'weighted_load' | 'pending_load' | 'distribution' | 'tc_distribution'
  | 'created' | 'created_completed' | 'trend'
  | 'completed' | 'active' | 'overdue' | 'urgent' | 'members'
  | 'load_distribution'
