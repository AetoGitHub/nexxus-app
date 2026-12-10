<script setup lang="ts">
import TaskWorkspacePage from '~/features/tasks/components/workspace/TaskWorkspacePage.vue'

definePageMeta({ middleware: ['auth', 'permission', 'project'], permission: ['task', 'view_by_project'] })

const route = useRoute()
const { t } = useI18n()
const { navProjects } = useNavScopes()

const projectName = computed(() =>
  navProjects.value.find(project => project.id === Number(route.params.projectId))?.name
  ?? t('sidebar.projectTasks'),
)

useSeoMeta({
  title: () => projectName.value,
})
</script>

<template>
  <TaskWorkspacePage :title="projectName" />
</template>
