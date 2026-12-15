<template>
  <NuxtLink :to="`/conferences/${item.id}`" :class="['lc', kind]">
    <span class="glow g1"></span><span class="glow g2"></span>

    <div class="lc-top">
      <span class="tag"><i v-if="kind === 'live'"></i>{{ kind === 'live' ? t('conf.status.live') : t('conf.next_up') }}</span>
      <span class="mode">{{ t('conf.mode.' + item.mode) }}</span>
    </div>

    <h3>{{ item.title }}</h3>
    <p class="sub">{{ item.class_id ? item.class_name : t('conf.staff_meeting') }}</p>

    <div class="lc-bottom">
      <div class="who">
        <ConferenceAvatars :people="item.attendees || []" :total="item.participants" :size="30" />
        <span v-if="item.participants" class="cnt">{{ item.participants }}</span>
      </div>
      <div class="clock-wrap">
        <span class="clock-label">{{ kind === 'live' ? t('conf.elapsed') : t('conf.starts_in') }}</span>
        <span class="clock">{{ clock }}</span>
      </div>
      <span class="cta">{{ kind === 'live' ? t('conf.join') : t('conf.open') }}</span>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { parseServerDate, type ConferenceListItem } from '~/services/conferences'

const props = defineProps<{ item: ConferenceListItem; kind: 'live' | 'next' }>()
const { t } = useI18n()

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => { if (timer) clearInterval(timer) })

const pad = (n: number) => String(n).padStart(2, '0')
const hms = (sec: number) => `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec % 3600 / 60))}:${pad(sec % 60)}`

const clock = computed(() => {
  if (props.kind === 'live') {
    const from = parseServerDate(props.item.started_at)?.getTime() ?? now.value
    return hms(Math.max(0, Math.floor((now.value - from) / 1000)))
  }
  const at = parseServerDate(props.item.scheduled_at)?.getTime() ?? now.value
  const sec = Math.max(0, Math.floor((at - now.value) / 1000))
  const days = Math.floor(sec / 86400)
  return days >= 1 ? `${days} ${t('conf.days')} ${pad(Math.floor(sec % 86400 / 3600))} ${t('conf.unit_h')}` : hms(sec)
})
</script>

<style scoped>
.lc{position:relative;display:flex;flex-direction:column;gap:6px;padding:22px 24px 20px;border-radius:var(--r-2xl);overflow:hidden;text-decoration:none;transition:transform .25s var(--fd-ease),box-shadow .25s}
.lc:hover{transform:translateY(-3px)}
.lc:active{transform:scale(.99)}
.lc:focus-visible{outline:3px solid var(--teal);outline-offset:2px}
.lc.live{background:linear-gradient(135deg,#0b5463 0%,#063F4A 55%,#04303a 100%);color:#fff;box-shadow:0 22px 44px -22px rgba(6,63,74,.8)}
.lc.next{background:var(--surface);border:1px solid var(--border);color:var(--text1);box-shadow:var(--sh-sm)}
.glow{position:absolute;border-radius:50%;pointer-events:none}
.live .g1{width:260px;height:260px;right:-70px;top:-110px;background:radial-gradient(circle,rgba(69,210,230,.34),transparent 68%)}
.live .g2{width:180px;height:180px;left:-60px;bottom:-90px;background:radial-gradient(circle,rgba(255,255,255,.09),transparent 70%)}
.next .g1{width:220px;height:220px;right:-70px;top:-100px;background:radial-gradient(circle,rgba(var(--teal-rgb),.16),transparent 68%)}
.g2{display:none}
.live .g2{display:block}
.lc-top{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px}
.tag{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:700}
.live .tag{color:#9bf0ff}
.next .tag{color:var(--teal-d)}
.tag i{width:8px;height:8px;border-radius:50%;background:#ff6b5e;box-shadow:0 0 0 0 rgba(255,107,94,.6);animation:lcp 1.6s infinite}
.mode{font-size:12px;padding:3px 10px;border-radius:99px}
.live .mode{background:rgba(255,255,255,.12);color:rgba(255,255,255,.85)}
.next .mode{background:var(--glass2);color:var(--text3)}
h3{position:relative;margin:10px 0 0;font-size:24px;font-weight:800;letter-spacing:-.02em;line-height:1.15;overflow-wrap:anywhere}
.sub{position:relative;margin:0;font-size:14px;opacity:.7}
.lc-bottom{position:relative;display:flex;align-items:flex-end;gap:16px;margin-top:20px;flex-wrap:wrap}
.who{display:flex;align-items:center;gap:8px;margin-right:auto;min-height:30px}
.live .who :deep(.a){border-color:#0a4856}
.cnt{font-size:13px;opacity:.75}
.clock-wrap{display:grid;gap:1px;justify-items:end}
.clock-label{font-size:11px;opacity:.65}
.clock{font-size:30px;font-weight:700;letter-spacing:-.03em;font-variant-numeric:tabular-nums;line-height:1}
.cta{padding:11px 22px;border-radius:99px;font-weight:700;font-size:14px;white-space:nowrap}
.live .cta{background:#fff;color:#063F4A}
.next .cta{background:var(--teal);color:#fff}
@keyframes lcp{0%{box-shadow:0 0 0 0 rgba(255,107,94,.55)}70%{box-shadow:0 0 0 8px rgba(255,107,94,0)}100%{box-shadow:0 0 0 0 rgba(255,107,94,0)}}
@media (prefers-reduced-motion:reduce){.tag i{animation:none}.lc{transition:none}}
</style>
