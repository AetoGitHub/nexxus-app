<script setup lang="ts">
import type { GeneratePersonalReportPayload } from '~/features/personal-report/types/personal-report-api.types'

/**
 * Generar el reporte de otra persona (permiso «generar reportes»): persona de la compañía y cualquier día de la
 * semana deseada. El backend toma la semana domingo–sábado que contiene ese día.
 */
defineProps<{
  loading?: boolean
}>()

const open = defineModel<boolean>('open', { default: false })

const emit = defineEmits<{
  generate: [payload: Required<Pick<GeneratePersonalReportPayload, 'user' | 'date'>>]
}>()

const { t } = useI18n({ useScope: 'local' })

/** Hoy en `YYYY-MM-DD` local (no UTC, para no caer en el día anterior por la noche). */
function todayKey(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const userId = ref<number | null>(null)
const date = ref(todayKey())
const searchTerm = ref('')

// `admin`: todos los miembros de la compañía, con o sin grupo (como el Dashboard).
const { users, items: fetchedItems, allItems, isSearching } = useUsersDropdown(open, { searchTerm, admin: true })

/** La persona elegida siempre está en la lista, aunque la búsqueda actual no la incluya. */
const userItems = computed(() => {
  const selected = userId.value
  if (selected == null || fetchedItems.value.some(item => item.value === selected)) {
    return fetchedItems.value
  }
  const known = allItems.value.find(item => item.value === selected)
  return known ? [known, ...fetchedItems.value] : fetchedItems.value
})

const canSubmit = computed(() => userId.value != null && !!date.value)

watch(open, (value) => {
  if (value) {
    userId.value = null
    date.value = todayKey()
    searchTerm.value = ''
  }
})

function submit() {
  if (userId.value == null || !date.value) {
    return
  }
  emit('generate', { user: userId.value, date: date.value })
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('title')"
    :description="t('description')"
    :dismissible="!loading"
  >
    <template #body>
      <div class="grid gap-4">
        <UFormField
          :label="t('person')"
          required
        >
          <USelectMenu
            v-model="userId"
            v-model:search-term="searchTerm"
            value-key="value"
            :items="userItems"
            :loading="users.isPending.value"
            :search-input="{ placeholder: t('search'), loading: isSearching }"
            :placeholder="t('personPlaceholder')"
            ignore-filter
            class="w-full"
          />
        </UFormField>
        <UFormField
          :label="t('week')"
          :help="t('weekHelp')"
          required
        >
          <UInput
            v-model="date"
            type="date"
            class="w-full"
          />
        </UFormField>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          :disabled="loading"
          :label="t('cancel')"
          @click="open = false"
        />
        <UButton
          icon="i-lucide-file-plus"
          :disabled="!canSubmit"
          :loading="loading"
          :label="t('submit')"
          @click="submit"
        />
      </div>
    </template>
  </UModal>
</template>

<i18n lang="yaml">
en:
  title: Generate a person's report
  description: Choose the person and any day of the week you want.
  person: Person
  personPlaceholder: Choose a person
  search: Search person…
  week: Week
  weekHelp: Any day works; the report covers that Sunday–Saturday week.
  cancel: Cancel
  submit: Generate report
es:
  title: Generar reporte de una persona
  description: Elige a la persona y cualquier día de la semana que quieres.
  person: Persona
  personPlaceholder: Elige a una persona
  search: Buscar persona…
  week: Semana
  weekHelp: Sirve cualquier día; el reporte cubre esa semana de domingo a sábado.
  cancel: Cancelar
  submit: Generar reporte
</i18n>
