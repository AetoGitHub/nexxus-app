import { keepPreviousData, useInfiniteQuery } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import type { PaginatedResponse } from '~/shared/types/api.types'
import type { UserProfile, UserStatusFilter } from '~/features/users/types/user.types'

const USERS_ENDPOINT = '/api/auth/profiles/'

function toRelativeApiUrl(url: string): string {
  try {
    const parsedUrl = new URL(url)
    return `${parsedUrl.pathname}${parsedUrl.search}`
  }
  catch {
    return url
  }
}

export function useUsers(
  options: {
    /** Filtra por organización (select del toolbar) vía `?organization=`. */
    organizationId?: MaybeRefOrGetter<number | null | undefined>
    /** Buscador: el back filtra por username o por «nombre apellido» vía `?username=`. */
    search?: MaybeRefOrGetter<string | null | undefined>
    /** Activos / suspendidos / todos vía `?is_active=`. */
    status?: MaybeRefOrGetter<UserStatusFilter | null | undefined>
  } = {},
) {
  const { $api } = useNuxtApp()

  const organizationId = computed(() => toValue(options.organizationId) ?? null)
  const search = computed(() => toValue(options.search)?.trim() ?? '')
  const status = computed<UserStatusFilter>(() => toValue(options.status) ?? 'all')

  const usersQuery = useInfiniteQuery({
    queryKey: computed(() => ['auth-profiles', 'management', organizationId.value, search.value, status.value]),
    // Mientras llega la búsqueda nueva se queda la lista anterior (sin parpadeo de skeleton).
    placeholderData: keepPreviousData,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      if (pageParam) {
        return $api<PaginatedResponse<UserProfile>>(pageParam)
      }
      const query: Record<string, string | number> = { all: 'true' }
      if (organizationId.value != null) {
        query.organization = organizationId.value
      }
      if (search.value) {
        query.username = search.value
      }
      if (status.value !== 'all') {
        query.is_active = status.value === 'active' ? 'true' : 'false'
      }
      return $api<PaginatedResponse<UserProfile>>(USERS_ENDPOINT, { query })
    },
    getNextPageParam: lastPage =>
      lastPage.next ? toRelativeApiUrl(lastPage.next) : undefined,
  })

  const users = computed(() =>
    usersQuery.data.value?.pages.flatMap(page => page.results) ?? [],
  )

  const errorMessage = computed(() =>
    usersQuery.error.value ? parseFetchError(usersQuery.error.value) : '',
  )

  return {
    ...usersQuery,
    users,
    errorMessage,
  }
}
