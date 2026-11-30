import { useQueryClient } from '@tanstack/vue-query'
import { useNotificationCounts } from '~/features/notifications/composables/useNotificationCounts'
import {
  bumpUnreadNotificationCounts,
  notificationBadgeCount,
  notificationCountsQueryKey,
} from '~/features/notifications/utils/notification-counts.util'
import type { NotificationCounts } from '~/features/notifications/types/notification.types'

/** Contador de notificaciones: el total lo da el API; el canal solo lo actualiza. */
export function useNotificationState() {
  const queryClient = useQueryClient()
  const countsQuery = useNotificationCounts()
  const processedIds = useState<number[]>('notifications-processed-ids', () => [])

  const unreadCount = computed(() =>
    notificationBadgeCount(countsQuery.data.value),
  )

  const unreadCountLabel = computed(() =>
    unreadCount.value > 99 ? '99+' : String(unreadCount.value),
  )

  function hasProcessed(notificationId: number) {
    return processedIds.value.includes(notificationId)
  }

  function markProcessed(notificationId: number) {
    if (!hasProcessed(notificationId)) {
      processedIds.value = [...processedIds.value, notificationId]
    }
  }

  /**
   * +1 al conteo sin pedirlo al API. La consulta real usa la llave `['notifications','counts', adminQuery]`, así que se
   * actualizan todas las variantes por prefijo (antes se escribía en una llave sin `adminQuery` que nadie leía y la
   * campana no subía hasta el siguiente refresco).
   */
  function incrementUnread() {
    queryClient.setQueriesData<NotificationCounts>(
      { queryKey: notificationCountsQueryKey },
      current => (current ? bumpUnreadNotificationCounts(current) : current),
    )
  }

  function refreshCounts() {
    void queryClient.invalidateQueries({ queryKey: notificationCountsQueryKey })
  }

  function resetNotifications() {
    processedIds.value = []
    queryClient.removeQueries({ queryKey: notificationCountsQueryKey })
  }

  return {
    unreadCount,
    unreadCountLabel,
    hasProcessed,
    markProcessed,
    incrementUnread,
    refreshCounts,
    resetNotifications,
  }
}
