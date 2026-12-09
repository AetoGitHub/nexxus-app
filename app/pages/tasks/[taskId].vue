<script setup lang="ts">
import TaskNewTaskSlideover from '~/features/tasks/components/form/TaskNewTaskSlideover.vue'
import type { ToUpdateSectionId } from '~/features/to-update/types/to-update.types'
import { taskDetailBackLabelKey, type TaskDetailHistoryState } from '~/features/tasks/utils/task-detail-nav.util'

/**
 * Página de una tarea (/tasks/:id, maqueta UX-06). Reemplaza al panel lateral: todo el detalle en una pantalla y los
 * mensajes a la derecha. La lógica (permisos, acciones por estatus, edición) vive en TaskNewTaskSlideover.
 *
 * Query opcional: `section` (se abrió desde «Por aprobar»: aprobar/rechazar), `promote=1` (backlog → pendiente),
 * `notification` (push: se marca como leída en usePushSync).
 */
definePageMeta({
  middleware: ['auth', 'permission'],
  // Quien solo aprueba («Por aprobar») también puede abrir la tarea.
  permission: [['task', 'view'], ['task', 'view_approvals']],
  validate: route => /^\d+$/.test(String(route.params.taskId ?? '')),
})

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const taskId = computed(() => Number(route.params.taskId))

const TO_UPDATE_SECTIONS: ToUpdateSectionId[] = ['unattended', 'pending', 'urgent', 'delayed', 'critical', 'accepted']
const section = computed<ToUpdateSectionId | null>(() => {
  const value = route.query.section
  return typeof value === 'string' && (TO_UPDATE_SECTIONS as string[]).includes(value) ? value as ToUpdateSectionId : null
})
const promotingId = computed(() => (route.query.promote === '1' ? taskId.value : null))
/** Atajos 📎 / 💬 de las listas: abrir en la pestaña Documentos o en Mensajes. */
const initialTab = route.query.tab === 'documents' ? 'documents' : undefined
const initialPanel = route.query.panel === 'messages' ? 'messages' : undefined

/** Desde dónde se abrió (lo guarda `pushTaskDetail`); sin él (enlace directo, push) se regresa a Mis tareas. */
const historyState = (import.meta.client ? window.history.state : null) as (TaskDetailHistoryState & { back?: string | null }) | null
const fromPath = historyState?.taskFrom
const backLabel = computed(() => t(historyState?.taskFromLabelKey ?? taskDetailBackLabelKey(fromPath)))

function goBack() {
  // Hay una página anterior dentro de la app: «Atrás» conserva filtros y pestaña (URL) y el scroll de la vista
  // (useScrollRestoration en lista, tablero y calendario).
  if (import.meta.client && fromPath && window.history.state?.back) {
    router.back()
    return
  }
  // Sin historial (enlace directo, push): si venía a aprobar, a «Por aprobar»; si no, a Mis tareas.
  void navigateTo(fromPath ?? (section.value ? '/tasks/pending-approval' : '/tasks'), { replace: true })
}

useHead(() => ({ title: `TSK-${taskId.value}` }))
</script>

<template>
  <div class="h-full min-h-0">
    <TaskNewTaskSlideover
      :key="taskId"
      :open="true"
      :task-id="taskId"
      view="list"
      :authorize-mode="section != null"
      :to-update-section="section"
      :promoting-backlog-task-id="promotingId"
      :back-label="backLabel"
      :initial-tab="initialTab"
      :initial-panel="initialPanel"
      @back="goBack"
      @leave="goBack"
    />
  </div>
</template>
