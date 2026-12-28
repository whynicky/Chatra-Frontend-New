<template>
  <div class="editor">
    <header class="editor-head">
      <div class="heading">
        <span class="eyebrow">{{ t('avatar.editor.title_edit') }}</span>
        <h2>{{ lectureTitle }}</h2>
        <span v-if="lesson" class="chip" :class="{ published: lesson.is_published }">
          {{ lesson.is_published ? t('avatar.published') : t('avatar.draft') }}
        </span>
      </div>
      <button class="btn btn-white" :disabled="busy" @click="requestClose">{{ t('avatar.back_to_lecture') }}</button>
    </header>

    <nav v-if="lesson" class="tabs" :aria-label="t('avatar.editor.title_edit')">
      <button :class="{ active: tab === 'settings' }" @click="tab = 'settings'">{{ t('avatar.materials.settings') }}</button>
      <button :class="{ active: tab === 'questions' }" @click="tab = 'questions'">{{ t('avatar.editor.tab_questions') }}</button>
    </nav>

    <main class="editor-body">
      <AvatarQuestionsPanel v-if="tab === 'questions' && lesson" :lesson-id="lesson.id" />
      <template v-else>
        <div v-if="refreshError" class="status-panel" role="alert">
          <p>{{ t('avatar.materials.refresh_error') }}</p>
          <button class="btn btn-white" @click="emit('refresh')">{{ t('avatar.materials.retry') }}</button>
        </div>
        <section class="panel">
          <h3>{{ t('avatar.materials.title') }}</h3>
          <p class="hint">{{ t('avatar.materials.hint') }}</p>
          <div class="sources">
            <label v-for="kind in kinds" :key="kind" class="source">
              <span class="source-type">{{ extension(kind) }}</span>
              <span class="source-body">
                <strong>{{ t('avatar.materials.' + kind) }}</strong>
                <select v-if="options(kind).length > 1" v-model.number="selection[kind]" class="input" :disabled="busy">
                  <option :value="-1" disabled>{{ t('avatar.materials.choose') }}</option>
                  <option v-for="(file, i) in options(kind)" :key="file.url" :value="i">{{ file.name }}</option>
                </select>
                <small v-else>{{ options(kind)[0]?.name || t('avatar.materials.missing') }}</small>
              </span>
            </label>
          </div>
          <p v-if="!options('presentation').length || !options('script').length" class="hint">{{ t('avatar.materials.attach_hint') }}</p>
        </section>

        <section class="panel">
          <h3>{{ t('avatar.materials.settings') }}</h3>
          <div class="settings-grid">
            <label class="field">
              <span>{{ t('avatar.editor.name') }}</span>
              <input v-model="avatarName" class="input" maxlength="60" :disabled="busy" />
            </label>
            <label class="field">
              <span>{{ t('avatar.editor.language') }}</span>
              <select v-model="language" class="input" :disabled="busy">
                <option value="ru">Русский</option>
                <option value="en">English</option>
                <option value="kk">Қазақша</option>
              </select>
            </label>
          </div>
          <label class="publish">
            <input v-model="published" type="checkbox" :disabled="busy" />
            <span><strong>{{ t('avatar.editor.publish') }}</strong><small>{{ t('avatar.materials.publish_hint') }}</small></span>
          </label>
        </section>

        <section v-if="lesson" class="status-panel" :data-status="lesson.render_status" aria-live="polite">
          <strong>{{ t('avatar.render.title') }}</strong>
          <p>{{ t('avatar.render.' + lesson.render_status) }}</p>
          <p v-if="lesson.render_status === 'failed' && lesson.render_error">{{ lesson.render_error }}</p>
          <p v-if="lesson.render_status === 'rendering'">{{ lesson.videos.filter(Boolean).length }} / {{ lesson.slides.length }} {{ t('avatar.render.progress') }}</p>
          <button v-if="!recording" class="btn btn-white" :disabled="busy || dirty" @click="record">
            {{ lesson.render_status === 'ready' ? t('avatar.render.redo') : t('avatar.render.retry') }}
          </button>
        </section>
      </template>
    </main>

    <footer v-if="tab === 'settings'" class="editor-foot">
      <button v-if="lesson" class="btn btn-danger" :disabled="busy || recording" @click="dialog = 'delete'">{{ t('avatar.editor.delete') }}</button>
      <div class="actions">
        <button v-if="lesson" class="btn btn-white" :disabled="busy || recording || !dirty" @click="saveSettings">{{ t('avatar.materials.save_settings') }}</button>
        <button class="btn btn-teal" :disabled="busy || recording || !materialsReady" @click="lesson ? dialog = 'replace' : prepare()">
          {{ busy ? t('avatar.materials.preparing') : lesson ? t('avatar.materials.replace') : t('avatar.materials.prepare') }}
        </button>
      </div>
    </footer>

    <AppDialog v-if="dialog" labelledby="editor-confirm" overlay-class="overlay" panel-class="modal" panel-style="max-width:440px;width:100%" @close="dialog = null">
      <div class="modal-head"><span id="editor-confirm" class="modal-title">{{ dialogTitle }}</span></div>
      <p class="dialog-text">{{ dialogText }}</p>
      <div class="modal-foot">
        <button class="btn btn-white" @click="dialog = null">{{ t('general.cancel') }}</button>
        <button class="btn btn-danger" @click="confirm">{{ dialogTitle }}</button>
      </div>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useToast } from '~/composables/useToast'
import type { LectureFile } from '~/composables/useLectureData'
import { avatarErrorMessage, useAvatarLessonsSvc, type AvatarLanguage, type AvatarLesson } from '~/services/avatarLessons'
import { materialKind } from '~/utils/avatar/materials'

const props = defineProps<{ lectureId: number; lectureTitle: string; existing: AvatarLesson | null; files: LectureFile[]; refreshError: boolean }>()
const emit = defineEmits<{ refresh: []; saved: [lesson: AvatarLesson]; deleted: []; close: [] }>()
const { t } = useI18n()
const toast = useToast()
const svc = useAvatarLessonsSvc()
const lesson = shallowRef(props.existing)
watch(() => props.existing, value => { lesson.value = value })
const tab = ref<'settings' | 'questions'>('settings')
const dialog = ref<'replace' | 'delete' | 'close' | null>(null)
const busy = ref(false)
const avatarName = ref(props.existing?.avatar_name ?? 'Жанар')
const language = ref<AvatarLanguage>(props.existing?.language ?? 'ru')
const published = ref(props.existing?.is_published ?? true)
const snapshot = () => JSON.stringify([avatarName.value, language.value, published.value])
const saved = ref(snapshot())
const dirty = computed(() => saved.value !== snapshot())
const kinds = ['presentation', 'script'] as const
type Kind = typeof kinds[number]
const selection = ref<Record<Kind, number>>({ presentation: -1, script: -1 })
const options = (kind: Kind) => props.files.filter(file => materialKind(file.name) === kind)
const extension = (kind: Kind) => (options(kind)[selection.value[kind]]?.name.split('.').pop()
  || (kind === 'presentation' ? 'PPT' : 'TXT')).toUpperCase()
watch(() => props.files, () => {
  for (const kind of kinds) {
    const count = options(kind).length
    if (count === 1) selection.value[kind] = 0
    else if (selection.value[kind] >= count) selection.value[kind] = -1
  }
}, { immediate: true })
const materialsReady = computed(() => kinds.every(kind => !!options(kind)[selection.value[kind]]))
const recording = computed(() => ['pending', 'rendering'].includes(lesson.value?.render_status ?? ''))

let timer: ReturnType<typeof setInterval> | undefined
watch(recording, active => {
  if (timer) clearInterval(timer)
  timer = active ? setInterval(() => emit('refresh'), 5000) : undefined
}, { immediate: true })

const accept = (value: AvatarLesson) => {
  lesson.value = value
  saved.value = snapshot()
  emit('saved', value)
}
const prepare = async () => {
  dialog.value = null
  if (!materialsReady.value || busy.value || recording.value) return
  busy.value = true
  try {
    const value = await svc.importMaterials(props.lectureId, {
      presentation_url: options('presentation')[selection.value.presentation].url,
      script_url: options('script')[selection.value.script].url,
      language: language.value, avatar_name: avatarName.value.trim() || 'Жанар', publish: published.value,
    })
    accept(value)
    toast.ok(t('avatar.materials.queued'))
  } catch (e) { toast.err(avatarErrorMessage(e, 'Не удалось подготовить запись')) }
  finally { busy.value = false }
}
const saveSettings = async () => {
  if (!lesson.value || busy.value || recording.value) return
  busy.value = true
  try {
    const value = await svc.save(props.lectureId, {
      title: props.lectureTitle, avatar_name: avatarName.value.trim() || 'Жанар',
      language: language.value, is_published: published.value, slides: lesson.value.slides,
    })
    accept(value)
    toast.ok(t('avatar.editor.saved'))
  } catch (e) { toast.err(avatarErrorMessage(e, 'Не удалось сохранить настройки')) }
  finally { busy.value = false }
}
const record = async () => {
  if (!lesson.value || busy.value || recording.value) return
  busy.value = true
  try { accept(await svc.render(lesson.value.id, lesson.value.render_status === 'ready')) }
  catch (e) { toast.err(avatarErrorMessage(e, t('avatar.render.failed'))) }
  finally { busy.value = false }
}
const requestClose = () => { if (dirty.value) dialog.value = 'close'; else emit('close') }
const dialogTitle = computed(() => dialog.value === 'replace' ? t('avatar.materials.replace')
  : dialog.value === 'delete' ? t('avatar.editor.delete') : t('avatar.editor.discard'))
const dialogText = computed(() => dialog.value === 'replace' ? t('avatar.materials.replace_hint')
  : dialog.value === 'delete' ? t('avatar.editor.delete_confirm') : t('avatar.editor.unsaved'))
const confirm = async () => {
  const action = dialog.value
  dialog.value = null
  if (action === 'replace') { await prepare(); return }
  if (action === 'close') { emit('close'); return }
  if (action === 'delete' && lesson.value) {
    busy.value = true
    try { await svc.remove(lesson.value.id); toast.ok(t('avatar.editor.deleted')); emit('deleted') }
    catch (e) { toast.err(avatarErrorMessage(e, 'Не удалось удалить запись')) }
    finally { busy.value = false }
  }
}
const beforeUnload = (e: BeforeUnloadEvent) => { if (dirty.value || busy.value) { e.preventDefault(); e.returnValue = '' } }
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => { if (timer) clearInterval(timer); window.removeEventListener('beforeunload', beforeUnload) })
</script>

<style scoped>
.editor { height: 100%; min-height: 0; display: flex; flex-direction: column; background: var(--bg); container-type: inline-size; }
.editor-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 24px 28px 16px; background: var(--surface); }
.heading { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 7px; }
.eyebrow { color: var(--teal-d); font-size: 12px; font-weight: 750; }
h2 { color: var(--text1); font-size: clamp(20px, 3vw, 28px); font-weight: 760; letter-spacing: -.035em; overflow-wrap: anywhere; }
.chip { padding: 3px 10px; border-radius: 99px; color: var(--text3); background: var(--surface2); font-size: 12px; font-weight: 650; }
.chip.published { color: var(--green); background: var(--green-l); }
.tabs { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 28px 12px; background: var(--surface); border-bottom: 1px solid var(--border); }
.tabs button { padding: 8px 14px; border-radius: 99px; color: var(--text3); font-weight: 650; font-size: 13px; }
.tabs button.active { background: var(--teal-l); color: var(--teal-d); }
.editor-body { flex: 1; min-height: 0; overflow-y: auto; padding: 22px 28px; display: flex; flex-direction: column; gap: 16px; }
.panel, .status-panel { border: 1px solid var(--border); border-radius: var(--r-xl); background: var(--surface); padding: 20px; display: flex; flex-direction: column; gap: 12px; }
h3, .status-panel strong { color: var(--text1); font-size: 16px; font-weight: 750; }
.hint, .status-panel p, .field, .publish small, .source small { color: var(--text3); font-size: 13px; line-height: 1.5; }
.sources, .settings-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.source { display: flex; align-items: flex-start; gap: 10px; padding: 12px; border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--bg); min-width: 0; }
.source-type { border-radius: 8px; background: var(--teal-l); color: var(--teal-d); font-weight: 750; font-size: 11px; padding: 8px 6px; }
.source-body, .field, .publish span { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.source strong, .field span, .publish strong { font-size: 13px; font-weight: 680; color: var(--text1); }
.source small { overflow-wrap: anywhere; }
.publish { display: flex; align-items: flex-start; gap: 10px; cursor: pointer; }
.publish input { margin-top: 3px; accent-color: var(--teal); }
.status-panel { border-color: var(--teal-m); }
.status-panel .btn { align-self: flex-start; }
.editor-foot { display: flex; justify-content: space-between; gap: 12px; padding: 14px 28px; border-top: 1px solid var(--border); background: var(--surface); }
.actions { margin-left: auto; display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
.dialog-text { color: var(--text3); padding: 12px 20px; line-height: 1.5; }
@container (max-width: 640px) {
  .editor-head, .editor-body, .editor-foot { padding: 14px; }
  .editor-head, .editor-foot { flex-wrap: wrap; }
  .tabs { padding: 0 14px 10px; }
  .sources, .settings-grid { grid-template-columns: 1fr; }
  .panel, .status-panel { padding: 14px; }
}
</style>
