<template>
  <div class="ale">
    <header class="ale-head">
      <div>
        <h2 class="ale-title">{{ existing ? t('avatar.editor.title_edit') : t('avatar.editor.title_new') }}</h2>
        <div class="ale-meta">
          <span class="ale-chip" :data-published="published">{{ published ? t('avatar.published') : t('avatar.draft') }}</span>
          <span v-if="dirty" class="ale-unsaved">{{ t('avatar.editor.unsaved') }}</span>
        </div>
      </div>
      <button class="btn btn-ghost btn-sm" @click="requestClose">{{ t('avatar.back_to_lecture') }}</button>
    </header>

    <nav v-if="existing" class="ale-tabs" role="tablist">
      <button role="tab" :aria-selected="tab === 'slides'" :class="{ on: tab === 'slides' }" @click="tab = 'slides'">{{ t('avatar.editor.tab_slides') }}</button>
      <button role="tab" :aria-selected="tab === 'questions'" :class="{ on: tab === 'questions' }" @click="tab = 'questions'">{{ t('avatar.editor.tab_questions') }}</button>
    </nav>

    <div class="ale-body">
      <AvatarQuestionsPanel v-if="tab === 'questions' && existing" :lesson-id="existing.id" />

      <template v-else>
        <section class="ale-card">
          <label class="ale-field">
            <span>{{ t('avatar.editor.topic') }}</span>
            <input v-model="title" class="input" maxlength="200" :placeholder="t('avatar.editor.topic_ph')" />
          </label>
          <div class="ale-row">
            <label class="ale-field">
              <span>{{ t('avatar.editor.name') }}</span>
              <input v-model="avatarName" class="input" maxlength="60" />
            </label>
            <label class="ale-field">
              <span>{{ t('avatar.editor.language') }}</span>
              <select v-model="language" class="input">
                <option value="ru">Русский</option>
                <option value="en">English</option>
                <option value="kk">Қазақша</option>
              </select>
            </label>
          </div>
        </section>

        <section class="ale-gen">
          <div class="ale-gen-text">
            <strong>{{ t('avatar.editor.gen_title') }}</strong>
            <small>{{ t('avatar.editor.gen_hint') }}</small>
          </div>
          <select v-model.number="genCount" class="input input-sm ale-gen-count" :aria-label="t('avatar.editor.gen_count')" :disabled="generating">
            <option v-for="n in [4, 6, 8, 10]" :key="n" :value="n">{{ n }} {{ t('avatar.slides_n') }}</option>
          </select>
          <button class="btn btn-white" :disabled="generating" @click="requestGenerate">
            <span v-if="generating" class="ale-spin" aria-hidden="true" />
            <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8zM19 14l.9 2.6L22.5 17.5l-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z"/></svg>
            {{ generating ? t('avatar.editor.gen_busy') : t('avatar.editor.gen_btn') }}
          </button>
        </section>

        <section v-if="existing" class="ale-render" :data-status="renderStatus">
          <div class="ale-gen-text">
            <strong>{{ t('avatar.render.title') }}</strong>
            <small v-if="renderStatus === 'failed'">{{ t('avatar.render.failed') }}: {{ existing.render_error }}</small>
            <small v-else-if="dirty && renderStatus === 'ready'">{{ t('avatar.render.saved_hint') }}</small>
            <small v-else>{{ t(`avatar.render.${renderStatus}`) }}</small>
            <small v-if="renderStatus === 'rendering'">{{ recorded }} / {{ existing.slides.length }} {{ t('avatar.render.progress') }}</small>
          </div>
          <button class="btn btn-white" :disabled="busyRender || ['pending', 'rendering'].includes(renderStatus) || dirty" @click="record(renderStatus === 'ready')">
            {{ renderStatus === 'ready' ? t('avatar.render.redo') : t('avatar.render.retry') }}
          </button>
        </section>

        <h3 class="ale-section">{{ t('avatar.editor.slides') }} <em>{{ slides.length }}</em></h3>

        <TransitionGroup name="ale-list" tag="div" class="ale-slides">
          <article v-for="(s, i) in slides" :key="s.key" class="ale-slide">
            <header class="ale-slide-head">
              <span class="ale-num">{{ i + 1 }}</span>
              <input v-model="s.title" class="input ale-slide-title" maxlength="160" :placeholder="t('avatar.editor.slide_title')" :aria-label="t('avatar.editor.slide_title')" />
              <div class="ale-slide-actions">
                <button class="ale-icon" :disabled="i === 0" :title="t('avatar.editor.move_up')" :aria-label="t('avatar.editor.move_up')" @click="move(i, -1)">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg>
                </button>
                <button class="ale-icon" :disabled="i === slides.length - 1" :title="t('avatar.editor.move_down')" :aria-label="t('avatar.editor.move_down')" @click="move(i, 1)">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>
                </button>
                <button class="ale-icon danger" :disabled="slides.length === 1" :title="t('avatar.editor.remove_slide')" :aria-label="t('avatar.editor.remove_slide')" @click="removeSlide(i)">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
                </button>
              </div>
            </header>
            <img v-if="s.image" :src="s.image" class="ale-thumb" alt="" />
            <label class="ale-field">
              <span>{{ t('avatar.editor.slide_points') }}</span>
              <textarea v-model="s.pointsText" class="input ale-ta" rows="3" />
            </label>
            <label class="ale-field">
              <span>{{ t('avatar.editor.slide_notes') }}</span>
              <textarea v-model="s.notes" class="input ale-ta" rows="6" maxlength="4000" />
              <small>{{ t('avatar.editor.slide_notes_hint') }}</small>
            </label>
            <label class="ale-field">
              <span>{{ t('avatar.editor.slide_narration') }}</span>
              <textarea v-model="s.narration" class="input ale-ta" rows="5" maxlength="3500" />
              <small>{{ t('avatar.editor.slide_narration_hint') }}</small>
            </label>
          </article>
        </TransitionGroup>

        <button class="btn btn-white ale-add" :disabled="slides.length >= 30" @click="addSlide">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
          {{ t('avatar.editor.add_slide') }}
        </button>
      </template>
    </div>

    <footer v-if="tab === 'slides'" class="ale-foot">
      <label class="ale-publish">
        <input v-model="published" type="checkbox" />
        <span><strong>{{ t('avatar.editor.publish') }}</strong><small>{{ t('avatar.editor.publish_hint') }}</small></span>
      </label>
      <div class="ale-foot-actions">
        <button v-if="existing" class="btn btn-danger btn-sm" :disabled="saving" @click="confirmDelete = true">{{ t('avatar.editor.delete') }}</button>
        <button class="btn btn-teal" :disabled="saving || !dirty && !!existing" @click="save">{{ t('avatar.editor.save') }}</button>
      </div>
    </footer>

    <AppDialog v-if="confirmDelete" labelledby="ale-del" overlay-class="overlay" panel-class="modal" panel-style="max-width:440px;width:100%" @close="confirmDelete = false">
      <div class="modal-head"><span id="ale-del" class="modal-title">{{ t('avatar.editor.delete') }}</span></div>
      <p class="ale-dialog-text">{{ t('avatar.editor.delete_confirm') }}</p>
      <div class="modal-foot">
        <button class="btn btn-white" @click="confirmDelete = false">{{ t('general.cancel') }}</button>
        <button class="btn btn-danger" :disabled="saving" @click="remove">{{ t('avatar.editor.delete') }}</button>
      </div>
    </AppDialog>

    <AppDialog v-if="confirmGenerate" labelledby="ale-gen" overlay-class="overlay" panel-class="modal" panel-style="max-width:440px;width:100%" @close="confirmGenerate = false">
      <div class="modal-head"><span id="ale-gen" class="modal-title">{{ t('avatar.editor.gen_btn') }}</span></div>
      <p class="ale-dialog-text">{{ t('avatar.editor.gen_replace') }}</p>
      <div class="modal-foot">
        <button class="btn btn-white" @click="confirmGenerate = false">{{ t('general.cancel') }}</button>
        <button class="btn btn-teal" @click="generate">{{ t('avatar.editor.gen_btn') }}</button>
      </div>
    </AppDialog>

    <AppDialog v-if="confirmClose" labelledby="ale-close" overlay-class="overlay" panel-class="modal" panel-style="max-width:420px;width:100%" @close="confirmClose = false">
      <div class="modal-head"><span id="ale-close" class="modal-title">{{ t('avatar.editor.discard') }}</span></div>
      <p class="ale-dialog-text">{{ t('avatar.editor.unsaved') }}</p>
      <div class="modal-foot">
        <button class="btn btn-white" @click="confirmClose = false">{{ t('general.cancel') }}</button>
        <button class="btn btn-danger" @click="emit('close')">{{ t('avatar.back_to_lecture') }}</button>
      </div>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useToast } from '~/composables/useToast'
import { avatarErrorMessage, useAvatarLessonsSvc, type AvatarLanguage, type AvatarLesson } from '~/services/avatarLessons'

interface EditSlide { key: number; title: string; pointsText: string; notes: string; narration: string; image: string }

const props = defineProps<{
  lectureId: number
  existing: AvatarLesson | null
  /** Подсказка для нового занятия: название лекции. */
  lectureTitle: string
}>()
const emit = defineEmits<{ (e: 'refresh'): void; (e: 'saved', lesson: AvatarLesson): void; (e: 'deleted'): void; (e: 'close'): void }>()

const { t } = useI18n()
const toast = useToast()
const svc = useAvatarLessonsSvc()

let keySeq = 0
const blank = (title = ''): EditSlide => ({ key: ++keySeq, title, pointsText: '', notes: '', narration: '', image: '' })
const fromLesson = (l: AvatarLesson): EditSlide[] =>
  l.slides.map(s => ({ key: ++keySeq, title: s.title, pointsText: s.points.join('\n'), notes: s.notes, narration: s.narration ?? '', image: s.image ?? '' }))

const tab = ref<'slides' | 'questions'>('slides')
const title = ref(props.existing?.title ?? props.lectureTitle)
const avatarName = ref(props.existing?.avatar_name ?? 'Жанар')
const language = ref<AvatarLanguage>(props.existing?.language ?? 'ru')
const published = ref(props.existing?.is_published ?? false)
const slides = ref<EditSlide[]>(props.existing ? fromLesson(props.existing) : [blank(props.lectureTitle)])
const saving = ref(false)
const confirmDelete = ref(false)
const confirmClose = ref(false)
const confirmGenerate = ref(false)
const generating = ref(false)
const genCount = ref(6)

const snapshot = () => JSON.stringify([title.value, avatarName.value, language.value, published.value,
  slides.value.map(s => [s.title, s.pointsText, s.notes, s.narration])])
const saved = ref(snapshot())
const dirty = computed(() => snapshot() !== saved.value || !props.existing)

const addSlide = () => { if (slides.value.length < 30) slides.value.push(blank()) }
const removeSlide = (i: number) => { if (slides.value.length > 1) slides.value.splice(i, 1) }
const move = (i: number, d: -1 | 1) => {
  const j = i + d
  if (j < 0 || j >= slides.value.length) return
  const [item] = slides.value.splice(i, 1)
  slides.value.splice(j, 0, item)
}

// Если слайды уже наполнены, не затираем их молча.
const hasContent = () => slides.value.some(s => s.pointsText.trim() || s.notes.trim())
const requestGenerate = () => { hasContent() ? (confirmGenerate.value = true) : generate() }
const generate = async () => {
  confirmGenerate.value = false
  generating.value = true
  try {
    const draft = await svc.generate(props.lectureId, language.value, genCount.value)
    slides.value = draft.slides.map(s => ({ key: ++keySeq, title: s.title, pointsText: s.points.join('\n'), notes: s.notes, narration: '', image: '' }))
    if (draft.title && !title.value.trim()) title.value = draft.title
    toast.ok(t('avatar.editor.gen_done'))
  } catch (e) {
    toast.err(avatarErrorMessage(e, t('avatar.editor.gen_failed')))
  } finally {
    generating.value = false
  }
}

// Статус записи видео: пока идёт запись, подтягиваем свежие данные с сервера.
const renderStatus = computed(() => props.existing?.render_status ?? 'none')
const recorded = computed(() => (props.existing?.videos ?? []).filter(Boolean).length)
const busyRender = ref(false)
const record = async (force: boolean) => {
  if (!props.existing) return
  busyRender.value = true
  try { emit('saved', await svc.render(props.existing.id, force)) }
  catch (e) { toast.err(avatarErrorMessage(e, t('avatar.render.failed'))) }
  finally { busyRender.value = false }
}
let pollTimer: ReturnType<typeof setInterval> | undefined
watch(renderStatus, (st) => {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = undefined }
  if (st === 'pending' || st === 'rendering') pollTimer = setInterval(() => emit('refresh'), 5000)
}, { immediate: true })
onBeforeUnmount(() => { if (pollTimer) clearInterval(pollTimer) })
// Запись закончилась: подтягиваем тексты озвучки, которые сервер написал сам.
watch(renderStatus, (st, prev) => {
  if (st === 'ready' && prev && prev !== 'ready' && !dirty.value && props.existing) {
    slides.value = fromLesson(props.existing)
    saved.value = snapshot()
  }
})

const requestClose = () => { dirty.value && props.existing ? (confirmClose.value = true) : emit('close') }

const save = async () => {
  if (slides.value.some(s => !s.title.trim())) { toast.err(t('avatar.editor.need_title')); return }
  saving.value = true
  try {
    const lesson = await svc.save(props.lectureId, {
      title: title.value.trim(),
      avatar_name: avatarName.value.trim() || 'Жанар',
      language: language.value,
      is_published: published.value,
      slides: slides.value.map(s => ({
        title: s.title.trim(),
        points: s.pointsText.split('\n').map(p => p.trim()).filter(Boolean),
        notes: s.notes.trim(),
        narration: s.narration.trim(),
        image: s.image,
      })),
    })
    saved.value = snapshot()
    toast.ok(t('avatar.editor.saved'))
    emit('saved', lesson)
  } catch (e) {
    toast.err(avatarErrorMessage(e, t('avatar.editor.save_failed')))
  } finally {
    saving.value = false
  }
}

const remove = async () => {
  if (!props.existing) return
  saving.value = true
  try {
    await svc.remove(props.existing.id)
    confirmDelete.value = false
    toast.ok(t('avatar.editor.deleted'))
    emit('deleted')
  } catch (e) {
    toast.err(avatarErrorMessage(e, t('avatar.editor.save_failed')))
  } finally {
    saving.value = false
  }
}

// Закрытие вкладки с несохранёнными правками.
const beforeUnload = (e: BeforeUnloadEvent) => { if (dirty.value && props.existing) { e.preventDefault(); e.returnValue = '' } }
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
</script>

<style scoped>
.ale { height: 100%; display: flex; flex-direction: column; background: var(--surface); min-height: 0; }
.ale-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 22px 26px 12px; }
.ale-title { font-size: 22px; font-weight: 770; letter-spacing: -.03em; color: var(--text1); }
.ale-meta { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
.ale-chip { font-size: 12px; font-weight: 650; padding: 3px 10px; border-radius: 999px; background: var(--surface2); color: var(--text3); }
.ale-chip[data-published='true'] { background: var(--green-l); color: var(--green); }
.ale-unsaved { font-size: 12px; font-weight: 600; color: var(--text4); }

.ale-tabs { display: flex; gap: 6px; padding: 0 26px 10px; }
.ale-tabs button { padding: 7px 14px; border-radius: 999px; font-size: 13px; font-weight: 650; color: var(--text3); transition: background .15s, color .15s; }
.ale-tabs button:hover { background: var(--glass2); }
.ale-tabs button.on { background: var(--teal-l); color: var(--teal-d); }

.ale-body { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 26px 28px; display: flex; flex-direction: column; gap: 14px; }
.ale-card, .ale-slide { background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-xl); padding: 16px; display: flex; flex-direction: column; gap: 14px; }
.ale-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.ale-field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 650; color: var(--text3); min-width: 0; }
.ale-field small { font-size: 12px; font-weight: 500; color: var(--text4); line-height: 1.4; }
.ale-section { display: flex; align-items: center; gap: 8px; margin-top: 4px; font-size: 15px; font-weight: 750; color: var(--text1); }
.ale-section em { font-style: normal; font-size: 12px; font-weight: 700; color: var(--text3); background: var(--surface2); padding: 2px 9px; border-radius: 999px; }
.ale-slides { display: flex; flex-direction: column; gap: 12px; }
.ale-slide-head { display: flex; align-items: center; gap: 10px; }
.ale-num { flex-shrink: 0; width: 28px; height: 28px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 750; color: #fff; background: linear-gradient(135deg, var(--teal), var(--teal-d)); }
.ale-slide-title { font-weight: 650; }
.ale-slide-actions { display: flex; gap: 2px; flex-shrink: 0; }
.ale-icon { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: 9px; color: var(--text3); transition: background .15s, color .15s; }
.ale-icon:hover:not(:disabled) { background: var(--glass2); color: var(--text1); }
.ale-icon.danger:hover:not(:disabled) { background: var(--red-l); color: var(--red); }
.ale-icon:disabled { opacity: .3; cursor: not-allowed; }
.ale-add { align-self: flex-start; }
.ale-gen { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px 16px; border-radius: var(--r-xl); background: linear-gradient(135deg, var(--teal-l), transparent 80%), var(--bg); border: 1px solid var(--teal-m); }
.ale-gen-text { flex: 1; min-width: 200px; display: flex; flex-direction: column; gap: 3px; font-size: 14px; color: var(--text1); }
.ale-gen-text small { font-size: 12.5px; color: var(--text3); line-height: 1.4; }
.ale-gen-count { width: auto; }
.ale-spin { width: 14px; height: 14px; border: 2px solid var(--border2); border-top-color: var(--teal); border-radius: 50%; animation: spin .7s linear infinite; }
.ale-ta { resize: vertical; line-height: 1.5; min-height: 70px; font-weight: 400; color: var(--text1); }

.ale-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding: 14px 26px; border-top: 1px solid var(--border); background: var(--surface); }
.ale-publish { display: flex; align-items: flex-start; gap: 10px; cursor: pointer; }
.ale-publish input { width: 18px; height: 18px; margin-top: 2px; accent-color: var(--teal); }
.ale-publish span { display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: var(--text1); }
.ale-publish small { font-size: 12px; color: var(--text4); }
.ale-foot-actions { display: flex; gap: 10px; align-items: center; }
.ale-dialog-text { font-size: 14px; line-height: 1.5; color: var(--text2); }

.ale-list-enter-active, .ale-list-leave-active { transition: opacity .2s ease, transform .24s cubic-bezier(.22,1,.36,1); }
.ale-list-enter-from, .ale-list-leave-to { opacity: 0; transform: translateY(8px); }
.ale-list-move { transition: transform .26s cubic-bezier(.22,1,.36,1); }

@media (max-width: 768px) {
  .ale-head, .ale-tabs, .ale-foot { padding-left: 16px; padding-right: 16px; }
  .ale-body { padding: 8px 16px 24px; }
  .ale-row { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .ale-list-enter-active, .ale-list-leave-active, .ale-list-move { transition: none; }
}
.ale-render { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 16px; border-radius: var(--r-lg); background: var(--bg); border: 1px solid var(--border); }
.ale-render[data-status='ready'] { border-color: var(--teal-m); }
.ale-render[data-status='failed'] { border-color: var(--red); }
.ale-render small { display: block; margin-top: 2px; color: var(--text3); }
.ale-thumb { width: 100%; max-width: 360px; border-radius: var(--r-md); border: 1px solid var(--border); display: block; }
</style>
