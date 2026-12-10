/** Misma condición que la variante `landscape-phone:` de main.css (celular acostado, por debajo de `md`). */
export const LANDSCAPE_PHONE_QUERY = '(orientation: landscape) and (max-height: 500px) and (max-width: 767px)'

/** `true` con el celular en horizontal: menú lateral, filtros arriba y botones flotantes lado a lado. */
export function useLandscapePhone() {
  return useMediaQuery(LANDSCAPE_PHONE_QUERY)
}
