<template>
  <div class="tile" :class="{ speaking: participant.isSpeaking && source === 'camera', screen: source === 'screen', fill }">
    <video ref="videoEl" autoplay playsinline muted :class="{ hidden: !hasVideo }" />
    <div v-if="!hasVideo" class="avatar">{{ initials }}</div>
    <div v-if="hand" class="hand">✋</div>
    <div class="label">
      <svg v-if="source === 'camera' && !micOn" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 005.12 2.12M15 9.34V4a3 3 0 00-5.94-.6"/><path d="M17 16.95A7 7 0 015 12v-2m14 0v2a7 7 0 01-.11 1.23"/></svg>
      <span>{{ participant.name || participant.identity }}<template v-if="participant.isLocal"> ({{ youLabel }})</template></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount, nextTick } from 'vue'
import { Track, type Participant } from 'livekit-client'

const props = defineProps<{
  participant: Participant
  source: 'camera' | 'screen'
  /** Счётчик событий комнаты: меняется, когда нужно перечитать треки. */
  tick: number
  youLabel: string
  hand?: boolean
  /** Растянуть на всю доступную область (демонстрация экрана). */
  fill?: boolean
}>()

const videoEl = ref<HTMLVideoElement | null>(null)
const hasVideo = ref(false)
const micOn = ref(true)
let attached: Track | null = null

const initials = computed(() =>
  (props.participant.name || props.participant.identity || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?')

const sync = async () => {
  await nextTick()
  const src = props.source === 'screen' ? Track.Source.ScreenShare : Track.Source.Camera
  const pub = props.participant.getTrackPublication(src)
  const track = pub && !pub.isMuted ? pub.track ?? null : null
  micOn.value = props.participant.isMicrophoneEnabled
  if (attached && attached !== track && videoEl.value) { attached.detach(videoEl.value); attached = null }
  if (track && videoEl.value && attached !== track) { track.attach(videoEl.value); attached = track }
  hasVideo.value = !!track
}

watch(() => [props.tick, props.participant], sync, { immediate: true, flush: 'post' })
onBeforeUnmount(() => { if (attached && videoEl.value) attached.detach(videoEl.value) })
</script>

<style scoped>
.tile{position:relative;background:#1c1c1e;border-radius:14px;overflow:hidden;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;outline:2px solid transparent;transition:outline-color .15s}
.tile.fill{aspect-ratio:auto;width:100%;height:100%}
.tile.speaking{outline-color:var(--teal)}
.tile video{width:100%;height:100%;object-fit:cover}
.tile.screen video{object-fit:contain;background:#000}
.tile video.hidden{display:none}
.avatar{width:25%;aspect-ratio:1;max-width:84px;border-radius:50%;background:var(--teal);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:clamp(16px,3vw,28px)}
.hand{position:absolute;top:8px;right:8px;font-size:20px;background:rgba(0,0,0,.55);border-radius:99px;padding:2px 8px}
.label{position:absolute;left:8px;bottom:8px;display:flex;align-items:center;gap:6px;padding:3px 9px;border-radius:99px;background:rgba(0,0,0,.55);color:#fff;font-size:12px;max-width:calc(100% - 16px)}
.label span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>
