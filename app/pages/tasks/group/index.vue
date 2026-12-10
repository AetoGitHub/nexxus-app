<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'permission', 'group'], permission: ['task', 'view_by_group'] })

const { managedGroups } = useAuth()

// Entrada sin grupo explícito: manda al primero que administre el usuario. Sin ninguno (p. ej. un superuser que no
// dirige grupos; los elige del menú), a Mis tareas.
const firstGroupId = managedGroups.value[0]?.id
await navigateTo(firstGroupId != null ? `/tasks/group/${firstGroupId}` : '/tasks', { replace: true })
</script>

<template>
  <div />
</template>
