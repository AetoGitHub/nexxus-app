/** Pantalla bloqueante de un reporte semanal obligatorio. */
const REPORT_CONFIRM_PATH = /^\/reports\/personal\/\d+\/confirm\/?$/

/**
 * Pasos obligatorios. Mientras falte algo, el backend bloquea toda la API menos lo necesario para completarlo, así que la
 * app solo deja entrar a la pantalla que toca, en este orden:
 * 1. Contraseña temporal (`must_change_password`) → /change-password.
 * 2. Sin correo (`must_set_email`) → /set-email.
 * 3. Reporte semanal obligatorio sin responder (`must_answer_report`) → /reports/personal/{id}/confirm.
 * Corre en todas las rutas, antes del guard `auth`.
 */
export default defineNuxtRouteMiddleware((to) => {
  const { mustChangePassword, mustSetEmail, pendingReportId, isLoggedIn } = useAuth()

  const target = mustChangePassword.value
    ? '/change-password'
    : mustSetEmail.value
      ? '/set-email'
      : pendingReportId.value != null
        ? `/reports/personal/${pendingReportId.value}/confirm`
        : null

  if (target === null) {
    // Nada pendiente: las pantallas de captura y de confirmación no tienen nada que hacer.
    if (isLoggedIn.value && (to.path === '/set-email' || REPORT_CONFIRM_PATH.test(to.path))) {
      return navigateTo('/', { replace: true })
    }
    return
  }

  if (to.path === target) {
    return
  }

  // El reporte obligatorio no guarda a dónde iba: al confirmarlo se entra al inicio.
  if (pendingReportId.value != null && target.startsWith('/reports/')) {
    return navigateTo(target, { replace: true })
  }

  return navigateTo({
    path: target,
    query: ['/login', '/', '/change-password', '/set-email'].includes(to.path) || REPORT_CONFIRM_PATH.test(to.path)
      ? undefined
      : { redirect: to.fullPath },
  })
})
