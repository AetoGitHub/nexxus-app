import type { MaybeRefOrGetter } from 'vue'

/**
 * Conserva el scroll de un contenedor interno (lista, tablero, calendario) al abrir una tarea y regresar.
 *
 * El router solo restaura el scroll de `window`; aquí el desplazamiento vive en contenedores que se vuelven a montar.
 * Se guarda la posición mientras el usuario se desplaza y, al montar de nuevo, se restaura solo si se regresa de la
 * página de una tarea (`history.state.forward` = `/tasks/:id`, lo llena vue-router al ir atrás). Sirve igual con el
 * «← Regresar» de la app que con el botón atrás del navegador o del celular.
 */

interface ScrollPosition {
  top: number
  left: number
}

/** Posiciones en memoria de la sesión: `${route.path}::${key}` → scroll. */
const positions = new Map<string, ScrollPosition>()

const TASK_DETAIL_PATH = /^\/tasks\/(\d+)(?:[/?#]|$)/
/** Tiempo máximo esperando a que el contenido (caché, scroll infinito) alcance la posición guardada. */
const RESTORE_TIMEOUT_MS = 3000

/**
 * Id de la tarea de la que se acaba de regresar (atrás desde `/tasks/:id`), o `null` si se llegó de otro lado.
 * Sirve para marcar esa tarea en la lista, el tablero o el calendario.
 */
export function returnedFromTaskId(): number | null {
  if (!import.meta.client) {
    return null
  }
  const forward = (window.history.state as { forward?: unknown } | null)?.forward
  const match = typeof forward === 'string' ? TASK_DETAIL_PATH.exec(forward) : null
  return match ? Number(match[1]) : null
}

function cameBackFromTask(): boolean {
  return returnedFromTaskId() !== null
}

export function useScrollRestoration(
  target: MaybeRefOrGetter<HTMLElement | null | undefined>,
  key: MaybeRefOrGetter<string>,
) {
  if (!import.meta.client) {
    return
  }

  const route = useRoute()
  // Ruta de la página donde vive el contenedor (no cambia al navegar a la tarea antes de desmontar).
  const pagePath = route.path
  const storeKey = () => `${pagePath}::${toValue(key)}`

  // Al montar, saber si se viene de una tarea (después vue-router puede reemplazar el state).
  const shouldRestore = cameBackFromTask()
  let restoring = false

  let frame = 0
  useEventListener(target, 'scroll', () => {
    if (restoring || frame) {
      return
    }
    frame = requestAnimationFrame(() => {
      frame = 0
      const el = toValue(target)
      if (el) {
        positions.set(storeKey(), { top: el.scrollTop, left: el.scrollLeft })
      }
    })
  }, { passive: true })

  if (!shouldRestore) {
    return
  }

  let cleanup: (() => void) | null = null

  function restore(el: HTMLElement) {
    const k = storeKey()
    const saved = positions.get(k)
    if (!saved || (saved.top === 0 && saved.left === 0)) {
      return
    }

    restoring = true
    const reached = () =>
      Math.abs(el.scrollTop - saved.top) <= 1 && Math.abs(el.scrollLeft - saved.left) <= 1

    const apply = () => {
      el.scrollTo({ top: saved.top, left: saved.left, behavior: 'instant' })
      if (reached()) {
        stop()
      }
    }

    const resizeObserver = new ResizeObserver(apply)
    resizeObserver.observe(el)
    for (const child of Array.from(el.children)) {
      resizeObserver.observe(child)
    }
    const mutationObserver = new MutationObserver(apply)
    mutationObserver.observe(el, { childList: true, subtree: true })

    // El usuario se movió antes de terminar: no pelear con su scroll.
    const cancelEvents = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
    const onUserInput = () => stop()
    for (const name of cancelEvents) {
      el.addEventListener(name, onUserInput, { passive: true })
    }

    const timeout = window.setTimeout(() => stop(), RESTORE_TIMEOUT_MS)

    function stop() {
      if (!cleanup) {
        return
      }
      cleanup = null
      restoring = false
      resizeObserver.disconnect()
      mutationObserver.disconnect()
      window.clearTimeout(timeout)
      for (const name of cancelEvents) {
        el.removeEventListener(name, onUserInput)
      }
      positions.set(k, { top: el.scrollTop, left: el.scrollLeft })
    }

    cleanup = stop
    apply()
  }

  // El elemento puede aparecer después (p. ej. columnas del Kanban tras cargar): restaurar la primera vez que exista.
  let restored = false
  watch(
    () => toValue(target),
    (el) => {
      if (!el || restored) {
        return
      }
      restored = true
      void nextTick(() => restore(el))
    },
    { immediate: true, flush: 'post' },
  )

  onBeforeUnmount(() => {
    cleanup?.()
    if (frame) {
      cancelAnimationFrame(frame)
    }
  })
}
