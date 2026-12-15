<template>
  <NuxtLink :to="to" class="tn">
    <div class="top">
      <span class="tag">{{ tag || t('task.next_up') }}</span>
      <span v-if="since ? !!hot : soon" class="hot">{{ hot || t('task.g_today') }}</span>
    </div>
    <h3>{{ title }}</h3>
    <p class="sub">{{ className }}</p>
    <div class="bottom">
      <div class="clock-wrap">
        <span class="clock-label">{{ clockLabel || t('task.time_left') }}</span>
        <span class="clock">{{ clock }}</span>
      </div>
      <span class="cta">{{ cta || t('task.open') }}</span>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from '~/composables/useI18n'

const props = defineProps<{ to: string; title: string; className: string; deadline?: Date; since?: Date; tag?: string; clockLabel?: string; cta?: string; hot?: string }>()
const { t } = useI18n()

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => { if (timer) clearInterval(timer) })

const pad = (n: number) => String(n).padStart(2, '0')
const left = computed(() => {
  // «Осталось» до срока или «ждёт уже» с момента сдачи — считаем в секундах в обе стороны.
  const ref = props.since ? now.value - props.since.getTime() : (props.deadline as Date).getTime() - now.value
  return Math.max(0, Math.floor(ref / 1000))
})
const soon = computed(() => left.value < 86400)
const clock = computed(() => {
  const sec = left.value
  const d = Math.floor(sec / 86400)
  if (d >= 1) return `${d} ${t('task.d')} ${pad(Math.floor(sec % 86400 / 3600))} ${t('task.h')}`
  return `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec % 3600 / 60))}:${pad(sec % 60)}`
})
</script>

<style scoped>
.tn{display:flex;flex-direction:column;gap:6px;padding:24px 28px 22px;border-radius:var(--r-2xl);text-decoration:none;color:var(--text1);background:var(--surface);border:1px solid var(--border);box-shadow:var(--fd-shadow),inset 0 1px 0 rgba(255,255,255,.65);transition:transform .25s var(--fd-ease),box-shadow .25s}
.tn:hover{transform:translateY(-2px);box-shadow:var(--fd-shadow-hover)}
.tn:active{transform:scale(.995)}
.tn:focus-visible{outline:3px solid var(--teal);outline-offset:2px}
.top{display:flex;align-items:center;gap:10px}
.tag{font-size:13px;font-weight:700;color:var(--teal-d)}
.hot{padding:2px 10px;border-radius:99px;background:var(--glass2);color:var(--text2);font-size:12px;font-weight:700}
h3{margin:10px 0 0;font-size:24px;font-weight:800;letter-spacing:-.02em;line-height:1.15;overflow-wrap:anywhere}
.sub{margin:0;font-size:14px;color:var(--text3)}
.bottom{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-top:20px;flex-wrap:wrap}
.clock-wrap{display:grid;gap:2px}
.clock-label{font-size:12px;color:var(--text4)}
.clock{font-size:clamp(34px,4.4vw,50px);font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums;line-height:1;color:var(--teal-d)}
.cta{padding:12px 24px;border-radius:99px;background:var(--teal);color:#fff;font-weight:700;font-size:14px}
@media (max-width:640px){.tn{padding:20px}}
</style>
