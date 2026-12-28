<template>
  <div class="workspace">
    <div class="workspace-inner">
      <button class="back-link" type="button" :disabled="busy" @click="goBack">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>
        {{ t('lectureCreate.back') }}
      </button>
      <header class="page-head">
        <div>
          <p v-if="subject" class="subject-name">{{ subject.name }}</p>
          <h1>{{ t('lectureCreate.title') }}</h1>
          <p class="intro">{{ t('lectureCreate.intro') }}</p>
        </div>
      </header>

      <div v-if="loading" class="empty-state" role="status"><div class="spin-ring"></div></div>
      <div v-else-if="!allowed" class="empty-state">
        <p>{{ t(loadError ? 'lectureCreate.loadFailed' : 'lectureCreate.unavailable') }}</p>
        <button v-if="loadError" class="btn btn-teal" @click="loadSubject">{{ t('avatar.materials.retry') }}</button>
        <button class="btn btn-white" @click="goBack">{{ t('lectureCreate.back') }}</button>
      </div>

      <form v-else class="workspace-grid" @submit.prevent="publish">
        <div class="form-column" :inert="busy || undefined">
          <fieldset class="format-section">
            <legend>{{ t('lectureCreate.format') }}</legend>
            <div class="format-grid">
              <label class="format-card" :class="{ selected: format === 'ordinary' }">
                <input v-model="format" type="radio" value="ordinary" name="lecture-format" />
                <span class="card-top">
                  <span class="format-art" aria-hidden="true">
                    <svg viewBox="0 0 78 52" fill="none">
                      <rect x="5" y="4" width="65" height="39" rx="4" stroke="currentColor" stroke-width="2"/>
                      <path d="M15 15h30M15 22h42M15 28h34M31 44v4m14-4v4m-20 0h26" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                  </span>
                  <span class="radio-mark" aria-hidden="true"></span>
                </span>
                <strong>{{ t('lectureCreate.ordinary') }}</strong>
                <span class="card-description">{{ t('lectureCreate.ordinaryHint') }}</span>
              </label>
              <label class="format-card" :class="{ selected: format === 'avatar' }">
                <input v-model="format" type="radio" value="avatar" name="lecture-format" />
                <span class="card-top">
                  <span class="format-art" aria-hidden="true">
                    <svg viewBox="0 0 78 52" fill="none">
                      <rect x="4" y="4" width="65" height="39" rx="4" stroke="currentColor" stroke-width="2"/>
                      <path d="M13 15h25m-25 7h19m-19 7h14M29 44v4m14-4v4m-20 0h26" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                      <circle cx="59" cy="31" r="15" fill="var(--art-bg)" stroke="currentColor" stroke-width="2"/>
                      <circle cx="59" cy="27" r="4" stroke="currentColor" stroke-width="1.8"/>
                      <path d="M50 40c1-5 5-7 9-7s8 2 9 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                    </svg>
                  </span>
                  <span class="radio-mark" aria-hidden="true"></span>
                </span>
                <strong>{{ t('lectureCreate.avatar') }}</strong>
                <span class="card-description">{{ t('lectureCreate.avatarHint') }}</span>
              </label>
            </div>
          </fieldset>

          <section class="form-section">
            <h2>{{ t('lectureCreate.details') }}</h2>
            <label class="field">
              <span>{{ t('lectureCreate.topic') }}</span>
              <input v-model="title" class="text-input" maxlength="160" required :placeholder="t('lectureCreate.topicPh')" />
            </label>
            <label class="field">
              <span>{{ t('lectureCreate.description') }} <small>{{ t('lectureCreate.optional') }}</small></span>
              <textarea v-model="description" class="text-input" rows="2" :placeholder="t('lectureCreate.descriptionPh')"></textarea>
            </label>
          </section>

          <section class="form-section">
            <h2>{{ t('lectureCreate.materials') }}</h2>
            <p v-if="format === 'avatar'" class="section-hint">{{ t('lectureCreate.avatarMaterials') }}</p>
            <div v-if="format === 'avatar'" class="material-grid">
              <LectureMaterialUpload v-for="kind in kinds" :key="kind" :kind="kind"
                :file="files[selection[kind]] || null" :selected-index="selection[kind]"
                :options="candidates(kind).map(index => ({ index, name: files[index].name }))"
                @pick="setMaterial(kind, $event)" @select="selection[kind] = $event"
                @remove="removeFile(selection[kind])" />
            </div>
            <label v-else class="drop-zone" :class="{ dragging: drag }"
              @dragover.prevent="drag = true" @dragleave.prevent="drag = false" @drop.prevent="onDrop">
              <input type="file" multiple :accept="ACCEPT_ATTR" @change="onPick" />
              <span class="upload-icon" aria-hidden="true">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>
              </span>
              <span><b>{{ t('lectureCreate.upload') }}</b> {{ t('lectureCreate.drop') }}</span>
              <small>PDF, PPTX, DOCX, TXT, PNG, MP4</small>
            </label>
            <ul v-if="format === 'ordinary' && files.length" class="file-list">
              <li v-for="(file, i) in files" :key="i">
                <span class="file-ext">{{ file.name.split('.').pop()?.toUpperCase() }}</span>
                <span class="file-name">{{ file.name }}</span>
                <button type="button" class="remove-file" :aria-label="t('lectureCreate.remove') + ': ' + file.name" @click="removeFile(i)">×</button>
              </li>
            </ul>
            <details v-if="format === 'avatar'" class="extra-files">
              <summary>{{ t('lectureCreate.extra') }} <small>{{ t('lectureCreate.optional') }}</small></summary>
              <label class="extra-upload">
                <input type="file" multiple :accept="ACCEPT_ATTR" @change="onPick" />
                {{ t('lectureCreate.upload') }}
              </label>
              <ul v-if="extras.length" class="file-list">
                <li v-for="index in extras" :key="index">
                  <span class="file-name">{{ files[index].name }}</span>
                  <button type="button" class="remove-file" :aria-label="t('lectureCreate.remove') + ': ' + files[index].name" @click="removeFile(index)">×</button>
                </li>
              </ul>
            </details>
          </section>

          <section v-if="format === 'avatar'" class="form-section">
            <h2>{{ t('avatar.materials.settings') }}</h2>
            <div class="material-grid">
              <label class="field">
                <span>{{ t('lectureCreate.language') }}</span>
                <select v-model="language" class="text-input">
                  <option value="ru">Русский</option>
                  <option value="en">English</option>
                  <option value="kk">Қазақша</option>
                </select>
              </label>
            </div>
            <p v-if="oversized" class="error-text" role="alert">{{ t('lectureCreate.size') }}</p>
          </section>
        </div>

        <aside class="summary">
          <div class="lecture-preview">
            <div class="preview-screen" aria-hidden="true">
              <svg viewBox="0 0 180 80" fill="none">
                <rect x="32" y="5" width="116" height="66" rx="5" stroke="currentColor" stroke-width="1.5"/>
                <path d="M45 19h52M45 29h75M45 38h58M45 51h39" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                <g v-if="format === 'avatar'">
                  <circle cx="136" cy="59" r="15" fill="#174753" stroke="currentColor" stroke-width="1.5"/>
                  <circle cx="136" cy="55" r="4" stroke="currentColor" stroke-width="1.5"/>
                  <path d="M127 68c2-5 5-7 9-7s7 2 9 7" stroke="currentColor" stroke-width="1.5"/>
                </g>
              </svg>
            </div>
            <div class="preview-caption">
              <small>{{ t('lectureCreate.preview') }}</small>
              <strong>{{ title.trim() || t('lectureCreate.untitled') }}</strong>
              <span>{{ t(format === 'ordinary' ? 'lectureCreate.ordinary' : 'lectureCreate.avatar') }}</span>
            </div>
          </div>
          <h2>{{ t('lectureCreate.summary') }}</h2>
          <dl>
            <div><dt>{{ t('lectureCreate.subject') }}</dt><dd>{{ subject?.name }}</dd></div>
            <div><dt>{{ t('lectureCreate.formatLabel') }}</dt><dd>{{ t(format === 'ordinary' ? 'lectureCreate.ordinary' : 'lectureCreate.avatar') }}</dd></div>
            <div><dt>{{ t('lectureCreate.files') }}</dt><dd>{{ files.length }}</dd></div>
          </dl>
          <p v-if="busy" class="section-hint" role="status">{{ t(phase === 'recording' ? 'lectureCreate.recording' : 'lectureCreate.uploading') }}</p>
          <button class="btn btn-teal publish" type="submit" :disabled="busy || !title.trim() || (format === 'avatar' && !materialsReady)">
            <span v-if="busy" class="button-spinner"></span>
            {{ t('lectureCreate.publish') }}
          </button>
          <button class="cancel" type="button" :disabled="busy" @click="goBack">{{ t('general.cancel') }}</button>
        </aside>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useRoute, useRouter } from '#app'
import { useI18n } from '~/composables/useI18n'
import { useAuth } from '~/composables/useAuth'
import { useAuthStore } from '~/stores/auth.store'
import { useToast } from '~/composables/useToast'
import { ACCEPT_ATTR, validateFiles } from '~/composables/useFileUploadValidation'
import { useClassesSvc, type ClassResponse } from '~/services/classes'
import { usePostsSvc } from '~/services/posts'
import { useUploadSvc } from '~/services/uploads'
import { avatarErrorMessage, useAvatarLessonsSvc, type AvatarLanguage } from '~/services/avatarLessons'
import { materialKind, MAX_AVATAR_FILE_BYTES } from '~/utils/avatar/materials'

definePageMeta({ layout: 'default' })
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const auth = useAuthStore()
const { fetchMe } = useAuth()
const toast = useToast()
const classesSvc = useClassesSvc()
const postsSvc = usePostsSvc()
const uploadSvc = useUploadSvc()
const avatarSvc = useAvatarLessonsSvc()
const classId = computed(() => Number(route.params.classId))
const subject = ref<ClassResponse | null>(null)
const loading = ref(true)
const loadError = ref(false)
const allowed = computed(() => !!subject.value && auth.isTeacher &&
  (auth.isAdmin || subject.value.created_by === auth.user?.id) && !subject.value.is_archived_for_user)
const format = ref<'ordinary' | 'avatar'>('ordinary')
const title = ref('')
const description = ref('')
const files = ref<File[]>([])
const language = ref<AvatarLanguage>('ru')
const kinds = ['presentation', 'script'] as const
type Kind = typeof kinds[number]
const selection = ref<Record<Kind, number>>({ presentation: -1, script: -1 })
const candidates = (kind: Kind) => files.value.flatMap((file, i) => materialKind(file.name) === kind ? [i] : [])
watch(files, () => {
  for (const kind of kinds) {
    const choices = candidates(kind)
    if (choices.length === 1) selection.value[kind] = choices[0]
    else if (!choices.includes(selection.value[kind])) selection.value[kind] = -1
  }
})
const oversized = computed(() => kinds.some(kind => (files.value[selection.value[kind]]?.size ?? 0) > MAX_AVATAR_FILE_BYTES))
const materialsReady = computed(() => kinds.every(kind => candidates(kind).includes(selection.value[kind])) && !oversized.value)
const extras = computed(() => files.value.flatMap((_, index) =>
  kinds.some(kind => selection.value[kind] === index) ? [] : [index]))
const drag = ref(false)
const busy = ref(false)
const phase = ref<'uploading' | 'recording'>('uploading')
const finished = ref(false)
const dirty = computed(() => !!title.value.trim() || !!description.value.trim() || !!files.value.length || format.value !== 'ordinary')

const loadSubject = async () => {
  loading.value = true
  loadError.value = false
  try {
    if (!auth.user && auth.token) await fetchMe()
    subject.value = await classesSvc.get(classId.value)
  } catch { subject.value = null; loadError.value = true }
  finally { loading.value = false }
}
onMounted(loadSubject)
const addFiles = (incoming: File[]) => {
  if (busy.value) return
  const unique = incoming.filter(f => !files.value.some(x => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified))
  const { ok, rejected } = validateFiles(unique, { alreadySelected: files.value.length })
  for (const item of rejected) toast.err(item.name + ': ' + item.reason)
  files.value = [...files.value, ...ok]
}
const setMaterial = (kind: Kind, file: File) => {
  if (busy.value) return
  if (materialKind(file.name) !== kind) { toast.err(t('lectureCreate.wrongType')); return }
  if (file.size > MAX_AVATAR_FILE_BYTES) { toast.err(t('lectureCreate.size')); return }
  const existing = files.value.findIndex(x =>
    x.name === file.name && x.size === file.size && x.lastModified === file.lastModified)
  if (existing >= 0) { selection.value[kind] = existing; return }
  const index = selection.value[kind]
  const { ok, rejected } = validateFiles([file], { alreadySelected: files.value.length - (index >= 0 ? 1 : 0) })
  if (!ok.length) { if (rejected[0]) toast.err(file.name + ': ' + rejected[0].reason); return }
  const next = [...files.value]
  if (index >= 0) next[index] = file
  else next.push(file)
  selection.value[kind] = index >= 0 ? index : next.length - 1
  files.value = next
}
const onPick = (event: Event) => {
  const input = event.target as HTMLInputElement
  addFiles(Array.from(input.files || []))
  input.value = ''
}
const onDrop = (event: DragEvent) => { drag.value = false; addFiles(Array.from(event.dataTransfer?.files || [])) }
const removeFile = (i: number) => {
  // Сохраняем выбранный файл при сдвиге индексов.
  for (const kind of kinds) {
    if (selection.value[kind] === i) selection.value[kind] = -1
    else if (selection.value[kind] > i) selection.value[kind]--
  }
  files.value = files.value.filter((_, index) => index !== i)
}
const goBack = () => router.push('/classes/' + classId.value + '?tab=lectures')
onBeforeRouteLeave(() => {
  if (finished.value) return true
  if (busy.value) return false
  return !dirty.value || window.confirm(t('lectureCreate.leave'))
})
const beforeUnload = (event: BeforeUnloadEvent) => {
  if (!finished.value && (dirty.value || busy.value)) { event.preventDefault(); event.returnValue = '' }
}
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))

const publish = async () => {
  if (!allowed.value || busy.value || !title.value.trim() || (format.value === 'avatar' && !materialsReady.value)) return
  busy.value = true
  phase.value = 'uploading'
  try {
    const urls: string[] = []
    for (const file of files.value) {
      const { file_url } = await uploadSvc.upload(file)
      if (!file_url) throw new Error('upload_failed')
      urls.push(file_url)
    }
    const body = JSON.stringify({
      content: description.value,
      ...(urls.length ? { files: urls.map((url, i) => url + '#' + encodeURIComponent(files.value[i].name)) } : {}),
    })
    const post = await postsSvc.create('[LECTURE][' + classId.value + '] ' + title.value.trim(), body)
    if (format.value === 'avatar') {
      phase.value = 'recording'
      try {
        await avatarSvc.importMaterials(post.id, {
          presentation_url: urls[selection.value.presentation], script_url: urls[selection.value.script],
          language: language.value, avatar_name: 'Жанар', publish: true,
        })
      } catch (e) {
        toast.err(avatarErrorMessage(e, t('lectureCreate.recordFailed')))
      }
    }
    toast.ok(t('lectureCreate.published'))
    finished.value = true
    await router.push('/classes/' + classId.value + '/lecture/' + post.id + (format.value === 'avatar' ? '/avatar-edit' : ''))
  } catch (e) { toast.err(avatarErrorMessage(e, t('lectureCreate.failed'))) }
  finally { busy.value = false }
}
</script>

<style scoped>
.workspace { flex: 1; min-height: 0; overflow-y: auto; background: var(--bg); }
.workspace-inner { width: min(100%, 1370px); margin: 0 auto; padding: 28px clamp(20px, 4vw, 64px) 48px; }
.back-link { display: inline-flex; align-items: center; gap: 5px; color: var(--text3); font-size: 14px; font-weight: 600; }
.back-link:hover, .cancel:hover { color: var(--teal-d); }
.page-head { margin: 22px 0 30px; }
.subject-name { color: var(--teal-d); font-size: 14px; font-weight: 650; margin-bottom: 5px; }
h1 { color: var(--text1); font-size: clamp(28px, 3.4vw, 42px); font-weight: 760; line-height: 1.15; letter-spacing: -.045em; }
.intro, .section-hint { color: var(--text3); font-size: 15px; line-height: 1.55; }
.intro { margin-top: 8px; }
.workspace-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(250px, 310px); gap: clamp(24px, 3.5vw, 52px); align-items: start; }
.form-column { min-width: 0; display: flex; flex-direction: column; gap: 23px; }
fieldset { min-width: 0; border: 0; padding: 0; margin: 0; }
legend, h2 { color: var(--text1); font-size: 19px; font-weight: 730; letter-spacing: -.025em; }
legend { margin-bottom: 13px; }
.format-grid, .material-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.format-card { position: relative; cursor: pointer; display: grid; grid-template-columns: 46px minmax(0, 1fr) 19px; grid-template-rows: auto auto; gap: 3px 10px; align-items: center; padding: 15px; background: var(--surface); border: 1.5px solid var(--border2); border-radius: 14px; min-width: 0; }
.format-card.selected { border-color: var(--teal); background: color-mix(in srgb, var(--teal-l) 24%, var(--surface)); }
.format-card:has(input:focus-visible), .drop-zone:has(input:focus-visible) { outline: 3px solid var(--teal); outline-offset: 3px; }
.format-card input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.card-top { display: contents; }
.format-art { --art-bg: var(--surface2); grid-column: 1; grid-row: 1 / 3; display: grid; place-items: center; width: 46px; height: 44px; padding: 4px; border-radius: 10px; background: var(--surface2); color: var(--text3); }
.selected .format-art { --art-bg: var(--teal-l); background: var(--teal-l); color: var(--teal-d); }
.format-art svg { width: 100%; height: 100%; }
.radio-mark { grid-column: 3; grid-row: 1; width: 19px; height: 19px; border: 1.5px solid var(--border2); border-radius: 50%; }
.selected .radio-mark { border: 5px solid var(--teal); background: var(--surface); }
.format-card strong { grid-column: 2; grid-row: 1; align-self: end; color: var(--text1); font-size: 16px; font-weight: 720; }
.card-description { grid-column: 2 / 4; grid-row: 2; align-self: start; color: var(--text3); font-size: 13px; line-height: 1.4; }
.form-section { border-top: 1px solid var(--border); padding-top: 23px; display: flex; flex-direction: column; gap: 14px; }
.field { display: flex; flex-direction: column; gap: 7px; min-width: 0; color: var(--text1); font-size: 14px; font-weight: 650; }
.field small { color: var(--text4); font-size: 12px; font-weight: 500; margin-left: 4px; }
.text-input, .selected-file { width: 100%; min-width: 0; background: var(--surface); border: 1px solid var(--border2); border-radius: 10px; padding: 11px 13px; color: var(--text1); font-size: 15px; font-weight: 450; }
.text-input:focus { outline: 2px solid var(--teal); outline-offset: 1px; }
textarea.text-input { resize: vertical; line-height: 1.55; min-height: 95px; }
.drop-zone { position: relative; display: flex; flex-direction: column; align-items: center; gap: 7px; text-align: center; padding: 22px 14px; border: 1.5px dashed var(--border2); border-radius: 14px; background: var(--surface); color: var(--text3); cursor: pointer; font-size: 14px; }
.drop-zone.dragging, .drop-zone:hover { border-color: var(--teal); background: color-mix(in srgb, var(--teal-l) 20%, var(--surface)); }
.drop-zone input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.drop-zone b { color: var(--teal-d); }
.drop-zone small { color: var(--text4); font-size: 12px; }
.upload-icon { color: var(--teal-d); margin-bottom: 2px; }
.file-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); overflow: hidden; }
.file-list li { display: flex; align-items: center; gap: 10px; padding: 10px 12px; }
.file-list li + li { border-top: 1px solid var(--border); }
.file-ext { color: var(--teal-d); background: var(--teal-l); padding: 4px 6px; border-radius: 6px; font-size: 11px; font-weight: 750; }
.file-name, .selected-file { overflow-wrap: anywhere; }
.extra-files { color: var(--text3); font-size: 14px; }
.extra-files summary { cursor: pointer; font-weight: 650; padding: 6px 0; }
.extra-files summary small { color: var(--text4); font-weight: 450; margin-left: 4px; }
.extra-upload { position: relative; display: inline-flex; margin: 8px 0; padding: 8px 12px; border: 1px solid var(--border2); border-radius: 9px; color: var(--teal-d); font-weight: 650; cursor: pointer; }
.extra-upload input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.extra-upload:has(input:focus-visible) { outline: 3px solid var(--teal); outline-offset: 2px; }
.file-name { flex: 1; min-width: 0; color: var(--text1); font-size: 14px; }
.remove-file { color: var(--text3); font-size: 22px; width: 32px; height: 32px; border-radius: 8px; }
.remove-file:hover { background: var(--surface2); }
.selected-file { color: var(--text3); font-weight: 450; }
.error-text { color: var(--red); font-size: 13px; }
.summary { position: sticky; top: 20px; display: flex; flex-direction: column; gap: 16px; padding: 21px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.summary h2 { font-size: 18px; }
.lecture-preview { border: 1px solid var(--border); border-radius: 12px; overflow: hidden; }
.preview-screen { height: 86px; display: flex; align-items: flex-end; padding: 8px 12px; background: #174753; color: #89c9c7; }
.preview-screen svg { width: 100%; height: 68px; }
.preview-caption { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 11px 12px 13px; }
.preview-caption small, .preview-caption span { font-size: 11px; color: var(--text3); }
.preview-caption strong { color: var(--text1); font-size: 15px; overflow-wrap: anywhere; }
.summary dl { display: flex; flex-direction: column; gap: 13px; margin: 0; padding: 15px 0; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
.summary dl div { display: flex; flex-direction: column; gap: 3px; }
.summary dt { color: var(--text4); font-size: 12px; }
.summary dd { margin: 0; color: var(--text1); font-size: 14px; font-weight: 650; overflow-wrap: anywhere; }
.publish { width: 100%; justify-content: center; min-height: 44px; }
.cancel { color: var(--text3); font-size: 14px; font-weight: 600; padding: 4px; }
.button-spinner { width: 15px; height: 15px; border: 2px solid rgba(255,255,255,.4); border-top-color: white; border-radius: 50%; animation: spin .7s linear infinite; }
.empty-state { padding: 30px 0; display: flex; align-items: flex-start; flex-direction: column; gap: 14px; color: var(--text3); }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-width: 1000px) { .workspace-grid { grid-template-columns: minmax(0, 1fr) 240px; gap: 20px; } }
@media (max-width: 850px) { .workspace-grid { grid-template-columns: 1fr; } .summary { position: static; } }
@media (max-width: 540px) {
  .workspace-inner { padding: 18px 16px 30px; }
  .page-head { margin: 16px 0 22px; }
  .format-grid, .material-grid { grid-template-columns: 1fr; }
  .format-card { padding: 13px 15px; }
  .form-column { gap: 21px; }
  .text-input { font-size: 16px; }
}
@media (prefers-reduced-motion: reduce) { .button-spinner { animation: none; } }
</style>
