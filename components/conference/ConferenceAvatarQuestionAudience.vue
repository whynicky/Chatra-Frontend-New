<template>
  <section class="cqa">
    <header class="cqa-head">
      <div><span class="cqa-live"><i />{{ t('conf.gemini_live') }} · {{ askerName }}</span><h2>{{ lesson.title }}</h2></div>
      <span class="cqa-status">{{ statusLabel }}</span>
    </header>
    <div class="cqa-stage">
      <div class="cqa-slide">
        <img v-if="slide?.image" :src="slide.image" :alt="slide.title" />
        <div v-else><small>{{ index + 1 }} / {{ lesson.slides.length }}</small><h3>{{ slide?.title }}</h3><ul><li v-for="point in slide?.points || []" :key="point">{{ point }}</li></ul></div>
      </div>
      <div class="cqa-avatar">
        <video ref="videoEl" autoplay playsinline muted />
        <div v-if="!videoReady" class="cqa-placeholder"><span>{{ lesson.avatar_name.slice(0, 1) }}</span>{{ statusLabel }}</div>
        <p v-if="caption" class="cqa-caption">{{ caption }}</p>
        <strong>{{ lesson.avatar_name }}</strong>
      </div>
    </div>
    <div class="cqa-question"><small>{{ t('conf.shared_question_from') }} {{ askerName }}</small><p>{{ question || t('conf.shared_question_waiting') }}</p></div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import type { AvatarLesson } from '~/services/avatarLessons'

const props = defineProps<{
  lesson: AvatarLesson
  slideIndex: number
  askerName: string
  question: string
  caption: string
  status: string
  videoTrack: MediaStreamTrack | null
}>()
const { t } = useI18n()
const videoEl = ref<HTMLVideoElement | null>(null)
const videoReady = ref(false)
const index = computed(() => Math.min(props.slideIndex, props.lesson.slides.length - 1))
const slide = computed(() => props.lesson.slides[index.value])
const statusLabel = computed(() => t(`avatar.status.${props.status}`))
let stream: MediaStream | null = null

const attachVideo = async () => {
  if (videoEl.value) videoEl.value.srcObject = null
  stream = null
  videoReady.value = false
  const el = videoEl.value
  if (!el || !props.videoTrack) { if (el) el.srcObject = null; return }
  stream = new MediaStream([props.videoTrack])
  el.srcObject = stream
  el.muted = true
  await el.play().catch(() => {})
  videoReady.value = true
}

watch(() => props.videoTrack, () => { void attachVideo() })
onMounted(() => { void attachVideo(); videoEl.value?.addEventListener('playing', () => { videoReady.value = true }) })
onBeforeUnmount(() => { if (videoEl.value) videoEl.value.srcObject = null; stream = null })
</script>

<style scoped>
.cqa{height:100%;width:100%;min-height:0;display:flex;flex-direction:column;gap:12px;color:#f2f4f4}
.cqa-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 4px;flex:none}.cqa-head h2{margin:5px 0 0;font-size:16px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cqa-live{display:inline-flex;align-items:center;gap:7px;color:#a5e9ef;font-size:12px;font-weight:650}.cqa-live i{width:7px;height:7px;border-radius:50%;background:#31c6d3;box-shadow:0 0 0 4px #31c6d324}.cqa-status{font-size:12px;color:#c2d0d2}
.cqa-stage{position:relative;flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(210px,.7fr);gap:10px}.cqa-slide,.cqa-avatar{position:relative;min-width:0;min-height:0;border-radius:14px;overflow:hidden;background:#111719}.cqa-slide{display:grid;place-items:center;background:#fff;color:#172326}.cqa-slide>div{padding:clamp(18px,4vw,46px);max-width:720px}.cqa-slide small{color:#54868d;font-size:12px;font-weight:650}.cqa-slide h3{font-size:clamp(20px,3vw,38px);line-height:1.15;margin:12px 0}.cqa-slide ul{padding-left:20px;color:#415358;line-height:1.55}.cqa-slide img{width:100%;height:100%;object-fit:contain}
.cqa-avatar{display:flex;align-items:center;justify-content:center}.cqa-avatar video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cqa-avatar>strong{position:absolute;left:10px;bottom:10px;border-radius:99px;background:#111a;color:white;padding:5px 10px;font-size:11px}.cqa-caption{position:absolute;left:10px;right:10px;bottom:42px;margin:0;padding:7px 9px;border-radius:9px;background:#111a;color:white;font-size:12px;line-height:1.4}.cqa-placeholder{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#c3d1d3;font-size:12px;text-align:center;padding:16px;background:radial-gradient(circle at 50% 40%,#116273 0,#111719 62%)}.cqa-placeholder span{width:54px;height:54px;display:grid;place-items:center;border-radius:50%;background:#20a9b5;color:white;font-size:24px;font-weight:700}
.cqa-question{flex:none;border:1px solid #ffffff1c;border-radius:12px;background:#20282a;padding:12px 15px}.cqa-question small{font-size:11px;color:#95dfe5}.cqa-question p{margin:5px 0 0;font-size:14px;line-height:1.4;color:#fff}
@media(max-width:650px){.cqa-stage{grid-template-columns:1fr;grid-template-rows:minmax(140px,.7fr) minmax(120px,.55fr)}.cqa-head h2{font-size:14px}}
</style>
