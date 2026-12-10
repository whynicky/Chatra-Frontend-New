<template>
  <section class="amc" :aria-label="t('avatar.mic_check')">
    <div class="amc-row">
      <button type="button" class="btn btn-white btn-sm" @click="toggle">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v4"/></svg>
        {{ status === 'idle' ? t('avatar.mic_check') : t('avatar.mic_check_stop') }}
      </button>
      <meter v-if="status === 'running'" class="amc-meter" :aria-label="t('avatar.mic_level')" :min="0" :max="100" :value="meterValue" />
    </div>

    <label v-if="devices.length > 0 || deviceId" class="amc-device">
      <span>{{ t('avatar.mic_device') }}</span>
      <select class="input input-sm" :value="deviceId" @change="onSelect(($event.target as HTMLSelectElement).value)">
        <option value="">{{ t('avatar.mic_default') }}</option>
        <option v-if="deviceId && !devices.some(d => d.deviceId === deviceId)" :value="deviceId">{{ t('avatar.mic_prev') }}</option>
        <option v-for="(d, i) in devices" :key="d.deviceId" :value="d.deviceId">{{ d.label || `${t('avatar.mic_device')} ${i + 1}` }}</option>
      </select>
    </label>

    <p v-if="message" class="amc-msg" :data-state="error ? 'error' : heard ? 'ok' : 'info'" role="status">{{ message }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { PCM_RATE_16K, startMicCapture, type MicCapture } from '~/utils/avatar/audio'
import { MIC_CHUNK_MS, QUESTION_VOICE_RMS, microphoneConstraints, microphoneError, microphoneLevel } from '~/utils/avatar/microphone'

const props = defineProps<{ deviceId: string }>()
const emit = defineEmits<{ (e: 'select', id: string): void }>()
const { t } = useI18n()

const devices = ref<MediaDeviceInfo[]>([])
const status = ref<'idle' | 'starting' | 'running'>('idle')
const error = ref('')
const level = ref<number | null>(null)
const heard = ref(false)
let cleanup: () => void = () => {}

const meterValue = computed(() => Math.min(100, Math.round(25 * Math.log2(1 + (level.value ?? 0) / QUESTION_VOICE_RMS))))
const message = computed(() => {
  if (error.value) return error.value
  if (heard.value) return t('avatar.mic_heard')
  if (status.value === 'starting') return t('avatar.mic_waiting')
  if (status.value === 'running') return level.value === null ? t('avatar.mic_open_nodata') : t('avatar.mic_speak')
  return ''
})

async function start(id: string) {
  cleanup()
  error.value = ''
  level.value = null
  heard.value = false
  if (!navigator.mediaDevices?.getUserMedia) {
    status.value = 'idle'
    error.value = t('avatar.mic_unavailable')
    return
  }
  const abort = new AbortController()
  const { signal } = abort
  let stream: MediaStream | undefined
  let capture: MicCapture | undefined
  cleanup = () => {
    abort.abort()
    capture?.stop()
    stream?.getTracks().forEach(track => track.stop())
  }
  status.value = 'starting'
  const timeout = window.setTimeout(() => {
    cleanup()
    error.value = t('avatar.mic_timeout')
    status.value = 'idle'
  }, 15_000)
  signal.addEventListener('abort', () => window.clearTimeout(timeout), { once: true })

  try {
    stream = await navigator.mediaDevices.getUserMedia(microphoneConstraints(id))
    if (signal.aborted) { stream.getTracks().forEach(track => track.stop()); return }
    stream.getAudioTracks()[0]?.addEventListener('ended', () => {
      if (signal.aborted) return
      cleanup()
      error.value = t('avatar.mic_lost')
      status.value = 'idle'
    }, { once: true })
    navigator.mediaDevices.enumerateDevices().then((items) => {
      if (!signal.aborted) devices.value = items.filter(i => i.kind === 'audioinput' && i.deviceId)
    }).catch(() => {})

    let voicedFrames = 0
    capture = await startMicCapture(stream, PCM_RATE_16K, MIC_CHUNK_MS, (pcm: Int16Array) => {
      if (signal.aborted) return
      const rms = microphoneLevel(pcm)
      level.value = rms
      voicedFrames = rms >= QUESTION_VOICE_RMS ? voicedFrames + 1 : 0
      if (voicedFrames === 2) heard.value = true
    }, signal)
    if (signal.aborted) { capture.stop(); return }
    status.value = 'running'
  } catch (cause) {
    if (signal.aborted) return
    cleanup()
    error.value = microphoneError(cause)
    status.value = 'idle'
  } finally {
    window.clearTimeout(timeout)
  }
}

const stop = () => { cleanup(); status.value = 'idle' }
const toggle = () => { status.value === 'idle' ? start(props.deviceId) : stop() }
const onSelect = (id: string) => {
  emit('select', id)
  if (status.value !== 'idle') start(id)
  else heard.value = false
}

// Родитель останавливает проверку перед стартом занятия: микрофон один на всех.
defineExpose({ stop })

onMounted(() => window.addEventListener('pagehide', stop))
onBeforeUnmount(() => { window.removeEventListener('pagehide', stop); cleanup() })
</script>

<style scoped>
.amc { display: flex; flex-direction: column; gap: 10px; }
.amc-row { display: flex; align-items: center; gap: 12px; }
.amc-meter { flex: 1; min-width: 0; height: 8px; accent-color: var(--teal); }
.amc-device { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 600; color: var(--text3); }
.amc-msg { font-size: 12.5px; line-height: 1.45; color: var(--text3); }
.amc-msg[data-state='ok'] { color: var(--green); font-weight: 600; }
.amc-msg[data-state='error'] { color: var(--red); }
</style>
