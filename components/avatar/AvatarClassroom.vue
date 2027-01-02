<template>
  <div ref="rootEl" class="acr" :class="{ 'acr-fs': fullscreen }">
    <header class="acr-head">
      <div class="acr-head-text">
        <h2 class="acr-title">{{ lesson.title || t('avatar.card_title') }}</h2>
        <div class="acr-progress" :aria-label="`${t('avatar.slide_of')} ${view.slideIndex + 1} ${t('avatar.of')} ${slides.length}`">
          <span class="acr-progress-label">{{ t('avatar.slide_of') }} <strong>{{ view.slideIndex + 1 }}</strong> {{ t('avatar.of') }} {{ slides.length }}</span>
          <span class="acr-bars" aria-hidden="true">
            <i v-for="(_, i) in slides" :key="i" :class="{ on: i <= view.slideIndex }" />
          </span>
        </div>
      </div>
      <div class="acr-head-actions">
        <div class="acr-pill" :data-status="view.status" role="status"><span class="acr-dot" />{{ statusLabel }}</div>
        <button type="button" class="acr-fs-btn" :aria-pressed="fullscreen" :title="fsLabel" :aria-label="fsLabel" @click="toggleFullscreen">
          <svg v-if="!fullscreen" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3"/></svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 01-2 2H3M21 8h-3a2 2 0 01-2-2V3M3 16h3a2 2 0 012 2v3M16 21v-3a2 2 0 012-2h3"/></svg>
        </button>
      </div>
    </header>

    <div class="acr-grid">
      <!-- Аватар -->
      <aside class="acr-avatar" :aria-label="t('avatar.teacher_label')">
        <div class="acr-media" @dblclick="toggleFullscreen">
          <video ref="videoEl" autoplay playsinline muted @playing="videoReady = true" />
          <audio ref="audioEl" autoplay />
          <div v-if="!active || !videoReady" class="acr-placeholder">
            <div class="acr-initial" aria-hidden="true">{{ initial }}</div>
            <p>{{ view.status === 'connecting' ? t('avatar.connecting_video') : t('avatar.video_placeholder') }}</p>
          </div>
          <p v-if="view.caption && active" class="acr-caption" aria-live="off">{{ view.caption }}</p>
        </div>
        <div class="acr-avatar-info">
          <div class="acr-name-row">
            <strong class="acr-name">{{ lesson.avatar_name }}</strong>
            <span class="acr-role">{{ t('avatar.teacher_label') }}</span>
          </div>
          <div v-if="active && !textOnly" class="acr-mic" :data-mic="view.mic" role="status">
            <span class="acr-dot" />{{ micLabel }}
          </div>
          <AvatarMicCheck v-else-if="!active" ref="micCheck" :device-id="deviceId" @select="selectDevice" />
          <p v-if="view.status === 'listening'" class="acr-hint">{{ t('avatar.listening_hint') }}</p>
        </div>
      </aside>

      <!-- Слайд -->
      <section class="acr-slide" aria-labelledby="acr-slide-title">
        <Transition name="acr-slide" mode="out-in">
          <div :key="view.slideIndex" class="acr-slide-body">
            <div class="acr-slide-num">{{ String(view.slideIndex + 1).padStart(2, '0') }}</div>
            <h3 id="acr-slide-title" class="acr-slide-title">{{ slide.title }}</h3>
            <ul v-if="slide.points.length" class="acr-points">
              <li v-for="(p, i) in slide.points" :key="i">{{ p }}</li>
            </ul>
          </div>
        </Transition>
      </section>
    </div>

    <!-- Управление -->
    <section class="acr-controls" :aria-label="t('avatar.card_title')">
      <div class="acr-buttons">
        <template v-if="!active">
          <button class="btn btn-teal btn-lg" @click="begin">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
            {{ view.status === 'completed' || view.status === 'error' ? t('avatar.restart') : t('avatar.start') }}
          </button>
          <button class="btn btn-white" @click="beginTextOnly">{{ t('avatar.start_text_only') }}</button>
        </template>
        <template v-else>
          <button v-if="!textOnly && view.status === 'listening'" class="btn btn-teal" @click="controller?.finishVoice()">{{ t('avatar.finish_question') }}</button>
          <button v-else-if="!textOnly" class="btn btn-teal" :disabled="view.status !== 'lecturing'" @click="controller?.askVoice()">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v4"/></svg>
            {{ t('avatar.ask_voice') }}
          </button>
          <button v-if="view.status === 'paused'" class="btn btn-white" :disabled="!view.canContinue" @click="controller?.continue()">{{ t('avatar.continue') }}</button>
          <template v-else>
            <button class="btn btn-white" :disabled="!['lecturing', 'thinking', 'answering'].includes(view.status)" @click="controller?.pause()">{{ t('avatar.pause') }}</button>
            <button v-if="view.canContinue" class="btn btn-white" @click="controller?.continue()">{{ t('avatar.continue') }}</button>
          </template>
          <button class="btn btn-danger" @click="controller?.stop()">{{ t('avatar.end') }}</button>
        </template>
      </div>

      <form class="acr-ask" @submit.prevent="askText">
        <input v-model="question" class="input" :aria-label="t('avatar.question_text')" :placeholder="t('avatar.question_text')"
               maxlength="500" :disabled="!view.canAskText" />
        <button class="btn btn-white" :disabled="!view.canAskText || !question.trim()">{{ t('avatar.send') }}</button>
      </form>

      <p v-if="view.note" class="acr-note" :data-error="view.status === 'error'" :role="view.status === 'error' ? 'alert' : 'status'">{{ view.note }}</p>
      <p v-if="journalError" class="acr-note" data-error="true" role="alert">{{ t('avatar.save_question_failed') }}</p>
      <p v-if="!previewMode" class="acr-foot">{{ t('avatar.questions_hint') }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useAvatarLessonsSvc, type AvatarLesson } from '~/services/avatarLessons'
import { INITIAL_VIEW, LessonController, type LessonView } from '~/utils/avatar/controller'
import { BrowserLessonConnection } from '~/utils/avatar/transport'
import type { QuestionRecord } from '~/utils/avatar/types'

const props = defineProps<{
  lesson: AvatarLesson
  /** Преподаватель пробует занятие: его вопросы не попадают в журнал студентов. */
  previewMode?: boolean
}>()

const { t } = useI18n()
const svc = useAvatarLessonsSvc()

const view = ref<LessonView>({ ...INITIAL_VIEW })
const question = ref('')
const videoReady = ref(false)
const journalError = ref(false)
const deviceId = ref('')
const textOnly = ref(false)
const videoEl = ref<HTMLVideoElement | null>(null)
const audioEl = ref<HTMLAudioElement | null>(null)
const micCheck = ref<{ stop: () => void } | null>(null)
const rootEl = ref<HTMLElement | null>(null)
const fullscreen = ref(false)
let controller: LessonController | null = null
let micDevice = ''

const slides = computed(() => props.lesson.slides)
const slide = computed(() => slides.value[Math.min(view.value.slideIndex, slides.value.length - 1)])
const active = computed(() => !['idle', 'completed', 'error'].includes(view.value.status))
const statusLabel = computed(() => t(`avatar.status.${view.value.status}`))
const micLabel = computed(() => t(`avatar.mic.${view.value.mic}`))
const initial = computed(() => (props.lesson.avatar_name || 'A').trim().charAt(0).toUpperCase())

const fsLabel = computed(() => t(fullscreen.value ? 'avatar.exit_fullscreen' : 'avatar.fullscreen'))

// Нативный полный экран, а если браузер его не умеет (iPhone Safari) — накладка на всё окно.
const toggleFullscreen = async () => {
  const el = rootEl.value
  if (!el) return
  if (fullscreen.value) {
    fullscreen.value = false
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
    return
  }
  fullscreen.value = true
  if (el.requestFullscreen) await el.requestFullscreen().catch(() => {})
}
const onFullscreenChange = () => {
  if (!document.fullscreenElement) fullscreen.value = false
}
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && fullscreen.value) toggleFullscreen()
}

const selectDevice = (id: string) => { micDevice = id; deviceId.value = id }

const saveQuestion = (record: QuestionRecord) => {
  if (props.previewMode) return
  svc.addQuestion(props.lesson.id, { slide_index: record.slideIndex, source: record.source, text: record.text })
    .then(() => { journalError.value = false })
    .catch(() => { journalError.value = true })
}

const begin = () => {
  textOnly.value = false
  micCheck.value?.stop()
  controller?.start()
}

const beginTextOnly = () => {
  textOnly.value = true
  micCheck.value?.stop()
  controller?.start()
}

const askText = () => {
  if (!question.value.trim()) return
  if (controller?.askText(question.value)) question.value = ''
}

onMounted(() => {
  controller = new LessonController(
    (events) => {
      videoReady.value = false
      return new BrowserLessonConnection(
        videoEl.value!, audioEl.value!, events, micDevice, svc.tokens(props.lesson.id), !textOnly.value,
      )
    },
    (v) => { view.value = v },
    { title: props.lesson.title, slides: props.lesson.slides },
    undefined,
    saveQuestion,
  )
  window.addEventListener('pagehide', stopLesson)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  window.addEventListener('keydown', onKey)
})

const stopLesson = () => controller?.stop()

onBeforeUnmount(() => {
  window.removeEventListener('pagehide', stopLesson)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  window.removeEventListener('keydown', onKey)
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  controller?.stop()
  controller = null
})
</script>

<style scoped>
.acr { height: 100%; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; padding: 22px 24px 28px; container-type: inline-size; background: var(--surface); }

.acr-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.acr-title { font-size: 22px; font-weight: 770; letter-spacing: -.03em; line-height: 1.18; color: var(--text1); }
.acr-progress { display: flex; align-items: center; gap: 12px; margin-top: 8px; font-size: 12px; font-weight: 600; color: var(--text4); }
.acr-progress strong { color: var(--text1); }
.acr-bars { display: flex; gap: 4px; }
.acr-bars i { width: 22px; height: 4px; border-radius: 4px; background: var(--surface3); transition: background .3s ease; }
.acr-bars i.on { background: var(--teal); }

.acr-head-actions { flex-shrink: 0; display: flex; align-items: center; gap: 10px; }
.acr-fs-btn { width: 34px; height: 34px; display: inline-flex; align-items: center; justify-content: center; border-radius: 10px; border: 1px solid var(--border); background: var(--surface2); color: var(--text2); cursor: pointer; transition: background .15s, transform .1s; }
.acr-fs-btn:hover { background: var(--surface3); color: var(--text1); }
.acr-fs-btn:active { transform: scale(.94); }
.acr-fs-btn:focus-visible { outline: 2px solid var(--teal); outline-offset: 2px; }
.acr-pill { flex-shrink: 0; display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 650; background: var(--surface2); color: var(--text3); border: 1px solid var(--border); }
.acr-dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: .8; }
.acr-pill[data-status='lecturing'], .acr-pill[data-status='answering'] { background: var(--teal-l); color: var(--teal-d); border-color: var(--teal-m); }
.acr-pill[data-status='lecturing'] .acr-dot, .acr-pill[data-status='answering'] .acr-dot, .acr-pill[data-status='listening'] .acr-dot { animation: pulse 1.4s ease-in-out infinite; }
.acr-pill[data-status='listening'] { background: var(--yellow-l); color: #92400e; border-color: rgba(251,191,36,.35); }
.acr-pill[data-status='completed'] { background: var(--green-l); color: var(--green); border-color: transparent; }
.acr-pill[data-status='error'] { background: var(--red-l); color: var(--red); border-color: transparent; }
html.dark .acr-pill[data-status='listening'] { color: var(--yellow); }

.acr-grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
@container (min-width: 880px) { .acr-grid { grid-template-columns: minmax(300px, 5fr) 6fr; align-items: stretch; } }

.acr-avatar, .acr-slide { background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-xl); overflow: hidden; }
.acr-media { position: relative; aspect-ratio: 16 / 9; background: #0e1417; }
.acr-media video { width: 100%; height: 100%; object-fit: cover; display: block; }
.acr-placeholder { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: #9fb3b9; font-size: 13px; font-weight: 600; background: radial-gradient(circle at 50% 38%, rgba(var(--teal-rgb), .22), transparent 62%), #0e1417; }
.acr-initial { width: 68px; height: 68px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 750; color: #fff; background: linear-gradient(135deg, var(--teal), var(--teal-d)); box-shadow: var(--teal-glow); }
.acr-caption { position: absolute; left: 10px; right: 10px; bottom: 10px; padding: 8px 12px; border-radius: 12px; font-size: 13px; line-height: 1.4; color: #fff; background: rgba(10, 14, 16, .62); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); max-height: 4.6em; overflow: hidden; }
.acr-avatar-info { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 12px; }
.acr-name-row { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.acr-name { font-size: 16px; font-weight: 750; color: var(--text1); }
.acr-role { font-size: 12px; font-weight: 600; color: var(--text4); }
.acr-mic { display: inline-flex; align-self: flex-start; align-items: center; gap: 7px; padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--surface2); color: var(--text3); }
.acr-mic[data-mic='ready'] { background: var(--yellow-l); color: #92400e; }
.acr-mic[data-mic='sending'] { background: var(--teal-l); color: var(--teal-d); }
.acr-mic[data-mic='sending'] .acr-dot { animation: pulse 1s ease-in-out infinite; }
html.dark .acr-mic[data-mic='ready'] { color: var(--yellow); }
.acr-hint { font-size: 12.5px; line-height: 1.45; color: var(--text3); }

.acr-slide { display: flex; background: var(--surface); box-shadow: var(--sh-xs); }
.acr-slide-body { flex: 1; padding: 26px 28px 28px; display: flex; flex-direction: column; gap: 14px; min-height: 220px; }
.acr-slide-num { font-size: 12px; font-weight: 800; letter-spacing: .12em; color: var(--teal); }
.acr-slide-title { font-size: 26px; font-weight: 770; letter-spacing: -.03em; line-height: 1.15; color: var(--text1); }
.acr-points { list-style: none; display: flex; flex-direction: column; gap: 10px; margin-top: 4px; }
.acr-points li { position: relative; padding-left: 22px; font-size: 15px; line-height: 1.5; color: var(--text2); }
.acr-points li::before { content: ''; position: absolute; left: 2px; top: .58em; width: 8px; height: 8px; border-radius: 50%; background: var(--teal); box-shadow: 0 0 0 3px var(--teal-l); }
.acr-slide-enter-active, .acr-slide-leave-active { transition: opacity .22s ease, transform .26s cubic-bezier(.22,1,.36,1); }
.acr-slide-enter-from { opacity: 0; transform: translateY(8px); }
.acr-slide-leave-to { opacity: 0; transform: translateY(-6px); }

.acr-controls { display: flex; flex-direction: column; gap: 12px; padding: 16px; background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-xl); }
.acr-buttons { display: flex; flex-wrap: wrap; gap: 10px; }
.acr-ask { display: flex; gap: 10px; }
.acr-ask .input { flex: 1; min-width: 0; }
.acr-note { font-size: 13px; line-height: 1.45; color: var(--text3); padding: 10px 12px; border-radius: var(--r-md); background: var(--surface2); }
.acr-note[data-error='true'] { color: var(--red); background: var(--red-l); }
.acr-foot { font-size: 12px; line-height: 1.45; color: var(--text4); }

/* Полный экран: аватар и слайд занимают всё место, управление остаётся снизу. */
.acr-fs { position: fixed; inset: 0; z-index: 2000; height: 100dvh; padding: 18px 28px 20px; gap: 14px; background: var(--surface); }
.acr-fs .acr-grid { flex: 1; min-height: 0; grid-template-rows: minmax(0, 1fr); }
.acr-fs .acr-avatar { display: flex; flex-direction: column; min-height: 0; }
.acr-fs .acr-media { flex: 1; min-height: 0; aspect-ratio: auto; }
.acr-fs .acr-slide { overflow-y: auto; }
.acr-fs .acr-slide-body { justify-content: center; padding: 36px 44px; }
.acr-fs .acr-slide-title { font-size: clamp(28px, 3.4vw, 46px); }
.acr-fs .acr-points li { font-size: clamp(16px, 1.7vw, 24px); }
.acr-fs .acr-caption { font-size: clamp(14px, 1.4vw, 20px); }
.acr-fs .acr-controls { flex-shrink: 0; }
.acr-fs .acr-foot { display: none; }

@media (max-width: 768px) {
  .acr-fs { padding: 12px 12px 14px; }
  .acr-fs .acr-grid { grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); }
  .acr { padding: 14px 14px 24px; }
  .acr-slide-body { padding: 20px; }
  .acr-slide-title { font-size: 22px; }
  .acr-head { flex-direction: column; gap: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .acr-slide-enter-active, .acr-slide-leave-active { transition: opacity .01s; }
  .acr-pill .acr-dot, .acr-mic .acr-dot { animation: none !important; }
}
</style>
