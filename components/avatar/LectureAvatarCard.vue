<template>
  <section v-if="state && (state.lesson || state.can_edit)" class="lac" :class="{ active }">
    <div class="lac-glow" aria-hidden="true" />
    <div class="lac-head">
      <div class="lac-icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/><path d="M17.5 3.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="currentColor" stroke="none"/></svg>
      </div>
      <div class="lac-titles">
        <h3>{{ t('avatar.card_title') }}</h3>
        <div v-if="state.lesson" class="lac-meta">
          <span>{{ state.lesson.slides.length }} {{ t('avatar.slides_n') }}</span>
          <span class="lac-chip" :data-published="state.lesson.is_published">{{ state.lesson.is_published ? t('avatar.published') : t('avatar.draft') }}</span>
        </div>
      </div>
    </div>
    <p class="lac-sub">{{ state.can_edit ? t('avatar.card_sub_teacher') : t('avatar.card_sub_student') }}</p>

    <div class="lac-actions">
      <template v-if="state.lesson">
        <button class="btn btn-teal" @click="go('avatar')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          {{ state.can_edit ? t('avatar.preview') : t('avatar.start') }}
        </button>
        <button v-if="state.can_edit" class="btn btn-white" @click="go('avatar-edit')">{{ t('avatar.edit') }}</button>
      </template>
      <button v-else class="btn btn-teal" @click="go('avatar-edit')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        {{ t('avatar.create') }}
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'
import type { AvatarLessonState } from '~/services/avatarLessons'

defineProps<{ state: AvatarLessonState | null; active?: boolean }>()
const emit = defineEmits<{ (e: 'open', where: 'avatar' | 'avatar-edit'): void }>()
const { t } = useI18n()
const go = (where: 'avatar' | 'avatar-edit') => emit('open', where)
</script>

<style scoped>
.lac { position: relative; overflow: hidden; margin: 0 0 22px; padding: 18px 18px 16px; border-radius: 22px; background: var(--surface); border: 1px solid color-mix(in srgb, var(--border2) 68%, transparent); box-shadow: 0 1px 2px rgba(0,0,0,.03), 0 12px 30px rgba(28,28,30,.05); display: flex; flex-direction: column; gap: 12px; }
.lac.active { border-color: var(--teal-m); box-shadow: 0 0 0 3px rgba(var(--teal-rgb), .1), 0 12px 30px rgba(28,28,30,.05); }
.lac-glow { position: absolute; top: -60px; right: -50px; width: 170px; height: 170px; border-radius: 50%; background: radial-gradient(circle, rgba(var(--teal-rgb), .2), transparent 68%); pointer-events: none; }
.lac-head { position: relative; display: flex; align-items: center; gap: 12px; }
.lac-icon { flex-shrink: 0; width: 40px; height: 40px; border-radius: 13px; display: flex; align-items: center; justify-content: center; color: #fff; background: linear-gradient(135deg, var(--teal), var(--teal-d)); box-shadow: 0 6px 16px rgba(var(--teal-rgb), .3); }
.lac-titles h3 { font-size: 16px; font-weight: 760; letter-spacing: -.02em; color: var(--text1); }
.lac-meta { display: flex; align-items: center; gap: 8px; margin-top: 3px; font-size: 12px; font-weight: 600; color: var(--text4); }
.lac-chip { padding: 1px 8px; border-radius: 999px; background: var(--surface2); color: var(--text3); }
.lac-chip[data-published='true'] { background: var(--green-l); color: var(--green); }
.lac-sub { position: relative; font-size: 13px; line-height: 1.5; color: var(--text3); }
.lac-actions { position: relative; display: flex; flex-wrap: wrap; gap: 8px; }
</style>
