import { useQuery } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import type { PersonalReport, PersonalReportStatus } from '~/features/personal-report/types/personal-report-api.types'
import type { PaginatedResponse } from '~/shared/types/api.types'
import { extractResults } from '~/shared/utils/paginated.util'

export const personalReportsQueryKey = ['personal-reports'] as const

export interface PersonalReportsFilters {
  user?: number | null
  status?: PersonalReportStatus | null
  /** `YYYY-MM-DD`: semanas que empiezan desde / hasta este día. */
  dateFrom?: string | null
  dateTo?: string | null
}

/**
 * Reportes personales visibles (`GET /api/reports/personal/`), del más reciente al más antiguo. Trae la primera página
 * (100), suficiente para la lista de semanas. Sin `user` la consulta queda deshabilitada, salvo con `allUsers`
 * (reportes del equipo: el backend solo devuelve los de otros con `task.can_report_individual`).
 */
export function usePersonalReports(
  filters: MaybeRefOrGetter<PersonalReportsFilters>,
  options: { allUsers?: boolean, enabled?: MaybeRefOrGetter<boolean> } = {},
) {
  const { $api } = useNuxtApp()
  const current = computed(() => toValue(filters))

  const query = useQuery({
    queryKey: computed(() => [...personalReportsQueryKey, 'list', current.value]),
    queryFn: () => {
      const params: Record<string, string | number> = {}
      if (current.value.user != null) {
        params.user = current.value.user
      }
      if (current.value.status) {
        params.status = current.value.status
      }
      if (current.value.dateFrom) {
        params.date_from = current.value.dateFrom
      }
      if (current.value.dateTo) {
        params.date_to = current.value.dateTo
      }
      return $api<PaginatedResponse<PersonalReport>>('/api/reports/personal/', { query: params })
    },
    enabled: computed(() =>
      toValue(options.enabled ?? true) && (options.allUsers === true || current.value.user != null),
    ),
  })

  const reports = computed(() => extractResults(query.data.value))

  return { ...query, reports }
}

/** Cuántos reportes propios faltan por responder (contador del menú). */
export function usePendingPersonalReportsCount() {
  const { user } = useAuth()
  const { reports } = usePersonalReports(() => ({ user: user.value?.id ?? null, status: 'pending' }))
  return computed(() => reports.value.length)
}
