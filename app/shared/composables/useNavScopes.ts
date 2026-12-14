import { useQuery } from '@tanstack/vue-query'
import type { PaginatedResponse } from '~/shared/types/api.types'
import type { ProjectDropdown } from '~/features/tasks/types/task.types'
import type { CatalogueGroup } from '~/features/task-settings/types/group.types'

export interface NavScope {
  id: number
  name: string
}

/** Une dos listas por id (la primera manda) y ordena por nombre. */
function mergeById(primary: NavScope[], extra: NavScope[]): NavScope[] {
  const byId = new Map<number, NavScope>()
  for (const item of [...primary, ...extra]) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item)
    }
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * ¿Puede abrir CUALQUIER proyecto de la compañía en «Tareas por proyecto»? El superuser, o quien tiene «Vista total»
 * (`task.can_view_all`) y «Vista por proyecto»: con `view_all` el backend ya le respeta `admin_project=<id>` de
 * cualquier proyecto (tools/filter.py). Los demás, solo los proyectos donde son miembros.
 */
export function useCanSeeAllProjects() {
  const { isSuperuser } = useAuth()
  const { can } = usePermissions()
  return computed(() =>
    isSuperuser.value || (can('task', 'view_all') && can('task', 'view') && can('task', 'view_by_project')),
  )
}

/**
 * Proyectos y grupos que el usuario puede abrir en «Tareas por proyecto» / «Tareas por grupo».
 *
 * - Usuario normal: los de su login (`projects` donde es miembro y `managed_groups` que dirige).
 * - Con «Vista total» (ver `useCanSeeAllProjects`): TODOS los proyectos de la compañía seleccionada (dropdown
 *   `?admin=true`), más los de su login.
 * - Superuser: además TODOS los grupos (`/api/catalogues/groups/`); el backend le permite `group=<id>` de cualquiera.
 *
 * Mientras cargan las listas completas se usan las del login, así el menú nunca sale vacío.
 */
export function useNavScopes() {
  const { $api } = useNuxtApp()
  const { isSuperuser, managedGroups, userProjects, selectedCompanyId } = useAuth()
  const canSeeAllProjects = useCanSeeAllProjects()

  const enabled = computed(() => isSuperuser.value && selectedCompanyId.value != null)

  const allProjectsQuery = useQuery({
    queryKey: computed(() => ['nav-scopes', 'projects', selectedCompanyId.value]),
    queryFn: () =>
      $api<PaginatedResponse<ProjectDropdown>>(
        `/api/tools/dropdown/projects/company/${selectedCompanyId.value}/`,
        { query: { admin: true, page_size: 1000 } },
      ),
    enabled: computed(() => canSeeAllProjects.value && selectedCompanyId.value != null),
    staleTime: 5 * 60_000,
  })

  const allGroupsQuery = useQuery({
    queryKey: computed(() => ['nav-scopes', 'groups', selectedCompanyId.value]),
    queryFn: () =>
      $api<PaginatedResponse<CatalogueGroup>>('/api/catalogues/groups/', { query: { page_size: 1000 } }),
    enabled,
    staleTime: 5 * 60_000,
  })

  const ownProjects = computed<NavScope[]>(() => userProjects.value.map(project => ({ id: project.id, name: project.name })))
  const ownGroups = computed<NavScope[]>(() => managedGroups.value.map(group => ({ id: group.id, name: group.name })))

  const navProjects = computed<NavScope[]>(() => {
    if (!canSeeAllProjects.value) {
      return ownProjects.value
    }
    const all = (allProjectsQuery.data.value?.results ?? []).map(project => ({ id: project.id, name: project.name }))
    return mergeById(all, ownProjects.value)
  })

  const navGroups = computed<NavScope[]>(() => {
    if (!isSuperuser.value) {
      return ownGroups.value
    }
    const all = (allGroupsQuery.data.value?.results ?? []).map(group => ({ id: group.id, name: group.name }))
    return mergeById(all, ownGroups.value)
  })

  return { navProjects, navGroups, isSuperuser }
}
