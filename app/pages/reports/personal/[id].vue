<script setup lang="ts">
/**
 * Enlace del push del sistema (`personal_report_ready`): `/reports/personal/{report_id}?notification={id}`.
 * Abre el mismo reporte en `/reportes-semanales/{id}` conservando la query: `?notification=` lo marca como leído
 * `usePushSync` en el layout autenticado.
 */
definePageMeta({
  middleware: [
    'auth',
    to => navigateTo({ path: `/reportes-semanales/${to.params.id}`, query: to.query }, { replace: true }),
  ],
})
</script>

<template>
  <div />
</template>
