<script setup lang="ts">
/**
 * «Solo con actividad» de las tablas del Dashboard (encendido por defecto): el backend no manda las filas en cero del
 * periodo (`active_only=true`). Al pie de la tabla se avisa cuántas quedaron ocultas (`DashboardHiddenRowsNote`).
 */
const activeOnly = defineModel<boolean>({ required: true })

const { t } = useI18n()
</script>

<template>
  <USwitch
    v-model="activeOnly"
    size="sm"
    :label="t('dashboard.activeOnly.label')"
    :ui="{ label: 'text-xs font-medium text-muted-foreground whitespace-nowrap' }"
  />
</template>
