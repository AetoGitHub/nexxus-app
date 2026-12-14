<script setup lang="ts">
import { TASK_TABLE_GRID, TASK_TABLE_ORDER } from '~/features/tasks/utils/task-table.util'
import { useScrollRestoration } from '~/shared/composables/useScrollRestoration'

/**
 * Tabla única de las listas (maqueta UX-02): un solo encabezado de columnas y, dentro, cada sección (`TaskSection`)
 * como subdivisión colapsable. Cada sección sigue trayendo sus tareas de su propia API.
 *
 * Teléfono: la tabla conserva sus columnas y se desliza en ambos sentidos dentro de su propio marco (sin barras
 * visibles), con el encabezado fijo arriba y la primera columna (círculo + nombre) fija a la izquierda.
 */
const { t } = useI18n()

// Teléfono: la tabla tiene su propio scroll; al regresar de una tarea vuelve a donde estaba.
const tableScroller = useTemplateRef<HTMLElement>('tableScroller')
useScrollRestoration(tableScroller, 'list-table')
</script>

<template>
  <div>
  <section
    ref="tableScroller"
    class="rounded-[14px] border border-border bg-card scrollbar-none shadow-[0_1px_3px_rgba(20,23,28,0.06)] dark:shadow-none max-md:max-h-[calc(100dvh-18.5rem-env(safe-area-inset-bottom))] max-md:overflow-auto max-md:overscroll-contain md:overflow-clip landscape-phone:overflow-auto landscape-phone:overscroll-contain landscape-phone:max-h-[calc(100dvh-8rem-env(safe-area-inset-bottom))]!"
  >
    <!-- Celular acostado: la tabla llega hasta abajo (solo quedan arriba el toolbar y la fila de pestañas + filtros, ~7rem)
         y deja un margen al final para que la última fila suba por encima de los botones flotantes. -->
    <!-- Teléfono: ancho mínimo para que la columna «Tarea» muestre ~35 caracteres (unas 10 palabras) del nombre. -->
    <div class="min-w-[1030px] md:min-w-0 landscape-phone:pb-16">
      <!-- Columnas: pegadas arriba al bajar. En el teléfono «○» y «Tarea» también quedan fijas a la izquierda. -->
      <div
        class="sticky top-0 z-10 h-9 gap-x-2 border-b border-border bg-input px-2 text-xs font-medium text-muted-foreground"
        :class="TASK_TABLE_GRID"
      >
        <span :class="TASK_TABLE_ORDER.circle" />
        <span class="flex items-center">
          {{ t('tasks.table.task') }}
        </span>
        <!-- En el teléfono el título va a la izquierda, igual que los nombres de proyecto. -->
        <span class="max-md:px-2 max-md:text-left landscape-phone:px-2 md:text-center">{{ t('tasks.table.project') }}</span>
        <span>{{ t('tasks.table.status') }}</span>
        <span class="text-center">{{ t('tasks.table.assignee') }}</span>
        <span class="text-center">{{ t('tasks.table.due') }}</span>
        <!-- Acciones: va antes de «Tarea» (con `order`). -->
        <span
          class="text-center"
          :class="TASK_TABLE_ORDER.actions"
        >{{ t('tasks.table.actionsHeader') }}</span>
      </div>

      <div class="divide-y divide-border">
        <slot />
      </div>
    </div>
  </section>
  <!-- Celular acostado: barra de scroll horizontal siempre visible abajo de la tabla (también se arrastra). -->
  <AppScrollIndicator
    :target="tableScroller"
    class="hidden px-1 landscape-phone:block!"
  />
  </div>
</template>
