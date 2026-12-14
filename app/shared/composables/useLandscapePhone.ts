/**
 * Celular acostado: horizontal, bajo y táctil. Misma condición que la variante `landscape-phone:` de main.css. Cubre
 * los iPhone 15 a 18 Pro Max acostados (852–956 px de ancho), que pasan del corte `md` de 768 px.
 */
export const LANDSCAPE_PHONE_QUERY = '(orientation: landscape) and (max-height: 500px)'

/** Diseño de teléfono: angosto (< 768 px) o celular acostado. Es lo contrario de la variante `md:` de main.css. */
export const PHONE_LAYOUT_QUERY = `(max-width: 767px), ${LANDSCAPE_PHONE_QUERY}`

/** Diseño de computadora/tablet: lo mismo que la variante `md:` (≥ 768 px y no es un celular acostado). */
export const DESKTOP_LAYOUT_QUERY = `(min-width: 768px) and (not (${LANDSCAPE_PHONE_QUERY}))`

/** `true` con el celular en horizontal: menú lateral, filtros arriba y botones flotantes lado a lado. */
export function useLandscapePhone() {
  return useMediaQuery(LANDSCAPE_PHONE_QUERY)
}

/** `true` con diseño de teléfono (vertical u horizontal, incluidos los iPhone grandes acostados). */
export function usePhoneLayout() {
  return useMediaQuery(PHONE_LAYOUT_QUERY)
}
