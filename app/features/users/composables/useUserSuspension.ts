import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import type { PaginatedResponse } from '~/shared/types/api.types'
import type { UserSuspension, UserSuspensionResponse } from '~/features/users/types/user.types'
import { dashboardQueryKey } from '~/features/dashboard/composables/useDashboardApi'

/**
 * Suspender / reactivar usuarios (`master.can_suspend_users`). Al suspender, el backend cierra sus sesiones y no lo
 * deja entrar hasta reactivarlo; sus tareas y datos no se tocan. Cada periodo queda en su historial.
 */
function useRefreshAfterSuspension() {
  const queryClient = useQueryClient()
  return (profileId: number) => {
    void queryClient.invalidateQueries({ queryKey: ['auth-profiles'] })
    void queryClient.invalidateQueries({ queryKey: ['user-suspensions', profileId] })
    // Rendimiento individual muestra «Suspendido» y descuenta esos días.
    void queryClient.invalidateQueries({ queryKey: dashboardQueryKey })
  }
}

export function useSuspendUser() {
  const { $api } = useNuxtApp()
  const toast = useToast()
  const { t } = useI18n()
  const refresh = useRefreshAfterSuspension()

  return useMutation({
    mutationFn: ({ id, reason }: { id: number, reason?: string }) =>
      $api<UserSuspensionResponse>(`/api/auth/profiles/${id}/suspend/`, {
        method: 'POST',
        body: reason?.trim() ? { reason: reason.trim() } : {},
      }),
    onSuccess: (_data, { id }) => {
      refresh(id)
      toast.add({
        title: t('configuration.user.suspension.suspendedTitle'),
        description: t('configuration.user.suspension.suspendedDescription'),
        color: 'success',
        icon: 'i-lucide-user-x',
      })
    },
    onError: (error) => {
      toast.add({
        title: t('configuration.user.suspension.errorTitle'),
        description: parseFetchError(error),
        color: 'error',
        icon: 'i-lucide-circle-alert',
      })
    },
  })
}

export function useReactivateUser() {
  const { $api } = useNuxtApp()
  const toast = useToast()
  const { t } = useI18n()
  const refresh = useRefreshAfterSuspension()

  return useMutation({
    mutationFn: ({ id }: { id: number }) =>
      $api<UserSuspensionResponse>(`/api/auth/profiles/${id}/reactivate/`, { method: 'POST' }),
    onSuccess: (_data, { id }) => {
      refresh(id)
      toast.add({
        title: t('configuration.user.suspension.reactivatedTitle'),
        description: t('configuration.user.suspension.reactivatedDescription'),
        color: 'success',
        icon: 'i-lucide-user-check',
      })
    },
    onError: (error) => {
      toast.add({
        title: t('configuration.user.suspension.errorTitle'),
        description: parseFetchError(error),
        color: 'error',
        icon: 'i-lucide-circle-alert',
      })
    },
  })
}

/** Historial de suspensiones de un usuario, de la más reciente a la más antigua. */
export function useUserSuspensions(
  profileId: MaybeRefOrGetter<number | null | undefined>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const { $api } = useNuxtApp()
  const id = computed(() => toValue(profileId) ?? null)

  return useQuery({
    queryKey: computed(() => ['user-suspensions', id.value]),
    enabled: computed(() => id.value != null && toValue(enabled)),
    queryFn: async () => {
      const response = await $api<PaginatedResponse<UserSuspension>>(
        `/api/auth/profiles/${id.value}/suspensions/`,
        { query: { page_size: 100 } },
      )
      return response.results
    },
  })
}
