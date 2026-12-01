
/**
 * Estado de tokens por tarea, compartido por todas las vistas (lista, kanban, detalle).
 * - `confirmed`: el mayor `tokens_count` que confirmó el servidor (respuesta del POST o
 *   `GET /api/tasks/channel/:id/`). Los tokens solo suben, por eso basta con el máximo.
 * - `pending`: clics cuya petición sigue en vuelo (actualización optimista).
 *
 * El número que se dibuja es `max(conteo de la tarea, confirmed) + pending`: si la petición
 * falla basta con restar el pendiente para volver al valor anterior.
 */
import { useTaskReviewState } from '~/features/tasks/composables/shared/useTaskReviewState'

export interface TaskTokenState {
  confirmed: number
  pending: number
}

export function useTaskTokenState() {
  const { reviewedAtOf } = useTaskReviewState()
  const states = useState<Record<number, TaskTokenState>>('task-tokens', () => ({}))

  function patch(taskId: number, change: (current: TaskTokenState) => TaskTokenState) {
    const current = states.value[taskId] ?? { confirmed: 0, pending: 0 }
    states.value = { ...states.value, [taskId]: change(current) }
  }

  /** Conteo a mostrar: lo que trae la tarea o lo confirmado (lo mayor) más los clics en vuelo. */
  function displayCount(taskId: number, serverCount = 0): number {
    const state = states.value[taskId]
    return Math.max(serverCount, state?.confirmed ?? 0) + (state?.pending ?? 0)
  }

  /** Registra un conteo real del servidor (respuesta del POST o evento en tiempo real). */
  function applyServerCount(taskId: number, count: number) {
    patch(taskId, current => ({ ...current, confirmed: Math.max(current.confirmed, count) }))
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

  return { states, patch, displayCount, applyServerCount, sortByTokens }
}
