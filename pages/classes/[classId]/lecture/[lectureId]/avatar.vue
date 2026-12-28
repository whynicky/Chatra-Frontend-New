<template>
  <div class="av-wrap">
    <div v-if="loading || (!avatar && !avatarError)" class="av-center"><div class="spin-ring"></div></div>
    <div v-else-if="!avatar && avatarError" class="av-center av-empty">
      <p>{{ t('avatar.unavailable') }}</p>
      <button class="btn btn-white" @click="reloadAvatar">{{ t('avatar.materials.retry') }}</button>
      <button class="btn btn-white" @click="close">{{ t('avatar.back_to_lecture') }}</button>
    </div>
    <AvatarRecordedPlayer
      v-else-if="avatar.lesson && avatar.lesson.render_status === 'ready'"
      :key="avatar.lesson.id + ':' + avatar.lesson.updated_at"
      :lesson="avatar.lesson"
      :preview-mode="avatar.can_edit"
    />
    <div v-else-if="avatar.lesson && ['pending', 'rendering', 'failed'].includes(avatar.lesson.render_status)" class="av-center av-empty">
      <div v-if="avatar.lesson.render_status !== 'failed'" class="spin-ring"></div>
      <p>{{ avatar.lesson.render_status === 'failed' ? (avatar.lesson.render_error || t('avatar.render.failed')) : t('avatar.player.preparing') }}</p>
      <p v-if="avatar.lesson">{{ avatar.lesson.videos.filter(Boolean).length }} / {{ avatar.lesson.slides.length }} {{ t('avatar.render.progress') }}</p>
      <button class="btn btn-white" @click="close">{{ t('avatar.back_to_lecture') }}</button>
    </div>
    <AvatarClassroom
      v-else-if="avatar.lesson"
      :key="avatar.lesson.id + ':' + avatar.lesson.updated_at"
      :lesson="avatar.lesson"
      :preview-mode="avatar.can_edit"
    />
    <div v-else class="av-center av-empty">
      <p>{{ t('avatar.unavailable') }}</p>
      <button class="btn btn-white" @click="close">{{ t('avatar.back_to_lecture') }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from '#app'
import { useI18n } from '~/composables/useI18n'
import { useLectureData } from '~/composables/useLectureData'

definePageMeta({ layout: 'default' })

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { avatar, avatarError, loading, classId, reloadAvatar } = useLectureData()
const lectureId = computed(() => Number(route.params.lectureId))
// Пока видео записывается, раз в несколько секунд проверяем статус.
let timer: ReturnType<typeof setInterval> | undefined
const stopPoll = () => { if (timer) { clearInterval(timer); timer = undefined } }
watch(() => avatar.value?.lesson?.render_status, (st) => {
  stopPoll()
  if (st === 'pending' || st === 'rendering') timer = setInterval(() => { reloadAvatar() }, 5000)
}, { immediate: true })
onBeforeUnmount(stopPoll)
const close = () => router.push(`/classes/${classId.value}/lecture/${lectureId.value}`)
</script>

<style scoped>
.av-wrap { height: 100%; min-height: 0; display: flex; flex-direction: column; }
.av-wrap > * { flex: 1; min-height: 0; }
.av-center { display: flex; align-items: center; justify-content: center; }
.av-empty { flex-direction: column; gap: 14px; color: var(--text3); font-size: 14px; }
</style>
