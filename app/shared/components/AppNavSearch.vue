<script setup lang="ts">
/** Buscador por nombre dentro de una lista del menú lateral (Proyectos, Grupos). */
defineProps<{
  placeholder: string
}>()

const model = defineModel<string>({ default: '' })
</script>

<template>
  <div class="relative py-1 pl-9 pr-1">
    <UIcon
      name="i-lucide-search"
      class="pointer-events-none absolute left-11 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
    />
    <input
      v-model="model"
      type="search"
      :placeholder="placeholder"
      :aria-label="placeholder"
      class="h-8 w-full rounded-[8px] border border-sidebar-border bg-transparent pl-7 pr-7 text-[13px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      @keydown.esc="model = ''"
    >
    <button
      v-if="model"
      type="button"
      class="absolute right-2 top-1/2 inline-flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
      :aria-label="placeholder"
      @click="model = ''"
    >
      <UIcon name="i-lucide-x" class="size-3.5" />
    </button>
  </div>
</template>
