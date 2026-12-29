import { clearStoredCatalog } from '~/features/auth/utils/profile-appearance.util'
import { removePushDeviceOnLogout } from '~/features/push/utils/push-device.util'
import type {
  AuthLoginRequest,
  AuthLoginResponse,
  AuthPasswordChangeRequest,
  AuthSetEmailRequest,
  AuthSetEmailResponse,
} from '~/shared/types/auth.types'

export type { AuthUser, AuthOrganization, AuthCompany, AuthSession, AuthManagedGroup, AuthProject } from '~/shared/types/auth.types'

/**
 * Borra todo rastro de la sesión que se cierra o se abre: la caché de consultas (tareas, proyectos privados, detalle y
 * chats) y el estado en memoria y en localStorage ligado a tareas, para que otra cuenta en el mismo navegador no vea
 * nada de la anterior.
 */
function clearSessionCaches() {
  useNuxtApp().$queryClient.clear()
  for (const key of ['task-tokens', 'task-token-cooldowns', 'backlog-mine', 'repeat-scope-mode-kanban-pending', 'kanban-pending-date-mode', 'kanban-pending-date-range','repeat-scope-mode-list-upcoming','notifications-processed-ids', 'dashboard-task-detail-id', 'dashboard-task-detail-open', 'permissions-screen', 'permissions-entered']) {
    clearNuxtState(key)
  }
  clearStoredCatalog()
  try {
    localStorage.removeItem('nexxus-tasks-token-cooldowns')
  }
  catch {
    // Sin almacenamiento no hay nada que borrar.
  }
}

export function useAuth() {
  const apiBaseUrl = useApiBaseUrl()
  const { public: { apiAuthPath, apiAuthLogoutPath } } = useRuntimeConfig()

  const session = useAuthSession()
  const sessionClosing = useSessionClosing()

  const user = computed(() => session.value?.user ?? null)
  const organization = computed(() => session.value?.organization ?? null)
  const token = computed(() => session.value?.token ?? null)
  const isLoggedIn = computed(() => session.value?.token != null)
  const selectedCompanyId = computed(() => user.value?.selected_company?.id ?? null)
  const isSuperuser = computed(() => user.value?.is_superuser === true)
  const managedGroups = computed(() => user.value?.managed_groups ?? [])
  const isGroupManager = computed(() => managedGroups.value.length > 0)
  const userProjects = computed(() => user.value?.projects ?? [])
  const mustChangePassword = computed(() => isLoggedIn.value && user.value?.must_change_password === true)
  /** Falta el correo. Se pide después del cambio de contraseña obligatorio, que tiene prioridad. */
  const mustSetEmail = computed(() => isLoggedIn.value && user.value?.must_set_email === true)
  /** Reporte semanal obligatorio por responder (va después de la contraseña y el correo). */
  const pendingReportId = computed(() => (isLoggedIn.value ? session.value?.pending_report_id ?? null : null))

  async function login(username: string, password: string) {
    const body: AuthLoginRequest = {
      username,
      password,
    }

    // Dejamos propagar el FetchError original: la UI lo formatea con parseFetchError.
    const data = await $fetch<AuthLoginResponse>(apiAuthPath as string, {
      baseURL: apiBaseUrl,
      method: 'POST',
      body,
    })

    // Cuenta nueva en el mismo navegador: nada de la sesión anterior (tareas privadas incluidas) debe quedar en memoria.
    clearSessionCaches()
    session.value = {
      token: data.token,
      user: data.user,
      organization: data.organization,
      profile_configurations: data.profile_configurations,
      // A qué plataformas puede entrar: el hub lo usa para sus tarjetas, sin pedir `me/`.
      access: data.access ?? {},
    }
    // Los permisos detallados no se piden aquí: se piden por plataforma al entrar a ella (middleware `permissions-screen`).

    // ¿Tiene un reporte semanal obligatorio? El login no lo dice: la primera llamada a la API responde 403
    // `must_answer_report` y el interceptor lo guarda; así la pantalla de login va directo a confirmarlo.
    if (!data.user.must_change_password && !data.user.must_set_email) {
      await probeBlockingReport()
    }
  }

  /**
   * Pide `GET /api/auth/me/` solo para saber si la API sigue bloqueada: un 403 `must_answer_report` lo atiende el
   * interceptor de `$api` (guarda el reporte y manda a confirmarlo). Devuelve `true` si la API respondió normal.
   */
  async function probeBlockingReport(): Promise<boolean> {
    const { $api } = useNuxtApp()
    try {
      await $api('/api/auth/me/')
      return true
    }
    catch {
      return false
    }
  }

  /** Guarda (o limpia con `null`) el reporte obligatorio que bloquea la app. */
  function setPendingReportId(id: number | null) {
    if (!session.value || (session.value.pending_report_id ?? null) === id) {
      return
    }
    session.value = { ...session.value, pending_report_id: id }
  }

  /** Marca (o desmarca) en la sesión que el usuario debe cambiar su contraseña antes de usar la app. */
  function setMustChangePassword(value: boolean) {
    if (!session.value) {
      return
    }
    session.value = { ...session.value, user: { ...session.value.user, must_change_password: value } }
  }

  /** Cambia la contraseña del usuario en sesión; si era el cambio obligatorio, libera el acceso a la app. */
  async function changePassword(currentPassword: string, newPassword: string) {
    const { $api } = useNuxtApp()
    const body: AuthPasswordChangeRequest = {
      current_password: currentPassword,
      new_password: newPassword,
    }
    // El FetchError original (400 con el mensaje del backend) se deja propagar: la UI lo formatea con parseFetchError.
    await $api('/api/auth/password/change/', { method: 'POST', body })
    setMustChangePassword(false)
  }

  /** Marca (o desmarca) en la sesión que el usuario debe capturar su correo antes de usar la app. */
  function setMustSetEmail(value: boolean) {
    if (!session.value) {
      return
    }
    session.value = { ...session.value, user: { ...session.value.user, must_set_email: value } }
  }

  /** Guarda el correo del usuario en sesión; la bandera queda como la devuelve el backend (false al guardarlo). */
  async function setEmail(email: string) {
    const { $api } = useNuxtApp()
    const body: AuthSetEmailRequest = { email }
    // El FetchError original (400 con el error del campo `email`) se deja propagar: la UI lo formatea con parseFetchError.
    const data = await $api<AuthSetEmailResponse>('/api/auth/me/email/', { method: 'POST', body })
    setMustSetEmail(data.must_set_email)
  }

  async function logout() {
    // Antes de llamar al backend: los sockets propios se cierran con 1000 y el 4403 que el backend manda al cerrar
    // sesión no se confunde con una revocación de acceso.
    sessionClosing.value = true
    try {
      if (token.value) {
        // Antes del logout: después el token ya no sirve. Si falla, el cierre de sesión continúa igual.
        await removePushDeviceOnLogout({ apiBaseUrl, token: token.value })
        await $fetch(apiAuthLogoutPath as string, {
          baseURL: apiBaseUrl,
          method: 'POST',
          headers: {
            Authorization: `Token ${token.value}`,
          },
        })
      }
    } catch {
      // Si el backend falla, igual cerramos la sesión local.
    } finally {
      session.value = null
      sessionClosing.value = false
      await navigateTo('/login')
      // Ya sin pantallas montadas: evita que el siguiente usuario vea datos en caché de esta sesión.
      clearSessionCaches()
    }
  }

  return {
    session,
    user,
    organization,
    token,
    isLoggedIn,
    selectedCompanyId,
    isSuperuser,
    managedGroups,
    isGroupManager,
    userProjects,
    mustChangePassword,
    setMustChangePassword,
    changePassword,
    mustSetEmail,
    setMustSetEmail,
    setEmail,
    pendingReportId,
    setPendingReportId,
    probeBlockingReport,
    login,
    logout,
  }
}
