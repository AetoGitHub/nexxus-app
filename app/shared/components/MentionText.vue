<script setup lang="ts">
import { parseMentions } from '~/shared/utils/mention.util'

/**
 * Texto guardado con menciones (`@[Nombre](id)`) pintado con chips `@Nombre`; el token crudo nunca se muestra.
 * Va dentro de un contenedor con `whitespace-pre-wrap` (mensajes, descripciones) que conserva los saltos de línea.
 */
const props = withDefaults(
  defineProps<{
    text: string | null | undefined
    /** `own`: sobre la burbuja de color propio (texto blanco). */
    tone?: 'default' | 'own'
  }>(),
  {
    tone: 'default',
  },
)

const { user } = useAuth()

type TextPart = { type: 'text', text: string } | { type: 'link', text: string, href: string }

/** URLs (http/https o que empiezan con www.) dentro del texto. */
const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi

/**
 * Parte un texto en pedazos normales y enlaces. Los signos de puntuación pegados al final («…ver https://x.com.»,
 * «(https://x.com)») no forman parte del enlace.
 */
function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = []
  let last = 0
  for (const match of text.matchAll(URL_PATTERN)) {
    let url = match[0]
    // Quita puntuación final; un «)» solo si no abre «(» dentro del enlace.
    while (/[.,;:!?)\]]$/.test(url)) {
      if (url.endsWith(')') && (url.match(/\(/g)?.length ?? 0) >= (url.match(/\)/g)?.length ?? 0)) {
        break
      }
      url = url.slice(0, -1)
    }
    const start = match.index ?? 0
    if (start > last) {
      parts.push({ type: 'text', text: text.slice(last, start) })
    }
    parts.push({ type: 'link', text: url, href: url.toLowerCase().startsWith('www.') ? `https://${url}` : url })
    last = start + url.length
  }
  if (last < text.length) {
    parts.push({ type: 'text', text: text.slice(last) })
  }
  return parts
}

/** Menciones como chips y, en el texto normal, los enlaces como hipervínculos. */
const segments = computed(() =>
  parseMentions(props.text ?? '').map(segment => (
    segment.type === 'mention'
      ? { ...segment, parts: [] as TextPart[] }
      : { ...segment, parts: splitLinks(segment.text) }
  )),
)

/** La mención es al usuario logueado: su chip usa el color de acento (`--mention-me`) y los demás el normal. */
function isMe(id: number): boolean {
  return user.value != null && user.value.id === id
}
</script>

<template>
  <span><template v-for="(segment, index) in segments" :key="index"><span
    v-if="segment.type === 'mention'"
    class="mention-chip"
    :class="{ 'mention-chip--own': tone === 'own', 'mention-chip--me': isMe(segment.id) }"
    :title="`@${segment.name}`"
  >@{{ segment.name }}</span><template v-else><template v-for="(part, partIndex) in segment.parts" :key="partIndex"><a
    v-if="part.type === 'link'"
    :href="part.href"
    target="_blank"
    rel="noopener noreferrer"
    class="mention-link"
    :class="{ 'mention-link--own': tone === 'own' }"
    draggable="false"
    data-no-drag
    @click.stop
    @pointerdown.stop
    @mousedown.stop
    @keydown.enter.stop
  >{{ part.text }}</a><template v-else>{{ part.text }}</template></template></template></template></span>
</template>

<style>
/* Enlace dentro de una descripción o mensaje: abre en otra pestaña; se parte si es muy largo. */
.mention-link {
  color: var(--aeto-teal-dark);
  text-decoration: underline;
  text-underline-offset: 2px;
  word-break: break-all;
}

.mention-link:hover {
  text-decoration-thickness: 2px;
}

/* Sobre la burbuja propia (fondo de color): texto claro. */
.mention-link--own {
  color: inherit;
}

/* Chip de una mención: sin padding horizontal, para que el editor (que pinta el mismo resaltado detrás del texto) y
   el texto guardado midan igual. */
.mention-chip {
  border-radius: 0.375rem;
  background: color-mix(in oklab, var(--ui-primary, #14b8a6) 18%, transparent);
  box-shadow: 0 0 0 1px color-mix(in oklab, var(--ui-primary, #14b8a6) 35%, transparent);
  font-weight: 500;
}

/* Sobre la burbuja propia (fondo de color) un chip más claro que el fondo le quita contraste al texto blanco: aquí el
   chip se oscurece, para que el nombre siga legible, y lleva un borde claro que lo separa de la burbuja. */
.mention-chip--own {
  background: rgb(0 0 0 / 0.42);
  box-shadow: 0 0 0 1px rgb(255 255 255 / 0.4);
  font-weight: 600;
}

/* Mención al usuario logueado: acento ámbar con texto oscuro (AA en claro, oscuro y sobre la burbuja propia). Va al
   final para ganarle al estilo de la burbuja propia. */
.mention-chip--me {
  background: var(--mention-me-fill);
  box-shadow: 0 0 0 1px var(--mention-me);
  color: var(--mention-me-foreground);
  font-weight: 700;
}
</style>
