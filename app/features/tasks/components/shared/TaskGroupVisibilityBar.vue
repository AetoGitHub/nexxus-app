<script setup lang="ts">
/**
 * Arriba de la lista / tablero agrupado por usuario o proyecto: cuántos se ocultaron (sin tareas o fuera del filtro) y
 * el botón «Ver todos los usuarios / proyectos» (o «Ocultar sin tareas» para volver).
 */
import type { GroupVisibilityKind } from '~/features/tasks/composables/shared/useGroupShowAll'

const showAll = defineModel<boolean>('showAll', { required: true })

const props = defineProps<{
  kind: GroupVisibilityKind
  hiddenCount: number
}>()

const { t } = useI18n()

const LABELS: Record<GroupVisibilityKind, { hidden: string, showAll: string, hide: string }> = {
  user: {
    hidden: 'tasks.groupVisibility.hiddenUsers',
    showAll: 'tasks.groupVisibility.showAllUsers',
    hide: 'tasks.groupVisibility.hideEmptyUsers',
  },
  project: {
    hidden: 'tasks.groupVisibility.hiddenProjects',
    showAll: 'tasks.groupVisibility.showAllProjects',
    hide: 'tasks.groupVisibility.hideEmptyProjects',
  },
  group: {
    hidden: 'tasks.groupVisibility.hiddenGroups',
    showAll: 'tasks.groupVisibility.showAllGroups',
    hide: 'tasks.groupVisibility.hideEmptyGroups',
  },
}

const visible = computed(() => showAll.value || props.hiddenCount > 0)
const hiddenLabel = computed(() => t(LABELS[props.kind].hidden, { n: props.hiddenCount }, props.hiddenCount))

function toggle() {
  showAll.value = !showAll.value
}
</script>

<template>
  <div
    v-if="visible"
    class="mb-2 flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground landscape-phone:mb-1 landscape-phone:min-h-7"
  >
    <span
      v-if="!showAll"
      class="inline-flex items-center gap-1.5"
    >
      <UIcon name="i-lucide-eye-off" class="size-3.5 shrink-0" />
      {{ hiddenLabel }}
    </span>
    <button
      type="button"
      class="inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 font-medium transition-colors landscape-phone:h-6"
      :class="showAll
        ? 'border-border-strong bg-card text-foreground hover:bg-muted'
        : 'border-primary/50 bg-aeto-teal-light text-aeto-teal-dark hover:border-primary'"
      @click="toggle"
    >
      <UIcon :name="showAll ? 'i-lucide-eye-off' : 'i-lucide-eye'" class="size-3.5 shrink-0" />
      {{ showAll
        ? t(LABELS[kind].hide)
        : t(LABELS[kind].showAll) }}
    </button>
  </div>
</template>
