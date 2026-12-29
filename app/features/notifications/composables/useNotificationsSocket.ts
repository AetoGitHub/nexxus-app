import { pushTaskDetail } from '~/features/tasks/utils/task-detail-nav.util'
import { FetchError } from 'ofetch'
import { useQueryClient } from '@tanstack/vue-query'
import { useNotificationDetail } from '~/features/notifications/composables/useNotificationDetail'
import { useNotificationSound } from '~/features/notifications/composables/useNotificationSound'
import { useNotificationState } from '~/features/notifications/composables/useNotificationState'
import { useMarkNotificationRead } from '~/features/notifications/composables/useMarkNotificationRead'
import { notificationListQueryKey } from '~/features/notifications/utils/notification-counts.util'
import { notificationTarget } from '~/features/notifications/utils/notification-key.util'
import { personalReportsQueryKey } from '~/features/personal-report/composables/usePersonalReports'
import type {
  AppNotification,
  NotificationSocketEvent,
  NotificationToastKind,
} from '~/features/notifications/types/notification.types'
import { useSessionClosing } from '~/shared/composables/useSessionClosing'
import { useWsTicket } from '~/shared/composables/useWsTicket'
import { useWsBaseUrl } from '~/shared/utils/api'

const pendingNotificationIds = new Set<number>()

function isNotificationSocketEvent(value: unknown): value is NotificationSocketEvent {
  if (typeof value !== 'object' || value == null) {
    return false
  }

  const event = value as Partial<NotificationSocketEvent>
  return (event.event === 'notification_message' || event.event === 'new_notification' || event.event === 'notification_mention')
    && typeof event.notification_pk === 'number'
    && Number.isInteger(event.notification_pk)
    && event.notification_pk > 0
}

function resolveToastKind(
  notification: AppNotification,
  socketEvent: NotificationSocketEvent,
): NotificationToastKind {
  const key = notification.key.trim().toLowerCase()

  if (key === 'task_mention' || socketEvent.event === 'notification_mention') {
    return 'mention'
  }
  // Va antes que las demás: `personal_report_ready` no tiene tarea y su clave no debe caer en «updated» ni «created».
  if (key === 'personal_report_ready') {
    return 'report'
  }
  if (key.includes('token')) {
    return 'token'
  }
  if (key.includes('message')) {
    return 'message'
  }
  if (key.includes('assign') || key.includes('created')) {
    return 'assigned'
  }
  if (key.includes('updated') || key.includes('update')) {
    return 'updated'
  }
  return socketEvent.event === 'notification_message' ? 'message' : 'generic'
}

/**
 * Canal global de notificaciones. Cada frame consulta su detalle, actualiza
 * el conteo del API y muestra un toast traducido según `notification.key`.
 */
export function useNotificationsSocket() {
  const wsBaseUrl = useWsBaseUrl()
  const { requestTicket, isSessionStillValid } = useWsTicket()
  const { isLoggedIn, checkBlocking } = useAuth()
  const sessionClosing = useSessionClosing()
  const route = useRoute()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { fetchNotification } = useNotificationDetail()
  const {
    hasProcessed,
    markProcessed,
    incrementUnread,
    refreshCounts,
    resetNotifications,
  } = useNotificationState()
  const { playNotificationSound } = useNotificationSound()
  const markRead = useMarkNotificationRead()
  const toast = useToast()
  const { t } = useI18n()

  let socket: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let stableTimer: ReturnType<typeof setTimeout> | null = null
  let reconnectAttempt = 0
  let ticketAuthRetryUsed = false
  let generation = 0
  let disposed = false

  function clearTimers() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (stableTimer) {
      clearTimeout(stableTimer)
      stableTimer = null
    }
  }

  function closeCurrentSocket() {
    generation += 1
    clearTimers()

    if (
      socket
      && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
    ) {
      socket.close(1000)
    }
    socket = null
  }

  function scheduleReconnect(immediate = false) {
    if (disposed || !isLoggedIn.value) {
      return
    }

    reconnectAttempt += 1
    const baseDelay = immediate
      ? 0
      : Math.min(1000 * 2 ** (reconnectAttempt - 1), 30_000)
    const delay = immediate
      ? 0
      : Math.round(baseDelay * (0.75 + Math.random() * 0.5))

    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      void connect()
    }, delay)
  }

  function showNotificationToast(
    notification: AppNotification,
    socketEvent: NotificationSocketEvent,
  ) {
    const kind = resolveToastKind(notification, socketEvent)
    const meta = {
      mention: {
        title: 'notifications.mention.title',
        description: 'notifications.mention.description',
        icon: 'i-lucide-at-sign',
      },
      assigned: {
        title: 'notifications.assigned.title',
        description: 'notifications.assigned.description',
        icon: 'i-lucide-clipboard-check',
      },
      updated: {
        title: 'notifications.updated.title',
        description: 'notifications.updated.description',
        icon: 'i-lucide-refresh-cw',
      },
      message: {
        title: 'notifications.message.title',
        description: 'notifications.message.description',
        icon: 'i-lucide-message-circle',
      },
      token: {
        title: 'notifications.token.title',
        description: 'notifications.token.description',
        icon: 'i-lucide-pointer',
      },
      report: {
        title: 'notifications.report.title',
        description: 'notifications.report.description',
        icon: 'i-lucide-file-text',
      },
      generic: {
        title: 'notifications.generic.title',
        description: 'notifications.generic.description',
        icon: 'i-lucide-bell',
      },
    }[kind]

    // Destino del clic: su tarea o, sin tarea (`personal_report_ready`), su reporte semanal (que se marca leída).
    const target = notificationTarget(notification)
    const openTask = target == null
      ? undefined
      : () => {
          if (target.kind === 'report') {
            if (!notification.read) {
              markRead.mutate(notification.id)
            }
            void navigateTo(`/reportes-semanales/${target.id}`)
            return
          }
          void queryClient.invalidateQueries({
            queryKey: ['tasks', 'messages', target.id],
          })
          // La tarea es su propia página (/tasks/:id); «← Regresar» vuelve a donde estaba.
          void pushTaskDetail(router, route, target.id)
        }

    playNotificationSound()
    const toastOptions = {
      title: t(meta.title),
      description: notification.message.trim() || t(meta.description),
      icon: meta.icon,
      // El dedo señalando de Lucide apunta hacia arriba: se gira para que apunte a la derecha (👉).
      ...(kind === 'token' ? { ui: { icon: 'rotate-90' } } : {}),
      color: 'primary',
      onClick: openTask,
      // El reporte semanal se revisa y se acepta: dura más y trae un botón que lo abre.
      ...(kind === 'report'
        ? {
            duration: 10_000,
            actions: openTask
              ? [{ label: t('notifications.report.open'), color: 'primary' as const, variant: 'solid' as const, onClick: openTask }]
              : [],
          }
        : {}),
      // La mención es un aviso destacado: dura más y trae un botón que abre la tarea.
      ...(kind === 'mention'
        ? {
            duration: 10_000,
            actions: openTask
              ? [{ label: t('notifications.mention.open'), color: 'primary' as const, variant: 'solid' as const, onClick: openTask }]
              : [],
          }
        : {}),
    } as const

    toast.add(toastOptions)
  }

  async function handleNotification(socketEvent: NotificationSocketEvent) {
    const notificationId = socketEvent.notification_pk
    // Tipo apagado por el usuario: llega igual, pero no se pide el detalle ni se muestra toast ni suena; solo se
    // refresca el conteo.
    if (socketEvent.show === false) {
      refreshCounts()
      // Sí entra al historial: el panel de notificaciones (Configuración) la muestra como «Silenciada» sin recargar.
      void queryClient.invalidateQueries({ queryKey: notificationListQueryKey, type: 'active' })
      // Sin el detalle no se sabe su tipo: pudo ser un reporte semanal silenciado, así que el contador de
      // «Mis reportes» se pide de nuevo (consulta ligera).
      void queryClient.invalidateQueries({ queryKey: personalReportsQueryKey, type: 'active' })
      // … y si era obligatorio, se lleva a confirmarlo de una vez.
      void checkBlocking()
      return
    }
    if (hasProcessed(notificationId) || pendingNotificationIds.has(notificationId)) {
      return
    }

    pendingNotificationIds.add(notificationId)
    try {
      const notification = await fetchNotification(notificationId)
      if (disposed || hasProcessed(notification.id)) {
        return
      }

      markProcessed(notification.id)
      if (!notification.read) {
        incrementUnread()
      }
      // Mencionaron al usuario: se vuelven a pedir las listas para que la tarea aparezca resaltada sin recargar.
      if (socketEvent.event === 'notification_mention') {
        void queryClient.invalidateQueries({
          queryKey: ['tasks'],
          type: 'active',
          predicate: query => query.queryKey[1] !== 'messages',
        })
      }
      void queryClient.invalidateQueries({ queryKey: notificationListQueryKey })
      // Llegó un reporte semanal: se refresca el contador de pendientes del menú y las listas de reportes.
      if (notification.key === 'personal_report_ready') {
        void queryClient.invalidateQueries({ queryKey: personalReportsQueryKey })
        // Si es obligatorio, se lleva a confirmarlo sin esperar a que otra llamada falle.
        void checkBlocking()
      }
      showNotificationToast(notification, socketEvent)
    }
    catch {
      // Un detalle fallido no debe romper el canal ni mostrar datos incompletos. Pudo fallar porque la API quedó
      // bloqueada (p. ej. llegó un reporte obligatorio): se revisa sin provocar más errores.
      void checkBlocking()
    }
    finally {
      pendingNotificationIds.delete(notificationId)
    }
  }

  async function connect() {
    const currentGeneration = ++generation

    let ticket: string
    try {
      ticket = (await requestTicket()).ticket
    }
    catch (error) {
      if (disposed || currentGeneration !== generation) {
        return
      }
      if (error instanceof FetchError && error.status === 401) {
        return
      }
      scheduleReconnect()
      return
    }

    if (disposed || currentGeneration !== generation) {
      return
    }

    const nextSocket = new WebSocket(
      `${wsBaseUrl}/ws/notifications/?ticket=${encodeURIComponent(ticket)}`,
    )
    socket = nextSocket

    nextSocket.onopen = () => {
      if (disposed || currentGeneration !== generation) {
        nextSocket.close(1000)
        return
      }

      refreshCounts()
      stableTimer = setTimeout(() => {
        reconnectAttempt = 0
        ticketAuthRetryUsed = false
        stableTimer = null
      }, 5000)
    }

    nextSocket.onmessage = (message) => {
      let event: unknown
      try {
        event = JSON.parse(String(message.data))
      }
      catch {
        return
      }

      if (isNotificationSocketEvent(event)) {
        void handleNotification(event)
      }
    }

    nextSocket.onclose = (event) => {
      if (socket === nextSocket) {
        socket = null
      }
      if (disposed || currentGeneration !== generation) {
        return
      }

      if (stableTimer) {
        clearTimeout(stableTimer)
        stableTimer = null
      }

      if (event.code === 1000) {
        return
      }

      if (event.code === 4403) {
        // Sin acceso: no se reconecta. Si fue un logout en otro dispositivo, el 401 de este sondeo manda al login.
        if (!sessionClosing.value) {
          void isSessionStillValid()
        }
        return
      }

      if (event.code === 4401) {
        if (ticketAuthRetryUsed) {
          return
        }
        ticketAuthRetryUsed = true
        scheduleReconnect(true)
        return
      }

      scheduleReconnect()
    }

    nextSocket.onerror = () => {
      // `onclose` centraliza la política de reconexión.
    }
  }

  watch(isLoggedIn, (loggedIn) => {
    if (!import.meta.client) {
      return
    }

    closeCurrentSocket()
    reconnectAttempt = 0
    ticketAuthRetryUsed = false

    if (loggedIn) {
      void connect()
      return
    }

    resetNotifications()
    pendingNotificationIds.clear()
  }, { immediate: true })

  // Logout propio en curso: se cierra con 1000 antes de que el backend cierre con 4403.
  watch(sessionClosing, (closing) => {
    if (closing) {
      closeCurrentSocket()
    }
  })

  onScopeDispose(() => {
    disposed = true
    closeCurrentSocket()
  })
}
