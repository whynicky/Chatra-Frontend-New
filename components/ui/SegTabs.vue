<template>
  <div ref="root" class="seg" role="tablist" @keydown="onKey">
    <span class="ind" :class="{ ready }" :style="indStyle" aria-hidden="true"></span>
    <button
      v-for="it in items" :key="it.key" ref="btns" type="button" role="tab"
      :aria-selected="modelValue === it.key" :tabindex="modelValue === it.key ? 0 : -1"
      :class="{ on: modelValue === it.key }" @click="$emit('update:modelValue', it.key)"
    >
      <i v-if="it.dot" class="dot"></i>{{ it.label }}<span v-if="it.count != null">{{ it.count }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'

interface Item { key: string; label: string; count?: number; dot?: boolean }
const props = defineProps<{ modelValue: string; items: Item[] }>()
const emit = defineEmits<{ 'update:modelValue': [key: string] }>()

const root = ref<HTMLElement | null>(null)
const btns = ref<HTMLElement[]>([])
const box = ref({ x: 0, w: 0 })
const ready = ref(false) // индикатор появляется на месте, без «заезда» при первой отрисовке
let ro: ResizeObserver | null = null

const indStyle = computed(() => ({ width: `${box.value.w}px`, transform: `translateX(${box.value.x}px)`, opacity: box.value.w ? 1 : 0 }))

const measure = () => {
  const i = props.items.findIndex(it => it.key === props.modelValue)
  const el = btns.value[i]
  if (el) box.value = { x: el.offsetLeft, w: el.offsetWidth }
}

const onKey = (e: KeyboardEvent) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  const i = props.items.findIndex(it => it.key === props.modelValue)
  const next = props.items[(i + (e.key === 'ArrowRight' ? 1 : -1) + props.items.length) % props.items.length]
  emit('update:modelValue', next.key)
  nextTick(() => btns.value.find(b => b.getAttribute('aria-selected') === 'true')?.focus())
}

watch(() => [props.modelValue, props.items.map(i => `${i.label}${i.count}`).join()], () => nextTick(measure))
onMounted(async () => {
  await nextTick()
  measure()
  requestAnimationFrame(() => { ready.value = true })
  if (root.value && typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(measure); ro.observe(root.value) }
})
onBeforeUnmount(() => ro?.disconnect())
</script>

<style scoped>
.seg{position:relative;display:inline-flex;gap:2px;height:var(--fd-ctl-h);box-sizing:border-box;padding:4px;background:var(--glass2);border-radius:99px;overflow-x:auto;max-width:100%;scrollbar-width:none}
.seg::-webkit-scrollbar{display:none}
.ind{position:absolute;left:0;top:4px;bottom:4px;border-radius:99px;background:var(--surface);box-shadow:0 1px 2px rgba(17,24,28,.08),0 4px 10px -4px rgba(17,24,28,.14)}
.ind.ready{transition:transform .34s var(--fd-ease),width .34s var(--fd-ease),opacity .2s}
button{position:relative;z-index:1;display:inline-flex;align-items:center;gap:8px;padding:0 16px;border:0;border-radius:99px;background:transparent;color:var(--text3);font:inherit;font-size:14px;font-weight:600;white-space:nowrap;cursor:pointer;transition:color .2s}
button:hover{color:var(--text1)}
button.on{color:var(--text1)}
button:focus-visible{outline:2px solid var(--teal);outline-offset:-2px}
button span{font-size:12px;opacity:.65;font-variant-numeric:tabular-nums}
.dot{width:8px;height:8px;border-radius:50%;background:#e5392b;animation:sd 1.6s infinite}
@keyframes sd{0%,100%{opacity:1}50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){.ind.ready{transition:none}.dot{animation:none}}
</style>
