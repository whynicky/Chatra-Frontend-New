<template>
  <section class="material-card">
    <header class="material-head">
      <span class="material-icon" aria-hidden="true">
        <svg v-if="kind === 'presentation'" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21l4-4 4 4M7 9h6m-6 4h10"/>
        </svg>
        <svg v-else width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v6h5M8 13h7m-7 4h7"/>
        </svg>
      </span>
      <div>
        <h3>{{ t(kind === 'presentation' ? 'lectureCreate.filePresentation' : 'lectureCreate.fileScript') }}</h3>
        <p>{{ t(kind === 'presentation' ? 'lectureCreate.presentationHint' : 'lectureCreate.scriptHint') }}</p>
      </div>
    </header>
    <label class="upload-area" :class="{ dragging: drag, attached: file }"
      @dragover.prevent="drag = true" @dragleave.prevent="drag = false" @drop.prevent="onDrop">
      <input type="file" :accept="kind === 'presentation' ? '.pptx,.ppt,.pdf' : '.docx,.doc,.rtf,.txt,.md'"
        :aria-label="t(kind === 'presentation' ? 'lectureCreate.filePresentation' : 'lectureCreate.fileScript')" @change="onPick" />
      <template v-if="file">
        <strong class="filename">{{ file.name }}</strong>
        <span class="action">{{ t('lectureCreate.replace') }}</span>
      </template>
      <template v-else>
        <span class="action">{{ t('lectureCreate.upload') }}</span>
        <span>{{ t('lectureCreate.drop') }}</span>
      </template>
      <small>{{ kind === 'presentation' ? 'PPTX, PPT, PDF' : 'DOCX, DOC, RTF, TXT, MD' }}</small>
    </label>
    <div v-if="file || options.length > 1" class="card-controls">
      <select v-if="options.length > 1" class="file-select" :value="selectedIndex"
        :aria-label="t('lectureCreate.choose')" @change="$emit('select', Number(($event.target as HTMLSelectElement).value))">
        <option :value="-1" disabled>{{ t('lectureCreate.choose') }}</option>
        <option v-for="option in options" :key="option.index" :value="option.index">{{ option.name }}</option>
      </select>
      <button v-if="file" type="button" class="remove" @click="$emit('remove')">{{ t('lectureCreate.remove') }}</button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from '~/composables/useI18n'

defineProps<{ kind: 'presentation' | 'script'; file: File | null; selectedIndex: number; options: { index: number; name: string }[] }>()
const emit = defineEmits<{ pick: [file: File]; remove: []; select: [index: number] }>()
const { t } = useI18n()
const drag = ref(false)
const onPick = (event: Event) => {
  const input = event.target as HTMLInputElement
  if (input.files?.[0]) emit('pick', input.files[0])
  input.value = ''
}
const onDrop = (event: DragEvent) => {
  drag.value = false
  const file = event.dataTransfer?.files[0]
  if (file) emit('pick', file)
}
</script>

<style scoped>
.material-card { min-width: 0; display: flex; flex-direction: column; gap: 14px; padding: 17px; border: 1px solid var(--border2); border-radius: 16px; background: var(--surface); }
.material-head { display: flex; align-items: flex-start; gap: 11px; }
.material-icon { flex: none; width: 42px; height: 42px; display: grid; place-items: center; border-radius: 12px; color: var(--teal-d); background: var(--teal-l); }
h3 { color: var(--text1); font-size: 16px; font-weight: 720; line-height: 1.3; }
.material-head p { color: var(--text3); font-size: 13px; line-height: 1.45; margin-top: 3px; }
.upload-area { position: relative; display: flex; flex: 1; flex-direction: column; justify-content: center; align-items: center; gap: 3px; min-height: 112px; padding: 12px; border: 1.5px dashed var(--border2); border-radius: 11px; background: var(--bg); color: var(--text3); font-size: 13px; text-align: center; cursor: pointer; }
.upload-area:hover, .upload-area.dragging { border-color: var(--teal); }
.upload-area.attached { border-style: solid; border-color: var(--teal-m); }
.upload-area:has(input:focus-visible) { outline: 3px solid var(--teal); outline-offset: 2px; }
.upload-area input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.action { color: var(--teal-d); font-weight: 700; }
.upload-area small { color: var(--text4); font-size: 11px; margin-top: 4px; }
.filename { color: var(--text1); font-size: 14px; overflow-wrap: anywhere; max-width: 100%; }
.card-controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.file-select { min-width: 0; max-width: 100%; border: 1px solid var(--border2); border-radius: 8px; padding: 6px; color: var(--text1); background: var(--surface); font-size: 13px; }
.remove { color: var(--text3); font-size: 12px; font-weight: 650; padding: 4px; }
.remove:hover { color: var(--red); }
</style>
