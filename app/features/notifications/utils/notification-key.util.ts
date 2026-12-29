import type { AppNotification } from '~/features/notifications/types/notification.types'
import { NOTIFICATION_TYPES, notificationTypeMeta } from '~/features/notifications/utils/notification-types.util'

/** Claves por las que se puede filtrar la lista de notificaciones: todas las del catálogo. */
export const NOTIFICATION_FILTER_KEYS: readonly string[] = NOTIFICATION_TYPES.map(type => type.key)

export function notificationIcon(key: string): string {
  return notificationTypeMeta(key)?.icon ?? 'i-lucide-bell'
}

export function notificationIconClass(key: string): string {
  return notificationTypeMeta(key)?.iconClass ?? ''
}

/** Reporte semanal de una notificación `personal_report_ready` (`params.report_id`); `null` si no es de reporte. */
export function notificationReportId(notification: AppNotification): number | null {
  if (notification.key !== 'personal_report_ready') {
    return null
  }
  const id = Number(notification.params?.report_id)
  return Number.isInteger(id) && id > 0 ? id : null
}

/** Tarea de la notificación; `null` si no tiene (p. ej. las del reporte semanal). */
export function notificationTaskId(notification: AppNotification): number | null {
  return notification.task != null && notification.task > 0 ? notification.task : null
}

/** A dónde lleva al hacer clic: su reporte semanal, su tarea o a ningún lado. */
export type NotificationTarget =
  | { kind: 'report', id: number }
  | { kind: 'task', id: number }
  | null

export function notificationTarget(notification: AppNotification): NotificationTarget {
  const reportId = notificationReportId(notification)
  if (reportId != null) {
    return { kind: 'report', id: reportId }
  }
  const taskId = notificationTaskId(notification)
  return taskId != null ? { kind: 'task', id: taskId } : null
}

export function notificationKeyLabelPath(key: string): string {
  return notificationTypeMeta(key)
    ? `notificationTypes.labels.${key}`
    : 'taskSettings.notificationsPanel.keys.generic'
}
