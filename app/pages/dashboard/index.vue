<script setup lang="ts">
import type { Ref } from 'vue'
import DashboardCollaboratorsTable from '~/features/dashboard/components/DashboardCollaboratorsTable.vue'
import DashboardKpiCard from '~/features/dashboard/components/DashboardKpiCard.vue'
import DashboardKpiHero from '~/features/dashboard/components/DashboardKpiHero.vue'
import DashboardLoadDistribution from '~/features/dashboard/components/DashboardLoadDistribution.vue'
import DashboardAttention from '~/features/dashboard/components/DashboardAttention.vue'
import DashboardNexxtepActivity from '~/features/dashboard/components/DashboardNexxtepActivity.vue'
import DashboardToolbar from '~/features/dashboard/components/DashboardToolbar.vue'
import DashboardTopicsTable from '~/features/dashboard/components/DashboardTopicsTable.vue'
import DashboardBlockState from '~/features/dashboard/components/shared/DashboardBlockState.vue'
import {
  dashboardErrorMessage,
  useDashboardKpis,
  useDashboardLoadDistribution,
  useDashboardPeople,
  useDashboardPeopleExport,
  useDashboardProjects,
  useDashboardProjectsExport,
} from '~/features/dashboard/composables/useDashboardApi'
import { exportDashboardPdf } from '~/features/dashboard/utils/dashboard-pdf.util'
import type { DashboardPdfTranslate } from '~/features/dashboard/utils/dashboard-pdf.util'
import { useToUpdateCounts } from '~/features/to-update/composables/useToUpdateCounts'
import { useDashboardTableState } from '~/features/dashboard/composables/useDashboardTableState'
import type {
  DashboardCompare,
  DashboardDateRange,
  DashboardPeriod,
  DashboardScope,
} from '~/features/dashboard/types/dashboard.types'
import { defaultCustomRange, isValidDateRange } from '~/features/dashboard/utils/dashboard-filters.util'
import { buildDashboardKpis } from '~/features/dashboard/utils/dashboard-kpi.util'

// Protected route: redirects to /login when not authenticated.
definePageMeta({ middleware: ['auth', 'permission'], permission: ['dashboard', 'view'] })

const { t, locale } = useI18n()

useSeoMeta({
  title: () => t('dashboard.title'),
})

// Filtros globales: aplican a los KPI, la distribución de carga, el rendimiento individual y los proyectos.
const period = ref<DashboardPeriod>('week')
const compare = ref<DashboardCompare>('previous')
// «Mis tareas» (`my_tasks`) y los proyectos (`project`) aplican a todos los bloques.
const scope = ref<DashboardScope>('team')
const projectIds = ref<number[]>([])
// Usuario elegido (`user`): recalcula todos los bloques con sus tareas. No convive con «Mis tareas» (`my_tasks`).
const userId = ref<number | null>(null)
// Rango personalizado: reemplaza al periodo en los bloques globales; solo se pide cuando está completo y es válido.
const customActive = ref(false)
const customRange = ref<DashboardDateRange>(defaultCustomRange())
// Periodo concreto del filtro por periodo (p. ej. una semana anterior): se pide como rango, igual que el personalizado.
const periodRange = ref<DashboardDateRange | null>(null)
// El campo del rango emite cada tecla (p. ej. al escribir un año): se espera a que termine de teclear antes de pedir datos.
const settledCustomRange = refDebounced(customRange, 400)
const validRange = computed(() => {
  if (!customActive.value) {
    return periodRange.value
  }
  return isValidDateRange(settledCustomRange.value.start, settledCustomRange.value.end) ? settledCustomRange.value : null
})
const globalEnabled = computed(() => !customActive.value || validRange.value != null)
const myTasks = computed(() => scope.value === 'mine')

// Cada bloque pide lo suyo: al cambiar un filtro solo se vuelven a pedir los que dependen de él.
const globalFilters = { period, range: validRange, myTasks, projectIds, userId, enabled: globalEnabled }

// «Mis tareas» ya es el usuario en sesión: elegir ese alcance suelta el usuario (el backend responde 400 con ambos).
watch(scope, (value) => {
  if (value === 'mine') {
    userId.value = null
  }
})

// Búsqueda, orden y página de cada tabla (los resuelve el backend). La página vuelve a 1 con cualquier filtro global.
// Detalle de la tarea que se abre desde la lista de TCT / TC (un solo slideover para toda la página).

const resetTablePageOn = [userId, scope, period, compare, projectIds, validRange, customActive]
const peopleTable = useDashboardTableState({ defaultOrdering: '-tc', resetOn: resetTablePageOn })
const projectsTable = useDashboardTableState({ defaultOrdering: '-tct', resetOn: resetTablePageOn })
const { search: peopleSearch, ordering: peopleOrdering, page: peoplePage, activeOnly: peopleActiveOnly, params: peopleParams } = peopleTable
const { search: projectsSearch, ordering: projectsOrdering, page: projectsPage, activeOnly: projectsActiveOnly, params: projectsParams } = projectsTable

// Otra compañía: el usuario elegido ya no es miembro (403) y la búsqueda de la anterior no aplica.
const { selectedCompanyId } = useAuth()
watch(selectedCompanyId, () => {
  userId.value = null
  peopleTable.reset()
  projectsTable.reset()
})

const kpisQuery = useDashboardKpis({ ...globalFilters, compare })
const loadQuery = useDashboardLoadDistribution(globalFilters)
const peopleQuery = useDashboardPeople({ ...globalFilters, compare }, peopleParams)
const projectsQuery = useDashboardProjects({ ...globalFilters, compare }, projectsParams)
const fetchAllPeople = useDashboardPeopleExport({ ...globalFilters, compare }, peopleParams)
const fetchAllProjects = useDashboardProjectsExport({ ...globalFilters, compare }, projectsParams)

/*
 * «Exportar reporte»: PDF con lo que está en pantalla. Las tablas van completas (se piden sin paginar con los mismos
 * filtros y búsqueda); los KPI y la carga, como ya están cargados.
 */
const { user, organization } = useAuth()
const { can } = usePermissions()
const { counts: approvalCounts, actionableCount } = useToUpdateCounts()
const exportingPdf = ref(false)

async function exportPdf(filters: string[]) {
  if (exportingPdf.value) {
    return
  }
  exportingPdf.value = true
  try {
    const [people, projects] = await Promise.all([fetchAllPeople(), fetchAllProjects()])
    const load = loadQuery.data.value
    await exportDashboardPdf({
      t: t as DashboardPdfTranslate,
      locale: locale.value,
      company: user.value?.selected_company?.name ?? '',
      organization: organization.value?.name ?? '',
      title: myTasks.value ? t('dashboard.header.titleMine') : t('dashboard.header.titleTeam'),
      filters,
      kpis: kpisQuery.data.value,
      load,
      attention: {
        urgent: kpisQuery.data.value?.kpis.iur.unattended ?? null,
        lowLoad: load ? load.bars.filter(bar => bar.value != null && Math.round(bar.value) < 10).length : null,
        approvals: can('task', 'view_approvals') && approvalCounts.data.value ? actionableCount.value : null,
      },
      people,
      projects,
    })
  }
  catch (error) {
    toast.add({
      title: t('dashboard.pdf.error'),
      description: dashboardErrorMessage(error),
      color: 'error',
    })
  }
  finally {
    exportingPdf.value = false
  }
}

// Un usuario que dejó de ser miembro de la compañía responde 403: se muestra el mensaje del backend y se limpia el selector.
const toast = useToast()
watch(
  () => [kpisQuery, loadQuery, peopleQuery, projectsQuery].map(query => query.error.value),
  (errors) => {
    const forbidden = errors.find(error => (error as { status?: number } | null)?.status === 403)
    if (forbidden && userId.value != null) {
      toast.add({
        title: t('dashboard.toolbar.user.forbidden'),
        description: dashboardErrorMessage(forbidden),
        color: 'error',
      })
      userId.value = null
    }
  },
)

const kpiSet = computed(() => (kpisQuery.data.value ? buildDashboardKpis(kpisQuery.data.value.kpis, myTasks.value) : null))

/** «vs semana anterior» junto a la variación del TCT (vacío sin comparativa). */
const heroCompareLabel = computed(() => {
  if (compare.value === 'none') {
    return ''
  }
  return compare.value === 'previous' && !customActive.value
    ? t(`dashboard.toolbar.compare.previous_${period.value}`)
    : t(`dashboard.toolbar.compare.${compare.value}`)
})

/** Con datos viejos en pantalla un error no los tapa del todo: se muestra el error y el reintento. */
function errorOf(query: { isError: Ref<boolean>, errorMessage: Ref<string> }): string {
  return query.isError.value ? query.errorMessage.value : ''
}
</script>

<template>
  <div class="space-y-4 p-4 md:p-6 landscape-phone:space-y-2.5 landscape-phone:p-2.5">

    <DashboardToolbar
      v-model:scope="scope"
      v-model:period="period"
      v-model:custom-active="customActive"
      v-model:range="customRange"
      v-model:period-range="periodRange"
      v-model:compare="compare"
      v-model:project-ids="projectIds"
      v-model:user-id="userId"
      :people-count="peopleQuery.data.value?.pagination?.total ?? null"
      :projects-count="projectsQuery.data.value?.pagination?.total ?? null"
      :exporting="exportingPdf"
      :export-disabled="!globalEnabled || !kpisQuery.data.value"
      @export="exportPdf"
    />

    <DashboardBlockState
      :loading="kpisQuery.isPending.value"
      :error="errorOf(kpisQuery)"
      :refreshing="kpisQuery.isPlaceholderData.value"
      @retry="kpisQuery.refetch()"
    >
      <template #loading>
        <USkeleton class="h-44 w-full rounded-2xl" />
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <USkeleton
            v-for="n in 5"
            :key="n"
            class="h-44 rounded-[14px]"
          />
        </div>
      </template>

      <div
        v-if="kpiSet"
        class="space-y-4 landscape-phone:space-y-2.5"
      >
        <DashboardKpiHero
          :kpi="kpiSet.hero"
          :compare-label="heroCompareLabel"
          :period="customActive ? null : period"
        />

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5 landscape-phone:grid-cols-3! landscape-phone:gap-2">
          <DashboardKpiCard
            v-for="kpi in kpiSet.cards"
            :key="kpi.key"
            :kpi="kpi"
          />
        </div>
      </div>
    </DashboardBlockState>

    <!-- Distribución de carga (2/3) y «Requiere atención» (1/3). -->
    <div class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] landscape-phone:gap-2">
      <DashboardLoadDistribution
        :load="loadQuery.data.value"
        :loading="loadQuery.isPending.value"
        :refreshing="loadQuery.isPlaceholderData.value"
        :error="errorOf(loadQuery)"
        @retry="loadQuery.refetch()"
      />
      <DashboardAttention
        :kpis="kpisQuery.data.value?.kpis"
        :load="loadQuery.data.value"
      />
    </div>

    <DashboardCollaboratorsTable
      id="dashboard-people"
      class="scroll-mt-4"
      v-model:search="peopleSearch"
      v-model:ordering="peopleOrdering"
      v-model:page="peoplePage"
      v-model:active-only="peopleActiveOnly"
      :fetch-all="fetchAllPeople"
      :data="peopleQuery.data.value"
      :loading="peopleQuery.isPending.value"
      :refreshing="peopleQuery.isPlaceholderData.value"
      :error="errorOf(peopleQuery)"
      @retry="peopleQuery.refetch()"
    />

    <DashboardTopicsTable
      v-model:search="projectsSearch"
      v-model:ordering="projectsOrdering"
      v-model:page="projectsPage"
      v-model:active-only="projectsActiveOnly"
      :data="projectsQuery.data.value"
      :loading="projectsQuery.isPending.value"
      :refreshing="projectsQuery.isPlaceholderData.value"
      :error="errorOf(projectsQuery)"
      @retry="projectsQuery.refetch()"
    />

    <!-- Sin backend todavía: maqueta marcada como trabajo en proceso. -->
    <DashboardNexxtepActivity />

  </div>
</template>
