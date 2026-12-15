<template>
  <div class="ring" role="img" :aria-label="`${done} / ${total}`">
    <svg :width="size" :height="size" viewBox="0 0 100 100">
      <defs>
        <linearGradient id="tr-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#45d2e6"/><stop offset="1" stop-color="#0a93a8"/></linearGradient>
      </defs>
      <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(var(--teal-rgb),.16)" stroke-width="9"/>
      <circle cx="50" cy="50" r="42" fill="none" stroke="url(#tr-g)" stroke-width="9" stroke-linecap="round"
              :stroke-dasharray="C" :stroke-dashoffset="C * (1 - pct)" transform="rotate(-90 50 50)" class="arc"/>
    </svg>
    <div class="mid"><b>{{ done }}</b><span>{{ t('task.of') }} {{ total }}</span></div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import { useI18n } from '~/composables/useI18n'
const props = withDefaults(defineProps<{ done: number; total: number; size?: number }>(), { size: 112 })
const { t } = useI18n()
const C = 2 * Math.PI * 42
const target = computed(() => (props.total ? Math.min(1, props.done / props.total) : 0))
// Стартуем с нуля и доезжаем до значения — кольцо «заполняется» при открытии страницы.
const pct = ref(0)
onMounted(() => requestAnimationFrame(() => { pct.value = target.value }))
watch(target, v => { pct.value = v })
</script>

<style scoped>
.ring{position:relative;display:inline-flex;align-items:center;justify-content:center}
.arc{transition:stroke-dashoffset 1s cubic-bezier(.22,1,.36,1) .25s}
.mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05}
.mid b{font-size:28px;font-weight:800;letter-spacing:-.03em;color:var(--text1);font-variant-numeric:tabular-nums}
.mid span{font-size:12px;color:var(--text3);margin-top:3px}
@media (prefers-reduced-motion:reduce){.arc{transition:none}}
</style>
