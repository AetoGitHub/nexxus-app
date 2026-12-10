<script setup lang="ts">
import NotificationPreviewMenu from '~/features/notifications/components/NotificationPreviewMenu.vue'

const { t } = useI18n()
const { user, organization, logout } = useAuth()
const { collapsed, toggle } = useSidebar()
const colorMode = useColorMode()
const route = useRoute()

const displayName = computed(() => user.value?.username ?? t('user.fallback'))
const initials = computed(() => getInitials(displayName.value))

const { activeGroupId, activeProjectId } = useTaskAdminView()
// Nombres desde las listas del menú (al superuser le incluyen los grupos/proyectos de los que no es manager o miembro).
const { navGroups, navProjects } = useNavScopes()

const activeGroupName = computed(() =>
  navGroups.value.find(group => group.id === activeGroupId.value)?.name ?? null,
)

const activeProjectName = computed(() =>
  navProjects.value.find(project => project.id === activeProjectId.value)?.name ?? null,
)

const moduleName = computed(() => {
  if (route.path.startsWith('/dashboard')) {
    return t('sidebar.dashboard')
  }
  if (route.path.startsWith('/reporte-ceo')) {
    return t('sidebar.reporteCeo')
  }
  if (route.path.startsWith('/tasks/settings')) {
    return t('taskSettings.title')
  }
  if (route.path.startsWith('/tasks/pending-approval')) {
    return t('tasks.toUpdate.title')
  }
  if (route.path.startsWith('/tasks/admin')) {
    return t('sidebar.adminTasks')
  }
  if (route.path.startsWith('/tasks/group')) {
    return activeGroupName.value
      ? t('toolbar.groupModuleName', { name: activeGroupName.value })
      : t('sidebar.groupTasks')
  }
  if (route.path.startsWith('/tasks/project')) {
    return activeProjectName.value
      ? t('toolbar.projectModuleName', { name: activeProjectName.value })
      : t('sidebar.projectTasks')
  }
  if (route.path === '/tasks') {
    return t('sidebar.myTasks')
  }
  if (route.path.startsWith('/settings')) {
    return t('settings.title')
  }
  return t('toolbar.moduleName')
})

const nexxaCount = 3

const isDark = computed(() => colorMode.value === 'dark')

function toggleTheme() {
  colorMode.preference = isDark.value ? 'light' : 'dark'
}

/** Empresa seleccionada de la sesión: va en el botón de la izquierda (maqueta UX-04). */
const companyName = computed(() => user.value?.selected_company?.name ?? null)
const organizationName = computed(() => organization.value?.name ?? null)
/** Empresas de la organización (la seleccionada siempre aparece, aunque no venga en la lista). */
const organizationCompanies = computed(() => {
  const companies = organization.value?.companies ?? []
  const selected = user.value?.selected_company
  return selected && !companies.some(company => company.id === selected.id) ? [selected, ...companies] : companies
})
const selectedCompanyId = computed(() => user.value?.selected_company?.id ?? null)
const companyOpen = ref(false)

/**
 * Las páginas del workspace de tareas ya muestran su título como encabezado de página: ahí el topbar no repite el
 * nombre del módulo. En el resto (dashboard, reporte, configuración…) se conserva como antes.
 */
const showModuleName = computed(() => {
  const path = route.path
  // La página de una tarea (/tasks/123) también trae su propio encabezado.
  return !(path === '/tasks' || path.startsWith('/tasks/project') || path.startsWith('/tasks/group') || /^\/tasks\/\d+$/.test(path) || path.startsWith('/dashboard'))
})

/**
 * Buscador de la maqueta (junto a la empresa): busca tareas SOLO por descripción (`short_description` del backend).
 * Vive en la URL: en Mis tareas / Vista total / Grupos / Proyectos filtra la vista abierta (mismo filtro que lee
 * useTaskWorkspaceState); desde otra pantalla, Enter lleva a Mis tareas con la búsqueda. Atajo ⌘K / Ctrl+K.
 */
const router = useRouter()
/** Sin buscador de tareas en Dashboard, Reporte CEO y Configuración (ahí no hay tareas que filtrar). */
const searchEnabled = computed(() => {
  const path = route.path
  return !path.startsWith('/dashboard')
    && !path.startsWith('/reporte-ceo')
    && !path.startsWith('/tasks/settings')
})
const searchInput = useTemplateRef<HTMLInputElement>('searchInput')
const mobileSearchOpen = ref(false)

/** Pantallas cuyo listado de tareas lee `short_description` de la URL. */
const isTaskWorkspace = computed(() => {
  const path = route.path
  return path === '/tasks'
    || path.startsWith('/tasks/admin')
    || path.startsWith('/tasks/group')
    || path.startsWith('/tasks/project')
    // Por aprobar también usa el espacio de trabajo (lee los filtros de la URL): busca en esa misma vista.
    || path.startsWith('/tasks/pending-approval')
})

const routeSearch = computed(() => {
  const value = route.query.short_description
  return typeof value === 'string' ? value : ''
})
const search = ref(isTaskWorkspace.value ? routeSearch.value : '')

// La URL manda (atrás/adelante, filtros guardados, «limpiar» de la página): el campo la refleja.
watch(routeSearch, (value) => {
  if (isTaskWorkspace.value && value.trim() !== search.value.trim()) {
    search.value = value
  }
})
// Al salir del workspace el campo se vacía (la búsqueda era de esa vista).
watch(isTaskWorkspace, (inside) => {
  search.value = inside ? routeSearch.value : ''
})

function applySearch(value: string) {
  const text = value.trim()
  const query = { ...route.query }
  if (text) {
    query.short_description = text
  }
  else {
    delete query.short_description
  }
  void router.replace({ query })
}

const debouncedSearch = refDebounced(search, 300)
watch(debouncedSearch, (value) => {
  if (isTaskWorkspace.value && value.trim() !== routeSearch.value.trim()) {
    applySearch(value)
  }
})

/** Enter: aplica ya; fuera del workspace lleva a Mis tareas con la búsqueda. */
function submitSearch() {
  const text = search.value.trim()
  if (isTaskWorkspace.value) {
    applySearch(text)
    return
  }
  if (text) {
    void navigateTo({ path: '/tasks', query: { short_description: text } })
  }
}

function clearSearch() {
  search.value = ''
  if (isTaskWorkspace.value) {
    applySearch('')
  }
}

/** ⌘K en Mac / Ctrl+K en Windows: enfoca el buscador (también si el cursor está en otro campo) y selecciona lo escrito. */
const isMac = computed(() => import.meta.client && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent))
const shortcutHint = computed(() => (isMac.value ? '⌘K' : 'Ctrl K'))

function focusSearch() {
  if (!searchEnabled.value) {
    return
  }
  const input = searchInput.value
  // En el teléfono el campo va oculto: se abre la barra de búsqueda móvil.
  if (!input || input.offsetParent === null) {
    mobileSearchOpen.value = true
    return
  }
  input.focus()
  input.select()
}

defineShortcuts({
  meta_k: {
    usingInput: true,
    handler: focusSearch,
  },
})

const profileOpen = ref(false)
</script>

<template>
  <!-- Topbar de la maqueta UX-04: empresa · buscador ⌘K · (espacio) · avisos · tema · avatar. -->
  <header
    class="h-14 landscape-phone:h-11 shrink-0 flex items-center gap-2 sm:gap-3 px-3 sm:px-5 bg-background border-b border-border relative"
  >
    <UButton
      color="neutral"
      variant="ghost"
      square
      class="hidden md:inline-flex size-9 rounded-[10px] text-muted-foreground hover:text-foreground"
      :icon="collapsed ? 'i-lucide-panel-left-open' : 'i-lucide-panel-left-close'"
      :title="collapsed ? t('toolbar.showMenu') : t('toolbar.hideMenu')"
      :aria-label="collapsed ? t('toolbar.showMenu') : t('toolbar.hideMenu')"
      @click="toggle"
    />

    <!-- Empresa seleccionada (el cambio de empresa vive en Configuración; aquí solo se consulta). -->
    <UPopover
      v-if="companyName"
      v-model:open="companyOpen"
      :content="{ side: 'bottom', align: 'start', sideOffset: 8 }"
      :ui="{ content: 'w-[min(18rem,calc(100vw-1.5rem))] p-3' }"
    >
      <button
        type="button"
        class="h-9 min-w-0 max-w-[45vw] sm:max-w-64 shrink inline-flex items-center gap-2 px-3 rounded-[10px] border border-border-strong bg-card text-[13px] font-medium text-foreground hover:bg-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        :aria-label="t('toolbar.companyAria', { name: companyName })"
      >
        <span class="truncate">{{ companyName }}</span>
        <UIcon
          name="i-lucide-chevron-down"
          class="size-4 shrink-0 text-muted-foreground transition-transform"
          :class="companyOpen ? 'rotate-180' : ''"
        />
      </button>

      <template #content>
        <!-- Primero la organización y, con sangría, sus empresas (la seleccionada marcada). El cambio de empresa vive en
             Configuración; aquí solo se consulta. -->
        <div class="text-[13px]">
          <div class="flex items-center gap-2 px-1 pb-1.5">
            <UIcon name="i-lucide-network" class="size-4 shrink-0 text-muted-foreground" />
            <span class="text-muted-foreground">{{ t('user.profile.organization') }}</span>
          </div>
          <p class="truncate px-1 pb-2 font-semibold text-foreground">
            {{ organizationName || '—' }}
          </p>
          <div class="flex items-center gap-2 border-t border-border px-1 pb-1 pt-2">
            <UIcon name="i-lucide-building-2" class="size-4 shrink-0 text-muted-foreground" />
            <span class="text-muted-foreground">{{ t('toolbar.organizationCompanies') }}</span>
          </div>
          <ul class="ml-3 flex max-h-64 flex-col gap-0.5 overflow-y-auto border-l border-border pl-3 scrollbar-none">
            <li
              v-for="company in organizationCompanies"
              :key="company.id"
              class="flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5"
              :class="company.id === selectedCompanyId
                ? 'bg-aeto-teal-light font-semibold text-aeto-teal-dark'
                : 'text-foreground'"
              :aria-current="company.id === selectedCompanyId ? 'true' : undefined"
            >
              <span class="min-w-0 flex-1 truncate">{{ company.name }}</span>
              <UIcon
                v-if="company.id === selectedCompanyId"
                name="i-lucide-check"
                class="size-4 shrink-0"
              />
            </li>
          </ul>
        </div>
      </template>
    </UPopover>

    <!-- Buscador junto a la empresa: tareas solo por descripción. -->
    <template v-if="searchEnabled">
      <label
        class="hidden md:flex flex-[0_1_360px] min-w-0 items-center gap-2 h-9 px-2.5 rounded-[10px] border border-border-strong bg-input text-muted-foreground focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30"
      >
        <UIcon name="i-lucide-search" class="size-[18px] shrink-0" />
        <input
          ref="searchInput"
          v-model="search"
          type="search"
          :placeholder="t('toolbar.searchPlaceholder')"
          :aria-label="t('toolbar.searchAria')"
          class="flex-1 min-w-0 bg-transparent border-0 outline-none text-[13px] text-foreground placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          @keydown.enter.prevent="submitSearch"
          @keydown.esc="clearSearch"
        >
        <button
          v-if="search"
          type="button"
          class="inline-flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground"
          :aria-label="t('toolbar.searchClear')"
          :title="t('toolbar.searchClear')"
          @click="clearSearch"
        >
          <UIcon name="i-lucide-x" class="size-3.5" />
        </button>
        <!-- Atajo para llegar al buscador desde cualquier lugar. -->
        <kbd
          v-else
          class="hidden shrink-0 items-center rounded-md border border-border-strong bg-card px-1.5 font-mono text-[11px] leading-5 text-muted-foreground lg:inline-flex"
          aria-hidden="true"
        >{{ shortcutHint }}</kbd>
      </label>
      <UChip
        :show="!!search.trim()"
        color="primary"
        inset
        class="md:hidden"
      >
        <UButton
          color="neutral"
          variant="ghost"
          square
          icon="i-lucide-search"
          class="size-9 rounded-[10px] text-muted-foreground"
          :aria-label="t('toolbar.searchAria')"
          @click="mobileSearchOpen = !mobileSearchOpen"
        />
      </UChip>
    </template>

    <!-- Nombre del módulo: solo fuera del workspace de tareas (ahí el título va en la página). -->
    <div
      v-if="showModuleName"
      class="hidden sm:block min-w-0 truncate text-sm font-semibold text-foreground"
    >
      {{ moduleName }}
    </div>

    <span class="flex-1" />

    <div class="flex items-center gap-1 sm:gap-2 shrink-0">

      <!-- Oculto de momento: aún no funciona -->
      <UChip
        v-if="false"
        :show="nexxaCount > 0"
        :text="nexxaCount"
        size="3xl"
        color="error"
        :ui="{ base: 'text-white h-auto px-1.5 py-0.5 leading-none' }"
      >
        <UButton
          icon="i-lucide-bot"
          color="neutral"
          variant="ghost"
          square
          class="h-9 w-9 text-muted-foreground hover:text-foreground"
          :aria-label="t('toolbar.nexxa')"
          :title="t('toolbar.nexxa')"
        />
      </UChip>

      <NotificationPreviewMenu />

      <ClientOnly>
        <button
          type="button"
          :aria-label="t('toolbar.toggleTheme')"
          :title="t('toolbar.toggleTheme')"
          class="size-9 inline-flex items-center justify-center rounded-[10px] text-muted-foreground hover:bg-muted hover:text-foreground transition"
          @click="toggleTheme"
        >
          <UIcon :name="isDark ? 'i-lucide-sun' : 'i-lucide-moon'" class="size-[18px]" />
        </button>
        <template #fallback>
          <div class="h-9 w-9" />
        </template>
      </ClientOnly>

      <div class="ml-1">
        <UPopover
          v-model:open="profileOpen"
          :content="{ side: 'bottom', align: 'end', sideOffset: 8 }"
          :ui="{ content: 'w-[min(20rem,calc(100vw-1.5rem))] p-4' }"
        >
          <button
            type="button"
            :aria-label="t('user.viewProfile')"
            class="inline-flex rounded-full transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <UserAvatar
              :user-id="user?.id"
              :initials="initials"
              :size="32"
              :font-size="12.8"
            />
          </button>

          <template #content>
            <UserProfileCard @edit="profileOpen = false">
              <UButton
                :label="t('common.logout')"
                icon="i-lucide-log-out"
                color="error"
                variant="ghost"
                block
                @click="logout"
              />
            </UserProfileCard>
          </template>
        </UPopover>
      </div>
    </div>

    <!-- Móvil: el buscador se abre a todo el ancho bajo el topbar. -->
    <div
      v-if="searchEnabled && mobileSearchOpen"
      class="md:hidden absolute inset-x-0 top-full z-30 p-2 bg-background border-b border-border"
    >
      <UInput
        v-model="search"
        icon="i-lucide-search"
        type="search"
        enterkeyhint="search"
        autofocus
        class="w-full"
        :placeholder="t('toolbar.searchPlaceholder')"
        :aria-label="t('toolbar.searchAria')"
        :ui="{ trailing: 'pe-1' }"
        @keydown.enter.prevent="submitSearch(); mobileSearchOpen = false"
        @keydown.esc="clearSearch"
      >
        <template v-if="search" #trailing>
          <UButton
            color="neutral"
            variant="link"
            size="sm"
            icon="i-lucide-x"
            :aria-label="t('toolbar.searchClear')"
            @click="clearSearch"
          />
        </template>
      </UInput>
    </div>
  </header>
</template>
