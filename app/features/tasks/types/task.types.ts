export type TaskPriority = 'urgent' | 'critical' | 'high' | 'normal'

export type TaskType =
  | 'manual'
  | 'trigger'
  | 'repeat'
  | 'volume'
  | 'multiple_close'
  | 'puesto'
  | 'bug'

/** Tipos disponibles al crear una tarea desde el slideover. */
export type NewTaskFormType = Extract<TaskType, 'manual' | 'volume' | 'multiple_close' | 'repeat'>

/** Frecuencia de una tarea repetitiva. */
export type RepeatFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly'

/** Día de la semana ISO: 1=lunes … 7=domingo. */
export type RepeatWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** Semana del mes: 1-4 o -1 (última). */
export type RepeatWeekOfMonth = 1 | 2 | 3 | 4 | -1

/** Mes del año: 1=enero … 12=diciembre. */
export type RepeatMonth = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12

/** Configuración de recurrencia enviada en create/update cuando type=repeat. */
export interface TaskRepeatConfig {
  frequency: RepeatFrequency
  every: number
  weekday: RepeatWeekday | null
  week_of_month: RepeatWeekOfMonth | null
  on_month: RepeatMonth | null
}

/** Esfuerzo seleccionado en el formulario de creación. */
export type TaskEffort = 'quick' | 'normal' | 'complex'

/** Prioridades aceptadas por el endpoint de creación. */
export type ApiTaskPriority = 'low' | 'normal' | 'high' | 'urgent' | 'critical'

/** Subtarea enviada dentro de POST /api/tasks/create/: un solo asignado + imágenes ya subidas. */
export interface CreateTaskSubtaskPayload {
  short_description: string
  assigned_to: number
  images: string[]
}

/**
 * Subtarea tal como viene dentro de GET /api/tasks/:id/ (`_SubTaskInlineSr`
 * del backend). `assigned_to` es el id del profile (`assigned_to_id`).
 */
export interface SubTaskDetail {
  id: number
  short_description: string
  assigned_to: number | null
  assigned_to_name: string | null
  completed: boolean
  /** Quién la palomeó y cuándo (null si no está completada). */
  completed_by?: number | null
  completed_by_name?: string | null
  completed_at?: string | null
  images: string[]
}

/**
 * Payload de POST /api/tasks/subtasks/create/: agrega una subtarea a una tarea
 * que YA existe (desde el detalle). No confundir con `CreateTaskSubtaskPayload`,
 * que viaja anidado dentro del create de la tarea.
 */
export interface CreateSubtaskPayload {
  task: number
  short_description: string
  long_description?: string
  comment?: string
  assigned_to?: number | null
  images?: string[]
}

/** Payload de PATCH /api/tasks/subtasks/:id/complete/. */
export interface CompleteSubtaskPayload {
  completed: boolean
}

/**
 * Payload de PATCH /api/tasks/subtasks/:id/update/: reemplazo completo de los
 * campos editables (no incluye `images` para conservar las existentes, ya que
 * esta vista no las administra).
 */
export interface UpdateSubtaskPayload {
  task: number
  short_description: string
  long_description: string
  comment: string
  assigned_to: number | null
}

export interface CreateTaskPayload {
  short_description: string
  long_description: string
  type: NewTaskFormType
  priority: ApiTaskPriority
  start_date: string
  limit_date: string
  project: number
  group: number
  assigned_to: number[]
  task_reviewer?: number[]
  repeat_config?: TaskRepeatConfig
  subtasks?: CreateTaskSubtaskPayload[]
  /** Nombres de tareas extra: el backend crea una por cada uno con el mismo cuerpo (sin descripción). */
  more_tasks?: string[]
  /** `"True"` si la tarea se rellenó dictando por voz; `"False"` si no. */
  created_by_voice: VoiceOriginFlag
  /** Lo que se dijo (transcripción); vacío si no se dictó. */
  voice_text: string
  /** Exige al menos un archivo (evidencia) para cerrar la tarea: en el chat o adjunto al cerrarla. */
  requires_close_file?: boolean
}

/** Marca de origen por voz que espera el backend (texto `"True"` / `"False"`). */
export type VoiceOriginFlag = 'True' | 'False'

/** Respuesta de POST /api/tasks/create/: la tarea creada y los ids de las extra (`more_tasks`), en el mismo orden. */
export type CreateTaskResponse = TaskDetail & { more_tasks_ids?: number[] }

/** Payload de POST /api/tasks/backlog/create/. */
export interface CreateBacklogTaskPayload {
  short_description: string
  long_description?: string
  type: 'manual'
  project: number
  /** Responsables desde que nace (opcional); aplica también a las tareas de `more_tasks`. En un proyecto privado solo el dueño. */
  assigned_to?: number[]
  /** Nombres de tareas extra: el backend crea un backlog por cada uno con el mismo proyecto. */
  more_tasks?: string[]
  /** URLs de archivos ya subidos a Firebase (adjuntos de la tarea). */
  files?: string[]
  created_by_voice: VoiceOriginFlag
  voice_text: string
}

/**
 * Payload de POST /api/tasks/process/backlog/complete/ para promover una
 * tarea de backlog (arrastrada a Pendiente) a una tarea completa: `task` es
 * el id de la tarea de backlog, más el resto de los campos de una tarea normal.
 */
export interface PromoteBacklogTaskPayload {
  task: number
  short_description: string
  long_description: string
  type: NewTaskFormType
  priority: ApiTaskPriority
  start_date: string
  limit_date: string
  project: number
  group: number | null
  /**
   * Sin este campo el backend conserva los asignados que ya tenía el backlog; con una lista los reemplaza ([] deja la
   * tarea sin asignados).
   */
  assigned_to?: number[]
  task_reviewer?: number[]
  repeat_config?: TaskRepeatConfig
  /** Exige al menos un archivo (evidencia) para cerrar la tarea: en el chat o adjunto al cerrarla. */
  requires_close_file?: boolean
}

/** Payload de PATCH /api/tasks/:id/update/. */
export interface UpdateTaskPayload {
  short_description: string
  long_description: string
  type: NewTaskFormType
  priority: ApiTaskPriority
  start_date: string
  limit_date: string
  group: number | null
  project: number
  assigned_to: number[]
  task_reviewer?: number[]
  repeat_config?: TaskRepeatConfig
  /** Exige al menos un archivo (evidencia) para cerrar la tarea: en el chat o adjunto al cerrarla. */
  requires_close_file?: boolean
  /** Convierte esta instancia en la plantilla maestra. Solo si type=repeat y hay generated_from. */
  set_as_master?: boolean
  /** Aplica los cambios a todas las instancias de la serie. Solo si type=repeat. */
  apply_to_all?: boolean
}

/** PATCH parcial para mover vencimiento en Kanban Due. */
export interface UpdateTaskLimitDatePayload {
  limit_date: string
}

/**
 * PATCH parcial para adjuntar documentos (TaskFile) a la tarea.
 * Reemplaza la lista completa: para agregar uno solo hay que mandar
 * existentes + nuevo (ver contrato de Firebase Storage para `documents/`).
 */
export interface UpdateTaskFilesPayload {
  files: string[]
}

/** PATCH parcial de /api/tasks/:id/update/: solo los campos editables de una tarea de backlog. */
export interface UpdateBacklogTaskPayload {
  short_description: string
  long_description: string
  project: number
}

/** PATCH parcial para mover proyecto en Kanban Proyectos. */
export interface UpdateTaskProjectPayload {
  project: number
}

/** Columnas del Kanban agrupado por vencimiento. */
/** `others`: con fecha pero fuera de Hoy…Este mes (vencidas de días anteriores y meses siguientes). */
export type OverdueColumnId = 'today' | 'tomorrow' | 'week' | 'month' | 'others' | 'no_date'

export type TaskView = 'list' | 'kanban' | 'calendar'

export type TaskGroupBy = 'all' | 'due' | 'project' | 'user' | 'group' | 'status'

/** Fase temporal del calendario: inicio, proceso o cierre. */
export type TaskCalendarPhase = 'start' | 'process' | 'close'

/** Calendario: «Semana» (principal, maqueta UX-08) o «Mes» (el calendario de siempre con Inicio / Proceso / Cierre). */
export type CalendarMode = 'week' | 'month'

/** Vista por semana: en qué día cae cada tarea (fecha límite o fecha de inicio). */
export type CalendarShowBy = 'limit' | 'start'

export interface CalendarMonth {
  year: number
  month: number
}

/** Rango visible del mes, inclusive, con días del mes previo y siguiente. */
export interface CalendarDateRange {
  dateFrom: string
  dateTo: string
}

export type TaskSectionKey = 'backlog' | 'urgent' | 'today' | 'upcoming'

/** Respuesta genérica `{ total }` (GET .../archived/counts/, .../backlog/counts/). */
export interface ArchivedCounts {
  total: number
}

/** Estados que se pueden filtrar (`?status=`): las fases activas del tablero. */
export type TaskFilterStatus = 'pending' | 'wip' | 'in_review' | 'rejected'

/** Filtros de query compartidos por listas y Kanban. */
export interface TaskListFilters {
  short_description?: string
  type?: TaskType[]
  /** Filtro «Estado». El Kanban no lo usa (ya agrupa por estado). */
  status?: TaskFilterStatus[]
  project?: number[]
  /** Grupo de la tarea (`task_group`), filtro de Vista total y Proyecto. */
  task_group?: number[]
  users?: number[]
  overdue?: boolean
  completed?: boolean
  multiple_close?: boolean
  /** Quién creó la tarea (ids de perfil). */
  created_by?: number[]
  /** Revisores del cierre múltiple (ids de perfil): tareas donde alguno tiene un `TaskCloseApproval`, aprobado o no. */
  reviewers?: number[]
  /** «Fecha de creación»: rango YYYY-MM-DD, ambos extremos inclusivos y opcionales. */
  start_date_from?: string
  start_date_to?: string
  /** «Inicio de trabajo»: primera vez que alguien dio «Iniciar». */
  wip_date_from?: string
  wip_date_to?: string
  /** «Finalización»: al usarla se agrega `completed=true` automáticamente. */
  final_date_from?: string
  final_date_to?: string
  /** Pendientes a las que nunca se les dio «Iniciar». */
  not_started?: boolean
  /** `true`: solo las tareas de mis proyectos privados; `false`: solo las de la empresa; sin valor: todas. */
  private?: boolean
}

/** Filtro de tareas guardado por el usuario (GET /api/auth/profiles/filters/). `params` usa las llaves del query de las listas, todo en texto. */
export interface SavedTaskFilter {
  id: number
  name: string
  params: Record<string, string>
  is_default: boolean
  created_at: string
  updated_at: string
}

export interface SavedTaskFilterPayload {
  name?: string
  params?: Record<string, string>
  is_default?: boolean
}

export interface TaskCloseApproval {
  id: number
  profile: number
  closed: boolean
  closed_at: string | null
}

/** Respuesta de PATCH /api/tasks/close_approvals/:id/update/ */
export interface AuthorizeCloseApprovalResponse {
  closed: boolean
  cancelled: boolean
}

export interface TaskProcessEntry {
  id: number
  status: string
  started_at: string | null
  started_by: number | null
  images: unknown[]
  comment: string
  created_at: string
}

/** Asignado en listados / Kanban: se muestra «Nombre Apellido» (ver taskAssigneeName). */
export interface TaskAssignee {
  id: number
  /** Se muestra siempre «Nombre Apellido» (ver taskAssigneeName). */
  first_name: string
  last_name: string
  /** Ya no viene del backend en tareas; solo respaldo si alguna respuesta vieja lo trae. */
  username?: string
  /** Color hex del grupo del asignado. */
  group_color?: string
}

/** Persona mencionada (`@[Nombre](id)`) en la descripción o el chat de una tarea. */
export interface TaskMention {
  id: number
  username: string
  first_name: string | null
  last_name: string | null
}

export interface Task {
  id: number
  short_description: string
  type: string
  status: string
  priority: string
  project: number
  project_name?: string
  project_color?: string
  group?: number | null
  group_name?: string
  multiple_close: boolean
  /** La tarea exige un archivo (evidencia) para cerrarse. El listado lo manda siempre; el detalle aún no (ver el contrato del backend). */
  requires_close_file?: boolean
  /** Independiente de `status`: la tarea puede archivarse en cualquier estado del workflow. */
  archived?: boolean
  /** true cuando status=backlog. */
  backlog?: boolean
  start_date: string | null
  /** Instante exacto (UTC). No usar para mostrar el día: usar `limit_day`. */
  limit_date: string | null
  /** Día límite en CDMX (YYYY-MM-DD) o null sin fecha. Es el que se muestra y precarga. */
  limit_day?: string | null
  /** Fecha real de cierre (status=complete). No la manda el backend en listas aún. */
  finish_at?: string | null
  created_at: string
  close_approvals: TaskCloseApproval[]
  assigned_to?: TaskAssignee[]
  /** Tokens (manita) que le dieron a la tarea; 0 si no tiene. */
  tokens_count?: number
  /** La tarea tiene archivos propios o algún mensaje del chat trae archivo/imagen (lo calcula el backend). */
  has_files?: boolean
  /** Hay al menos un mensaje normal de usuario en el chat (no sistema, no eliminado, sin archivo). */
  has_messages?: boolean
  /** La tarea es de un proyecto privado (solo la ve su dueño): se marca con un candado. */
  is_personal?: boolean
  /** Una entrada por persona mencionada en la tarea (descripción o chat), sin repetir; [] si no hay. */
  mentions?: TaskMention[]
  /**
   * Marca personal "Revisada" del usuario actual (ISO UTC): la tarea va al final de SUS listas hasta
   * que el propio usuario la desmarque (ya no vence por tiempo). null si no está revisada. Otros usuarios no la ven.
   */
  reviewed_at?: string | null
}

/** Respuesta de POST/DELETE /api/tasks/:id/review/. */
export interface TaskReviewResponse {
  task: number
  reviewed_at: string | null
}

/** Respuesta de POST /api/tasks/tokens/create/: `tokens_count` es el total DESPUÉS de dar el token. */
export interface CreateTaskTokenResponse {
  id: number
  task: number
  created_by: number
  created_at: string
  tokens_count: number
}

/** Quién dio tokens a la tarea y cuántos (`tokens_by_user` del detalle, de más a menos). */
export interface TaskTokenByUser {
  id: number | null
  username: string | null
  first_name: string | null
  last_name: string | null
  tokens: number
}

/** Cambio en una tarea (incluye tokens). `actor_id` permite ignorar el propio eco. */
export interface UpdateTaskChannelEvent {
  event: 'update_task'
  task_pk: number
  user?: number[]
  actor_id?: number | null
}

export interface CreateTaskChannelEvent {
  event: 'create_task'
  task_pk: number
  user: number[]
  /** Id del profile que originó la acción; permite ignorar el propio eco. */
  actor_id?: number | null
}

export interface CreateMultipleTasksChannelEvent {
  event: 'create_multiple_tasks'
  task_pks: number[]
  user: number[]
  /** Id del profile que originó la acción; permite ignorar el propio eco. */
  actor_id?: number | null
}

export interface UnknownTaskChannelEvent {
  event: string
  [key: string]: unknown
}

export type TaskChannelEvent =
  | CreateTaskChannelEvent
  | UpdateTaskChannelEvent
  | CreateMultipleTasksChannelEvent
  | UnknownTaskChannelEvent

/**
 * Asignado en el detalle: trae nombre y apellido para mostrar el label
 * aunque el id no esté (aún) en el catálogo del dropdown de usuarios.
 */
export interface TaskDetailAssignee {
  id: number
  first_name: string
  last_name: string
  /** Ya no viene del backend; solo respaldo. */
  username?: string
}

/** Quién creó la tarea (solo lectura, viene con el detalle). */
export interface TaskCreatedBy {
  id: number
  first_name: string
  last_name: string
  created_at: string
}

/** Detalle completo de GET /api/tasks/:id/ */
export interface TaskDetail extends Omit<Task, 'assigned_to'> {
  long_description: string
  effort: TaskEffort | string | null
  assigned_to: TaskDetailAssignee[]
  recurrence: boolean
  repeat_config?: TaskRepeatConfig | null
  /** Repetición de la serie: la de la maestra, o de la que salió si es una ocurrencia generada. */
  recurrence_config?: TaskRepeatConfig | null
  /** Id de la tarea maestra; null si esta es la original. */
  generated_from: number | null
  finish_at: string | null
  updated_at: string
  process_tasks: TaskProcessEntry[]
  /** URLs de Firebase Storage de documentos generales (TaskFile), separados del chat. */
  files?: string[]
  /** Checklist de subtareas de la tarea (ver `TaskSubtaskChecklist`). */
  subtasks?: SubTaskDetail[]
  created_by?: TaskCreatedBy | null
  /** Tokens por persona; lo manda el detalle de la tarea. */
  tokens_by_user?: TaskTokenByUser[]
}

export interface TaskCounts {
  urgent: number
  due_today: number
  tasks: number
}

export interface OverdueCounts {
  today: number
  tomorrow: number
  week: number
  month: number
  no_date: number
  /** Vencidas de días anteriores y las de meses siguientes. */
  others: number
}

export interface ProjectDropdown {
  id: number
  name: string
  /** Admite tareas en backlog (sin el campo = true). */
  backlog?: boolean
  /** Descripción del proyecto (`""` si no tiene; sin el campo en backends anteriores). */
  description?: string
}

export interface GroupDropdown {
  id: number
  name: string
}

export interface ProjectTaskCount {
  id: number
  name: string
  total: number
}

export interface ProjectTaskSection {
  id: number
  name: string
  count?: number
  dotColor: string
  tasks: Task[]
  loading: boolean
  error: boolean
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
}

/** Sección genérica de lista/kanban (due, close, status, etc.). */
export interface TaskBoardSection {
  id: string | number
  name?: string
  labelKey?: string
  color: string
  count?: number
  tasks: Task[]
  loading: boolean
  error: boolean
  comingSoon?: boolean
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
}

export interface UserDropdown {
  id: number
  username: string
  first_name?: string
  last_name?: string
  group_id?: number | null
  group_name?: string | null
  /** `false` = suspendido. */
  is_active?: boolean
}

export interface AssignedTaskCount {
  id: number
  username: string
  total: number
}

/** Grupo en GET /api/tasks/company/:id/groups/ */
export interface TaskGroupListItem {
  id: number
  name: string
  color: string
}

/** Contador en GET /api/tasks/company/:id/group/counts/ */
export interface TaskGroupCount {
  id: number
  name: string
  total: number
}

/** Columnas del tablero Kanban (status o agrupaciones dinámicas). */
export type KanbanStatusColumnId = 'pending' | 'wip' | 'in_review' | 'rejected' | 'complete'

export interface KanbanCounts {
  pending: number
  wip: number
  in_review: number
  rejected: number
  complete: number
  total?: number
}

export interface KanbanColumn {
  id: string | number
  /** Título fijo (proyectos, usuarios). */
  title?: string
  /** Clave i18n cuando no hay title. */
  labelKey?: string
  color: string
  count?: number
  tasks: Task[]
  loading: boolean
  error: boolean
  /** Columnas cuyo endpoint de lista aún no está listo. */
  comingSoon?: boolean
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
  /** Puede colapsarse a una pestaña angosta (ej. Backlog); colapsada por defecto. */
  collapsible?: boolean
  /**
   * «Creadas por mí»: tareas que delegué. No se arrastran ni se sueltan aquí, sin avance rápido de fase
   * (solo los asignados cambian la fase) y la ficha dice «Sin asignar» si no tiene asignados.
   */
  delegated?: boolean
  /** Clave i18n del estado vacío (por defecto `tasks.empty`). */
  emptyKey?: string
}

/** Columna desde la que se crea una tarea en Kanban (id + título para prefills). */
export interface KanbanCreateColumn {
  id: string | number
  title?: string
}

/** Payload de POST /api/tasks/process/start/ */
export interface StartTaskProcessPayload {
  task: number
  comment?: string
  images?: File[]
}

/**
 * Estatus al que se regresa una tarea: `backlog` desde Pendiente
 * (POST /api/tasks/process/backlog/return/) y `pending` desde En progreso
 * (POST /api/tasks/process/pending/return/).
 */
export type ReturnTaskProcessTarget = 'backlog' | 'pending'

/** Payload de POST /api/tasks/process/(backlog|pending)/return/. */
export interface ReturnTaskProcessPayload {
  task: number
  target: ReturnTaskProcessTarget
  comment?: string
  images?: File[]
}

/** Destino al cerrar proceso vía POST /api/tasks/process/close/. */
export type CloseTaskProcessStatus = 'in_review' | 'complete'

/** Destino desde In review. */
export type ReviewDecisionStatus = 'rejected' | 'complete'

/** Payload de POST /api/tasks/process/close/. */
export interface CloseTaskProcessPayload {
  task: number
  status: CloseTaskProcessStatus
  comment?: string
  /** URLs de Firebase de la evidencia ya subida (el backend las guarda como strings). */
  images?: string[]
}

/** Payload de POST /api/tasks/process/reject/. */
export interface RejectTaskProcessPayload {
  task: number
  comment?: string
  images?: File[]
}

/** Payload de POST /api/tasks/process/reopen/. */
export interface ReopenTaskProcessPayload {
  task: number
  comment?: string
  images?: File[]
}

/** Payload de POST /api/tasks/process/archive/. */
export interface ArchiveTaskProcessPayload {
  task: number
  comment?: string
}

/** Payload de POST /api/tasks/process/repeat/archive/?future=<true|false> (`future` va en la query). */
export interface ArchiveRepeatTaskPayload {
  task: number
  /** true = archiva también las tareas de la serie con fecha de inicio igual o posterior. */
  future: boolean
  comment?: string
}

/** Respuesta de POST /api/tasks/process/repeat/archive/. */
export interface ArchiveRepeatTaskResponse {
  archived_ids: number[]
  /** true = la serie ya no generará tareas nuevas. */
  recurrence_paused: boolean
}

/** Payload de POST /api/tasks/process/unarchive/. */
export interface UnarchiveTaskProcessPayload {
  task: number
  comment?: string
}

/** Payload de POST /api/tasks/process/delete/. */
export interface DeleteTaskProcessPayload {
  task: number
  comment?: string
}

/** Payload de drop entre columnas Kanban.
 * En groupBy=all dispara el flujo de proceso (modal + start/close/reject).
 * En groupBy=due dispara el flujo de cambio de limit_date.
 * En groupBy=project dispara el flujo de cambio de project.
 * En otras vistas solo mueve en cliente.
 */
export interface KanbanTaskMove {
  taskId: number
  fromColumnId: string | number
  toColumnId: string | number
}

/** Origen del mensaje en el chat de una tarea. */
export type TaskMessageType = 'user' | 'system'

/** Claves de mensajes de sistema (alineadas con el backend). */
export type TaskSystemMessageKey =
  | 'task_created'
  | 'task_updated'
  | 'task_started'
  | 'task_sent_to_review'
  | 'task_closed'
  | 'task_rejected'
  | 'close_approved_by'
  | 'task_reopened'

/** Mensaje del chat de una tarea. */
export interface TaskMessage {
  id: number
  task: number
  profile: number
  profile_username: string
  content: string
  /** Presente en mensajes de sistema; permite re-traducir en el cliente. */
  system_key?: TaskSystemMessageKey | null
  system_params?: Record<string, string | number>
  type: TaskMessageType
  read: boolean
  created_at: string
  /** URLs de Firebase Storage (subidas por el front vía webhook n8n antes de crear el mensaje). */
  files?: string[]
  edited_by: number | null
  edited_by_username: string | null
  edited_at: string | null
  deleted: boolean
  deleted_by: number | null
  deleted_by_username: string | null
  deleted_at: string | null
}

/** Payload de POST /api/tasks/messages/create/. */
export interface CreateTaskMessagePayload {
  task: number
  content: string
  /** URLs ya subidas a Firebase Storage; ver useFirebaseUpload. */
  files?: string[]
}

/** Payload de PATCH /api/tasks/messages/:id/update/. */
export interface UpdateTaskMessagePayload {
  task: number
  content: string
  /** URLs finales del mensaje (existentes que se conservan + nuevas subidas a Firebase). */
  files?: string[]
}

/** Cambio de un campo dentro de `task_updated` / `subtask_updated` del historial. */
export interface TaskHistoryChange {
  field: string
  old: unknown
  new: unknown
}

/** Tipos conocidos del historial; el backend puede mandar otros (se pintan de forma genérica). */
export type TaskHistoryEventType =
  | 'message'
  | 'message_edited'
  | 'message_deleted'
  | 'process'
  | 'task_updated'
  | 'close_approval_assigned'
  | 'close_approval_resolved'
  | 'archive'
  | 'token'
  | 'mention'
  | 'file'
  | 'subtask_created'
  | 'subtask_deleted'
  | 'subtask_completed'
  | 'subtask_uncompleted'
  | 'subtask_updated'
  | 'review'
  | (string & {})

/** `detail` de un evento `archive`: `archived` true = se archivó, false = se desarchivó; `status` = fase en ese momento. */
export interface TaskHistoryArchiveDetail {
  archive: number
  archived: boolean
  status: string
  comment: string
}

/** `detail` de un evento `review` (marca personal «Revisada»): `reviewed_at` null cuando se quitó. */
export interface TaskHistoryReviewDetail {
  reviewed: boolean
  reviewed_at: string | null
}

/** Evento del historial de GET /api/tasks/more/info/:id/. `actor` null = acción del sistema. */
export interface TaskHistoryEvent {
  date: string
  type: TaskHistoryEventType
  actor: number | null
  actor_username?: string | null
  actor_first_name?: string | null
  actor_last_name?: string | null
  /** Texto ya traducido según Accept-Language. */
  action: string
  detail: Record<string, unknown> | null
}

/** Historial cronológico (de lo más viejo a lo más nuevo) de una tarea. */
export interface TaskHistory {
  id: number
  short_description: string
  timeline: TaskHistoryEvent[]
}
