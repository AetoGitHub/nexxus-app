import type { CalendarDate } from '@internationalized/date'
import { currentWeekRange } from '~/features/tasks/utils/kanban/kanban-complete-filter.util'

export type KanbanCompleteFilterMode = 'week' | 'range' | 'all'

export interface KanbanCompleteDateRange {
  start: CalendarDate
  end: CalendarDate
}

/**
 * Estado del filtro de fecha de la columna Completado: semana actual (default),
 * rango elegido por el usuario, o todas (sin filtro). Vive separado de
 * `TaskListFilters` a propósito — solo debe afectar la lista y el conteo de
 * `complete`, nunca al resto de las columnas del Kanban.
 */
export function useKanbanCompleteDateFilter() {
  const mode = ref<KanbanCompleteFilterMode>('week')
  const range = ref<KanbanCompleteDateRange | null>(null)

  const query = computed<{ date_from: string, date_to: string } | undefined>(() => {
    if (mode.value === 'all') {
      return undefined
    }
    if (mode.value === 'range' && range.value) {
      return {
        date_from: range.value.start.toString(),
        date_to: range.value.end.toString(),
      }
    }
    return currentWeekRange()
  })

  return { mode, range, query }
}

/**
 * Filtro de fecha límite de la columna Pendiente (mismos 3 botones que Completado):
 * - `week` (default): todas las vencidas + lo que vence hasta el sábado de esta semana (solo `limit_date_to`).
 * - `range`: rango elegido (`limit_date_from` y `limit_date_to`).
 * - `all`: sin límite de fecha; la API trae todo paginado.
 *
 * Vive en `useState` para conservarse al abrir una tarea y regresar; se limpia al cerrar sesión (ver `useAuth`).
 */
export function useKanbanPendingDateFilter() {
  const mode = useState<KanbanCompleteFilterMode>('kanban-pending-date-mode', () => 'week')
  const range = useState<KanbanCompleteDateRange | null>('kanban-pending-date-range', () => null)

  const query = computed<Record<string, string>>(() => {
    const params: Record<string, string> = {}
    if (mode.value === 'all') {
      return params
    }
    if (mode.value === 'range' && range.value) {
      params.limit_date_from = range.value.start.toString()
      params.limit_date_to = range.value.end.toString()
      return params
    }
    params.limit_date_to = currentWeekRange().date_to
    return params
  })

  return { mode, range, query }
}
