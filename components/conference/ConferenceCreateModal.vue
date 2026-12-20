<template>
  <AppDialog overlay-class="overlay" panel-class="modal cf-modal" labelledby="cf-modal-title" describedby="cf-modal-sub" :busy="saving" @close="$emit('close')">
    <form class="cf" @submit.prevent="submit">
      <div class="cf-left">
        <header class="cf-head">
          <span class="cf-badge">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
          </span>
          <div>
            <h2 id="cf-modal-title">{{ conference ? t('conf.edit') : t('conf.create') }}</h2>
            <p id="cf-modal-sub">{{ t('conf.create_sub') }}</p>
          </div>
          <button type="button" class="cf-x" :aria-label="t('conf.cancel')" :disabled="saving" @click="$emit('close')"></button>
        </header>

        <div class="cf-scroll">
          <fieldset v-if="canPickAudience" class="fld">
            <legend class="lbl">{{ t('conf.audience') }}</legend>
            <div class="auds">
              <label :class="['aud', { on: audience === 'class' }]">
                <input v-model="audience" type="radio" name="cf-aud" value="class" />
                <span class="mi"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.870M16 3.130a4 4 0 010 7.750"/></svg></span>
                <b>{{ t('conf.aud_class') }}</b><small>{{ t('conf.aud_class_sub') }}</small>
              </label>
              <label :class="['aud', { on: audience === 'staff' }]">
                <input v-model="audience" type="radio" name="cf-aud" value="staff" />
                <span class="mi"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg></span>
                <b>{{ t('conf.aud_staff') }}</b><small>{{ t('conf.aud_staff_sub') }}</small>
              </label>
            </div>
          </fieldset>

          <label v-if="!conference && !fixedClass && !isStaff" class="fld">
            <span class="lbl">{{ t('conf.course') }}</span>
            <span class="inp">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.500 2H20v20H6.500A2.500 2.500 0 014 19.500v-15A2.500 2.500 0 016.500 2z"/><path d="M4 19.500A2.500 2.500 0 016.500 17H20"/></svg>
              <select v-model.number="classId" required>
                <option :value="0" disabled>—</option>
                <option v-for="c in classes" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </span>
          </label>

          <label v-if="!isStaff && classId" class="fld">
            <span class="lbl">{{ t('conf.avatar_lecture') }}</span>
            <span class="inp">
              <select v-model.number="avatarLessonId" :disabled="lessonsLoading || (!!conference && conference.status !== 'scheduled')">
                <option :value="0">{{ t('conf.avatar_lecture_none') }}</option>
                <option v-for="lesson in avatarLessons" :key="lesson.id" :value="lesson.id">
                  {{ lesson.title || t('avatar.card_title') }} · {{ lesson.avatar_name }}
                </option>
              </select>
            </span>
            <small class="cf-hint">{{ lessonsLoading ? t('conf.avatar_lecture_loading') : avatarLessons.length ? t('conf.avatar_lecture_hint') : t('conf.avatar_lecture_empty') }}</small>
          </label>

          <label class="fld">
            <span class="lbl">{{ t('conf.name') }}</span>
            <span class="inp">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.500 3.500a2.121 2.121 0 013 3L7 19l-4 1 1-4z"/></svg>
              <input v-model="title" maxlength="140" required :placeholder="t('conf.title_example')" data-dialog-autofocus />
            </span>
          </label>

          <fieldset class="fld" :disabled="!!conference && conference.status !== 'scheduled'">
            <legend class="lbl">{{ t('conf.format') }}</legend>
            <div class="modes">
              <label v-for="m in MODES" :key="m.key" :class="['mode', { on: mode === m.key }]">
                <input v-model="mode" type="radio" name="cf-mode" :value="m.key" />
                <span class="mi" v-html="m.icon"></span>
                <b>{{ t('conf.mode.' + m.key) }}</b>
                <small>{{ t('conf.mode_' + m.key + '_sub') }}</small>
              </label>
            </div>
          </fieldset>

          <div class="fld">
            <label class="lbl" for="cf-when">{{ t('conf.date_time') }}</label>
            <span class="inp">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              <input id="cf-when" v-model="scheduled" type="datetime-local" :disabled="!!conference && conference.status !== 'scheduled'" />
            </span>
            <div v-if="!conference || conference.status === 'scheduled'" class="chips">
              <button type="button" @click="quick(15)">{{ t('conf.q_15') }}</button>
              <button type="button" @click="quick(60)">{{ t('conf.q_hour') }}</button>
              <button type="button" @click="tomorrow">{{ t('conf.q_tomorrow') }}</button>
              <button v-if="scheduled" type="button" class="ghost" @click="scheduled = ''">{{ t('conf.q_none') }}</button>
            </div>
          </div>

          <div class="fld">
            <span class="lbl">{{ t('conf.duration') }}</span>
            <div class="chips big">
              <button v-for="m in DURATIONS" :key="m" type="button" :class="{ on: duration === m }" @click="duration = duration === m ? 0 : m">{{ durationLabel(m) }}</button>
            </div>
          </div>

          <label class="fld">
            <span class="lbl">{{ t('conf.description') }}</span>
            <textarea v-model="description" rows="3" maxlength="2000" :placeholder="t('conf.description_ph')"></textarea>
          </label>
        </div>

        <footer class="cf-foot">
          <button type="button" class="btn" :disabled="saving" @click="$emit('close')">{{ t('conf.cancel') }}</button>
          <button class="btn primary" :disabled="saving || !title.trim() || (!conference && !fixedClass && !isStaff && !classId)">
            <span v-if="saving" class="mini-spin"></span>{{ conference ? t('conf.save') : t('conf.create') }}
          </button>
        </footer>
      </div>

      <aside class="cf-right">
        <h3>{{ isStaff ? t('conf.preview_staff') : t('conf.preview') }}</h3>
        <div class="pv">
          <div class="pv-top">
            <span class="pv-status">{{ t('conf.status.scheduled') }}</span>
            <span class="pv-mode">{{ t('conf.mode.' + mode) }}</span>
          </div>
          <div :class="['pv-title', { empty: !title.trim() }]">{{ title.trim() || t('conf.title_ph') }}</div>
          <div v-if="isStaff" class="pv-sub lock"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>{{ t('conf.staff_only') }}</div>
          <div v-else-if="className" class="pv-sub">{{ className }}</div>
          <div class="pv-meta">
            <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>{{ whenPreview }}</span>
            <span v-if="duration"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>{{ durationLabel(duration) }}</span>
          </div>
        </div>

        <template v-if="!conference">
          <h3 class="after">{{ t('conf.after_title') }}</h3>
          <ul class="after-list">
            <li><i>✓</i>{{ isStaff ? t('conf.after_notify_staff') : t('conf.after_notify') }}</li>
            <li v-if="isStaff"><i>✓</i>{{ t('conf.after_private') }}</li>
            <li v-if="scheduled"><i>✓</i>{{ t('conf.after_remind') }}</li>
            <li><i>✓</i>{{ t('conf.after_link') }}</li>
          </ul>
        </template>
      </aside>
    </form>
  </AppDialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useAuthStore } from '~/stores/auth.store'
import { useToast } from '~/composables/useToast'
import { useConferencesSvc, toServerDate, toLocalInput, type Conference, type ConferenceMode } from '~/services/conferences'
import { useAvatarLessonsSvc, type AvatarLesson } from '~/services/avatarLessons'

const props = defineProps<{
  /** Фиксированный предмет (страница предмета). Без него показываем выбор. */
  fixedClass?: number | null
  classes?: { id: number; name: string }[]
  /** Если передан — режим редактирования. */
  conference?: Conference | null
}>()
const emit = defineEmits<{ close: []; saved: [c: Conference] }>()

const { t, lang } = useI18n()
const auth = useAuthStore()
const toast = useToast()
const svc = useConferencesSvc()
const avatarSvc = useAvatarLessonsSvc()
const DURATIONS = [30, 45, 60, 90, 120, 180]

const ICON = (inner: string) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
const MODES: { key: ConferenceMode; icon: string }[] = [
  { key: 'video', icon: ICON('<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/>') },
  { key: 'practice', icon: ICON('<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.870M16 3.130a4 4 0 010 7.750"/>') },
  { key: 'audio', icon: ICON('<path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8"/>') },
]

const classId = ref<number>(props.conference?.class_id || props.fixedClass || (props.classes?.length === 1 ? props.classes[0].id : 0))
const title = ref(props.conference?.title ?? '')
const description = ref(props.conference?.description ?? '')
const scheduled = ref(toLocalInput(props.conference?.scheduled_at ?? null))
const duration = ref<number>(props.conference?.duration_minutes ?? 0)
const mode = ref<ConferenceMode>(props.conference?.mode ?? 'video')
const avatarLessons = ref<AvatarLesson[]>([])
const avatarLessonId = ref(props.conference?.avatar_lesson_id ?? 0)
const lessonsLoading = ref(false)
// Выбор аудитории — только при создании «общей» конференции (не со страницы предмета и не при редактировании).
const canPickAudience = computed(() => !props.conference && !props.fixedClass && auth.isTeacher)
const audience = ref<'class' | 'staff'>(props.conference?.audience ?? 'class')
const isStaff = computed(() => audience.value === 'staff')
const saving = ref(false)

watch([classId, isStaff], async ([id, staff]) => {
  avatarLessons.value = []
  if (!id || staff) { avatarLessonId.value = 0; return }
  lessonsLoading.value = true
  try {
    avatarLessons.value = await avatarSvc.streamable(id)
    if (avatarLessonId.value && !avatarLessons.value.some(l => l.id === avatarLessonId.value)) avatarLessonId.value = 0
  } catch { avatarLessons.value = [] }
  finally { lessonsLoading.value = false }
}, { immediate: true })

const className = computed(() => props.classes?.find(c => c.id === (props.fixedClass || classId.value))?.name ?? '')
const locale = computed(() => (lang.value === 'kk' ? 'kk-KZ' : lang.value === 'en' ? 'en-GB' : 'ru-RU'))
const whenPreview = computed(() => scheduled.value
  ? new Date(scheduled.value).toLocaleString(locale.value, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
  : t('conf.q_none'))

const durationLabel = (m: number) =>
  m < 60 ? `${m} ${t('conf.unit_min')}` : `${m / 60 % 1 ? (m / 60).toFixed(1) : m / 60} ${t('conf.unit_h')}`

const pad = (n: number) => String(n).padStart(2, '0')
const toInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
const quick = (min: number) => { scheduled.value = toInput(new Date(Date.now() + min * 60000)) }
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); scheduled.value = toInput(d) }

const submit = async () => {
  saving.value = true
  try {
    const body = {
      mode: mode.value,
      avatar_lesson_id: avatarLessonId.value || null,
      title: title.value.trim(),
      description: description.value.trim(),
      scheduled_at: scheduled.value ? toServerDate(scheduled.value) : null,
      duration_minutes: duration.value || null,
    }
    const saved = props.conference
      ? await svc.update(props.conference.id, body)
      : await svc.create({ ...body, audience: isStaff.value ? 'staff' : 'class', class_id: isStaff.value ? null : (props.fixedClass || classId.value) })
    emit('saved', saved)
  } catch (e: any) {
    toast.err(e?.response?.data?.detail || t('conf.error'))
  } finally { saving.value = false }
}
</script>

<style>
.modal.cf-modal{width:min(940px,calc(100vw - 24px));max-width:none;padding:0;overflow:hidden;max-height:calc(100dvh - 32px);border-radius:28px}
.cf{display:grid;grid-template-columns:minmax(0,1fr) 330px;grid-template-rows:minmax(0,1fr);height:min(780px,calc(100dvh - 34px))}
.cf-left{display:flex;flex-direction:column;min-height:0;min-width:0}
.cf-head{display:flex;align-items:center;gap:14px;padding:26px 30px 8px}
.cf-badge{width:52px;height:52px;border-radius:16px;background:linear-gradient(135deg,#45d2e6,#0a93a8);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 10px 20px -8px rgba(10,147,168,.7)}
.cf-head h2{margin:0;font-size:22px;font-weight:800;letter-spacing:-.02em;color:var(--text1)}
.cf-head p{margin:2px 0 0;font-size:13px;color:var(--text3)}
.cf-x{margin-left:auto;width:36px;height:36px;border-radius:50%;border:0;background:var(--glass2);color:var(--text3);font-size:0;cursor:pointer;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;position:relative;transition:background .18s,color .18s}
.cf-x::before,.cf-x::after{content:'';position:absolute;width:14px;height:2px;border-radius:2px;background:currentColor}
.cf-x::before{transform:rotate(45deg)}
.cf-x::after{transform:rotate(-45deg)}
.cf-x:hover{background:var(--glass);color:var(--text1)}
.cf-scroll{flex:1;min-height:0;overflow-y:auto;padding:14px 30px 8px;display:grid;gap:18px;align-content:start}
.cf-hint{font-size:12px;line-height:1.45;color:var(--text3)}
.fld{display:grid;gap:8px;border:0;padding:0;margin:0;min-width:0}
.lbl{font-size:13px;font-weight:700;color:var(--text2);padding:0}
.inp{display:flex;align-items:center;gap:10px;padding:0 14px;border-radius:14px;border:1.5px solid var(--border2);background:var(--surface);color:var(--text4);transition:border-color .15s,box-shadow .15s}
.inp:focus-within{border-color:var(--teal);box-shadow:0 0 0 4px rgba(var(--teal-rgb),.14);color:var(--teal)}
.inp input,.inp select{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--text1);font:inherit;font-size:15px;padding:13px 0}
.cf textarea{width:100%;box-sizing:border-box;padding:13px 14px;border-radius:14px;border:1.5px solid var(--border2);background:var(--surface);color:var(--text1);font:inherit;font-size:14px;resize:vertical;outline:0}
.cf textarea:focus{border-color:var(--teal);box-shadow:0 0 0 4px rgba(var(--teal-rgb),.14)}
.auds{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.aud{position:relative;display:grid;grid-template-columns:40px 1fr;column-gap:12px;align-items:center;padding:12px 14px;border-radius:16px;border:1.5px solid var(--border2);background:var(--surface);cursor:pointer;transition:border-color .15s,background .15s}
.aud input{position:absolute;opacity:0;pointer-events:none}
.aud .mi{grid-row:1/3;width:40px;height:40px;border-radius:12px;background:var(--glass2);color:var(--text3);display:flex;align-items:center;justify-content:center}
.aud b{font-size:14px;color:var(--text1)}
.aud small{font-size:12px;color:var(--text3);line-height:1.3}
.aud:hover{border-color:rgba(var(--teal-rgb),.5)}
.aud.on{border-color:var(--teal);background:var(--teal-l)}
.aud.on .mi{background:var(--teal);color:#fff}
.aud:has(input:focus-visible){outline:3px solid rgba(var(--teal-rgb),.4)}
.pv-sub.lock{display:inline-flex;align-items:center;gap:6px;color:var(--teal-d);font-weight:600}
.modes{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.mode{position:relative;display:grid;gap:4px;align-content:start;padding:14px;border-radius:16px;border:1.5px solid var(--border2);background:var(--surface);cursor:pointer;transition:border-color .15s,background .15s,transform .15s}
.mode:hover{border-color:rgba(var(--teal-rgb),.5)}
.mode input{position:absolute;opacity:0;pointer-events:none}
.mode .mi{width:38px;height:38px;border-radius:12px;background:var(--glass2);color:var(--text3);display:flex;align-items:center;justify-content:center;margin-bottom:4px;transition:background .15s,color .15s}
.mode b{font-size:14px;color:var(--text1)}
.mode small{font-size:12px;color:var(--text3);line-height:1.35}
.mode.on{border-color:var(--teal);background:var(--teal-l)}
.mode.on .mi{background:var(--teal);color:#fff}
.mode:has(input:focus-visible){outline:3px solid rgba(var(--teal-rgb),.4)}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chips button{padding:7px 13px;border-radius:99px;border:1px solid var(--border2);background:var(--surface);color:var(--text2);font-size:13px;font-weight:600;cursor:pointer;transition:background .15s,border-color .15s}
.chips button:hover{border-color:var(--teal);color:var(--teal-d)}
.chips button.on{background:var(--teal);border-color:var(--teal);color:#fff}
.chips button.ghost{border-style:dashed;color:var(--text3)}
.chips.big button{padding:9px 16px;font-size:14px}
.cf-foot{display:flex;justify-content:flex-end;gap:10px;padding:16px 30px 24px;border-top:1px solid var(--border)}
.cf-foot .btn{padding:12px 22px;border-radius:99px;border:1px solid var(--border2);background:var(--surface);color:var(--text1);font-size:14px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:8px}
.cf-foot .btn.primary{background:var(--teal);border-color:var(--teal);color:#fff;box-shadow:0 10px 20px -8px rgba(var(--teal-rgb),.65)}
.cf-foot .btn:disabled{opacity:.5;cursor:default;box-shadow:none}
.mini-spin{width:14px;height:14px;border-radius:50%;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;animation:cfspin .7s linear infinite}
@keyframes cfspin{to{transform:rotate(360deg)}}

.cf-right{padding:28px 26px;background:linear-gradient(170deg,#dff6fa 0%,#eefafc 50%,#f6fcfd 100%);border-left:1px solid rgba(var(--teal-rgb),.15);overflow-y:auto}
.cf-right h3{margin:0 0 12px;font-size:13px;font-weight:700;color:var(--teal-d)}
.cf-right h3.after{margin-top:26px}
.pv{background:#fff;border-radius:20px;padding:18px;box-shadow:0 18px 34px -18px rgba(6,63,74,.45);display:grid;gap:8px}
.pv-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
.pv-status{padding:3px 10px;border-radius:99px;background:var(--teal-l);color:var(--teal-d);font-size:12px;font-weight:700}
.pv-mode{font-size:12px;color:var(--text3)}
.pv-title{font-size:18px;font-weight:800;letter-spacing:-.02em;color:var(--text1);line-height:1.2;overflow-wrap:anywhere}
.pv-title.empty{color:var(--text4);font-weight:600}
.pv-sub{font-size:13px;color:var(--text3)}
.pv-meta{display:grid;gap:6px;margin-top:4px;font-size:13px;color:var(--text2)}
.pv-meta span{display:inline-flex;align-items:center;gap:7px}
.pv-meta svg{color:var(--teal)}
.after-list{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.after-list li{display:flex;gap:10px;align-items:flex-start;font-size:13px;color:var(--text2);line-height:1.4}
.after-list i{width:20px;height:20px;border-radius:50%;background:var(--teal);color:#fff;font-style:normal;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:-1px}

@media (max-width:820px){
  .cf{grid-template-columns:minmax(0,1fr)}
  .cf-right{display:none}
  .modes,.auds{grid-template-columns:1fr}
  .mode{grid-template-columns:44px 1fr;column-gap:12px;align-items:center}
  .mode .mi{grid-row:1/3;margin:0}
  .cf-head,.cf-scroll,.cf-foot{padding-left:18px;padding-right:18px}
}
@media (prefers-reduced-motion:reduce){.mini-spin{animation:none}}
</style>
