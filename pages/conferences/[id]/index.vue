<template>
  <div class="cd">
    <div v-if="loading" class="cd-center"><div class="spin-ring"></div></div>
    <p v-else-if="!conf" class="cd-center">{{ t('conf.error') }}</p>

    <template v-else>
      <NuxtLink :to="conf.class_id ? `/classes/${conf.class_id}/conferences` : '/conferences'" class="cd-back">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 18l-6-6 6-6"/></svg>
        {{ t('conf.title') }}
      </NuxtLink>

      <div class="cd-grid">
        <main class="cd-main">
          <section :class="['cd-hero', 'fd-rise', { live: conf.status === 'live' }]" style="--i:1">
            <span class="cd-deco" aria-hidden="true">
              <svg width="230" height="230" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=".6" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
            </span>
            <div class="cd-top">
              <ConferenceStatus :status="conf.status" />
              <div class="cd-actions" v-if="conf.can_manage && conf.status !== 'ended'">
                <button class="cd-btn" @click="showEdit = true">{{ t('conf.edit') }}</button>
                <button v-if="conf.status === 'live'" class="cd-btn danger" @click="finish">{{ t('conf.finish') }}</button>
              </div>
            </div>
            <h1>{{ conf.title }}</h1>
            <p class="cd-sub">{{ conf.class_id ? conf.class_name : t('conf.staff_meeting') }}</p>

            <div class="cd-chips">
              <span v-if="conf.audience === 'staff'" class="staff"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>{{ t('conf.staff_only') }}</span>
              <span v-if="whenText"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>{{ whenText }}</span>
              <span v-if="conf.duration_minutes"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>{{ durationText }}</span>
              <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>{{ t('conf.mode.' + conf.mode) }}</span>
            </div>

            <div v-if="attendeeList.length" class="cd-who">
              <ConferenceAvatars :people="attendeeList.slice(0, 5)" :total="attendeeList.length" :size="32" />
              <span>{{ attendeeList.length }} {{ t('conf.fact_people').toLowerCase() }}</span>
            </div>

            <div v-if="conf.status !== 'ended'" class="cd-cta">
              <NuxtLink v-if="canJoinRoom" :to="`/conferences/${conf.id}/room`" class="cd-join">
                {{ conf.status === 'live' || !conf.can_manage ? t('conf.join_cta') : t('conf.start_cta') }}
              </NuxtLink>
              <p v-else class="cd-wait">{{ canStudentStartLecture ? `${t('conf.lecture_scheduled')} ${formatWhen(conf.scheduled_at, lang)}` : t('conf.not_started') }}</p>
            </div>
          </section>

          <SegTabs v-if="conf.can_manage" v-model="tab" :items="detailTabs" class="cd-tabs fd-rise" style="--i:2" />

          <Transition name="fd-fade" mode="out-in">
          <section v-if="tab === 'info' || !conf.can_manage" key="info" class="cd-card fd-rise" style="--i:3">
            <h2>{{ t('conf.about') }}</h2>
            <p class="cd-desc">{{ conf.description || '—' }}</p>

            <template v-if="!conf.can_manage && mine">
              <h2 class="gap">{{ t('conf.you') }}</h2>
              <div class="cd-mine">
                <span :class="['pill', mine.status]">{{ t('conf.att.' + mine.status) }}</span>
                <b>{{ formatDuration(mine.total_sec) }}</b>
                <span>{{ mine.stay_percent }}%</span>
              </div>
            </template>
          </section>

          <section v-else key="people" class="cd-card">
            <div v-if="report?.summary" class="cd-stats">
              <div><b>{{ report.summary.attended }}<i>/{{ report.summary.invited }}</i></b><span>{{ t('conf.report.attended') }}, {{ report.summary.attendance_percent }}%</span></div>
              <div><b>{{ formatDuration(report.summary.avg_stay_sec) }}</b><span>{{ t('conf.report.avg') }}</span></div>
              <div><b>{{ report.summary.peak_participants }}</b><span>{{ t('conf.report.peak') }}</span></div>
            </div>
            <p v-if="!report?.students?.length" class="cd-empty">{{ t('conf.att_empty') }}</p>
            <div v-else class="cd-table">
              <div class="cd-tr cd-th">
                <span>{{ t('conf.report.name') }}</span><span>{{ t('conf.report.status') }}</span>
                <span>{{ t('conf.report.time') }}</span><span>%</span><span>{{ t('conf.report.joins') }}</span>
              </div>
              <div v-for="r in report.students" :key="r.user_id" class="cd-tr">
                <span class="nm"><span class="ava">{{ r.name.slice(0, 1).toUpperCase() }}</span>{{ r.name }}</span>
                <span><span :class="['pill', r.status]">{{ t('conf.att.' + r.status) }}</span></span>
                <span>{{ formatDuration(r.total_sec) }}</span>
                <span>{{ r.stay_percent }}%</span>
                <span>{{ r.joins }}</span>
              </div>
            </div>
          </section>
          </Transition>
        </main>

        <aside class="cd-rail">
          <section class="rail-card fd-card fd-rise" style="--i:2">
            <h3>{{ t('conf.facts') }}</h3>
            <dl>
              <div><dt><svg class="fi" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.500 2H20v20H6.500A2.500 2.500 0 014 19.500v-15A2.500 2.500 0 016.500 2z"/></svg>{{ conf.class_id ? t('conf.course') : t('conf.audience') }}</dt><dd>{{ conf.class_id ? conf.class_name : t('conf.aud_staff') }}</dd></div>
              <div v-if="whenText"><dt><svg class="fi" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>{{ t('conf.fact_start') }}</dt><dd>{{ whenText }}</dd></div>
              <div v-if="conf.duration_minutes"><dt><svg class="fi" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>{{ t('conf.duration') }}</dt><dd>{{ durationText }}</dd></div>
              <div>
                <dt><svg class="fi" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>{{ t('conf.organizer') }}</dt>
                <dd class="who"><span class="ava">{{ conf.host_name.slice(0, 1).toUpperCase() }}</span>{{ conf.host_name }}</dd>
              </div>
              <div v-if="conf.peak_participants"><dt><svg class="fi" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>{{ t('conf.fact_peak') }}</dt><dd>{{ conf.peak_participants }}</dd></div>
            </dl>
          </section>

          <section class="rail-card fd-card fd-rise" style="--i:3">
            <h3>{{ t('conf.link') }}</h3>
            <div class="cd-link">
              <input :value="link" readonly @focus="($event.target as HTMLInputElement).select()" />
              <button class="cd-btn" @click="copy">{{ t('conf.copy') }}</button>
            </div>
          </section>
        </aside>
      </div>

      <ConferenceCreateModal v-if="showEdit" :conference="conf" @close="showEdit = false" @saved="onSaved" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useToast } from '~/composables/useToast'
import { useAuthStore } from '~/stores/auth.store'
import { useConferencesSvc, formatDuration, formatWhen, parseServerDate, type ConferenceDetail, type AttendanceReport } from '~/services/conferences'

definePageMeta({ layout: 'default' })
const route = useRoute()
const { t, lang } = useI18n()
const toast = useToast()
const auth = useAuthStore()
const svc = useConferencesSvc()

const id = computed(() => Number(route.params.id))
const conf = ref<ConferenceDetail | null>(null)
const report = ref<AttendanceReport | null>(null)
const loading = ref(true)
const now = ref(Date.now())
const showEdit = ref(false)
const tab = ref<string>(route.query.tab === 'people' ? 'people' : 'info')
let poll: ReturnType<typeof setInterval> | null = null

const link = computed(() => (import.meta.client ? `${location.origin}/conferences/${id.value}` : ''))
const whenText = computed(() => conf.value ? formatWhen(conf.value.scheduled_at || conf.value.started_at, lang.value) : '')
const canStudentStartLecture = computed(() => !!conf.value
  && conf.value.status === 'scheduled'
  && !!conf.value.avatar_lesson_id
  && conf.value.audience === 'class'
  && (!conf.value.scheduled_at || (parseServerDate(conf.value.scheduled_at)?.getTime() ?? 0) <= now.value))
const canJoinRoom = computed(() => !!conf.value && (conf.value.status === 'live' || conf.value.can_manage || canStudentStartLecture.value))
const durationText = computed(() => {
  const m = conf.value?.duration_minutes ?? 0
  return m < 60 ? `${m} ${t('conf.unit_min')}` : `${Math.floor(m / 60)} ${t('conf.unit_h')}${m % 60 ? ` ${m % 60} ${t('conf.unit_min')}` : ''}`
})
const detailTabs = computed(() => [
  { key: 'info', label: t('conf.tab_info') },
  { key: 'people', label: t('conf.tab_people'), count: report.value?.students?.length ? attendedCount.value : undefined },
])
const attendedCount = computed(() => report.value?.students.filter(s => s.status !== 'absent').length ?? 0)
const attendeeList = computed(() => (report.value?.students ?? []).filter(s => s.status !== 'absent').map(s => ({ id: s.user_id, name: s.name })))
const mine = computed(() => report.value?.students.find(s => s.user_id === auth.user?.id) ?? null)

const load = async (silent = false) => {
  now.value = Date.now()
  try {
    conf.value = await svc.get(id.value)
    if (conf.value.status !== 'scheduled') report.value = await svc.report(id.value).catch(() => null)
  } catch { if (!silent) conf.value = null }
  finally { loading.value = false }
}

const copy = async () => {
  try { await navigator.clipboard.writeText(link.value); toast.ok(t('conf.copied')) } catch { toast.err(t('conf.error')) }
}

const finish = async () => {
  if (!window.confirm(t('conf.finish_confirm'))) return
  try { await svc.end(id.value); tab.value = 'people'; await load(true) } catch { toast.err(t('conf.error')) }
}

const onSaved = (c: any) => { showEdit.value = false; conf.value = { ...conf.value!, ...c } }

watch(() => route.query.tab, (v) => { if (v === 'people') tab.value = 'people' })
onMounted(() => { load(); poll = setInterval(() => load(true), 15000) })
onUnmounted(() => { if (poll) clearInterval(poll) })
</script>

<style scoped>
.cd{padding:28px clamp(20px,4vw,56px) 64px;width:100%;box-sizing:border-box;overflow-y:auto;height:100%}
.cd-center{display:flex;justify-content:center;padding:60px 0;color:var(--text4)}
.cd-back{display:inline-flex;align-items:center;gap:4px;font-size:13px;color:var(--text3);text-decoration:none;margin-bottom:16px}
.cd-grid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:32px;align-items:start}
.cd-main{min-width:0}

.cd-hero{position:relative;overflow:hidden;padding:30px 32px 28px;background:linear-gradient(125deg,#e2f7fb 0%,#f5fcfd 50%,#fff 100%);border:1px solid rgba(var(--teal-rgb),.2);border-radius:24px;box-shadow:var(--fd-shadow)}
.cd-deco{position:absolute;right:-30px;top:-20px;color:var(--teal);opacity:.12;transform:rotate(-8deg);pointer-events:none}
.cd-hero>*{position:relative}
.cd-hero>.cd-deco{position:absolute}
.cd-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
.cd-chips span{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:99px;background:rgba(255,255,255,.75);border:1px solid rgba(var(--teal-rgb),.16);font-size:13px;color:var(--text2)}
.cd-chips svg{color:var(--teal)}
.cd-chips span.staff{background:#ede9fe;border-color:#d6ccf7;color:#5b3fc4;font-weight:600}
.cd-chips span.staff svg{color:#5b3fc4}
.cd-hero.live .cd-chips span{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.18);color:#fff}
.cd-hero.live .cd-chips svg{color:#9bf0ff}
.cd-who{display:flex;align-items:center;gap:10px;margin-top:18px;font-size:13px;color:var(--text3)}
.cd-hero.live .cd-who{color:rgba(255,255,255,.75)}
.cd-hero.live .cd-who :deep(.a){border-color:#0a4856}
.fi{flex-shrink:0;color:var(--teal)}
.cd-hero.live{background:linear-gradient(135deg,#0b5463 0%,#063F4A 55%,#04303a 100%);border-color:#063F4A;color:#fff;box-shadow:0 22px 44px -22px rgba(6,63,74,.8)}
.cd-hero.live .cd-deco{color:#9bf0ff;opacity:.1}
.cd-top{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:34px}
.cd-actions{display:flex;gap:8px}
.cd-hero h1{margin:16px 0 4px;font-size:34px;font-weight:800;letter-spacing:-.03em;line-height:1.1;color:var(--text1);overflow-wrap:anywhere}
.cd-hero.live h1{color:#fff}
.cd-sub{margin:0;font-size:15px;color:var(--text3)}
.cd-hero.live .cd-sub{color:rgba(255,255,255,.7)}
.cd-btn{height:38px;padding:0 16px;border-radius:99px;border:1px solid var(--border2);background:var(--surface);color:var(--text1);font:inherit;font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap;box-shadow:0 1px 2px rgba(17,24,28,.05);transition:background .18s,transform .18s var(--fd-ease),box-shadow .18s}
.cd-btn:hover{background:var(--glass);transform:translateY(-1px);box-shadow:0 4px 10px -4px rgba(17,24,28,.16)}
.cd-btn:active{transform:scale(.97)}
.cd-btn.danger{color:var(--red);border-color:rgba(220,38,38,.3)}
.cd-cta{margin-top:26px}
.cd-join{display:inline-flex;align-items:center;justify-content:center;height:48px;padding:0 30px;border-radius:99px;background:var(--teal);color:#fff;font-weight:700;font-size:15px;text-decoration:none;box-shadow:0 10px 22px -8px rgba(var(--teal-rgb),.6);transition:background .18s,transform .2s var(--fd-ease),box-shadow .2s}
.cd-hero.live .cd-join{background:#fff;color:#063F4A;box-shadow:none}
.cd-join:hover{background:var(--teal-h)}
.cd-hero.live .cd-join:hover{background:#e8f6f8}
.cd-join:hover{transform:translateY(-2px)}
.cd-join:active{transform:scale(.98)}
@media (prefers-reduced-motion:reduce){.cd-btn,.cd-join{transition:none}}
.cd-wait{margin:0;font-size:14px;color:var(--text3)}

.cd-tabs{margin:24px 0 14px}
.cd-card{margin-top:16px;padding:26px;background:var(--surface);border:1px solid var(--border);border-radius:var(--fd-card-r);box-shadow:var(--fd-shadow),inset 0 1px 0 rgba(255,255,255,.65)}
.cd-tabs+.cd-card{margin-top:0}
.cd-card h2{margin:0 0 10px;font-size:15px;font-weight:700;color:var(--text1)}
.cd-card h2.gap{margin-top:22px}
.cd-desc{margin:0;max-width:68ch;font-size:15px;line-height:1.6;color:var(--text2);white-space:pre-wrap;overflow-wrap:anywhere}
.cd-mine{display:flex;align-items:center;gap:12px;font-size:15px;color:var(--text2)}
.cd-mine b{color:var(--text1)}
.cd-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:18px}
.cd-stats div{background:var(--bg);border-radius:var(--r-lg);padding:16px;display:grid;gap:6px}
.cd-stats b{font-size:28px;font-weight:800;letter-spacing:-.03em;color:var(--text1);line-height:1;font-variant-numeric:tabular-nums}
.cd-stats b i{font-style:normal;font-size:18px;color:var(--text4);font-weight:600}
.cd-stats span{font-size:13px;color:var(--text3)}
.cd-empty{margin:0;padding:28px 0;text-align:center;color:var(--text4);font-size:14px}
.cd-table{overflow:auto}
.cd-tr{display:grid;grid-template-columns:minmax(160px,2fr) 110px 80px 60px 70px;gap:12px;align-items:center;padding:12px 4px;border-bottom:1px solid var(--border);font-size:14px;color:var(--text2);font-variant-numeric:tabular-nums}
.cd-tr:last-child{border-bottom:0}
.cd-th{font-size:12px;font-weight:600;color:var(--text4)}
.nm{display:flex;align-items:center;gap:10px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ava{width:30px;height:30px;border-radius:50%;background:var(--teal);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0}
.pill{display:inline-block;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:600}
.pill.present{background:var(--green-l);color:var(--green)}
.pill.partial{background:var(--yellow-l);color:#92400e}
.pill.absent{background:var(--red-l);color:var(--red)}

.cd-rail{display:grid;gap:16px;position:sticky;top:0}
.rail-card{padding:20px}
.rail-card h3{margin:0 0 14px;font-size:14px;font-weight:700;color:var(--text1)}
dl{margin:0;display:grid;gap:14px}
dl div{display:grid;gap:3px}
dt{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text4)}
dd{margin:0;font-size:14px;color:var(--text1);font-weight:500}
.who{display:flex;align-items:center;gap:9px}
.cd-link{display:grid;gap:8px}
.cd-link input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:var(--r-md);border:1px solid var(--border2);background:var(--bg);color:var(--text2);font:inherit;font-size:13px}

@media (max-width:1000px){
  .cd-grid{grid-template-columns:1fr}
  .cd-rail{position:static}
}
@media (max-width:640px){
  .cd{padding:16px 14px 40px}
  .cd-hero{padding:20px}
  .cd-hero h1{font-size:26px}
  .cd-stats{grid-template-columns:1fr}
  .cd-tr{grid-template-columns:minmax(120px,2fr) 90px 60px 50px 50px;gap:8px;font-size:13px}
}
</style>
