import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { personalReportDetailKey } from '~/features/personal-report/composables/usePersonalReportDetail'
import { personalReportsQueryKey } from '~/features/personal-report/composables/usePersonalReports'
import type {
  GeneratePersonalReportPayload,
  PersonalReport,
  RespondPersonalReportPayload,
} from '~/features/personal-report/types/personal-report-api.types'

/**
 * Genera (o regresa el ya guardado) el reporte de una semana: `POST /api/reports/personal/generate/`.
 * Sin body, el del usuario en sesión y la semana actual.
 */
export function useGeneratePersonalReport() {
  const { $api } = useNuxtApp()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: GeneratePersonalReportPayload = {}) =>
      $api<PersonalReport>('/api/reports/personal/generate/', { method: 'POST', body: payload }),
    onSuccess: (report) => {
      queryClient.setQueryData(personalReportDetailKey(report.id), report)
      void queryClient.invalidateQueries({ queryKey: [...personalReportsQueryKey, 'list'] })
    },
  })
}

/** Acepta o rechaza el reporte propio (una sola vez): `POST /api/reports/personal/<id>/respond/`. */
export function useRespondPersonalReport() {
  const { $api } = useNuxtApp()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...body }: RespondPersonalReportPayload & { id: number }) =>
      $api<PersonalReport>(`/api/reports/personal/${id}/respond/`, { method: 'POST', body }),
    onSuccess: (report) => {
      // La respuesta ya es el reporte actualizado: se pinta sin volver a pedirlo.
      queryClient.setQueryData(personalReportDetailKey(report.id), report)
      void queryClient.invalidateQueries({ queryKey: [...personalReportsQueryKey, 'list'] })
    },
  })
}
