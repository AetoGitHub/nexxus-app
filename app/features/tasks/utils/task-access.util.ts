/** Lo mínimo que hace falta de una tarea (de lista, kanban o detalle) para saber quién participa. */
interface TaskAccessSource {
  assigned_to?: Array<{ id: number }> | null
  close_approvals?: Array<{ profile: number }> | null
  /** Backlog: aún sin asignar, no tiene participantes. */
  backlog?: boolean
  /** Quién creó la tarea: id (listas) u objeto `{ id }` (detalle). */
  created_by?: number | { id: number } | null
}

/** El usuario creó la tarea (aunque no esté asignado: «Creadas por mí»). */
export function isTaskCreator(task: TaskAccessSource, userId: number | null | undefined): boolean {
  if (userId == null || task.created_by == null) {
    return false
  }
  const creatorId = typeof task.created_by === 'number' ? task.created_by : task.created_by.id
  return creatorId === userId
}

/**
 * El usuario es parte de la tarea: está entre los asignados o, en cierre
 * múltiple, entre quienes deben confirmar el cierre.
 */
export function isTaskParticipant(task: TaskAccessSource, userId: number | null | undefined): boolean {
  if (userId == null) {
    return false
  }
  return (task.assigned_to ?? []).some(assignee => assignee.id === userId)
    || (task.close_approvals ?? []).some(approval => approval.profile === userId)
}

/**
 * Puede modificar la tarea (editar, archivar/desarchivar/eliminar, cambiarla de
 * estado al arrastrarla). Quien no es parte solo la consulta. Las tareas de
 * backlog todavía no tienen asignados, así que cualquiera puede gestionarlas.
 * Quien la creó también la puede editar aunque la haya delegado (PATCH /update/), igual que un superusuario (el backend
 * los deja pasar en `_validate_task_edit_access`); los cambios de fase siguen siendo solo de los asignados (ver
 * `showProcessActions` y el avance rápido).
 */
export function canModifyTask(
  task: TaskAccessSource,
  userId: number | null | undefined,
  isSuperuser = false,
): boolean {
  return isSuperuser || task.backlog === true || isTaskParticipant(task, userId) || isTaskCreator(task, userId)
}

/**
 * Puede cambiar la fecha límite con el atajo de la tarjeta / fila (sin abrir la tarea): la misma regla que el lápiz de
 * editar (participa en la tarea) y la tarea sigue viva (no completada, archivada ni en backlog, que no tiene fechas).
 */
export function canQuickEditDueDate(
  task: TaskAccessSource & { status?: string | null, archived?: boolean | null },
  userId: number | null | undefined,
  isSuperuser = false,
): boolean {
  if (task.backlog === true || task.archived === true || task.status === 'complete') {
    return false
  }
  return canModifyTask(task, userId, isSuperuser)
}
