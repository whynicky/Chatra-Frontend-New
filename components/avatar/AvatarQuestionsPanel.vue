<template>
  <div class="aqp">
    <p class="aqp-hint">{{ t('avatar.editor.questions_hint') }}</p>
    <div v-if="loading" class="aqp-load"><div class="spin-ring"></div></div>
    <p v-else-if="error" class="aqp-error" role="alert">{{ error }}</p>
    <div v-else-if="!groups.length" class="aqp-empty">{{ t('avatar.editor.no_questions') }}</div>
    <section v-for="g in groups" :key="g.index" class="aqp-group">
      <header class="aqp-group-head">
        <span class="aqp-num">{{ g.index + 1 }}</span>
        <h4>{{ g.title || `${t('avatar.slide_of')} ${g.index + 1}` }}</h4>
        <span class="aqp-count">{{ g.items.length }}</span>
      </header>
      <ul>
        <li v-for="q in g.items" :key="q.id">
          <span class="aqp-text">{{ q.text }}</span>
          <span class="aqp-src" :data-src="q.source">{{ q.source === 'voice' ? t('avatar.editor.source_voice') : t('avatar.editor.source_text') }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { avatarErrorMessage, useAvatarLessonsSvc, type AvatarQuestionRow } from '~/services/avatarLessons'

const props = defineProps<{ lessonId: number }>()
const { t } = useI18n()
const svc = useAvatarLessonsSvc()

const rows = ref<AvatarQuestionRow[]>([])
const loading = ref(true)
const error = ref('')

const groups = computed(() => {
  const map = new Map<number, { index: number; title: string; items: AvatarQuestionRow[] }>()
  for (const q of rows.value) {
    if (!map.has(q.slide_index)) map.set(q.slide_index, { index: q.slide_index, title: q.slide_title, items: [] })
    map.get(q.slide_index)!.items.push(q)
  }
  // Сверху слайды, по которым больше всего вопросов: там лекция понятна хуже всего.
  return [...map.values()].sort((a, b) => b.items.length - a.items.length || a.index - b.index)
})

onMounted(async () => {
  try {
    rows.value = await svc.questions(props.lessonId)
  } catch (e) {
    error.value = avatarErrorMessage(e, t('avatar.unavailable'))
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.aqp { display: flex; flex-direction: column; gap: 14px; }
.aqp-hint { font-size: 13px; line-height: 1.5; color: var(--text3); }
.aqp-load { display: flex; justify-content: center; padding: 30px; }
.aqp-error { color: var(--red); font-size: 13px; }
.aqp-empty { padding: 28px 20px; text-align: center; font-size: 13.5px; line-height: 1.5; color: var(--text4); background: var(--bg); border: 1px dashed var(--border2); border-radius: var(--r-lg); }
.aqp-group { background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-lg); overflow: hidden; }
.aqp-group-head { display: flex; align-items: center; gap: 10px; padding: 11px 14px; border-bottom: 1px solid var(--border); }
.aqp-group-head h4 { flex: 1; min-width: 0; font-size: 14px; font-weight: 700; color: var(--text1); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.aqp-num { width: 24px; height: 24px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 750; color: var(--teal-d); background: var(--teal-l); }
.aqp-count { font-size: 12px; font-weight: 700; color: var(--text3); background: var(--surface2); padding: 2px 9px; border-radius: 999px; }
.aqp-group ul { list-style: none; }
.aqp-group li { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 10px 14px; font-size: 13.5px; line-height: 1.45; color: var(--text2); }
.aqp-group li + li { border-top: 1px solid var(--border); }
.aqp-src { flex-shrink: 0; font-size: 11px; font-weight: 650; color: var(--text4); background: var(--surface2); padding: 2px 8px; border-radius: 999px; }
</style>
