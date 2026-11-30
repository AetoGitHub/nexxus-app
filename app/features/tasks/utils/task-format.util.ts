import type { Task, TaskCloseApproval } from '~/features/tasks/types/task.types'
import { resolveThemeColor } from '~/features/projects/utils/project-color.util'

/** Nombre a mostrar de un asignado: siempre «Nombre Apellido» (el backend ya no manda username en tareas). */
export function taskAssigneeName(assignee: { id?: number, first_name?: string | null, last_name?: string | null, username?: string | null }): string {
  const full = `${assignee.first_name ?? ''} ${assignee.last_name ?? ''}`.trim()
  return full || assignee.username?.trim() || (assignee.id != null ? `#${assignee.id}` : '')
}

/** Iniciales de un asignado a partir de su nombre y apellido («Carlos Santoyo» → «CS»). */
export function taskAssigneeInitials(assignee: Parameters<typeof taskAssigneeName>[0]): string {
  const parts = taskAssigneeName(assignee).replace(/^#/, '').split(/\s+/).filter(Boolean)
  const initials = parts.slice(0, 2).map(part => part.charAt(0).toLocaleUpperCase()).join('')
  return initials || '?'
}

/** Dos primeras letras del username (no nombre+apellido). */
export function taskAssigneeInitial(username: string): string {
  const source = username.trim()
  return source ? source.slice(0, 2).toUpperCase() : '?'
}

type BadgeColor =
  | 'error'
  | 'warning'
  | 'neutral'
  | 'primary'
  | 'secondary'
  | 'info'
  | 'success'

interface TaskTypeMeta {
  labelKey: string
  icon: string
  color: BadgeColor
}

interface TaskPriorityMeta {
  labelKey: string
  color: BadgeColor
}

interface TaskStatusMeta {
  labelKey: string
  color: BadgeColor
}

const TYPE_META: Record<string, TaskTypeMeta> = {
  manual: { labelKey: 'tasks.types.manual', icon: 'i-lucide-hand', color: 'primary' },
  trigger: { labelKey: 'tasks.types.trigger', icon: 'i-lucide-zap', color: 'warning' },
  repeat: { labelKey: 'tasks.types.repeat', icon: 'i-lucide-repeat', color: 'success' },
  volume: { labelKey: 'tasks.types.volume', icon: 'i-lucide-layers', color: 'info' },
  multiple_close: {
    labelKey: 'tasks.types.multiple_close',
    icon: 'i-lucide-check-check',
    color: 'warning',
  },
  puesto: { labelKey: 'tasks.types.puesto', icon: 'i-lucide-briefcase', color: 'secondary' },
  bug: { labelKey: 'tasks.types.bug', icon: 'i-lucide-bug', color: 'error' },
}

const PRIORITY_META: Record<string, TaskPriorityMeta> = {
  urgent: { labelKey: 'tasks.priorities.urgent', color: 'error' },
  critical: { labelKey: 'tasks.priorities.critical', color: 'warning' },
  high: { labelKey: 'tasks.priorities.high', color: 'warning' },
}

const PRIORITY_BAR_COLOR: Record<string, string> = {
  urgent: '#dc2626',
  critical: '#f97316',
  high: '#f59e0b',
  normal: '#28ceab',
  low: '#64748b',
}

export function taskTypeMeta(type: string): TaskTypeMeta {
  return TYPE_META[type] ?? {
    labelKey: 'tasks.types.unknown',
    icon: 'i-lucide-tag',
    color: 'neutral',
  }
}

/** Devuelve la meta de prioridad, o `null` cuando no debe mostrarse chip (normal). */
export function taskPriorityMeta(priority: string): TaskPriorityMeta | null {
  return PRIORITY_META[priority] ?? null
}

const STATUS_META: Record<string, TaskStatusMeta> = {
  backlog: { labelKey: 'tasks.kanban.columns.backlog', color: 'neutral' },
  pending: { labelKey: 'tasks.kanban.columns.pending', color: 'warning' },
  wip: { labelKey: 'tasks.kanban.columns.wip', color: 'primary' },
  in_review: { labelKey: 'tasks.kanban.columns.inReview', color: 'warning' },
  rejected: { labelKey: 'tasks.kanban.columns.rejected', color: 'error' },
  complete: { labelKey: 'tasks.kanban.columns.complete', color: 'success' },
  reopened: { labelKey: 'tasks.kanban.columns.reopened', color: 'warning' },
}

/** Meta de status alineada a columnas Kanban All. */
export function taskStatusMeta(status: string): TaskStatusMeta {
  return STATUS_META[status] ?? { labelKey: 'tasks.status.unknown', color: 'neutral' }
}

/** Pill de estado de las tablas (maqueta UX-02): mismos colores que las columnas del tablero. */
const STATUS_PILL_CLASS: Record<string, string> = {
  pending: 'bg-warning/15 text-warning-text',
  reopened: 'bg-warning/15 text-warning-text',
  wip: 'bg-aeto-teal/15 text-aeto-teal-dark',
  in_review: 'bg-[#ffb020]/15 text-warning-text',
  rejected: 'bg-danger-soft text-danger',
  complete: 'bg-[#4c6ef5]/15 text-[#4c6ef5]',
}

export function taskStatusPillClass(status: string): string {
  return STATUS_PILL_CLASS[status] ?? 'bg-muted text-muted-foreground'
}

/** Color de la barra por prioridad (la que usa el Kanban cuando la tarea no trae color de proyecto). */
export function taskPriorityBarColor(priority: string | null | undefined): string {
  return PRIORITY_BAR_COLOR[priority ?? ''] ?? '#28ceab'
}

export function taskBarColor(task: Task): string {
  if (task.project_color?.trim()) {
    return resolveThemeColor(task.project_color)
  }
  return taskPriorityBarColor(task.priority)
}

/** Requiere atención cuando hay aprobaciones de cierre pendientes. */
export function taskRequiresAttention(task: Task): boolean {
  return task.close_approvals.some(approval => !approval.closed)
}

/** Progreso de close_approvals: closed / total (null si no hay registros). */
export function taskCloseApprovalsProgress(
  approvals: TaskCloseApproval[] | undefined,
): { closed: number, total: number } | null {
  if (!approvals?.length) {
    return null
  }
  return {
    closed: approvals.filter(approval => approval.closed).length,
    total: approvals.length,
  }
}
