<template>
  <transition-group name="cb" tag="div" class="cb-wrap" v-if="items.length && !onRoomPage">
    <div v-for="c in items" :key="c.id" class="cb-card" role="status">
      <div class="cb-dot"></div>
      <div class="cb-text">
        <b>{{ t('conf.live_now') }}</b>
        <span>{{ c.title }} · {{ c.class_name }}</span>
      </div>
      <NuxtLink :to="`/conferences/${c.id}`" class="cb-join" @click="alerts.dismiss(c.id)">{{ t('conf.join') }}</NuxtLink>
      <button class="cb-x" :aria-label="'×'" @click="alerts.dismiss(c.id)">×</button>
    </div>
  </transition-group>
</template>

<script setup lang="ts">
import { computed, watch, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '~/stores/auth.store'
import { useI18n } from '~/composables/useI18n'
import { useToast } from '~/composables/useToast'
import { useConferenceAlerts } from '~/composables/useConferenceAlerts'

const auth = useAuthStore()
const route = useRoute()
const { t } = useI18n()
const toast = useToast()
const alerts = useConferenceAlerts()

const onRoomPage = computed(() => route.path.endsWith('/room'))
// Ведущим баннер не нужен: они сами запускают конференции.
const items = computed(() => (auth.user?.role === 'student' ? alerts.visible() : []))

const seen = new Set<number>()
let firstLoad = true
// Тост — один раз на конференцию; то, что уже шло при открытии сайта, тоже сообщаем баннером, но без тоста.
watch(() => alerts.live.value.map(c => c.id).join(','), () => {
  if (auth.user?.role !== 'student') return
  for (const c of alerts.live.value) {
    if (!seen.has(c.id)) {
      seen.add(c.id)
      if (!firstLoad) toast.info(`${t('conf.live_now')}: ${c.title}`)
    }
  }
  firstLoad = false
})

onMounted(() => { if (auth.token) alerts.start() })
onUnmounted(() => alerts.stop())
watch(() => auth.token, (tk) => { tk ? alerts.start() : alerts.stop() })
</script>

<style scoped>
.cb-wrap{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:900;display:grid;gap:8px;width:min(440px,calc(100vw - 24px))}
.cb-card{display:flex;align-items:center;gap:12px;padding:12px 14px;background:var(--surface);border:1px solid var(--border2);border-radius:var(--r-lg);box-shadow:var(--sh-lg)}
.cb-dot{width:10px;height:10px;border-radius:50%;background:var(--red);flex-shrink:0;animation:cbp 1.4s infinite}
.cb-text{flex:1;min-width:0;display:grid;gap:2px;font-size:13px;color:var(--text3)}
.cb-text b{color:var(--text1);font-size:14px}
.cb-text span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cb-join{padding:7px 14px;border-radius:99px;background:var(--teal);color:#fff;font-weight:600;font-size:13px;text-decoration:none}
.cb-x{background:none;border:0;color:var(--text4);font-size:20px;cursor:pointer;line-height:1}
.cb-enter-active,.cb-leave-active{transition:all .25s}
.cb-enter-from,.cb-leave-to{opacity:0;transform:translateY(-10px)}
@keyframes cbp{0%,100%{opacity:1}50%{opacity:.35}}
</style>
