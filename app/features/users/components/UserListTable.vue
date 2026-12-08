<script setup lang="ts">
import type { DropdownMenuItem, TableColumn } from '@nuxt/ui'
import type { ComponentPublicInstance } from 'vue'
import type { UserProfile } from '~/features/users/types/user.types'
import { LIST_TABLE_UI_CLASS } from '~/shared/constants/list-table'
import UserPermissionsDialog from '~/features/permissions/components/UserPermissionsDialog.vue'

const props = defineProps<{
  /** Filtra por organización (select del toolbar). */
  organizationId?: number | null
}>()

const { t } = useI18n()
const {
  openEditDialog,
  openPasswordDialog,
} = useUserManagementDialog()
const { openDialog: openMembershipDialog } = useCompanyMembershipDialog()
const { openDialog: openMembershipEditDialog } = useCompanyMembershipEditDialog()
const { openDialog: openContextDialog } = useUserContextDialog()

// Buscador por nombre o usuario (el back busca en ambos con `?username=`).
const search = ref('')
const debouncedSearch = refDebounced(search, 300)

function clearSearch() {
  search.value = ''
}

const {
  users,
  errorMessage,
  fetchNextPage,
  hasNextPage,
  isError,
  isFetching,
  isFetchingNextPage,
  isPending,
  refetch,
} = useUsers({ organizationId: () => props.organizationId, search: debouncedSearch })

function displayCell(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) {
    return t('configuration.user.list.emptyValue')
  }
  return value
}

// Permisos del usuario (solo superusers): botón de la fila y opción del menú ⋮.
const { isSuperuser } = useAuth()
const permissionsOpen = ref(false)
const permissionsUser = ref<UserProfile | null>(null)

function userDisplayName(user: UserProfile): string {
  const full = [user.first_name, user.last_name].filter(value => typeof value === 'string' && value.trim()).join(' ')
  return full || user.username
}

function openPermissions(user: UserProfile) {
  permissionsUser.value = user
  permissionsOpen.value = true
}

function rowMenuItems(user: UserProfile): DropdownMenuItem[][] {
  const groups: DropdownMenuItem[][] = [
    [
      {
        label: t('configuration.user.update.edit'),
        icon: 'i-lucide-pen-line',
        onSelect: () => openEditDialog(user.id),
      },
      {
        label: t('configuration.user.password.action'),
        icon: 'i-lucide-key-round',
        onSelect: () => openPasswordDialog(user.id),
      },
      ...(isSuperuser.value
        ? [{
            label: t('permissions.dialog.action'),
            icon: 'i-lucide-shield-check',
            onSelect: () => openPermissions(user),
          }]
        : []),
    ],
  ]

  const membershipItems: DropdownMenuItem[] = user.company_memberships.map(membership => ({
    label: t('configuration.user.membership.update.action', { company: membership.company_name }),
    icon: 'i-lucide-building-2',
    onSelect: () => openMembershipEditDialog({
      id: membership.id,
      company: membership.company,
      companyName: membership.company_name,
    }),
  }))

  if (membershipItems.length) {
    groups.push(membershipItems)
  }

  return groups
}

const columns = computed<TableColumn<UserProfile>[]>(() => [
  {
    id: 'actions',
    header: '',
    meta: {
      class: {
        th: 'w-16',
        td: 'w-16',
      },
    },
  },
  {
    accessorKey: 'username',
    header: t('configuration.user.list.columns.username'),
    cell: ({ row }) => displayCell(row.getValue('username')),
  },
  {
    accessorKey: 'first_name',
    header: t('configuration.user.list.columns.firstName'),
    cell: ({ row }) => displayCell(row.getValue('first_name')),
  },
  {
    accessorKey: 'last_name',
    header: t('configuration.user.list.columns.lastName'),
    cell: ({ row }) => displayCell(row.getValue('last_name')),
  },
  {
    accessorKey: 'email',
    header: t('configuration.user.list.columns.email'),
    cell: ({ row }) => displayCell(row.getValue('email')),
  },
  {
    accessorKey: 'whatsapp',
    header: t('configuration.user.list.columns.whatsapp'),
    cell: ({ row }) => displayCell(row.getValue('whatsapp')),
  },
  {
    accessorKey: 'organization_name',
    header: t('configuration.user.list.columns.organization'),
    cell: ({ row }) => displayCell(row.getValue('organization_name')),
  },
  {
    accessorKey: 'selected_company_name',
    header: t('configuration.user.list.columns.company'),
    cell: ({ row }) => displayCell(row.getValue('selected_company_name')),
  },
  {
    id: 'context',
    header: t('configuration.user.list.columns.context'),
    meta: {
      class: {
        th: 'w-32',
        td: 'w-32',
      },
    },
  },
])

const table = useTemplateRef<ComponentPublicInstance>('table')

useInfiniteScroll(
  () => table.value?.$el as HTMLElement | null,
  () => fetchNextPage(),
  {
    distance: 200,
    canLoadMore: () =>
      hasNextPage.value && !isFetching.value && !isFetchingNextPage.value,
  },
)
</script>

<template>
  <section class="flex min-h-0 flex-1 flex-col gap-4">
    <div class="flex flex-wrap items-end justify-between gap-2">
      <div class="min-w-0">
        <h1 class="text-xl font-semibold text-highlighted">
          {{ t('configuration.user.list.title') }}
        </h1>
        <p class="mt-0.5 text-sm text-muted">
          {{ t('configuration.user.list.subtitle') }}
        </p>
      </div>

      <UInput
        v-model="search"
        icon="i-lucide-search"
        :placeholder="t('configuration.user.list.searchPlaceholder')"
        :loading="isFetching && search.trim() !== '' && !isFetchingNextPage"
        class="w-full sm:w-72"
        :ui="{ trailing: 'pe-1' }"
      >
        <template
          v-if="search"
          #trailing
        >
          <UButton
            color="neutral"
            variant="link"
            size="sm"
            icon="i-lucide-x"
            :aria-label="t('configuration.user.list.clearSearch')"
            @click="clearSearch"
          />
        </template>
      </UInput>
    </div>

    <div
      v-if="isPending"
      class="grid gap-2"
    >
      <USkeleton class="h-12" />
      <USkeleton class="h-12" />
      <USkeleton class="h-64" />
    </div>

    <UAlert
      v-else-if="isError"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :title="t('configuration.user.list.loadErrorTitle')"
      :description="errorMessage"
      :actions="[{
        label: t('configuration.user.list.retry'),
        color: 'neutral',
        variant: 'outline',
        icon: 'i-lucide-refresh-cw',
        onClick: () => refetch(),
      }]"
    />

    <div
      v-else-if="!users.length"
      class="flex flex-1 flex-col items-center justify-center py-12 text-center"
    >
      <UIcon
        name="i-lucide-user-round-x"
        class="mb-2 text-4xl text-dimmed"
      />
      <h3 class="mb-1 text-lg font-semibold text-highlighted">
        {{ t('configuration.user.list.empty') }}
      </h3>
      <p class="text-sm text-muted">
        {{ debouncedSearch.trim()
          ? t('configuration.user.list.emptySearch', { term: debouncedSearch.trim() })
          : t('configuration.user.list.emptyDescription') }}
      </p>
    </div>

    <AppListTableShell
      v-else
      class="min-h-0 flex-1"
    >
      <UTable
        ref="table"
        :class="LIST_TABLE_UI_CLASS"
        :data="users"
        :columns="columns"
        :loading="isFetching || isFetchingNextPage"
        :get-row-id="(user: UserProfile) => String(user.id)"
        sticky
      >
        <template #actions-cell="{ row }">
          <UDropdownMenu
            :items="rowMenuItems(row.original)"
            :content="{ align: 'start', sideOffset: 4 }"
          >
            <UButton
              color="neutral"
              variant="ghost"
              icon="i-lucide-ellipsis-vertical"
              :aria-label="t('configuration.user.list.openActions')"
            />
          </UDropdownMenu>
        </template>

        <template #context-cell="{ row }">
          <div class="flex items-center gap-1">
            <UTooltip :text="t('configuration.user.membership.action')">
              <UButton
                color="neutral"
                variant="outline"
                size="sm"
                icon="i-lucide-building-2"
                :aria-label="t('configuration.user.membership.action')"
                @click="openMembershipDialog({
                  profileId: row.original.id,
                  existingCompanyIds: row.original.company_memberships.map((membership) => membership.company),
                })"
              />
            </UTooltip>

            <UTooltip :text="t('configuration.user.contextSettings.action')">
              <UButton
                color="neutral"
                variant="outline"
                size="sm"
                icon="i-lucide-settings"
                :aria-label="t('configuration.user.contextSettings.action')"
                @click="openContextDialog({
                  profileId: row.original.id,
                  currentCompanyId: row.original.selected_company,
                  currentCompanyName: row.original.selected_company_name,
                })"
              />
            </UTooltip>

            <UTooltip
              v-if="isSuperuser"
              :text="t('permissions.dialog.action')"
            >
              <UButton
                color="neutral"
                variant="outline"
                size="sm"
                icon="i-lucide-shield-check"
                :aria-label="t('permissions.dialog.action')"
                @click="openPermissions(row.original)"
              />
            </UTooltip>
          </div>
        </template>
      </UTable>
    </AppListTableShell>

    <UserPermissionsDialog
      v-if="isSuperuser"
      v-model:open="permissionsOpen"
      :profile-id="permissionsUser?.id ?? null"
      :name="permissionsUser ? userDisplayName(permissionsUser) : ''"
      :username="permissionsUser?.username"
      :company-id="permissionsUser?.selected_company ?? null"
    />
  </section>
</template>
