<script setup lang="ts">
import type { TaskAssignee } from '~/features/tasks/types/task.types'
import { taskAssigneeInitials, taskAssigneeName } from '~/features/tasks/utils/task-format.util'

const props = withDefaults(
  defineProps<{
    assignees: TaskAssignee[]
    size?: number
    max?: number
    /** Al pasar el cursor (o tocar) muestra la lista de TODOS los asignados (tablas de lista). */
    popover?: boolean
  }>(),
  {
    size: 24,
    max: 3,
    popover: false,
  },
)

const { t } = useI18n()
const open = ref(false)
const visible = computed(() => props.assignees.slice(0, props.max))
const extra = computed(() => props.assignees.length - props.max)
</script>

<template>
  <template v-if="assignees.length">
    <UPopover
      v-if="popover"
      v-model:open="open"
      mode="hover"
      :open-delay="150"
      :close-delay="100"
      :content="{ side: 'bottom', align: 'end', sideOffset: 6 }"
      :ui="{ content: 'w-60 p-2' }"
    >
      <button
        type="button"
        class="flex shrink-0 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        :class="assignees.length > 1 ? '-space-x-1.5' : ''"
        :aria-label="`${t('tasks.table.assignees')}: ${assignees.map(a => taskAssigneeName(a)).join(', ')}`"
        @click.stop="open = !open"
        @keydown.enter.stop
        @keydown.space.stop
      >
        <UserAvatar
          v-for="assignee in visible"
          :key="assignee.id"
          class="ring-2 ring-card"
          :user-id="assignee.id"
          :name="taskAssigneeName(assignee)"
          :initials="taskAssigneeInitials(assignee)"
          :size="size"
          :font-size="Math.max(9, Math.round(size * 0.42))"
        />
        <span
          v-if="extra > 0"
          class="inline-flex items-center justify-center rounded-full font-semibold text-muted-foreground bg-muted select-none ring-2 ring-card"
          :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.max(9, Math.round(size * 0.38))}px`, lineHeight: 1 }"
        >
          +{{ extra }}
        </span>
      </button>

      <template #content>
        <p class="px-1.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {{ t('tasks.table.assignees') }} · <span class="font-mono">{{ assignees.length }}</span>
        </p>
        <ul class="max-h-64 space-y-0.5 overflow-y-auto scrollbar-none" @click.stop>
          <li
            v-for="assignee in assignees"
            :key="assignee.id"
            class="flex items-center gap-2 rounded-md px-1.5 py-1 text-[13px] text-foreground"
          >
            <UserAvatar
              :user-id="assignee.id"
              :name="taskAssigneeName(assignee)"
              :initials="taskAssigneeInitials(assignee)"
              :size="24"
              :font-size="10"
            />
            <span class="min-w-0 truncate">{{ taskAssigneeName(assignee) }}</span>
          </li>
        </ul>
      </template>
    </UPopover>

    <!-- Un solo hover para todo el grupo de círculos: la lista completa de nombres (sin un tooltip por círculo). -->
    <UTooltip
      v-else
      :content="{ side: 'top', sideOffset: 6 }"
      :ui="{ content: 'h-auto max-w-64 flex-col items-start gap-0.5 px-2.5 py-1.5' }"
    >
      <div
        class="flex items-center shrink-0"
        :class="assignees.length > 1 ? '-space-x-1.5' : ''"
        role="img"
        :aria-label="`${t('tasks.table.assignees')}: ${assignees.map(a => taskAssigneeName(a)).join(', ')}`"
      >
        <UserAvatar
          v-for="assignee in visible"
          :key="assignee.id"
          class="ring-2 ring-card"
          :user-id="assignee.id"
          :name="taskAssigneeName(assignee)"
          :initials="taskAssigneeInitials(assignee)"
          :size="size"
          :font-size="Math.max(9, Math.round(size * 0.42))"
          title=""
          aria-hidden="true"
        />
        <span
          v-if="extra > 0"
          class="inline-flex items-center justify-center rounded-full font-semibold text-muted-foreground bg-muted select-none ring-2 ring-card"
          :style="{
            width: `${size}px`,
            height: `${size}px`,
            fontSize: `${Math.max(9, Math.round(size * 0.38))}px`,
            lineHeight: 1,
          }"
          aria-hidden="true"
        >
          +{{ extra }}
        </span>
      </div>
      <template #content>
        <span
          v-for="assignee in assignees"
          :key="assignee.id"
          class="block max-w-full truncate"
        >{{ taskAssigneeName(assignee) }}</span>
      </template>
    </UTooltip>
  </template>
</template>
