<script setup lang="ts">
/**
 * Buscador de los filtros (Proyecto, Responsable): al abrir el filtro NO hay un campo de texto listo, solo un botón
 * «🔍 Buscar…». Así en el teléfono no sale el teclado al abrir y primero se ve la lista. El campo (y el teclado)
 * aparecen únicamente cuando la persona toca el botón. Si ya hay algo escrito, se muestra el campo.
 */
const model = defineModel<string>({ default: '' })

defineProps<{
  placeholder: string
  loading?: boolean
}>()

const editing = ref(false)
const inputRef = useTemplateRef<{ inputRef?: HTMLInputElement }>('input')

/** Solo en pantallas táctiles se usa el botón; con mouse el campo está siempre (no saca teclado). */
const isTouchInput = useMediaQuery('(pointer: coarse)')
const showInput = computed(() => !isTouchInput.value || editing.value || model.value.length > 0)

async function startEditing() {
  editing.value = true
  await nextTick()
  inputRef.value?.inputRef?.focus()
}
</script>

<template>
  <UInput
    v-if="showInput"
    ref="input"
    v-model="model"
    icon="i-lucide-search"
    size="sm"
    class="mb-1 w-full"
    :placeholder="placeholder"
    :loading="loading"
    @blur="editing = false"
  />
  <button
    v-else
    type="button"
    class="mb-1 flex h-8 w-full items-center gap-1.5 rounded-md border border-border-strong bg-input px-2.5 text-left text-[13px] text-muted-foreground"
    @click="startEditing"
  >
    <UIcon name="i-lucide-search" class="size-4 shrink-0" />
    {{ placeholder }}
  </button>
</template>
