<script setup lang="ts">
import { useToUpdateCounts } from '~/features/to-update/composables/useToUpdateCounts'
import type { ApiKpis, ApiLoadDistributionResponse } from '~/features/dashboard/types/dashboard-api.types'
import { formatPercent } from '~/features/dashboard/utils/dashboard.util'

/**
 * «Requiere atención» (maqueta UX-07): avisos que llevan a donde hay que actuar.
 * - Urgencias sin atender (KPI IUR).
 * - Personas en el rango más bajo de carga productiva (0–9 %), de la distribución de carga.
 * - Cierres por aprobar (mismo conteo del menú «Por aprobar»; solo con su permiso).
 * Lo que aún no tiene datos (o backend, como Nexxtep) se muestra difuminado con «En proceso».
 */
const props = defineProps<{
  kpis: ApiKpis | null | undefined
  load: ApiLoadDistributionResponse | null | undefined
}>()

const { t } = useI18n()
const { can } = usePermissions()
const { counts: approvalCounts, actionableCount } = useToUpdateCounts()

const canSeeApprovals = computed(() => can('task', 'view_approvals'))

interface AttentionItem {
  key: string
  icon: string
  tint: string
  /** `null` = sin dato todavía: se pinta difuminado con «En proceso». */
  count: number | null
  title: string
  hint: string
  to?: string
}

const items = computed<AttentionItem[]>(() => {
  const unattended = props.kpis?.iur.unattended ?? null
  const lowLoad = props.load ? props.load.bars.filter(bar => bar.value != null && Math.round(bar.value) < 10).length : null
  const approvals = canSeeApprovals.value && approvalCounts.data.value ? actionableCount.value : null

  return [
    {
      key: 'urgent',
      icon: 'i-lucide-triangle-alert',
      tint: 'bg-danger-soft text-danger',
      count: unattended,
      title: t('dashboard.attention.urgent', unattended ?? 0),
      hint: props.kpis ? t('dashboard.attention.urgentHint', { value: formatPercent(props.kpis.iur.value) }) : '',
      to: '/tasks',
    },
    {
      key: 'lowLoad',
      icon: 'i-lucide-user',
      tint: 'bg-[#ffb020]/15 text-warning-text',
      count: lowLoad,
      title: t('dashboard.attention.lowLoad', lowLoad ?? 0),
      hint: t('dashboard.attention.lowLoadHint'),
      to: '#dashboard-people',
    },
    {
      key: 'approvals',
      icon: 'i-lucide-inbox',
      tint: 'bg-[#6c8cff]/15 text-[#6c8cff]',
      count: approvals,
      title: t('dashboard.attention.approvals', approvals ?? 0),
      hint: t('dashboard.attention.approvalsHint'),
      to: '/tasks/pending-approval',
    },
  ]
})

const COUNT_TEXT: Record<string, string> = {
  urgent: 'text-danger',
  lowLoad: 'text-warning-text',
  approvals: 'text-[#6c8cff]',
}

function onItemClick(item: AttentionItem) {
  if (!item.to || item.count == null) {
    return
  }
  if (item.to.startsWith('#')) {
    document.querySelector(item.to)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }
  void navigateTo(item.to)
}
</script>

<template>
  <section class="flex min-w-0 flex-col gap-2.5 rounded-[14px] border border-border bg-card p-4">
    <h2 class="text-base font-semibold leading-[22px] text-foreground">
      {{ t('dashboard.attention.title') }}
    </h2>

    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      class="relative flex min-h-[52px] w-full items-center gap-2.5 overflow-hidden rounded-[10px] border border-border bg-background px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-muted"
      :class="item.count == null ? 'cursor-default hover:bg-background' : ''"
      :aria-disabled="item.count == null"
      @click="onItemClick(item)"
    >
      <span
        class="grid size-8 shrink-0 place-items-center rounded-[10px]"
        :class="[item.tint, item.count == null ? 'blur-[2px]' : '']"
      >
        <UIcon :name="item.icon" class="size-[18px]" />
      </span>
      <span
        class="flex min-w-0 flex-1 flex-col"
        :class="item.count == null ? 'select-none blur-[3px]' : ''"
        :aria-hidden="item.count == null"
      >
        <span class="font-semibold text-foreground">
          <span
            class="font-mono"
            :class="COUNT_TEXT[item.key]"
          >{{ item.count ?? 0 }}</span>
          {{ item.title }}
        </span>
        <span class="truncate text-xs text-muted-foreground">{{ item.hint }}</span>
      </span>
      <UIcon
        v-if="item.count != null"
        name="i-lucide-chevron-right"
        class="size-4 shrink-0 text-muted-foreground"
      />
      <!-- Sin dato: «En proceso» sobre el contenido difuminado. -->
      <span
        v-else
        class="absolute inset-0 grid place-items-center"
      >
        <span class="rounded-full border border-border bg-card/90 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
          {{ t('dashboard.attention.inProgress') }}
        </span>
      </span>
    </button>

    <!-- Nexxtep: aún sin backend → difuminado con «En proceso». -->
    <div class="relative mt-auto overflow-hidden rounded-[10px] border border-dashed border-border-strong p-2.5">
      <div
        class="flex select-none flex-wrap items-center gap-2.5 blur-[2px]"
        aria-hidden="true"
      >
        <span class="min-w-0 flex-1 text-xs leading-4 text-muted-foreground">
          {{ t('dashboard.attention.nexxtepHint') }}
        </span>
        <span class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-border-strong bg-card px-3 text-[13px] font-medium text-foreground">
          <UIcon name="i-lucide-sparkles" class="size-[18px] text-aeto-teal" />
          {{ t('dashboard.attention.nexxtepButton') }}
        </span>
      </div>
      <span class="absolute inset-0 grid place-items-center">
        <span class="rounded-full border border-border bg-card/90 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
          {{ t('dashboard.attention.inProgress') }}
        </span>
      </span>
    </div>
  </section>
</template>
