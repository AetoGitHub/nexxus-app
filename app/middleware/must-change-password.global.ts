/**
 * Primer ingreso. Mientras falte algo, el backend bloquea toda la API menos lo necesario para completarlo, así que la app
 * solo deja entrar a la pantalla que toca, en este orden:
 * 1. Contraseña temporal (`must_change_password`) → /change-password.
 * 2. Sin correo (`must_set_email`) → /set-email.
 * Corre en todas las rutas, antes del guard `auth`.
 */
export default defineNuxtRouteMiddleware((to) => {
  const { mustChangePassword, mustSetEmail, isLoggedIn } = useAuth()

  const target = mustChangePassword.value
    ? '/change-password'
    : mustSetEmail.value
      ? '/set-email'
      : null

  if (target === null) {
    // Ya tiene correo: la pantalla de captura no tiene nada que hacer.
    if (to.path === '/set-email' && isLoggedIn.value) {
      return navigateTo('/', { replace: true })
    }
    return
  }

  if (to.path === target) {
    return
  }

  return navigateTo({
    path: target,
    query: ['/login', '/', '/change-password', '/set-email'].includes(to.path) ? undefined : { redirect: to.fullPath },
  })
})
