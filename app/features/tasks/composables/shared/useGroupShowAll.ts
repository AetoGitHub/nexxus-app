export type GroupVisibilityKind = 'user' | 'project' | 'group'

/**
 * «Ver todos los usuarios / proyectos / grupos» al agrupar. Apagado (por defecto) = solo los filtrados y con tareas.
 * Se comparte entre Lista y Tablero (al cambiar de vista no se pierde), pero al cambiar de página (Vista total, un
 * proyecto, un grupo…) vuelve a apagarse: cada vista abre ocultando las columnas sin tareas.
 */
export function useGroupShowAll(kind: GroupVisibilityKind) {
  const showAll = useState<boolean>(`tasks-group-show-all-${kind}`, () => false)
  const pagePath = useState<string | null>(`tasks-group-show-all-${kind}-path`, () => null)
  const route = useRoute()

  watch(() => route.path, (path) => {
    if (pagePath.value !== path) {
      pagePath.value = path
      showAll.value = false
    }
  }, { immediate: true })

  return showAll
}
