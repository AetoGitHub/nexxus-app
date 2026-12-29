import { useQuery } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import { personalReportsQueryKey } from '~/features/personal-report/composables/usePersonalReports'
import type { PersonalReport } from '~/features/personal-report/types/personal-report-api.types'

export function personalReportDetailKey(id: number | null) {
  return [...personalReportsQueryKey, 'detail', id] as const
}

/** Reporte completo (`GET /api/reports/personal/<id>/`). Sin `id` la consulta queda deshabilitada. */
export function usePersonalReportDetail(id: MaybeRefOrGetter<number | null>) {
  const { $api } = useNuxtApp()
  const reportId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => personalReportDetailKey(reportId.value)),
    queryFn: () => $api<PersonalReport>(`/api/reports/personal/${reportId.value}/`),
    enabled: computed(() => reportId.value != null),
    // 403/404 no se arreglan reintentando.
    retry: (count, error) => ![403, 404].includes((error as { status?: number }).status ?? 0) && count < 2,
  })
}
