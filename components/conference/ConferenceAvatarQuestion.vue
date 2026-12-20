<template>
  <section class="caq">
    <header class="caq-head">
      <div>
        <span class="caq-live"><i />{{ t('conf.gemini_live') }}</span>
        <h2>{{ lesson.title || t('avatar.card_title') }}</h2>
      </div>
      <button class="caq-close" type="button" @click="close">{{ t('conf.return_to_recording') }}</button>
    </header>

    <div class="caq-stage">
      <div class="caq-slide">
        <img v-if="slide?.image" :src="slide.image" :alt="slide.title" />
        <div v-else>
          <small>{{ index + 1 }} / {{ lesson.slides.length }}</small>
          <h3>{{ slide?.title }}</h3>
          <ul><li v-for="point in slide?.points || []" :key="point">{{ point }}</li></ul>
        </div>
      </div>
      <div class="caq-avatar">
        <video ref="videoEl" autoplay playsinline muted />
        <audio ref="audioEl" autoplay />
        <div v-if="!videoReady" class="caq-placeholder"><span>{{ lesson.avatar_name.slice(0, 1) }}</span>{{ statusText }}</div>
        <p v-if="view.caption">{{ view.caption }}</p>
        <strong>{{ lesson.avatar_name }}</strong>
      </div>
      <div class="caq-status" :data-state="view.status">{{ statusText }}</div>
    </div>

    <form class="caq-form" @submit.prevent="submit">
      <input v-model="question" maxlength="500" :disabled="!canSubmit" :placeholder="t('conf.ask_avatar_placeholder')" />
      <button v-if="view.status === 'listening'" type="button" class="caq-voice" @click="finishVoice">{{ t('avatar.finish_question') }}</button>
      <button v-else type="button" class="caq-voice" :disabled="voiceBusy" @click="startVoice">{{ t('avatar.ask_voice') }}</button>
      <button type="submit" :disabled="!question.trim() || !canSubmit">{{ view.status === 'paused' ? t('conf.ask_followup') : t('conf.ask_avatar') }}</button>
    </form>
    <p v-if="view.note" class="caq-note" :data-error="view.status === 'error'">{{ view.note }}</p>
    <p class="caq-hint">{{ t('conf.gemini_context_hint') }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useAvatarLessonsSvc, type AvatarLesson } from '~/services/avatarLessons'
import { INITIAL_VIEW, LessonController, type LessonView } from '~/utils/avatar/controller'
import { BrowserLessonConnection } from '~/utils/avatar/transport'
import type { QuestionRecord } from '~/utils/avatar/types'

const props = defineProps<{ lesson: AvatarLesson; slideIndex: number }>()
const emit = defineEmits<{
  close: []
  question: [payload: { text: string; slideIndex: number; source: 'text' | 'voice' }]
  state: [payload: { status: string; slideIndex: number; caption: string; note: string }]
  media: [payload: { track: MediaStreamTrack; name: string }]
}>()
const { t } = useI18n()
const svc = useAvatarLessonsSvc()
const view = ref<LessonView>({ ...INITIAL_VIEW, slideIndex: props.slideIndex })
const question = ref('')
const videoEl = ref<HTMLVideoElement | null>(null)
const audioEl = ref<HTMLAudioElement | null>(null)
const videoReady = ref(false)
const captureVoice = ref(false)
const voiceSessionActive = ref(false)
let controller: LessonController | null = null

const index = computed(() => Math.min(view.value.slideIndex, props.lesson.slides.length - 1))
const slide = computed(() => props.lesson.slides[index.value])
const canSubmit = computed(() => ['idle', 'error', 'paused'].includes(view.value.status))
const voiceBusy = computed(() => ['connecting', 'thinking', 'answering', 'listening'].includes(view.value.status))
const statusText = computed(() => {
  if (view.value.status === 'connecting') return t('avatar.connecting_video')
  if (view.value.status === 'thinking') return t('avatar.status.thinking')
  if (view.value.status === 'answering') return t('avatar.status.answering')
  if (view.value.status === 'paused') return t('conf.answer_ready')
  if (view.value.status === 'error') return view.value.note || t('conf.gemini_error')
  return t('conf.ask_avatar_hint')
})

const saveQuestion = (record: QuestionRecord) => {
  if (record.text.trim()) {
    svc.addQuestion(props.lesson.id, { slide_index: record.slideIndex, source: record.source, text: record.text }).catch(() => {})
    emit('question', { text: record.text, slideIndex: record.slideIndex, source: record.source })
  }
}

const submit = () => {
  const text = question.value.trim()
  if (!text || !controller) return
  if (view.value.status === 'error') {
    captureVoice.value = false
    voiceSessionActive.value = false
  }
  const accepted = view.value.status === 'paused'
    ? controller.askText(text)
    : controller.startQuestion(index.value, text)
  if (accepted) {
    emit('question', { text, slideIndex: index.value, source: 'text' })
    question.value = ''
  }
}

const startVoice = () => {
  if (!controller) return
  if (view.value.status === 'paused' && voiceSessionActive.value) { controller.askVoice(); return }
  captureVoice.value = true
  voiceSessionActive.value = true
  if (view.value.status === 'paused') controller.stop()
  controller.startQuestionSession(index.value)
}
const finishVoice = () => controller?.finishVoice()

const close = () => {
  controller?.stop()
  emit('close')
}

onMounted(() => {
  controller = new LessonController(
    events => new BrowserLessonConnection(
      videoEl.value!, audioEl.value!, events, '', svc.tokens(props.lesson.id), captureVoice.value,
      track => emit('media', { track, name: 'student-question-audio' }),
    ),
    value => { view.value = value },
    { title: props.lesson.title, slides: props.lesson.slides },
    undefined,
    saveQuestion,
    true,
  )
  const el = videoEl.value
  if (el) {
    el.addEventListener('playing', () => { videoReady.value = true })
    el.addEventListener('waiting', () => { videoReady.value = false })
  }
  mediaPoll = setInterval(publishMediaTracks, 300)
})

let mediaPoll: ReturnType<typeof setInterval> | null = null
const reportedTracks = new Set<string>()
const publishMediaTracks = () => {
  for (const el of [videoEl.value, audioEl.value]) {
    const stream = el?.srcObject
    if (!(stream instanceof MediaStream)) continue
    for (const track of stream.getTracks()) {
      if (reportedTracks.has(track.id)) continue
      reportedTracks.add(track.id)
      emit('media', { track, name: `avatar-answer-${track.kind}` })
    }
  }
}

watch(view, value => emit('state', { status: value.status, slideIndex: value.slideIndex, caption: value.caption, note: value.note }), { deep: true })

onBeforeUnmount(() => { if (mediaPoll) clearInterval(mediaPoll); controller?.stop(); controller = null })
</script>

<style scoped>
.caq{height:100%;width:100%;min-height:0;display:flex;flex-direction:column;gap:12px;color:#f2f4f4}
.caq-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 4px;flex:none}.caq-head h2{margin:5px 0 0;font-size:16px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.caq-live{display:inline-flex;align-items:center;gap:7px;color:#a5e9ef;font-size:12px;font-weight:650}.caq-live i{width:7px;height:7px;border-radius:50%;background:#31c6d3;box-shadow:0 0 0 4px #31c6d324}
.caq-close{flex:none;border:1px solid #ffffff28;border-radius:999px;background:#30383a;color:#f2f4f4;padding:9px 14px;font:inherit;font-size:12px;cursor:pointer}.caq-close:hover{background:#414b4e}
.caq-stage{position:relative;flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(210px,.7fr);gap:10px}
.caq-slide,.caq-avatar{position:relative;min-width:0;min-height:0;border-radius:14px;overflow:hidden;background:#111719}.caq-slide{display:grid;place-items:center;background:#fff;color:#172326}.caq-slide>div{padding:clamp(18px,4vw,46px);max-width:720px}.caq-slide small{color:#54868d;font-size:12px;font-weight:650}.caq-slide h3{font-size:clamp(20px,3vw,38px);line-height:1.15;margin:12px 0}.caq-slide ul{padding-left:20px;color:#415358;line-height:1.55}.caq-slide img{width:100%;height:100%;object-fit:contain}
.caq-avatar{display:flex;align-items:center;justify-content:center}.caq-avatar video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.caq-avatar>strong{position:absolute;left:10px;bottom:10px;border-radius:99px;background:#111a;color:white;padding:5px 10px;font-size:11px}.caq-avatar>p{position:absolute;left:10px;right:10px;bottom:42px;margin:0;padding:7px 9px;border-radius:9px;background:#111a;color:white;font-size:11px;line-height:1.35}.caq-placeholder{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#c3d1d3;font-size:12px;text-align:center;padding:16px;background:radial-gradient(circle at 50% 40%,#116273 0,#111719 62%)}.caq-placeholder span{width:54px;height:54px;display:grid;place-items:center;border-radius:50%;background:#20a9b5;color:white;font-size:24px;font-weight:700}
.caq-status{position:absolute;left:12px;top:12px;padding:7px 10px;border-radius:99px;background:#182023db;color:#e7eded;font-size:11px}.caq-status[data-state='answering']{color:#a4f1df}.caq-status[data-state='error']{color:#ffb8ad}
.caq-form{display:flex;gap:8px;flex:none}.caq-form input{flex:1;min-width:0;height:44px;border:1px solid #ffffff2b;border-radius:12px;background:#272e30;color:#fff;padding:0 14px;font:inherit;font-size:14px}.caq-form input:focus{outline:2px solid #40c7d1;outline-offset:1px}.caq-form button{border:0;border-radius:12px;padding:0 16px;background:#1da8b6;color:white;font:inherit;font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer}.caq-form button:disabled{opacity:.45;cursor:default}.caq-form .caq-voice{background:#334044}.caq-note{margin:0;font-size:12px;color:#d0d9da}.caq-note[data-error='true']{color:#ffb8ad}.caq-hint{margin:0;color:#99a7a9;font-size:11px}
@media(max-width:650px){.caq-stage{grid-template-columns:1fr;grid-template-rows:minmax(140px,.7fr) minmax(120px,.55fr)}.caq-head h2{font-size:14px}.caq-close{padding:8px 10px;font-size:11px}.caq-form button{padding:0 12px}}
</style>
