import { FetchError } from 'ofetch'
import { useQueryClient, type InfiniteData } from '@tanstack/vue-query'
import { useTaskTokens } from '~/features/tasks/composables/shared/useTaskTokens'
import { useTaskCreatedSync } from '~/features/tasks/composables/workspace/useTaskCreatedSync'
import type {
  CreateMultipleTasksChannelEvent,
  CreateTaskChannelEvent,
  Task,
  UpdateTaskChannelEvent,
} from '~/features/tasks/types/task.types'
import type { PaginatedResponse } from '~/shared/types/api.types'
import { removeTaskFromInfiniteData } from '~/features/tasks/utils/task-infinite.util'
import { useRealtimeStatus } from '~/shared/composables/useRealtimeStatus'
import { useSessionClosing } from '~/shared/composables/useSessionClosing'
import { useWsTicket } from '~/shared/composables/useWsTicket'
import { useWsBaseUrl } from '~/shared/utils/api'

const RESYNC_DEBOUNCE_MS = 200

function isCreateTaskEvent(value: unknown): value is CreateTaskChannelEvent {
  if (typeof value !== 'object' || value == null) {
    return false
  }

  const event = value as Partial<CreateTaskChannelEvent>
  return event.event === 'create_task'
    && typeof event.task_pk === 'number'
    && Number.isInteger(event.task_pk)
    && event.task_pk > 0
}

function isUpdateTaskEvent(value: unknown): value is UpdateTaskChannelEvent {
  if (typeof value !== 'object' || value == null) {
    return false
  }

  const event = value as Partial<UpdateTaskChannelEvent>
  return event.event === 'update_task'
    && typeof event.task_pk === 'number'
    && Number.isInteger(event.task_pk)
    && event.task_pk > 0
}

function isPositiveTaskId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

/**
 * El eco de la propia acción del usuario (creador/actor incluido siempre en
 * el broadcast de la company) — ya se aplicó al recibir la respuesta de su
 * propia mutación, así que este evento no tiene nada nuevo que hacer aquí.
 */
function isSelfActorEvent(value: unknown, currentUserId: number | undefined): boolean {
  if (currentUserId == null || typeof value !== 'object' || value == null) {
    return false
  }
  const actorId = (value as { actor_id?: unknown }).actor_id
  return typeof actorId === 'number' && actorId === currentUserId
}

function isCreateMultipleTasksEvent(
  value: unknown,
): value is CreateMultipleTasksChannelEvent {
  if (typeof value !== 'object' || value == null) {
    return false
  }

  const event = value as Partial<CreateMultipleTasksChannelEvent>
  return event.event === 'create_multiple_tasks'
    && Array.isArray(event.task_pks)
    && event.task_pks.length > 0
    && event.task_pks.every(isPositiveTaskId)
}

/**
 * Canal de tablero (`/ws/tasks/channel/`): solo lectura, agrupado por
 * `selected_company` del usuario. Cualquier alta/cambio de Task dispara
 * un refetch de las queries activas del tablero.
 *
 * Publica su estado en `useRealtimeStatus` para el indicador del sidebar.
 */
export function useTaskChannelSocket() {
  const { $api } = useNuxtApp()
  const queryClient = useQueryClient()
  const { applyServerCount } = useTaskTokens()
  const wsBaseUrl = useWsBaseUrl()
  const { requestTicket, isSessionStillValid } = useWsTicket()
  const { isLoggedIn, selectedCompanyId, user } = useAuth()
  const sessionClosing = useSessionClosing()
  const { status, isConnected } = useRealtimeStatus()
  const { syncCreatedTask } = useTaskCreatedSync()
  const route = useRoute()

  function queryParam(key: string) {
    const value = route.query[key]
    const raw = Array.isArray(value) ? value[0] : value
    return typeof raw === 'string' ? raw : null
  }

  let socket: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let stableTimer: ReturnType<typeof setTimeout> | null = null
  let resyncTimer: ReturnType<typeof setTimeout> | null = null
  let viewResyncTimer: ReturnType<typeof setTimeout> | null = null
  let countsResyncTimer: ReturnType<typeof setTimeout> | null = null
  let reconnectAttempt = 0
  let ticketAuthRetryUsed = false
  let shouldResync = false
  let generation = 0
  let disposed = false

  function clearTimers() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (stableTimer) {
      clearTimeout(stableTimer)
      stableTimer = null
    }
    if (resyncTimer) {
      clearTimeout(resyncTimer)
      resyncTimer = null
    }
    if (viewResyncTimer) {
      clearTimeout(viewResyncTimer)
      viewResyncTimer = null
    }
    if (countsResyncTimer) {
      clearTimeout(countsResyncTimer)
      countsResyncTimer = null
    }
  }

  function closeCurrentSocket() {
    generation += 1
    clearTimers()

    if (
      socket
      && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
    ) {
      socket.close(1000)
    }
    socket = null
  }

  function scheduleReconnect(immediate = false) {
    if (disposed) {
      return
    }

    status.value = 'reconnecting'
    shouldResync = true
    reconnectAttempt += 1

    const baseDelay = immediate
      ? 0
      : Math.min(1000 * 2 ** (reconnectAttempt - 1), 30_000)
    const delay = immediate
      ? 0
      : Math.round(baseDelay * (0.75 + Math.random() * 0.5))

    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      void connect()
    }, delay)
  }

  function resyncBoard() {
    void queryClient.invalidateQueries({
      queryKey: ['tasks'],
      type: 'active',
      predicate: query => query.queryKey[1] !== 'messages',
    })
  }

  /** Prefijos de query de la vista/groupBy actuales (lista, kanban o calendario). */
  function currentViewQueryKeys(): Array<Array<string | number>> {
    const companyId = selectedCompanyId.value
    if (companyId == null) {
      return []
    }

    const view = queryParam('view') ?? 'list'
    const groupBy = queryParam('groupBy') ?? 'all'

    if (route.path === '/tasks/pending-approval') {
      return [['tasks', companyId, 'close']]
    }

    if (route.path !== '/tasks') {
      return []
    }

    if (view === 'calendar') {
      const keys: Array<Array<string | number>> = [['tasks', companyId, 'calendar']]
      if (groupBy === 'project') {
        keys.push(['tasks', companyId, 'project'], ['tasks', companyId, 'projects'])
      }
      if (groupBy === 'group') {
        keys.push(['tasks', companyId, 'group'], ['tasks', companyId, 'groups'])
      }
      if (groupBy === 'user') {
        keys.push(['tasks', companyId, 'assigned'])
      }
      return keys
    }

    if (groupBy === 'due') {
      return [['tasks', companyId, 'overdue']]
    }
    if (groupBy === 'project') {
      return [['tasks', companyId, 'project'], ['tasks', companyId, 'projects']]
    }
    if (groupBy === 'group') {
      return [['tasks', companyId, 'group'], ['tasks', companyId, 'groups']]
    }
    if (groupBy === 'user') {
      return [['tasks', companyId, 'assigned']]
    }

    // Estado (Lista) comparte caché con el Kanban (groupBy = all).
    if (view === 'kanban' || groupBy === 'status') {
      // «Creadas por mí» vive en la columna Backlog del Kanban (solo refetchea si está activa).
      // 'kanban-pending' es otra llave (contador de la columna Pendiente), no la cubre el prefijo 'kanban'.
      return [['tasks', companyId, 'kanban'], ['tasks', companyId, 'kanban-pending'], ['tasks', companyId, 'created']]
    }

    return [
      ['tasks', companyId, 'counts'],
      ['tasks', companyId, 'urgent'],
      ['tasks', companyId, 'today'],
      ['tasks', companyId, 'upcoming'],
    ]
  }

  function resyncCurrentView() {
    const queryKeys = currentViewQueryKeys()
    if (!queryKeys.length) {
      return
    }

    for (const queryKey of queryKeys) {
      void queryClient.invalidateQueries({
        queryKey,
        type: 'active',
      })
    }
  }

  function scheduleCurrentViewResync() {
    if (viewResyncTimer) {
      return
    }

    viewResyncTimer = setTimeout(() => {
      viewResyncTimer = null
      resyncCurrentView()
    }, RESYNC_DEBOUNCE_MS)
  }

  function scheduleBoardResync() {
    if (resyncTimer) {
      return
    }

    resyncTimer = setTimeout(() => {
      resyncTimer = null
      resyncBoard()
    }, RESYNC_DEBOUNCE_MS)
  }

  /**
   * Contador de "Pendiente de aprobación" del sidebar: siempre está montado
   * (fuera de la vista actual), así que se refresca aparte del resync de la
   * vista/tablero activos, sin importar en qué página esté el usuario.
   */
  function resyncCounts() {
    const companyId = selectedCompanyId.value
    if (companyId == null) {
      return
    }

    void queryClient.invalidateQueries({
      queryKey: ['tasks', companyId, 'close', 'counts'],
      type: 'active',
    })
  }

  function scheduleCountsResync() {
    if (countsResyncTimer) {
      return
    }

    countsResyncTimer = setTimeout(() => {
      countsResyncTimer = null
      resyncCounts()
    }, RESYNC_DEBOUNCE_MS)
  }

  /**
   * La tarea ya no existe para este usuario (404 al pedirla: se borró, o es privada y dejó de ser suya): se saca de todas
   * las listas y tableros en caché y se descarta su detalle, en vez de dejar una tarjeta que ya no abre.
   */
  function forgetTask(taskPk: number) {
    queryClient.setQueriesData<unknown>(
      {
        queryKey: ['tasks'],
        predicate: query => query.queryKey[1] !== 'messages' && query.queryKey[1] !== 'detail',
      },
      (current) => {
        const data = current as InfiniteData<PaginatedResponse<Task>> | PaginatedResponse<Task> | undefined
        const isList = data != null && typeof data === 'object' && ('pages' in data || Array.isArray((data as PaginatedResponse<Task>).results))
        return isList ? removeTaskFromInfiniteData(data, taskPk) : current
      },
    )
    queryClient.removeQueries({ queryKey: ['tasks', 'detail', taskPk], exact: true })
  }

  /**
   * Otra persona cambió la tarea (p. ej. le dio un token): trae su conteo real para que el número
   * se actualice al instante; el resync general que sigue reordena las listas como las manda el backend.
   */
  async function syncRemoteTokens(taskPk: number) {
    try {
      const task = await $api<{ tokens_count?: number }>(`/api/tasks/channel/${taskPk}/`)
      if (typeof task.tokens_count === 'number') {
        applyServerCount(taskPk, task.tokens_count)
      }
    }
    catch (error) {
      if (error instanceof FetchError && error.status === 404) {
        forgetTask(taskPk)
      }
      // El refetch general recupera la consistencia.
    }
  }

  async function connect() {
    const currentGeneration = ++generation
    status.value = reconnectAttempt > 0 ? 'reconnecting' : 'connecting'

    let ticket: string
    try {
      const response = await requestTicket()
      ticket = response.ticket
    }
    catch (error) {
      if (disposed || currentGeneration !== generation) {
        return
      }

      if (error instanceof FetchError && error.status === 401) {
        status.value = 'error'
        return
      }

      scheduleReconnect()
      return
    }

    if (disposed || currentGeneration !== generation) {
      return
    }

    const nextSocket = new WebSocket(
      `${wsBaseUrl}/ws/tasks/channel/?ticket=${encodeURIComponent(ticket)}`,
    )
    socket = nextSocket

    nextSocket.onopen = () => {
      if (disposed || currentGeneration !== generation) {
        nextSocket.close(1000)
        return
      }

      status.value = 'connected'

      if (shouldResync) {
        shouldResync = false
        resyncBoard()
      }

      stableTimer = setTimeout(() => {
        reconnectAttempt = 0
        ticketAuthRetryUsed = false
        stableTimer = null
      }, 5000)
    }

    nextSocket.onmessage = (message) => {
      let event: unknown
      try {
        event = JSON.parse(message.data as string)
      }
      catch {
        return
      }

      if (isSelfActorEvent(event, user.value?.id)) {
        return
      }

      if (isCreateTaskEvent(event)) {
        scheduleCountsResync()

        void syncCreatedTask(event.task_pk)
          .then((found) => {
            if (!found) {
              scheduleBoardResync()
            }
          })
          .catch((error) => {
            if (error instanceof FetchError && error.status === 404) {
              forgetTask(event.task_pk)
            }
            // Si falla una consulta puntual, recuperamos consistencia por refetch.
            scheduleBoardResync()
          })
        return
      }

      if (isCreateMultipleTasksEvent(event)) {
        scheduleCountsResync()
        scheduleCurrentViewResync()
        return
      }

      if (isUpdateTaskEvent(event)) {
        void syncRemoteTokens(event.task_pk)
        scheduleBoardResync()
        return
      }

      // Los demás eventos conservan el refetch genérico hasta tener handler propio.
      scheduleBoardResync()
    }

    nextSocket.onclose = (event) => {
      if (socket === nextSocket) {
        socket = null
      }
      if (disposed || currentGeneration !== generation) {
        return
      }

      if (stableTimer) {
        clearTimeout(stableTimer)
        stableTimer = null
      }

      if (event.code === 1000) {
        status.value = 'offline'
        return
      }

      if (event.code === 4403) {
        // Sin acceso (company o sesión): no se reconecta. Si fue un logout en otro dispositivo, el 401 de este sondeo
        // manda al login. Un logout propio no se sondea: ya se está yendo al login.
        status.value = 'error'
        if (!sessionClosing.value) {
          void isSessionStillValid()
        }
        return
      }

      if (event.code === 4401) {
        if (ticketAuthRetryUsed) {
          status.value = 'error'
          return
        }

        ticketAuthRetryUsed = true
        scheduleReconnect(true)
        return
      }

      // 4400: sin company seleccionada. No se reintenta: al elegir una, el cambio de company reconecta.
      if (event.code === 4400) {
        status.value = 'error'
        return
      }

      scheduleReconnect()
    }

    nextSocket.onerror = () => {
      // `onclose` define la política de reconexión y evita reintentos duplicados.
    }
  }

  function reconnect() {
    if (disposed || !isLoggedIn.value) {
      return
    }

    closeCurrentSocket()
    reconnectAttempt = 0
    ticketAuthRetryUsed = false
    shouldResync = true
    void connect()
  }

  // Sin sesión no hay ticket posible: el túnel sigue al estado de login (y se cierra apenas empieza un logout propio).
  // También sigue a la company activa: al cambiarla el backend cierra el tablero con 4403, así que el socket viejo se
  // descarta (close 1000 + nueva generación: su cierre ya no cuenta) y se pide un ticket nuevo para la company nueva.
  const shouldConnect = computed(() => isLoggedIn.value && !sessionClosing.value)

  watch([shouldConnect, selectedCompanyId], ([connectNow]) => {
    if (!import.meta.client) {
      return
    }

    closeCurrentSocket()
    reconnectAttempt = 0
    ticketAuthRetryUsed = false
    shouldResync = false

    if (connectNow) {
      void connect()
      return
    }

    status.value = 'offline'
  }, { immediate: true })

  onScopeDispose(() => {
    disposed = true
    closeCurrentSocket()
    status.value = 'offline'
  })

  return {
    status,
    isConnected,
    reconnect,
  }
}
