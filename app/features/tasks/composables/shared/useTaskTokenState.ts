
/**
 * Estado de tokens por tarea, compartido por todas las vistas (lista, kanban, detalle).
 * - `confirmed`: el último `tokens_count` que confirmó el servidor (respuesta del POST o
 *   `GET /api/tasks/channel/:id/`) y `confirmedAt`, cuándo llegó.
 * - `pending`: clics cuya petición sigue en vuelo (actualización optimista).
 *
 * Los tokens vencen solos a las 24 h (el backend ya no los cuenta), así que el conteo también baja.
 * `confirmed` solo sirve de puente mientras la lista se vuelve a pedir (`CONFIRMED_BRIDGE_MS`):
 * - dentro del puente se dibuja `max(conteo de la tarea, confirmed) + pending`;
 * - después manda el `tokens_count` de la tarea (+ pending), que ya viene sin los vencidos.
 * Si la petición falla basta con restar el pendiente para volver al valor anterior.
 */
import { useTaskReviewState } from '~/features/tasks/composables/shared/useTaskReviewState'

export interface TaskTokenState {
  confirmed: number
  /** `Date.now()` de cuando llegó `confirmed` (0 si nunca). */
  confirmedAt: number
  pending: number
}

/** Cuánto tiempo `confirmed` le gana al conteo que trae la tarea en caché. */
const CONFIRMED_BRIDGE_MS = 60_000

export function useTaskTokenState() {
  const { reviewedAtOf } = useTaskReviewState()
  const states = useState<Record<number, TaskTokenState>>('task-tokens', () => ({}))

  function patch(taskId: number, change: (current: TaskTokenState) => TaskTokenState) {
    const current = states.value[taskId] ?? { confirmed: 0, confirmedAt: 0, pending: 0 }
    states.value = { ...states.value, [taskId]: change(current) }
  }

  function isFresh(state: TaskTokenState | undefined): state is TaskTokenState {
    return !!state && Date.now() - state.confirmedAt < CONFIRMED_BRIDGE_MS
  }

  /** Conteo a mostrar: lo que trae la tarea (o lo confirmado hace poco, si es mayor) más los clics en vuelo. */
  function displayCount(taskId: number, serverCount = 0): number {
    const state = states.value[taskId]
    const base = isFresh(state) ? Math.max(serverCount, state.confirmed) : serverCount
    return base + (state?.pending ?? 0)
  }

  /** Nuevo `confirmed`: dentro del puente no retrocede (respuestas fuera de orden); fuera de él, el del servidor. */
  function nextConfirmed(current: TaskTokenState, count: number): Pick<TaskTokenState, 'confirmed' | 'confirmedAt'> {
    return {
      confirmed: isFresh(current) ? Math.max(current.confirmed, count) : count,
      confirmedAt: Date.now(),
    }
  }

  /** Registra un conteo real del servidor (respuesta del POST o evento en tiempo real). */
  function applyServerCount(taskId: number, count: number) {
    patch(taskId, current => ({ ...current, ...nextConfirmed(current, count) }))
  }

  /**
   * Orden de las listas, al instante y sin refrescar (igual que el backend, `_review_penalty`):
   * 1. las que marqué «Revisada» van SIEMPRE al final, sin importar sus tokens;
   * 2. las no revisadas: más tokens primero (con los clics en vuelo) y luego el orden que ya traía la lista;
   * 3. las revisadas entre sí: por hora de la marca, la más reciente hasta abajo.
   * Solo para listas que el backend ordena por tokens (no backlog, archivadas ni calendario).
   */
  function sortByTokens<T extends { id: number, tokens_count?: number, reviewed_at?: string | null }>(tasks: T[]): T[] {
    return tasks
      .map((task, index) => {
        const reviewedAt = reviewedAtOf(task.id, task.reviewed_at)
        return {
          task,
          index,
          count: displayCount(task.id, task.tokens_count),
          reviewedTime: reviewedAt ? new Date(reviewedAt).getTime() || 0 : null,
        }
      })
      .sort((a, b) => {
        if ((a.reviewedTime == null) !== (b.reviewedTime == null)) {
          return a.reviewedTime == null ? -1 : 1
        }
        if (a.reviewedTime != null && b.reviewedTime != null) {
          return a.reviewedTime - b.reviewedTime || a.index - b.index
        }
        return b.count - a.count || a.index - b.index
      })
      .map(entry => entry.task)
  }

  return { states, patch, displayCount, nextConfirmed, applyServerCount, sortByTokens }
}
