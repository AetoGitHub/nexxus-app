<script setup lang="ts">
import PersonalReportCompanyGenerate from '~/features/personal-report/components/PersonalReportCompanyGenerate.vue'
import PersonalReportGenerateModal from '~/features/personal-report/components/PersonalReportGenerateModal.vue'
import PersonalReportStatusBadge from '~/features/personal-report/components/shared/PersonalReportStatusBadge.vue'
import { useGeneratePersonalReport } from '~/features/personal-report/composables/usePersonalReportMutations'
import { usePersonalReports } from '~/features/personal-report/composables/usePersonalReports'
import type { GeneratePersonalReportPayload, PersonalReport, PersonalReportStatus } from '~/features/personal-report/types/personal-report-api.types'
import { formatDateTime, formatReportWeek } from '~/features/personal-report/utils/personal-report-adapter.util'
import {
  isPersonalReportForbidden,
  personalReportErrorMessage,
} from '~/features/personal-report/utils/personal-report-error.util'

// Cualquier usuario ve sus propios reportes: solo pide sesión. Lo demás depende de los permisos del módulo task.
definePageMeta({ middleware: ['auth'] })

type Tab = 'mine' | 'team'

const { t, locale } = useI18n({ useScope: 'local' })
const toast = useToast()
const route = useRoute()
const router = useRouter()
const { user } = useAuth()
const { can } = usePermissions()

useSeoMeta({ title: () => t('title') })

/** «Reportes del equipo»: `task.can_report_individual` (o superusuario, que `can` ya incluye). */
const canViewTeam = computed(() => can('task', 'report_individual'))
/** «Generar reporte» y el selector de persona/semana: `task.can_report_individual_created`. */
const canGenerate = computed(() => can('task', 'report_individual_created'))

/** Pestaña activa en `?tab=team`; sin permiso siempre «Mis reportes». */
const tab = computed<Tab>({
  get: () => (route.query.tab === 'team' && canViewTeam.value ? 'team' : 'mine'),
  set: (value) => {
    void router.replace({ query: { ...route.query, tab: value === 'team' ? 'team' : undefined } })
  },
})

const tabs = computed(() => [
  { label: t('tabMine'), value: 'mine', icon: 'i-lucide-user' },
  ...(canViewTeam.value ? [{ label: t('tabTeam'), value: 'team', icon: 'i-lucide-users' }] : []),
])

const isTeam = computed(() => tab.value === 'team')

// --- Mis reportes ---
const mineQuery = usePersonalReports(() => ({ user: user.value?.id ?? null }))

// --- Reportes del equipo (filtros: persona, estado y fechas) ---
const teamUser = ref<number | null>(null)
const teamStatus = ref<PersonalReportStatus | 'all'>('all')
const teamDateFrom = ref('')
const teamDateTo = ref('')
const searchTerm = ref('')

const teamQuery = usePersonalReports(
  () => ({
    user: teamUser.value,
    status: teamStatus.value === 'all' ? null : teamStatus.value,
    dateFrom: teamDateFrom.value || null,
    dateTo: teamDateTo.value || null,
  }),
  { allUsers: true, enabled: isTeam },
)

// `admin`: todos los miembros de la compañía, con o sin grupo (como el Dashboard).
const { users, items: fetchedUserItems, allItems: allUserItems, isSearching } = useUsersDropdown(isTeam, {
  searchTerm,
  admin: true,
})

/** La persona elegida siempre está en la lista, aunque la búsqueda actual no la incluya. */
const userItems = computed(() => {
  const selected = teamUser.value
  if (selected == null || fetchedUserItems.value.some(item => item.value === selected)) {
    return fetchedUserItems.value
  }
  const known = allUserItems.value.find(item => item.value === selected)
  return known ? [known, ...fetchedUserItems.value] : fetchedUserItems.value
})

const statusItems = computed(() => [
  { label: t('statusAll'), value: 'all' },
  { label: t('statusPending'), value: 'pending' },
  { label: t('statusAccepted'), value: 'accepted' },
  { label: t('statusRejected'), value: 'rejected' },
])

const hasTeamFilters = computed(() =>
  teamUser.value != null || teamStatus.value !== 'all' || !!teamDateFrom.value || !!teamDateTo.value,
)

function clearTeamFilters() {
  teamUser.value = null
  teamStatus.value = 'all'
  teamDateFrom.value = ''
  teamDateTo.value = ''
  searchTerm.value = ''
}

// --- Lista visible (la de la pestaña activa) ---
const activeQuery = computed(() => (isTeam.value ? teamQuery : mineQuery))

/** En «Mis reportes», pendientes primero; dentro de cada grupo, la semana más reciente arriba (como llegan). */
const STATUS_ORDER: Record<PersonalReportStatus, number> = { pending: 0, rejected: 1, accepted: 1 }

function toRow(report: PersonalReport) {
  return {
    id: report.id,
    person: report.profile_name,
    week: formatReportWeek(report, locale.value),
    status: report.status,
    respondedAt: report.responded_at ? formatDateTime(report.responded_at, locale.value) : null,
  }
}

const rows = computed(() => {
  const reports = [...activeQuery.value.reports.value]
  if (!isTeam.value) {
    reports.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
  }
  return reports.map(toRow)
})

const isListPending = computed(() => activeQuery.value.isPending.value)
const listError = computed(() => {
  const error = activeQuery.value.error.value
  return error ? personalReportErrorMessage(error, t('noAccess')) : ''
})

// --- Generar ---
const generate = useGeneratePersonalReport()
const generateOpen = ref(false)

async function runGenerate(payload: GeneratePersonalReportPayload = {}) {
  try {
    const report = await generate.mutateAsync(payload)
    generateOpen.value = false
    await navigateTo(`/reportes-semanales/${report.id}`)
  }
  catch (error) {
    if (isPersonalReportForbidden(error)) {
      // Sin permiso (le quitaron `can_report_individual_created`): aviso y de regreso a «Mis reportes».
      generateOpen.value = false
      tab.value = 'mine'
      toast.add({ title: t('forbidden'), color: 'error', icon: 'i-lucide-lock' })
      return
    }
    toast.add({
      title: t('generateError'),
      description: personalReportErrorMessage(error, t('noAccess')),
      color: 'error',
      icon: 'i-lucide-circle-alert',
    })
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-xl font-semibold text-foreground">
          {{ t('title') }}
        </h1>
        <p class="text-sm text-muted-foreground">
          {{ isTeam ? t('subtitleTeam') : t('subtitle') }}
        </p>
      </div>
      <div
        v-if="canGenerate"
        class="flex flex-wrap gap-2"
      >
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-user-search"
          :label="t('generateOther')"
          :disabled="generate.isPending.value"
          @click="generateOpen = true"
        />
        <UButton
          icon="i-lucide-file-plus"
          :label="t('generateMine')"
          :loading="generate.isPending.value && !generateOpen"
          :disabled="generate.isPending.value"
          @click="runGenerate()"
        />
      </div>
    </header>

    <UTabs
      v-if="tabs.length > 1"
      v-model="tab"
      :items="tabs"
      :content="false"
      class="w-full sm:w-auto"
    />

    <!-- Vista de equipo (o, para quien genera sin ver el equipo, debajo de sus propios reportes). -->
    <PersonalReportCompanyGenerate v-if="canGenerate && (isTeam || !canViewTeam)" />

    <div
      v-if="isTeam"
      class="grid gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end"
    >
      <UFormField :label="t('person')">
        <USelectMenu
          v-model="teamUser"
          v-model:search-term="searchTerm"
          value-key="value"
          :items="userItems"
          :loading="users.isPending.value"
          :search-input="{ placeholder: t('search'), loading: isSearching }"
          :placeholder="t('allPeople')"
          ignore-filter
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('status')">
        <USelect
          v-model="teamStatus"
          :items="statusItems"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('dateFrom')">
        <UInput
          v-model="teamDateFrom"
          type="date"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('dateTo')">
        <UInput
          v-model="teamDateTo"
          type="date"
          class="w-full"
        />
      </UFormField>
      <UButton
        color="neutral"
        variant="ghost"
        icon="i-lucide-x"
        :label="t('clear')"
        :disabled="!hasTeamFilters"
        class="justify-center"
        @click="clearTeamFilters"
      />
    </div>

    <div
      v-if="isListPending"
      class="space-y-2"
    >
      <USkeleton
        v-for="n in 4"
        :key="n"
        class="h-14 w-full rounded-xl"
      />
    </div>

    <div
      v-else-if="listError"
      class="flex flex-col items-start gap-2 rounded-lg border border-error/30 bg-error/10 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <p class="text-error">
        {{ listError }}
      </p>
      <UButton
        color="neutral"
        variant="outline"
        size="xs"
        icon="i-lucide-refresh-cw"
        :label="t('retry')"
        @click="activeQuery.refetch()"
      />
    </div>

    <p
      v-else-if="!rows.length"
      class="rounded-xl border border-dashed border-border px-3 py-10 text-center text-sm text-muted-foreground"
    >
      {{ isTeam ? (hasTeamFilters ? t('emptyFiltered') : t('emptyTeam')) : t('empty') }}
    </p>

    <ul
      v-else
      class="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
    >
      <li
        v-for="row in rows"
        :key="row.id"
      >
        <NuxtLink
          :to="`/reportes-semanales/${row.id}`"
          class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/50"
        >
          <UIcon
            :name="isTeam ? 'i-lucide-user-round' : 'i-lucide-calendar-range'"
            class="size-5 shrink-0 text-aeto-teal-dark"
          />
          <div class="min-w-0 flex-1">
            <p class="font-medium text-foreground">
              <template v-if="isTeam">
                {{ row.person }}
                <span class="font-normal text-muted-foreground">· {{ t('week', { week: row.week }) }}</span>
              </template>
              <template v-else>
                {{ t('week', { week: row.week }) }}
              </template>
            </p>
            <p class="text-xs text-muted-foreground">
              {{ row.respondedAt ? t('respondedOn', { date: row.respondedAt }) : t('notResponded') }}
            </p>
          </div>
          <PersonalReportStatusBadge :status="row.status" />
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4 text-muted-foreground"
          />
        </NuxtLink>
      </li>
    </ul>

    <PersonalReportGenerateModal
      v-if="canGenerate"
      v-model:open="generateOpen"
      :loading="generate.isPending.value"
      @generate="runGenerate"
    />
  </div>
</template>

<i18n lang="yaml">
en:
  title: Weekly reports
  subtitle: Review each week's report and accept or reject it.
  subtitleTeam: Reports of everyone in the company (read only).
  tabMine: My reports
  tabTeam: Team reports
  generateMine: Generate this week's report
  generateOther: Generate for another person
  generateError: Couldn't generate the report
  forbidden: You don't have permission for this action
  person: Person
  allPeople: Everyone
  search: Search person…
  status: Status
  statusAll: All
  statusPending: Pending
  statusAccepted: Accepted
  statusRejected: Rejected
  dateFrom: From
  dateTo: To
  clear: Clear
  week: "Week {week}"
  respondedOn: "Answered on {date}"
  notResponded: Not answered yet
  empty: You don't have weekly reports yet.
  emptyTeam: There are no reports in the company yet.
  emptyFiltered: No reports match these filters.
  noAccess: You don't have access to this report
  retry: Retry
es:
  title: Reportes semanales
  subtitle: Revisa el reporte de cada semana y acéptalo o recházalo.
  subtitleTeam: Reportes de todas las personas de la empresa (solo lectura).
  tabMine: Mis reportes
  tabTeam: Reportes del equipo
  generateMine: Generar reporte de esta semana
  generateOther: Generar para otra persona
  generateError: No se pudo generar el reporte
  forbidden: No tienes permiso para esta acción
  person: Persona
  allPeople: Todas las personas
  search: Buscar persona…
  status: Estado
  statusAll: Todos
  statusPending: Pendiente
  statusAccepted: Aceptado
  statusRejected: Rechazado
  dateFrom: Desde
  dateTo: Hasta
  clear: Limpiar
  week: "Semana {week}"
  respondedOn: "Respondido el {date}"
  notResponded: Sin responder
  empty: Todavía no tienes reportes semanales.
  emptyTeam: Todavía no hay reportes en la empresa.
  emptyFiltered: Ningún reporte coincide con estos filtros.
  noAccess: No tienes acceso a este reporte
  retry: Reintentar
</i18n>
