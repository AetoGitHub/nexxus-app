import { pushTaskDetail } from '~/features/tasks/utils/task-detail-nav.util'

/**
 * Abrir una tarea desde el Dashboard (clic en una tarjeta del detalle de TCT / TC): va a la página de la tarea
 * (/tasks/:id). «← Dashboard» regresa con «Atrás», así que el Dashboard conserva su scroll y filtros.
 *
 * `open`/`taskId` se conservan (siempre cerrado) por compatibilidad con quien los lea.
 */
export function useDashboardTaskDetail() {
  const open = useState<boolean>('dashboard-task-detail-open', () => false)
  const taskId = useState<number | null>('dashboard-task-detail-id', () => null)
  const router = useRouter()
  const route = useRoute()

  function openTask(id: number) {
    void pushTaskDetail(router, route, id)
  }

  return { open, taskId, openTask }
}
