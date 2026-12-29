import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import { personalReportsQueryKey } from '~/features/personal-report/composables/usePersonalReports'
import type { CompanyWeeklyReportsStatus } from '~/features/personal-report/types/personal-report-api.types'

/** Clave por compañía: al cambiar de empresa seleccionada cambia la clave y se pide de nuevo. */
export function companyWeeklyReportsKey(companyId: number | null) {
  return [...personalReportsQueryKey, 'company-run', companyId] as const
}

/**
 * Botón «Generar reportes de la semana» de los managers (`task.can_report_individual_created`):
 * `GET /api/reports/personal/generate_company/` dice si ya se generó la semana que acaba de terminar y
 * `POST` la genera para toda la compañía (una vez por semana). Sin `company`, el backend usa la seleccionada.
 */
export function useCompanyWeeklyReports(enabled: MaybeRefOrGetter<boolean>) {
  const { $api } = useNuxtApp()
  const queryClient = useQueryClient()
  const { selectedCompanyId } = useAuth()

  const status = useQuery({
    queryKey: computed(() => companyWeeklyReportsKey(selectedCompanyId.value)),
    queryFn: () => $api<CompanyWeeklyReportsStatus>('/api/reports/personal/generate_company/', {
      query: selectedCompanyId.value != null ? { company: selectedCompanyId.value } : {},
    }),
    enabled: computed(() => toValue(enabled)),
    retry: false,
  })

  const generate = useMutation({
    mutationFn: () => $api<CompanyWeeklyReportsStatus>('/api/reports/personal/generate_company/', {
      method: 'POST',
      body: selectedCompanyId.value != null ? { company: selectedCompanyId.value } : {},
      // Puede tardar hasta un minuto en empresas grandes: sin reintentos automáticos.
      retry: 0,
    }),
    retry: false,
    onSuccess: (data) => {
      queryClient.setQueryData(companyWeeklyReportsKey(selectedCompanyId.value), data)
      void queryClient.invalidateQueries({ queryKey: [...personalReportsQueryKey, 'list'] })
    },
  })

  return { status, generate }
}
