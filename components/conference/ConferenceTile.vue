<template>
  <div class="tile" :class="{ speaking: participant.isSpeaking && source === 'camera', screen: source === 'screen', fill, compact }" :style="{ '--hue': hue }">
    <video ref="videoEl" autoplay playsinline muted :class="{ hidden: !hasVideo, mirror: participant.isLocal && source === 'camera' }" />
    <div v-if="!hasVideo" class="avatar">{{ initials }}</div>
    <div v-if="hand" class="hand">✋</div>
    <div class="label">
      <ConfIcon v-if="source === 'camera' && !micOn" name="mic-off" :size="13" class="mic-off" />
      <span>{{ participant.name || participant.identity }}<template v-if="participant.isLocal"> ({{ youLabel }})</template></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount, nextTick } from 'vue'
import { Track, type Participant } from 'livekit-client'
import ConfIcon from '~/components/conference/ConfIcon.vue'

const props = defineProps<{
  participant: Participant
  source: 'camera' | 'screen'
  /** Счётчик событий комнаты: меняется, когда нужно перечитать треки. */
  tick: number
  youLabel: string
  hand?: boolean
  /** Растянуть на всю доступную область (размер задаёт родитель). */
  fill?: boolean
  /** Маленькая плитка (лента, превью себя): мельче подписи. */
  compact?: boolean
}>()

const videoEl = ref<HTMLVideoElement | null>(null)
const hasVideo = ref(false)
const micOn = ref(true)
let attached: Track | null = null

const initials = computed(() =>
  (props.participant.name || props.participant.identity || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?')

// Цвет аватара зависит от имени — плитки без камеры различаются, как в Meet.
const hue = computed(() => {
  const s = props.participant.identity || ''
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360
  return h
})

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
.tile{position:relative;background:#202124;border-radius:12px;overflow:hidden;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 0 transparent;transition:box-shadow .18s}
.tile.fill{aspect-ratio:auto;width:100%;height:100%}
.tile.speaking{box-shadow:inset 0 0 0 3px var(--teal)}
.tile video{width:100%;height:100%;object-fit:cover}
.tile video.mirror{transform:scaleX(-1)}
.tile.screen video{object-fit:contain;background:#000}
.tile video.hidden{display:none}
.avatar{width:min(32%,96px);aspect-ratio:1;border-radius:50%;background:hsl(var(--hue) 38% 38%);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:clamp(14px,2.6vw,30px)}
.compact .avatar{width:min(42%,44px);font-size:15px}
.hand{position:absolute;top:8px;left:8px;font-size:16px;line-height:1;background:#fff;color:#000;border-radius:99px;padding:5px 7px;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.label{position:absolute;left:8px;bottom:8px;display:flex;align-items:center;gap:6px;padding:3px 9px;border-radius:6px;background:rgba(0,0,0,.55);color:#fff;font-size:12px;font-weight:500;max-width:calc(100% - 16px)}
.compact .label{left:5px;bottom:5px;font-size:11px;padding:2px 6px}
.mic-off{color:#f28b82;flex-shrink:0}
.label span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>
