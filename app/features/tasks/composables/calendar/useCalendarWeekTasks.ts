import { useQuery } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import type { PaginatedResponse } from '~/shared/types/api.types'
import type { CalendarShowBy, Task, TaskListFilters } from '~/features/tasks/types/task.types'
import { toTaskListQuery } from '~/features/tasks/utils/task-api.util'
import { extractResults, toRelativeApiUrl } from '~/shared/utils/paginated.util'

/** Tope de páginas (de 50) por si el backend se comporta raro: 20 páginas = 1000 tareas en una semana. */
const MAX_PAGES = 20

/**
 * Tareas de una semana (lunes a domingo) para la vista «Semana» del calendario (maqueta UX-08).
 *
 * - Por fecha límite → GET .../calendar/closing-date/?date_from=&date_to=
 * - Por fecha de inicio → GET .../calendar/?date_from=&date_to=
 *
 * Mismos filtros que listas/Kanban (`toTaskListQuery`). Ambos endpoints paginan de 50 en 50: aquí se siguen todas las
 * páginas para que una semana cargada no corte tareas. La llave empieza con `['tasks', company, 'calendar']`, así que el
 * tiempo real del calendario la refresca sola.
 */
export function useCalendarWeekTasks(
  weekStart: MaybeRefOrGetter<string>,
  filters: MaybeRefOrGetter<TaskListFilters> = {},
  showBy: MaybeRefOrGetter<CalendarShowBy> = 'limit',
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const { $api } = useNuxtApp()
  const { selectedCompanyId: companyId } = useAuth()
  const { adminQuery } = useTaskAdminView()

  const resolvedShowBy = computed(() => toValue(showBy))
  const query = computed(() => {
    const start = toValue(weekStart)
    return {
      date_from: start,
      date_to: addDaysToDayKey(start, 6),
      ...toTaskListQuery(toValue(filters)),
      ...adminQuery.value,
    }
  })

  const path = computed(() => {
    const base = `/api/tasks/company/${companyId.value}/calendar`
    return resolvedShowBy.value === 'limit' ? `${base}/closing-date/` : `${base}/`
  })

  return useQuery({
    queryKey: computed(() => ['tasks', companyId.value, 'calendar', 'week', resolvedShowBy.value, query.value]),
    queryFn: async () => {
      const byId = new Map<number, Task>()
      async function collect(params: Record<string, unknown>) {
        let page = await $api<PaginatedResponse<Task>>(path.value, { query: params })
        extractResults(page).forEach(task => byId.set(task.id, task))
        for (let pages = 1; page?.next && pages < MAX_PAGES; pages += 1) {
          page = await $api<PaginatedResponse<Task>>(toRelativeApiUrl(page.next))
          extractResults(page).forEach(task => byId.set(task.id, task))
        }
      }
      // El backend excluye las completadas si no se pide `completed=true` (y con él trae solo esas): en la semana se
      // ven las dos, así que se piden ambas y se juntan. Si el filtro ya pide solo completadas, basta una consulta.
      const onlyCompleted = query.value.completed === true
      await Promise.all(onlyCompleted
        ? [collect(query.value)]
        : [collect(query.value), collect({ ...query.value, completed: true })])
      return [...byId.values()]
    },
    enabled: computed(() => toValue(enabled) && companyId.value != null),
    placeholderData: previous => previous,
  })
}
