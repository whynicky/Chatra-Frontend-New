<template>
  <div class="av-wrap">
    <div v-if="loading || !avatar" class="av-center"><div class="spin-ring"></div></div>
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
import { computed } from 'vue'
import { useRoute, useRouter } from '#app'
import { useI18n } from '~/composables/useI18n'
import { useLectureData } from '~/composables/useLectureData'

definePageMeta({ layout: 'default' })

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { avatar, loading, classId } = useLectureData()
const lectureId = computed(() => Number(route.params.lectureId))
const close = () => router.push(`/classes/${classId.value}/lecture/${lectureId.value}`)
</script>

<style scoped>
.av-wrap { height: 100%; min-height: 0; display: flex; flex-direction: column; }
.av-wrap > * { flex: 1; min-height: 0; }
.av-center { display: flex; align-items: center; justify-content: center; }
.av-empty { flex-direction: column; gap: 14px; color: var(--text3); font-size: 14px; }
</style>
