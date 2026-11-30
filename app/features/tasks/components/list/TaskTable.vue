<script setup lang="ts">
import { TASK_TABLE_GRID } from '~/features/tasks/utils/task-table.util'

/**
 * Tabla única de las listas (maqueta UX-02): un solo encabezado de columnas y, dentro, cada sección (`TaskSection`)
 * como subdivisión colapsable. Cada sección sigue trayendo sus tareas de su propia API.
 */
const { t } = useI18n()
</script>

<template>
  <section class="overflow-clip rounded-[14px] border border-border bg-card shadow-[0_1px_3px_rgba(20,23,28,0.06)] dark:shadow-none">
    <!-- Columnas (solo desde md; en el teléfono cada fila va en dos renglones). Se quedan pegadas arriba al bajar. -->
    <div
      class="sticky top-0 z-10 hidden h-9 border-b border-border bg-input px-2 text-xs font-medium text-muted-foreground"
      :class="TASK_TABLE_GRID"
    >
      <span />
      <span>{{ t('tasks.table.task') }}</span>
      <span class="text-center">{{ t('tasks.table.project') }}</span>
      <span>{{ t('tasks.table.status') }}</span>
      <span class="text-center">{{ t('tasks.table.assignee') }}</span>
      <span class="text-center">{{ t('tasks.table.due') }}</span>
      <span class="text-center">{{ t('tasks.table.actionsHeader') }}</span>
    </div>

    <div class="divide-y divide-border">
      <slot />
    </div>
  </section>
</template>
