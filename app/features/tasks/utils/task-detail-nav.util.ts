import type { LocationQueryRaw, RouteLocationNormalizedLoaded, Router } from 'vue-router'

/**
 * Navegación a la página de una tarea (/tasks/:id). Guarda en `history.state` desde dónde se abrió, para que
 * «← Mis tareas» regrese ahí (con sus filtros) o, si se entró directo (enlace, push), a esa misma vista.
 */
export interface TaskDetailHistoryState {
  taskFrom?: string
  taskFromLabelKey?: string
}

/** Etiqueta (llave i18n) del enlace «← …» según la pantalla desde la que se abre la tarea. */
export function taskDetailBackLabelKey(path: string | undefined | null, query: Record<string, unknown> = {}): string {
  if (!path) {
    return 'tasks.detail.back'
  }
  if (path.startsWith('/tasks/pending-approval')) {
    return 'sidebar.toUpdate'
  }
  if (path.startsWith('/tasks/admin')) {
    return 'sidebar.adminTasks'
  }
  if (path.startsWith('/tasks/group')) {
    return 'sidebar.groupTasks'
  }
  if (path.startsWith('/tasks/project')) {
    return 'sidebar.projectTasks'
  }
  if (path === '/tasks') {
    return query.view === 'calendar' ? 'sidebar.calendar' : 'sidebar.myTasks'
  }
  if (path.startsWith('/dashboard')) {
    return 'sidebar.dashboard'
  }
  if (path.startsWith('/tasks/settings')) {
    return 'taskSettings.title'
  }
  return 'tasks.detail.back'
}

/** Ruta de la página de una tarea. `extraQuery`: `section` (Por aprobar), `promote` (backlog), `notification`. */
export function taskDetailLocation(taskId: number, extraQuery: LocationQueryRaw = {}) {
  return { path: `/tasks/${taskId}`, query: extraQuery }
}

/** Abre la página de la tarea recordando desde dónde (para el «← Regresar»). */
export function pushTaskDetail(
  router: Router,
  route: RouteLocationNormalizedLoaded,
  taskId: number,
  extraQuery: LocationQueryRaw = {},
  options: { replace?: boolean } = {},
) {
  const state: TaskDetailHistoryState = {
    taskFrom: route.fullPath,
    taskFromLabelKey: taskDetailBackLabelKey(route.path, route.query as Record<string, unknown>),
  }
  const location = { ...taskDetailLocation(taskId, extraQuery), state: state as Record<string, string> }
  return options.replace ? router.replace(location) : router.push(location)
}
