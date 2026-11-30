<script setup lang="ts">
import TaskMentionBadge from '~/features/tasks/components/shared/TaskMentionBadge.vue'
import TaskReviewChip from '~/features/tasks/components/shared/TaskReviewChip.vue'
import type { TaskMention } from '~/features/tasks/types/task.types'

const props = withDefaults(
  defineProps<{
    title: string
    projectName?: string
    status: string
    type: string
    mentions?: TaskMention[]
    /** Tarea de un proyecto privado: el chip del proyecto lleva candado. */
    isPersonal?: boolean
    /** Color legible (negro/blanco) según el fondo elegido por el usuario. */
    textColor?: string
    /** En barras multi-día, los chips van solo en el tramo inicial. */
    showBadges?: boolean
    taskId?: number
    /** Marca personal "Revisada": aquí solo se muestra. */
    reviewedAt?: string | null
  }>(),
  {
    taskId: undefined,
    reviewedAt: null,
    projectName: '',
    mentions: () => [],
    isPersonal: false,
    textColor: 'currentColor',
    showBadges: true,
  },
)

const { t } = useI18n()
const typeMeta = computed(() => taskTypeMeta(props.type))
const statusMeta = computed(() => taskStatusMeta(props.status))
const resolvedProjectName = computed(() => props.projectName.trim())

/** Chips legibles en claro y oscuro (mismo estilo que la tarjeta del tablero). */
const statusPillClass = computed(() => taskStatusPillClass(props.status))
</script>

<template>
  <div
    class="fc-event-body"
    :style="{ color: textColor }"
  >
    <span class="fc-event-title-text">
      {{ title }}
    </span>

    <div
      v-if="showBadges"
      class="fc-event-badges"
    >
      <TaskMentionBadge
        :mentions="mentions"
        size="xs"
      />
      <TaskReviewChip
        v-if="taskId != null"
        :task-id="taskId"
        :reviewed-at="reviewedAt"
      />
      <span
        v-if="resolvedProjectName"
        class="fc-chip bg-muted text-muted-foreground"
        :title="isPersonal ? `${resolvedProjectName} · ${t('privateProjects.lockTooltip')}` : resolvedProjectName"
        :aria-label="isPersonal ? `${t('tasks.projectName', { name: resolvedProjectName })} · ${t('privateProjects.lockAria')}` : t('tasks.projectName', { name: resolvedProjectName })"
      >
        <UIcon :name="isPersonal ? 'i-lucide-lock' : 'i-lucide-folder'" class="size-3 shrink-0" />
        <span class="truncate">{{ resolvedProjectName }}</span>
      </span>
      <span
        class="fc-chip font-medium"
        :class="statusPillClass"
      >{{ t(statusMeta.labelKey) }}</span>
      <span
        v-if="type !== 'manual'"
        class="fc-chip bg-muted text-muted-foreground"
        :title="t(typeMeta.labelKey)"
      >
        <UIcon :name="typeMeta.icon" class="size-3 shrink-0" />
        <span class="truncate">{{ t(typeMeta.labelKey) }}</span>
      </span>
    </div>
  </div>
</template>

<style scoped>
/* Chip compacto del evento: legible sobre el fondo neutro de la tarjeta. */
.fc-chip {
  display: inline-flex;
  max-width: 100%;
  height: 18px;
  align-items: center;
  gap: 0.25rem;
  border-radius: 9999px;
  padding: 0 0.4rem;
  font-size: 10px;
  line-height: 1;
  white-space: nowrap;
}
</style>
