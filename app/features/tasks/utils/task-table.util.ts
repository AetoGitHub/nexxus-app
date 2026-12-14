/**
 * Columnas de las tablas de tareas (maqueta UX-02), compartidas por el encabezado (TaskTable) y cada fila (TaskItem):
 * ○ · Acciones (token · revisada · abrir) · Tarea · Proyecto · Estado · Resp. · Fecha límite.
 * Igual en todas las pantallas: en el teléfono la tabla se desliza de lado.
 *
 * En el código las Acciones van al final de la fila; se pasan antes de la Tarea con `order` (ver `TASK_TABLE_ORDER`).
 */
export const TASK_TABLE_GRID = 'grid grid-cols-[36px_124px_minmax(0,1fr)_160px_116px_104px_104px] items-center'

/** Orden de las celdas: ○ primero, luego Acciones; el resto conserva su orden. */
export const TASK_TABLE_ORDER = {
  circle: '-order-2',
  actions: '-order-1',
} as const
