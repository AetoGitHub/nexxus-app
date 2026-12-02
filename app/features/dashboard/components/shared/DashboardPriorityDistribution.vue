<script setup lang="ts">
import type { ApiPriorityDistribution } from '~/features/dashboard/types/dashboard-api.types'
import { TONE_TEXT } from '~/features/dashboard/utils/dashboard.util'

/**
 * Reparto de tareas por prioridad: la dona y la lista R / N / A / U (rápidas, normales, altas y urgentes). Lo usan las dos
 * columnas de Distribución de Rendimiento individual: la del TCT (`distribution`, por fecha límite, junto a TPR) y la del TC
 * (`tc_distribution`, las tareas trabajadas en el periodo, que suman el total del TC; antes de Tendencia).
 */
defineProps<{
  distribution: ApiPriorityDistribution
}>()

/** Naranja de las altas (A): el mismo de su segmento en la dona. */
const HIGH_TEXT = 'text-orange-600 dark:text-orange-500'
</script>

<template>
  <!-- Sin dona: las cuatro letras en un solo renglón (R · N · A · U). -->
  <div class="flex items-center">
    <!-- Divididas con una línea vertical entre cada una. -->
    <ul class="flex items-center divide-x divide-border-strong whitespace-nowrap font-mono text-[11px] leading-tight [&>li]:px-1.5 [&>li:first-child]:pl-0 [&>li:last-child]:pr-0">
      <li :class="TONE_TEXT.good">
        R {{ distribution.quick }}
      </li>
      <li :class="TONE_TEXT.warning">
        N {{ distribution.normal }}
      </li>
      <li :class="HIGH_TEXT">
        A {{ distribution.complex }}
      </li>
      <li :class="TONE_TEXT.danger">
        U {{ distribution.urgent }}
      </li>
    </ul>
  </div>
</template>
