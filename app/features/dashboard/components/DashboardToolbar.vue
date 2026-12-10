<script setup lang="ts">
import { useProjectsDropdown } from '~/features/tasks/composables/shared/useProjectsDropdown'
import { useUsersDropdown } from '~/features/tasks/composables/shared/useUsersDropdown'
import type {
  DashboardCompare,
  DashboardDateRange,
  DashboardPeriod,
  DashboardScope,
} from '~/features/dashboard/types/dashboard.types'
import { isValidDateRange } from '~/features/dashboard/utils/dashboard-filters.util'

/**
 * Filtros globales del Dashboard: alcance (Mis tareas / Equipo), periodo o rango personalizado, comparativa, proyectos y
 * usuario. Aplican a los KPI, la carga, Rendimiento individual y los proyectos. El usuario recalcula todo el dashboard con
 * las tareas de esa persona (no es el buscador de las tablas, que solo reduce sus filas).
 */
const scope = defineModel<DashboardScope>('scope', { required: true })
const period = defineModel<DashboardPeriod>('period', { required: true })
/** `true` cuando se usa el rango personalizado en lugar de uno de los periodos. */
const customActive = defineModel<boolean>('customActive', { required: true })
const range = defineModel<DashboardDateRange>('range', { required: true })
/** Periodo concreto elegido con el filtro por periodo (una semana, mes, trimestre o año anterior); `null` = el actual. */
const periodRange = defineModel<DashboardDateRange | null>('periodRange', { required: true })
const compare = defineModel<DashboardCompare>('compare', { required: true })
const projectIds = defineModel<number[]>('projectIds', { required: true })
/** Usuario elegido (`user=<id>`); `null` = todo el equipo. */
const userId = defineModel<number | null>('userId', { required: true })

const props = defineProps<{
  /** Personas y proyectos del periodo (subtítulo «· 51 personas · 56 proyectos»); `null` mientras cargan. */
  peopleCount?: number | null
  projectsCount?: number | null
  /** Generando el PDF del reporte. */
  exporting?: boolean
  /** Sin datos todavía (o rango inválido): no hay qué exportar. */
  exportDisabled?: boolean
}>()

const emit = defineEmits<{
  /** «Exportar reporte»: el padre arma el PDF con los datos de la pantalla; aquí van los filtros en texto. */
  export: [filters: string[]]
}>()

/** Filtros activos en texto para la portada del PDF. */
function exportFilters(): string[] {
  const filters = [
    `${t('dashboard.pdf.filterScope')}: ${t(`dashboard.toolbar.scope.${scope.value}`)}`,
    `${t('dashboard.pdf.filterPeriod')}: ${customActive.value
      ? t('dashboard.header.customRange')
      : t(`dashboard.header.${periodRange.value ? 'pastPeriod' : 'currentPeriod'}.${period.value}`)}`,
    `${t('dashboard.toolbar.projects.label')}: ${projectIds.value.length
      ? projectIds.value.map(id => allProjectItems.value.find(item => item.value === id)?.label ?? `#${id}`).join(', ')
      : t('dashboard.toolbar.projects.all')}`,
    `${t('dashboard.toolbar.user.label')}: ${userId.value != null ? selectedUserLabel.value : t('dashboard.toolbar.user.allShort')}`,
  ]
  if (compare.value !== 'none') {
    filters.push(compareItems.value.find(item => item.value === compare.value)?.label ?? '')
  }
  return filters
}

const { t } = useI18n()

/** «Semana actual · comparado con la semana anterior · 51 personas · 56 proyectos». */
const subtitle = computed(() => {
  const parts: string[] = []
  if (customActive.value) {
    parts.push(t('dashboard.header.customRange'))
  }
  else if (periodRange.value) {
    parts.push(t(`dashboard.header.pastPeriod.${period.value}`))
  }
  else {
    parts.push(t(`dashboard.header.currentPeriod.${period.value}`))
  }
  if (compare.value !== 'none') {
    const label = compareItems.value.find(item => item.value === compare.value)?.label ?? ''
    parts.push(t('dashboard.header.compared', { label: label.replace(/^vs\s+/, '') }))
  }
  if (props.peopleCount != null) {
    parts.push(t('dashboard.header.people', { n: props.peopleCount }, props.peopleCount))
  }
  if (props.projectsCount != null) {
    parts.push(t('dashboard.header.projects', { n: props.projectsCount }, props.projectsCount))
  }
  return parts.join(' · ')
})

/** Hay algún filtro distinto del inicial (semana, vs anterior, sin proyectos ni usuario). */
const hasCustomFilters = computed(() =>
  customActive.value
  || period.value !== 'week'
  || periodRange.value != null
  || compare.value !== 'previous'
  || projectIds.value.length > 0
  || userId.value != null,
)

/** Celular acostado: la franja de filtros se colapsa detrás de un botón para dejarle la pantalla a los datos. */
const isLandscapePhone = useLandscapePhone()
const filtersOpen = ref(false)
/** Filtros distintos del inicial (para el globito del botón «Filtros»). */
const changedFilterCount = computed(() =>
  [
    customActive.value || period.value !== 'week' || periodRange.value != null,
    compare.value !== 'previous',
    projectIds.value.length > 0,
    userId.value != null,
  ].filter(Boolean).length,
)

function clearFilters() {
  customActive.value = false
  periodRange.value = null
  period.value = 'week'
  compare.value = 'previous'
  projectIds.value = []
  userId.value = null
}

const scopes:DashboardScope[] = ['mine', 'team']
const periods: DashboardPeriod[] = ['week', 'month', 'quarter', 'year']

const compareItems = computed(() =>
  (['none', 'previous', 'last_year'] as const).map(value => ({
    value,
    // «vs semana/mes/trimestre/año anterior» según el periodo; con rango personalizado queda «vs periodo anterior».
    label: value === 'previous' && !customActive.value
      ? t(`dashboard.toolbar.compare.previous_${period.value}`)
      : t(`dashboard.toolbar.compare.${value}`),
  })),
)

const { allItems: allProjectItems } = useProjectsDropdown({ enabled: true })

/**
 * Lo seleccionado arriba (en el orden en que se eligió) y el resto en su orden normal; al deseleccionar, la opción
 * regresa a su lugar.
 */
function selectedFirst<T extends { value: string | number }>(items: T[], selected: Array<string | number>): T[] {
  if (!selected.length) {
    return items
  }
  const byValue = new Map(items.map(item => [item.value, item]))
  const top = selected.map(value => byValue.get(value)).filter((item): item is T => item != null)
  const topValues = new Set(top.map(item => item.value))
  return [...top, ...items.filter(item => !topValues.has(item.value))]
}

/** Proyectos: los elegidos arriba. */
const projectItems = computed(() => selectedFirst(allProjectItems.value, projectIds.value))

const projectsLabel = computed(() => {
  const count = projectIds.value.length
  if (count === 0) {
    return t('dashboard.toolbar.projects.all')
  }
  if (count === 1) {
    return projectItems.value.find(item => item.value === projectIds.value[0])?.label
      ?? t('dashboard.toolbar.projects.count', { count })
  }
  return t('dashboard.toolbar.projects.count', { count })
})

const userSearchTerm = ref('')
// `admin`: todos los miembros de la compañía (con o sin grupo), los mismos que lista Rendimiento individual.
const { users: usersQuery, items: fetchedUserItems, allItems: knownUserItems, isSearching: isSearchingUsers } = useUsersDropdown(
  true,
  { searchTerm: userSearchTerm, admin: true },
)

/** El usuario elegido siempre está en la lista, aunque la búsqueda actual no lo incluya (si no, el selector mostraría el id). */
const userItems = computed(() => {
  const items = fetchedUserItems.value
  const selected = userId.value
  if (selected == null) {
    return items
  }
  // La persona elegida siempre arriba.
  if (items.some(item => item.value === selected)) {
    return selectedFirst(items, [selected])
  }
  const known = knownUserItems.value.find(item => item.value === selected)
  return known ? [known, ...items] : items
})

/** Etiqueta del filtro de persona: el nombre elegido o «Todas». */
const selectedUserLabel = computed(() =>
  userId.value != null
    ? (userItems.value.find(item => item.value === userId.value)?.label ?? '')
    : t('dashboard.toolbar.user.allShort'),
)

/** En «Mis tareas» ya solo se ven las del usuario en sesión: el backend rechaza `user` junto con `my_tasks`. */
const userDisabled = computed(() => scope.value === 'mine')

/** Mensaje mientras el rango está incompleto o al revés: no se pide nada hasta que sea válido. */
const rangeError = computed(() => {
  if (!customActive.value || isValidDateRange(range.value.start, range.value.end)) {
    return ''
  }
  return range.value.start && range.value.end
    ? t('dashboard.toolbar.rangeInvalid')
    : t('dashboard.toolbar.rangeIncomplete')
})

function selectPeriod(item: DashboardPeriod) {
  customActive.value = false
  // Otro tipo de periodo: el elegido antes (p. ej. una semana) ya no corresponde.
  periodRange.value = null
  period.value = item
}

function selectCustom() {
  periodRange.value = null
  customActive.value = true
}
</script>

<template>
  <!-- Encabezado y filtros del Dashboard (maqueta UX-07): título + subtítulo + acciones, y una franja con los filtros. -->
  <div class="flex flex-col gap-2.5">
    <div class="flex flex-wrap items-center gap-2 landscape-phone:flex-nowrap">
      <div class="mr-auto min-w-0">
        <h1 class="text-xl font-semibold leading-[26px] text-foreground landscape-phone:text-base landscape-phone:leading-5">
          {{ scope === 'mine' ? t('dashboard.header.titleMine') : t('dashboard.header.titleTeam') }}
        </h1>
        <p class="mt-0.5 text-[13px] text-muted-foreground landscape-phone:truncate landscape-phone:text-[12px]">
          {{ subtitle }}
        </p>
      </div>

      <!-- Celular acostado: abre / cierra la franja de filtros. -->
      <button
        v-if="isLandscapePhone"
        type="button"
        class="relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border px-3 text-[13px] font-medium transition-colors"
        :class="filtersOpen || changedFilterCount > 0
          ? 'border-primary bg-aeto-teal-light text-aeto-teal-dark'
          : 'border-border-strong bg-card text-foreground'"
        :aria-expanded="filtersOpen"
        @click="filtersOpen = !filtersOpen"
      >
        <UIcon name="i-lucide-sliders-horizontal" class="size-4 shrink-0" />
        {{ t('tasks.filters') }}
        <span
          v-if="changedFilterCount > 0"
          class="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 font-mono text-[11px] font-semibold text-on-teal"
        >{{ changedFilterCount }}</span>
        <UIcon
          name="i-lucide-chevron-down"
          class="size-4 shrink-0 transition-transform"
          :class="filtersOpen ? 'rotate-180' : ''"
        />
      </button>

      <!-- Reporte en PDF con lo que está en pantalla (tablas completas, sin paginar). -->
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-file-down"
        :label="isLandscapePhone ? undefined : t('dashboard.toolbar.download')"
        :square="isLandscapePhone"
        :aria-label="t('dashboard.toolbar.download')"
        :title="t('dashboard.toolbar.download')"
        class="h-9 shrink-0 rounded-[10px] ring-border-strong"
        :loading="exporting"
        :disabled="exportDisabled"
        @click="emit('export', exportFilters())"
      />
    </div>

    <div
      v-show="!isLandscapePhone || filtersOpen"
      class="flex flex-wrap items-center gap-2 rounded-[14px] border border-border bg-card p-2"
    >
      <div
        class="inline-flex h-9 rounded-[10px] border border-border-strong bg-background p-[3px]"
        role="group"
        :aria-label="t('dashboard.toolbar.scopeLabel')"
      >
        <button
          v-for="item in scopes"
          :key="item"
          type="button"
          class="rounded-[7px] px-3 text-[13px] transition-colors"
          :class="scope === item
            ? 'bg-aeto-teal-light font-semibold text-aeto-teal-dark'
            : 'font-medium text-muted-foreground hover:text-foreground'"
          :aria-pressed="scope === item"
          @click="scope = item"
        >
          {{ t(`dashboard.toolbar.scope.${item}`) }}
        </button>
      </div>

      <div
        class="inline-flex h-9 max-w-full overflow-x-auto rounded-[10px] border border-border-strong bg-background p-[3px] scrollbar-none"
        role="group"
        :title="t('dashboard.toolbar.periodLabel')"
        :aria-label="t('dashboard.toolbar.periodLabel')"
      >
        <button
          v-for="item in periods"
          :key="item"
          type="button"
          class="shrink-0 rounded-[7px] px-3 text-[13px] transition-colors"
          :class="!customActive && period === item
            ? 'bg-aeto-teal-light font-semibold text-aeto-teal-dark'
            : 'font-medium text-muted-foreground hover:text-foreground'"
          :aria-pressed="!customActive && period === item"
          @click="selectPeriod(item)"
        >
          {{ t(`dashboard.periods.${item}`) }}
        </button>
        <button
          type="button"
          class="shrink-0 rounded-[7px] px-3 text-[13px] transition-colors"
          :class="customActive
            ? 'bg-aeto-teal-light font-semibold text-aeto-teal-dark'
            : 'font-medium text-muted-foreground hover:text-foreground'"
          :aria-pressed="customActive"
          @click="selectCustom"
        >
          {{ t('dashboard.periods.custom') }}
        </button>
      </div>

      <!-- Personalizado: el rango va en la misma franja, junto a los periodos (sin una segunda fila). -->
      <UTooltip
        v-if="customActive"
        :text="rangeError"
        :disabled="!rangeError"
      >
        <span
          class="inline-flex rounded-[10px]"
          :class="rangeError ? 'ring-2 ring-error/40' : ''"
        >
          <AppDateRangePicker
            v-model="range"
            size="sm"
            :week-starts-on="0"
            :aria-label="t('dashboard.toolbar.dateRange')"
          />
        </span>
      </UTooltip>
      <span
        v-if="customActive && rangeError"
        class="sr-only"
        role="alert"
      >{{ rangeError }}</span>

      <span
        class="hidden h-6 w-px bg-border sm:block"
        aria-hidden="true"
      />

      <USelect
        v-model="compare"
        :items="compareItems"
        value-key="value"
        color="neutral"
        variant="outline"
        class="h-9 w-auto min-w-0 max-w-full rounded-[10px] bg-background text-[13px] ring-border-strong"
        :aria-label="t('dashboard.toolbar.compareLabel')"
      >
        <!-- «Comparar: vs semana anterior» en el mismo texto (el slot #leading se encimaba con el valor). -->
        <span class="truncate">
          <span class="text-muted-foreground">{{ t('dashboard.toolbar.compareShort') }}</span>
          {{ compareItems.find(item => item.value === compare)?.label }}
        </span>
      </USelect>

      <USelectMenu
        v-model="projectIds"
        multiple
        value-key="value"
        :items="projectItems"
        color="neutral"
        variant="outline"
        class="h-9 w-auto min-w-0 max-w-full rounded-[10px] bg-background text-[13px] ring-border-strong"
        :search-input="{ placeholder: t('dashboard.toolbar.projects.search') }"
        :aria-label="t('dashboard.toolbar.projects.label')"
      >
        <span class="truncate">
          <span class="text-muted-foreground">{{ t('dashboard.toolbar.projects.short') }}</span>
          {{ projectIds.length ? projectsLabel : t('dashboard.toolbar.projects.allShort') }}
        </span>
      </USelectMenu>

      <USelectMenu
        :model-value="userId ?? undefined"
        v-model:search-term="userSearchTerm"
        value-key="value"
        :items="userItems"
        :loading="usersQuery.isPending.value"
        :disabled="userDisabled"
        :title="userDisabled ? t('dashboard.toolbar.user.disabledMine') : undefined"
        color="neutral"
        variant="outline"
        class="h-9 w-auto min-w-0 max-w-full rounded-[10px] bg-background text-[13px] ring-border-strong"
        :search-input="{ placeholder: t('dashboard.toolbar.user.search'), loading: isSearchingUsers }"
        :aria-label="t('dashboard.toolbar.user.label')"
        clear
        ignore-filter
        @update:model-value="userId = ($event as number | undefined) ?? null"
      >
        <span class="truncate">
          <span class="text-muted-foreground">{{ t('dashboard.toolbar.user.short') }}</span>
          {{ selectedUserLabel }}
        </span>
      </USelectMenu>

      <button
        v-if="hasCustomFilters"
        type="button"
        class="ml-auto h-9 rounded-[10px] px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        @click="clearFilters"
      >
        {{ t('dashboard.toolbar.clearFilters') }}
      </button>
    </div>
  </div>
</template>
