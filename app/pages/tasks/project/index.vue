<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'permission', 'project'], permission: ['task', 'view_by_project'] })

const { userProjects } = useAuth()

// Entrada sin proyecto explícito: manda al primero de la lista del usuario (sin ninguno, a Mis tareas).
const firstProjectId = userProjects.value[0]?.id
await navigateTo(firstProjectId != null ? `/tasks/project/${firstProjectId}` : '/tasks', { replace: true })
</script>

<template>
  <div />
</template>
