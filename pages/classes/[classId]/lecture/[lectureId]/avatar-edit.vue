<template>
  <div class="av-wrap">
    <div v-if="loading || !avatar" class="av-center"><div class="spin-ring"></div></div>
    <AvatarLessonEditor
      v-else-if="avatar.can_edit"
      :lecture-id="lectureId"
      :existing="avatar.lesson"
      :lecture-title="lectureTitle"
      @saved="onSaved"
      @refresh="reloadAvatar"
      @deleted="onDeleted"
      @close="close"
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
import { cleanLectureTitle } from '~/composables/usePostBody'
import type { AvatarLesson } from '~/services/avatarLessons'

definePageMeta({ layout: 'default' })

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { post, avatar, loading, classId, reloadAvatar } = useLectureData()
const lectureId = computed(() => Number(route.params.lectureId))
const lectureTitle = computed(() => cleanLectureTitle(post.value?.title || ''))
const base = computed(() => `/classes/${classId.value}/lecture/${lectureId.value}`)

const close = () => router.push(base.value)
// После сохранения остаёмся в редакторе: он подхватит созданное занятие.
const onSaved = async (_lesson: AvatarLesson) => { await reloadAvatar() }
const onDeleted = async () => { await reloadAvatar(); close() }
</script>

<style scoped>
.av-wrap { height: 100%; min-height: 0; display: flex; flex-direction: column; }
.av-wrap > * { flex: 1; min-height: 0; }
.av-center { display: flex; align-items: center; justify-content: center; }
.av-empty { flex-direction: column; gap: 14px; color: var(--text3); font-size: 14px; }
</style>
