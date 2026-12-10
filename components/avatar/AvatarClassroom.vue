<template>
  <div class="acr">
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
      <div class="acr-pill" :data-status="view.status" role="status"><span class="acr-dot" />{{ statusLabel }}</div>
    </header>

    <div class="acr-grid">
      <!-- Аватар -->
      <aside class="acr-avatar" :aria-label="t('avatar.teacher_label')">
        <div class="acr-media">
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
          <div v-if="active" class="acr-mic" :data-mic="view.mic" role="status">
            <span class="acr-dot" />{{ micLabel }}
          </div>
          <AvatarMicCheck v-else ref="micCheck" :device-id="deviceId" @select="selectDevice" />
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
        </template>
        <template v-else>
          <button v-if="view.status === 'listening'" class="btn btn-teal" @click="controller?.finishVoice()">{{ t('avatar.finish_question') }}</button>
          <button v-else class="btn btn-teal" :disabled="view.status !== 'lecturing'" @click="controller?.askVoice()">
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
const videoEl = ref<HTMLVideoElement | null>(null)
const audioEl = ref<HTMLAudioElement | null>(null)
const micCheck = ref<{ stop: () => void } | null>(null)
let controller: LessonController | null = null
let micDevice = ''

const slides = computed(() => props.lesson.slides)
const slide = computed(() => slides.value[Math.min(view.value.slideIndex, slides.value.length - 1)])
const active = computed(() => !['idle', 'completed', 'error'].includes(view.value.status))
const statusLabel = computed(() => t(`avatar.status.${view.value.status}`))
const micLabel = computed(() => t(`avatar.mic.${view.value.mic}`))
const initial = computed(() => (props.lesson.avatar_name || 'A').trim().charAt(0).toUpperCase())

const selectDevice = (id: string) => { micDevice = id; deviceId.value = id }

const saveQuestion = (record: QuestionRecord) => {
  if (props.previewMode) return
  svc.addQuestion(props.lesson.id, { slide_index: record.slideIndex, source: record.source, text: record.text })
    .then(() => { journalError.value = false })
    .catch(() => { journalError.value = true })
}

const begin = () => {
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
      return new BrowserLessonConnection(videoEl.value!, audioEl.value!, events, micDevice, svc.tokens(props.lesson.id))
    },
    (v) => { view.value = v },
    { title: props.lesson.title, slides: props.lesson.slides },
    undefined,
    saveQuestion,
  )
  window.addEventListener('pagehide', stopLesson)
})

const stopLesson = () => controller?.stop()

onBeforeUnmount(() => {
  window.removeEventListener('pagehide', stopLesson)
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

@media (max-width: 768px) {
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
