export interface AuthCompany {
  id: number
  name: string
}

export interface AuthOrganization {
  id: number
  name: string
  companies: AuthCompany[]
}

export interface AuthManagedGroup {
  id: number
  name: string
}

export interface AuthProject {
  id: number
  name: string
}

export interface AuthUser {
  id: number
  username: string
  is_superuser: boolean
  managed_groups: AuthManagedGroup[]
  projects: AuthProject[]
  selected_company: AuthCompany | null
  /** El backend lo manda en true con contraseña temporal: hasta cambiarla solo deja usar el cambio de contraseña. */
  must_change_password?: boolean
  /** True si no tiene correo: después de la contraseña debe capturarlo (POST /api/auth/me/email/) antes de usar la app. */
  must_set_email?: boolean
  /** Login: reporte semanal obligatorio sin responder (después de contraseña y correo debe confirmarlo). */
  pending_report_id?: number | null
}

/** GET /api/auth/me/blocking/: qué paso obligatorio falta (permitido aunque la API esté bloqueada). */
export interface AuthBlockingState {
  must_change_password: boolean
  must_set_email: boolean
  pending_report_id: number | null
}

export type ProfileDefaultView = 'list' | 'kanban' | 'calendar'

/** Interruptores de notificaciones del perfil (todos vienen en true por defecto). */
export const NOTIFICATION_PREFERENCE_KEYS = [
  'enable_token_notifications',
  'enable_message_notifications',
  'enable_phase_notifications',
  'enable_approval_notifications',
  'enable_tag_notifications',
  'enable_task_created_notifications',
  'enable_mention_notifications',
  'enable_notification_sound',
] as const

export type NotificationPreferenceKey = (typeof NOTIFICATION_PREFERENCE_KEYS)[number]

/** Ausentes en sesiones guardadas antes de existir: se leen como encendidos. */
export type NotificationPreferences = Partial<Record<NotificationPreferenceKey, boolean>>

export interface ProfileConfiguration extends NotificationPreferences {
  id: number
  enable_puesto_tasks: boolean
  enable_manual_tasks: boolean
  enable_repeat_tasks: boolean
  enable_trigger_tasks: boolean
  default_view: ProfileDefaultView
  show_system_messages: boolean
  /** Fondo del círculo del usuario: color `#RRGGBB` y URL de imagen. Vacío o ausente (sesión anterior) = sin valor. */
  background_color?: string | null
  background_image?: string | null
}

/** Lo que edita la pantalla de configuración; el fondo del perfil no se manda (el backend solo cambia lo que llega). */
export type UpdateProfileConfigurationPayload = Omit<ProfileConfiguration, 'id' | 'background_color' | 'background_image'>

export interface AuthLoginResponse {
  token: string
  user: AuthUser
  organization: AuthOrganization
  profile_configurations: ProfileConfiguration
  /** Acceso a cada plataforma del selector de módulos (en su compañía seleccionada). */
  access?: ScreenAccess
}

/** A qué plataformas del hub puede entrar: decide las tarjetas sin pedir `me/`. Crece con cada plataforma nueva. */
export type ScreenAccess = Partial<Record<PermissionScreen, boolean>>

export interface AuthSession {
  token: string
  user: AuthUser
  organization: AuthOrganization
  profile_configurations: ProfileConfiguration
  /**
   * Permisos del usuario por pantalla (GET /api/auth/permissions/me/?screen=…): cada pantalla guarda lo suyo y se pide al
   * entrar a ella. Ausente mientras no se piden.
   */
  permissions?: Partial<Record<PermissionScreen, MePermissions>>
  /** Acceso a cada plataforma (viene en el login; se actualiza al entrar a ella). Decide las tarjetas del hub. */
  access?: ScreenAccess
  /**
   * Reporte semanal obligatorio sin responder (403 `must_answer_report`): mientras exista, la app solo deja entrar a
   * `/reports/personal/{id}/confirm`. Se limpia al responderlo.
   */
  pending_report_id?: number | null
}

/**
 * Plataformas con permisos propios: Nexxus Tasks (`me/?screen=task`: task, dashboard, report, settings) y
 * Configuración master (`me/?screen=config_admin`: master). El hub no pide permisos: usa `access` del login.
 */
export type PermissionScreen = 'task' | 'config_admin'

/** Módulos con permisos por perfil. */
export type PermissionModule = 'task' | 'report' | 'dashboard' | 'settings' | 'master'

export interface TaskPermissionBlock {
  allow: boolean
  /** Conectar o usar Claude (MCP). */
  can_mcp: boolean
  can_view: boolean
  can_create: boolean
  can_update: boolean
  /** Atajo de la lista/kanban para cambiar la fecha límite (clic en la fecha → calendario). */
  can_update_date: boolean
  can_delete: boolean
  can_view_all: boolean
  /** Vista de tareas por proyecto («Ver por: Proyecto»). */
  can_view_by_project: boolean
  /** Vista de tareas por grupo («Ver por: Grupo»). */
  can_view_by_group: boolean
  can_view_approvals: boolean
  /** Micrófono / dictado al crear una tarea o un backlog. */
  can_voice: boolean
  /** Historial de la tarea (more/info, report y la edición de sus eventos). */
  can_view_history: boolean
  /** Ver los reportes individuales semanales de todas las personas de la empresa (los propios siempre se ven). */
  can_report_individual: boolean
  /** Generar reportes individuales semanales (el propio y el de otros). */
  can_report_individual_created: boolean
}

export interface ReportPermissionBlock {
  allow: boolean
  can_view: boolean
  can_generate: boolean
  can_update: boolean
}

export interface DashboardPermissionBlock {
  allow: boolean
  can_view: boolean
  can_create: boolean
  can_update: boolean
  can_delete: boolean
}

export interface SettingsPermissionBlock {
  allow: boolean
  can_projects: boolean
  /** Pestaña Grupos (lista y detalle). */
  can_view_groups: boolean
  /** Botón «Nuevo grupo». */
  can_create_groups: boolean
  /** Editar grupo y mover personas de grupo. */
  can_update_groups: boolean
  /** Crear, editar, borrar y aplicar Presets App (Configuración → Presets App). */
  can_presets: boolean
}

/** Configuración master (Organización · Compañía · Usuarios). */
export interface MasterPermissionBlock {
  allow: boolean
  can_organizations: boolean
  can_companies: boolean
  can_users: boolean
  /** Suspender y reactivar usuarios (y ver su historial de suspensiones). */
  can_suspend_users: boolean
}

/** Los 5 bloques: lo que se edita de un perfil o de una plantilla. */
export interface PermissionBlocks {
  task: TaskPermissionBlock
  report: ReportPermissionBlock
  dashboard: DashboardPermissionBlock
  settings: SettingsPermissionBlock
  master: MasterPermissionBlock
}

/** Acciones de cada módulo (el campo es `can_<acción>`). */
export interface PermissionActions {
  task: 'mcp' | 'view' | 'create' | 'update' | 'update_date' | 'delete' | 'view_all' | 'view_by_project' | 'view_by_group'
    | 'view_approvals' | 'voice' | 'view_history' | 'report_individual' | 'report_individual_created'
  report: 'view' | 'generate' | 'update'
  dashboard: 'view' | 'create' | 'update' | 'delete'
  settings: 'projects' | 'view_groups' | 'create_groups' | 'update_groups' | 'presets'
  master: 'organizations' | 'companies' | 'users' | 'suspend_users'
}

/**
 * Respuesta de me/ y de profile/:id/company/:company_id/ (+ update/ y apply_preset/). Los permisos son por compañía:
 * `company` es aquella a la que aplican (en me/, la compañía seleccionada del usuario).
 */
export interface UserPermissions extends PermissionBlocks {
  profile: number
  is_superuser: boolean
  company: { id: number, name: string } | null
  preset: { id: number, name: string } | null
  /** Preset App aplicado (solo copia `task` y `settings`); `null` si no tiene. */
  preset_app?: { id: number, name: string } | null
  /**
   * Ajustes manuales: banderas en las que el usuario es distinto de su plantilla, con el valor que tiene el usuario.
   * `{}` si es igual a su plantilla o si no tiene plantilla.
   */
  custom?: PermissionCustom
}

/** `{ task: { can_delete: true } }`: banderas distintas a la plantilla, por módulo. */
export type PermissionCustom = Partial<Record<PermissionModule, Record<string, boolean>>>

/** Respuesta de me/?screen=…: los datos de siempre y solo los bloques de esa pantalla (lo que no vino = sin permiso). */
export type MePermissions = Omit<UserPermissions, PermissionModule> & Partial<PermissionBlocks>

export interface AuthLoginRequest {
  username: string
  password: string
}

export interface AuthPasswordChangeRequest {
  current_password: string
  new_password: string
}

export interface AuthSetEmailRequest {
  email: string
}

export interface AuthSetEmailResponse {
  email: string
  must_set_email: boolean
}

export interface WsTicketResponse {
  ticket: string
  expires_in: number
}
