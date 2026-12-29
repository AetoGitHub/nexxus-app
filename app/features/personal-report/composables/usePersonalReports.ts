import { useQuery } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import type { PersonalReport, PersonalReportStatus } from '~/features/personal-report/types/personal-report-api.types'
import type { PaginatedResponse } from '~/shared/types/api.types'
import { extractResults } from '~/shared/utils/paginated.util'

export const personalReportsQueryKey = ['personal-reports'] as const

export interface PersonalReportsFilters {
  user?: number | null
  status?: PersonalReportStatus | null
}

/**
 * Reportes personales visibles (`GET /api/reports/personal/`), del más reciente al más antiguo. Trae la primera página
 * (100), suficiente para la lista de semanas. Sin `user` la consulta queda deshabilitada.
 */
export function usePersonalReports(filters: MaybeRefOrGetter<PersonalReportsFilters>) {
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
      return $api<PaginatedResponse<PersonalReport>>('/api/reports/personal/', { query: params })
    },
    enabled: computed(() => current.value.user != null),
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
