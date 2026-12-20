<template>
  <section class="cas" :aria-label="lesson.title">
    <header class="cas-head">
      <div class="cas-name"><span class="cas-live"><i />{{ t('conf.lecture_live') }}</span><h2>{{ lesson.title || t('avatar.card_title') }}</h2></div>
      <div class="cas-head-right"><div class="cas-count">{{ index + 1 }} / {{ lesson.slides.length }}</div></div>
    </header>
    <div class="cas-stage">
      <div class="cas-slide">
        <img v-if="slide?.image" :src="slide.image" :alt="slide.title" />
        <h3 v-else>{{ slide?.title }}</h3>
      </div>
      <video ref="videoEl" class="cas-video" playsinline preload="auto" @ended="onEnded" />
      <div class="cas-overlay"><span>{{ lesson.avatar_name }}</span></div>
      <div v-if="countdownSeconds > 0" class="cas-countdown"><strong>{{ countdownText }}</strong><span>{{ t('conf.lecture_starting') }}</span></div>
    </div>
    <p class="cas-caption">{{ slide?.title }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import type { AvatarLesson, LectureSyncState } from '~/services/avatarLessons'

const props = defineProps<{ lesson: AvatarLesson; controller: boolean; autoStartAt: number | null; incoming: LectureSyncState | null }>()
const emit = defineEmits<{ change: [state: LectureSyncState]; progress: [index: number] }>()
const { t } = useI18n()
const videoEl = ref<HTMLVideoElement | null>(null)
const index = ref(0)
const playing = ref(false)
const seq = ref(0)
const wallClock = ref(Date.now())
const autoStarted = ref(false)
const finished = ref(false)
const slide = computed(() => props.lesson.slides[index.value])
const videos = computed(() => props.lesson.videos)
const countdownSeconds = computed(() => props.autoStartAt ? Math.max(0, Math.ceil((props.autoStartAt - wallClock.value) / 1000)) : 0)
const countdownText = computed(() => `${Math.floor(countdownSeconds.value / 60)}:${String(countdownSeconds.value % 60).padStart(2, '0')}`)
let clock: ReturnType<typeof setInterval> | null = null
let lastPublishAt = 0

const publish = () => {
  if (!props.controller) return
  seq.value++
  lastPublishAt = Date.now()
  emit('change', { index: index.value, time: videoEl.value?.currentTime ?? 0, playing: playing.value, sentAt: lastPublishAt, seq: seq.value, ended: finished.value })
}
const loadSlide = async (i: number, time = 0, resume = playing.value, ended = false) => {
  const el = videoEl.value
  if (!el) return
  index.value = Math.min(Math.max(i, 0), props.lesson.slides.length - 1)
  finished.value = ended
  emit('progress', index.value)
  el.src = videos.value[index.value] || ''
  el.load()
  if (time > 0 && el.readyState < HTMLMediaElement.HAVE_METADATA) {
    await new Promise<void>(resolve => {
      const finish = () => { clearTimeout(timeout); el.removeEventListener('loadedmetadata', finish); el.removeEventListener('error', finish); resolve() }
      const timeout = setTimeout(finish, 5000)
      el.addEventListener('loadedmetadata', finish, { once: true })
      el.addEventListener('error', finish, { once: true })
    })
  }
  if (time > 0 && Number.isFinite(el.duration)) {
    try { el.currentTime = Math.min(time, Math.max(0, el.duration)) } catch { /* metadata can still be unavailable after the timeout */ }
  }
  if (resume) {
    el.muted = false
    try { await el.play(); playing.value = !el.paused }
    catch { el.muted = true; await el.play().catch(() => {}); playing.value = !el.paused }
  }
  else el.pause()
}
const onEnded = async () => {
  if (!props.controller) return
  if (index.value < props.lesson.slides.length - 1) {
    playing.value = true
    await loadSlide(index.value + 1, 0, true)
    publish()
  }
    else { playing.value = false; finished.value = true; publish() }
}
const startScheduledPlayback = async () => {
  const el = videoEl.value
  if (!el || !props.controller || !props.autoStartAt || autoStarted.value) return
  if (Date.now() < props.autoStartAt) return
  autoStarted.value = true
  el.muted = false
  try { await el.play(); playing.value = !el.paused }
  catch { el.muted = true; await el.play().catch(() => {}); playing.value = !el.paused }
  publish()
}

watch(() => props.incoming, async (state) => {
  if (!state) return
  // The current controller can still receive the last state from the previous
  // controller (for example when the teacher joins a student-led lecture).
  if (state.seq === seq.value) return
  seq.value = state.seq
  finished.value = !!state.ended
  const elapsed = state.playing ? Math.max(0, Date.now() - state.sentAt) / 1000 : 0
  const target = state.time + elapsed
  if (state.index !== index.value || !videoEl.value?.src) {
    playing.value = state.playing && !state.ended
    await loadSlide(state.index, target, playing.value, !!state.ended)
  } else {
    const el = videoEl.value!
    if (Math.abs(el.currentTime - target) > 1.5) el.currentTime = target
    if (state.playing && el.paused) {
      el.muted = false
      try { await el.play() }
      catch { el.muted = true; await el.play().catch(() => {}) }
    }
    if ((!state.playing || state.ended) && !el.paused) el.pause()
    playing.value = state.playing && !state.ended && !el.paused
  }
}, { deep: true, immediate: true })

onMounted(() => {
  const state = props.incoming
  if (state) {
    seq.value = state.seq
    autoStarted.value = state.playing || !!state.ended
    const time = state.time + (state.playing ? Math.max(0, Date.now() - state.sentAt) / 1000 : 0)
    playing.value = state.playing && !state.ended
    void loadSlide(state.index, time, playing.value, !!state.ended)
  } else void loadSlide(0)
  watch(() => props.controller, value => { if (value && props.incoming) autoStarted.value = true })
  clock = setInterval(() => {
    wallClock.value = Date.now()
    void startScheduledPlayback()
    if (props.controller && autoStarted.value && Date.now() - lastPublishAt >= 2500) publish()
  }, 1000)
})
onBeforeUnmount(() => { if (clock) clearInterval(clock); videoEl.value?.pause() })
</script>

<style scoped>
.cas{height:100%;min-height:0;display:flex;flex-direction:column;gap:10px;width:100%;color:#f3f5f6}
.cas-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex:none;padding:0 4px}
.cas-name{min-width:0}.cas-name h2{font-size:16px;line-height:1.2;margin:6px 0 0;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cas-live{display:inline-flex;align-items:center;gap:7px;color:#ffb7ad;font-size:12px;font-weight:650}.cas-live i{width:7px;height:7px;border-radius:50%;background:#f15b4a;box-shadow:0 0 0 4px #f15b4a24}
.cas-count{font-size:12px;color:#b7bec2;font-variant-numeric:tabular-nums}
.cas-head-right{display:flex;align-items:center;gap:12px}
.cas-stage{position:relative;flex:1;min-height:0;border-radius:14px;overflow:hidden;background:#101719;display:grid;place-items:center}
.cas-slide{position:absolute;inset:0;display:grid;place-items:center;background:#fff}.cas-slide img{width:100%;height:100%;object-fit:contain}.cas-slide h3{color:#1c2c30;text-align:center;padding:36px;font-size:clamp(22px,3vw,42px);line-height:1.15}
.cas-video{position:absolute;right:2%;bottom:13%;width:21%;min-width:130px;aspect-ratio:4/3;object-fit:cover;border:2px solid #fff;border-radius:12px;box-shadow:0 8px 26px #0007;background:#0d1214}
.cas-overlay{position:absolute;right:2%;bottom:13%;width:21%;min-width:130px;aspect-ratio:4/3;pointer-events:none}.cas-overlay span{position:absolute;right:7px;bottom:6px;background:#101719b8;color:#fff;border-radius:99px;padding:3px 8px;font-size:10px;font-weight:650}
.cas-countdown{position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;background:#10171948;color:#fff;text-align:center;pointer-events:none}.cas-countdown strong{font-size:clamp(30px,6vw,58px);font-variant-numeric:tabular-nums;letter-spacing:-.04em;text-shadow:0 2px 16px #0009}.cas-countdown span{font-size:13px;text-shadow:0 1px 8px #000}
.cas-caption{flex:none;margin:0;padding:0 4px;color:#c0c8ca;font-size:13px;line-height:1.3;min-height:17px}
@media(max-width:600px){.cas-video,.cas-overlay{min-width:96px;width:30%;bottom:16%}.cas-name h2{font-size:14px}}
</style>
