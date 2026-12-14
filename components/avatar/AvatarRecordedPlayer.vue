<template>
  <div class="arp" :class="{ 'arp-fs-fallback': fallbackFs }">
    <header v-if="!isFs" class="arp-head">
      <h2 class="arp-title">{{ lesson.title || t('avatar.card_title') }}</h2>
      <div class="arp-progress">
        <span>{{ t('avatar.slide_of') }} <strong>{{ index + 1 }}</strong> {{ t('avatar.of') }} {{ slides.length }}</span>
        <span class="arp-bars" aria-hidden="true"><i v-for="(_, i) in slides" :key="i" :class="{ on: i <= index }" @click="go(i)" /></span>
      </div>
    </header>

    <!-- Сцена: слайд презентации на весь кадр, аватар — маленьким окном слева снизу. -->
    <div ref="stageEl" class="arp-stage" :class="{ idle: isFs && started && playing && !showUi }" tabindex="0"
         @mousemove="poke" @touchstart.passive="poke" @keydown="onKey">
      <Transition name="arp-fade" mode="out-in">
        <div :key="index" class="arp-slide">
          <img v-if="slide.image" :src="slide.image" class="arp-img" :alt="slide.title" draggable="false" />
          <!-- Лекция без презентации (только текст): сцена нейтральная, только название слайда. -->
          <div v-else class="arp-text"><h3 class="arp-slide-title">{{ slide.title }}</h3></div>
        </div>
      </Transition>

      <!-- Один и тот же <video> на всю лекцию: смена src не сбрасывает разрешение на звук. -->
      <div class="arp-avatar" :class="{ loading: !videoReady }">
        <video ref="videoEl" playsinline preload="auto" @ended="onEnded" @play="playing = true" @pause="playing = false"
               @loadeddata="videoReady = true" @waiting="videoReady = false" @playing="videoReady = true" />
        <span class="arp-avatar-name">{{ lesson.avatar_name }}</span>
      </div>

      <button v-if="!started" class="arp-big" :aria-label="t('avatar.player.play')" @click="start">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        <span>{{ t('avatar.player.play') }}</span>
      </button>

      <div class="arp-bar" @click.stop>
        <button class="arp-btn" :disabled="index === 0" :aria-label="t('avatar.player.prev')" @click="go(index - 1)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zM9.5 12l8.5 6V6z"/></svg>
        </button>
        <button class="arp-btn arp-btn-main" :aria-label="playing ? t('avatar.pause') : t('avatar.continue')" @click="finished ? restart() : toggle()">
          <svg v-if="finished" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8"/><path d="M3 3v5h5"/></svg>
          <svg v-else-if="playing" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>
          <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        </button>
        <button class="arp-btn" :disabled="index >= slides.length - 1" :aria-label="t('avatar.player.next')" @click="go(index + 1)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>
        </button>
        <span class="arp-count">{{ index + 1 }} / {{ slides.length }}</span>
        <span class="arp-spacer" />
        <button class="arp-btn" :aria-label="isFs ? t('avatar.exit_fullscreen') : t('avatar.fullscreen')" :title="isFs ? t('avatar.exit_fullscreen') : t('avatar.fullscreen')" @click="toggleFullscreen">
          <svg v-if="!isFs" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3"/></svg>
          <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 01-2 2H3M21 8h-3a2 2 0 01-2-2V3M3 16h3a2 2 0 012 2v3M16 21v-3a2 2 0 012-2h3"/></svg>
        </button>
      </div>
      <div class="arp-track" aria-hidden="true"><i :style="{ transform: `scaleX(${(index + (finished ? 1 : 0)) / slides.length})` }" /></div>
    </div>

    <section v-if="!isFs && !previewMode" class="arp-ask-wrap">
      <form class="arp-ask" @submit.prevent="ask">
        <input v-model="question" class="input" maxlength="500" :placeholder="t('avatar.player.ask_hint')" :aria-label="t('avatar.player.ask_hint')" />
        <button class="btn btn-white" :disabled="!question.trim()">{{ t('avatar.send') }}</button>
      </form>
      <p v-if="sent" class="arp-note" role="status">{{ t('avatar.player.ask_sent') }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useAvatarLessonsSvc, type AvatarLesson } from '~/services/avatarLessons'

const props = defineProps<{ lesson: AvatarLesson; previewMode?: boolean }>()
const { t } = useI18n()
const svc = useAvatarLessonsSvc()

const stageEl = ref<HTMLElement | null>(null)
const videoEl = ref<HTMLVideoElement | null>(null)
const index = ref(0)
const started = ref(false)
const playing = ref(false)
const finished = ref(false)
const videoReady = ref(false)
const question = ref('')
const sent = ref(false)
const nativeFs = ref(false)
const fallbackFs = ref(false)
const showUi = ref(true)
const isFs = computed(() => nativeFs.value || fallbackFs.value)

const slides = computed(() => props.lesson.slides)
const videos = computed(() => props.lesson.videos)
const slide = computed(() => slides.value[index.value])

// ── Воспроизведение ─────────────────────────────────────────────────────────
const load = (i: number) => {
  const v = videoEl.value
  if (!v) return
  videoReady.value = false
  v.src = videos.value[i] || ''
  v.load()
}
const play = async () => {
  await nextTick()
  try { await videoEl.value?.play() } catch { playing.value = false }
}
const start = () => { started.value = true; finished.value = false; play() }
const toggle = () => {
  const v = videoEl.value
  if (!started.value) return start()
  if (!v) return
  v.paused ? play() : v.pause()
}
const go = (i: number) => {
  if (i < 0 || i >= slides.value.length) return
  index.value = i
  finished.value = false
}
const restart = () => { index.value = 0; if (videoEl.value) load(0); start() }
// Слайды переключаются сами, когда аватар договорил.
const onEnded = () => {
  if (index.value < slides.value.length - 1) { index.value += 1 }
  else { finished.value = true; playing.value = false }
}

watch(index, (i) => {
  load(i)
  if (started.value) play()
  preloadNext(i)
})

// Следующее видео и картинка подгружаются заранее — без паузы между слайдами.
const preloaded: HTMLVideoElement[] = []
const preloadNext = (i: number) => {
  const next = i + 1
  if (next >= slides.value.length) return
  const img = slides.value[next].image
  if (img) { const im = new Image(); im.src = img }
  const url = videos.value[next]
  if (url) {
    const v = document.createElement('video')
    v.preload = 'auto'; v.src = url
    preloaded.push(v)
    if (preloaded.length > 2) { const old = preloaded.shift()!; old.removeAttribute('src'); old.load() }
  }
}

// ── Полный экран ────────────────────────────────────────────────────────────
const toggleFullscreen = async () => {
  const el = stageEl.value
  if (!el) return
  if (isFs.value) {
    fallbackFs.value = false
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
    return
  }
  if (el.requestFullscreen) {
    try { await el.requestFullscreen(); return } catch { /* падаем на накладку */ }
  }
  fallbackFs.value = true // iPhone Safari: накладка на всё окно
}
const onFsChange = () => { nativeFs.value = document.fullscreenElement === stageEl.value }

// В полном экране панель управления прячется, пока не двигается мышь.
let uiTimer: ReturnType<typeof setTimeout> | undefined
const poke = () => {
  showUi.value = true
  clearTimeout(uiTimer)
  uiTimer = setTimeout(() => { showUi.value = false }, 2500)
}

const onKey = (e: KeyboardEvent) => {
  if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle() }
  else if (e.key === 'ArrowRight') go(index.value + 1)
  else if (e.key === 'ArrowLeft') go(index.value - 1)
  else if (e.key === 'f') toggleFullscreen()
  else if (e.key === 'Escape' && fallbackFs.value) fallbackFs.value = false
}

onMounted(() => {
  load(0)
  preloadNext(0)
  document.addEventListener('fullscreenchange', onFsChange)
})
onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFsChange)
  clearTimeout(uiTimer)
  videoEl.value?.pause()
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
})

const ask = async () => {
  const text = question.value.trim()
  if (!text) return
  try {
    await svc.addQuestion(props.lesson.id, { slide_index: index.value, source: 'text', text })
    question.value = ''
    sent.value = true
    setTimeout(() => { sent.value = false }, 4000)
  } catch { /* вопрос не ушёл — поле не очищаем, можно повторить */ }
}
</script>

<style scoped>
.arp { height: 100%; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; padding: 22px 24px 28px; background: var(--surface); }
.arp-title { font-size: 22px; font-weight: 770; letter-spacing: -.03em; line-height: 1.18; color: var(--text1); }
.arp-progress { display: flex; align-items: center; gap: 12px; margin-top: 8px; font-size: 12px; font-weight: 600; color: var(--text4); }
.arp-progress strong { color: var(--text1); }
.arp-bars { display: flex; gap: 4px; }
.arp-bars i { width: 22px; height: 4px; border-radius: 4px; background: var(--surface3); transition: background .3s ease; cursor: pointer; }
.arp-bars i.on { background: var(--teal); }

/* Сцена всегда 16:9, как слайд презентации. */
.arp-stage { position: relative; width: 100%; aspect-ratio: 16 / 9; max-height: calc(100dvh - 190px); margin-inline: auto; border-radius: var(--r-xl); overflow: hidden; background: #0e1417; outline: none; box-shadow: var(--sh-md, 0 10px 30px rgba(0,0,0,.12)); }
.arp-stage:fullscreen { max-height: none; border-radius: 0; box-shadow: none; aspect-ratio: auto; }
.arp-fs-fallback .arp-stage { position: fixed; inset: 0; z-index: 3000; width: 100vw; height: 100dvh; max-height: none; aspect-ratio: auto; border-radius: 0; }
.arp-stage.idle { cursor: none; }

.arp-slide { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: #fff; }
.arp-img { width: 100%; height: 100%; object-fit: contain; display: block; user-select: none; }
.arp-text { width: 100%; height: 100%; padding: 6% 8%; display: flex; align-items: center; justify-content: center; text-align: center; background: var(--surface); }
.arp-slide-title { font-size: clamp(22px, 3.2vw, 46px); font-weight: 770; letter-spacing: -.03em; line-height: 1.15; color: var(--text1); }

/* Аватар — небольшое окно справа снизу. */
.arp-avatar { position: absolute; right: 2.2%; bottom: 11%; width: 21%; min-width: 120px; aspect-ratio: 4 / 3; border-radius: 16px; overflow: hidden; background: #0e1417; border: 2px solid rgba(255,255,255,.92); box-shadow: 0 8px 28px rgba(0,0,0,.35); z-index: 2; }
.arp-avatar video { width: 100%; height: 100%; object-fit: cover; display: block; }
.arp-avatar.loading video { opacity: .55; }
.arp-avatar-name { position: absolute; right: 8px; bottom: 6px; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; color: #fff; background: rgba(10,14,16,.55); backdrop-filter: blur(6px); }

.arp-big { position: absolute; inset: 0; margin: auto; width: 150px; height: 150px; border-radius: 50%; border: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; font-size: 13px; font-weight: 700; color: #fff; cursor: pointer; z-index: 4; background: linear-gradient(135deg, var(--teal), var(--teal-d)); box-shadow: var(--teal-glow), 0 12px 40px rgba(0,0,0,.35); transition: transform .15s; }
.arp-big:hover { transform: scale(1.04); }

/* Панель управления поверх сцены. */
.arp-bar { position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; display: flex; align-items: center; gap: 6px; padding: 26px 14px 10px; color: #fff; background: linear-gradient(180deg, transparent, rgba(8,12,14,.72)); transition: opacity .25s; }
.arp-stage.idle .arp-bar { opacity: 0; pointer-events: none; }
.arp-btn { width: 36px; height: 36px; border: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: #fff; background: rgba(255,255,255,.14); cursor: pointer; transition: background .15s, transform .1s; }
.arp-btn:hover:not(:disabled) { background: rgba(255,255,255,.28); }
.arp-btn:active:not(:disabled) { transform: scale(.92); }
.arp-btn:disabled { opacity: .35; cursor: default; }
.arp-btn-main { width: 42px; height: 42px; background: var(--teal); }
.arp-btn-main:hover:not(:disabled) { background: var(--teal-h, var(--teal)); }
.arp-count { margin-left: 8px; font-size: 12.5px; font-weight: 650; font-variant-numeric: tabular-nums; opacity: .9; }
.arp-spacer { flex: 1; }
.arp-track { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: rgba(255,255,255,.18); z-index: 4; }
.arp-track i { display: block; height: 100%; background: var(--teal); transform-origin: left; transition: transform .4s ease; }

.arp-fade-enter-active, .arp-fade-leave-active { transition: opacity .25s ease; }
.arp-fade-enter-from, .arp-fade-leave-to { opacity: 0; }

.arp-ask-wrap { display: flex; flex-direction: column; gap: 10px; }
.arp-ask { display: flex; gap: 10px; }
.arp-ask .input { flex: 1; min-width: 0; }
.arp-note { font-size: 13px; color: var(--text3); padding: 10px 12px; border-radius: var(--r-md); background: var(--surface2); }

@media (max-width: 768px) {
  .arp { padding: 14px 14px 24px; }
  .arp-avatar { width: 30%; bottom: 14%; }
  .arp-big { width: 110px; height: 110px; }
}
@media (prefers-reduced-motion: reduce) { .arp-fade-enter-active, .arp-fade-leave-active, .arp-track i { transition: none; } }
</style>
