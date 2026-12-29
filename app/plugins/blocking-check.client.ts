/** Cada cuánto, como mínimo, se vuelve a preguntar al regresar a la pestaña. */
const RETURN_CHECK_MS = 30_000

/**
 * Pasos obligatorios sin esperar a que la API falle: al abrir la app con una sesión guardada y al volver a la pestaña,
 * pregunta a `GET /api/auth/me/blocking/` (permitido aunque la API esté bloqueada) si falta cambiar la contraseña,
 * capturar el correo o confirmar un reporte semanal obligatorio, y lleva a esa pantalla. Así, si el reporte se volvió
 * obligatorio con la sesión abierta, no hace falta cerrar sesión y volver a entrar. Los 403 que aun así lleguen los
 * atiende el interceptor de `$api`.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const { isLoggedIn, checkBlocking } = useAuth()
  let lastCheck = 0

  function check(force = false) {
    if (!isLoggedIn.value) {
      return
    }
    const now = Date.now()
    if (!force && now - lastCheck < RETURN_CHECK_MS) {
      return
    }
    lastCheck = now
    void checkBlocking()
  }

  nuxtApp.hook('app:mounted', () => check(true))

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      check()
    }
  })
  window.addEventListener('focus', () => check())
})
