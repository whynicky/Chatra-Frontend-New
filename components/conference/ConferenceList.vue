<template>
  <div class="cl">
    <header class="cl-head">
      <span class="deco" aria-hidden="true">
        <svg width="190" height="190" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=".7" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
      </span>
      <div class="cl-titles">
        <NuxtLink v-if="classId" :to="`/classes/${classId}`" class="cl-back">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 18l-6-6 6-6"/></svg>
          {{ className || t('nav.classes') }}
        </NuxtLink>
        <h1>{{ t('conf.title') }}</h1>
        <p>{{ classId ? `${t('conf.subtitle_class')} ${className}` : t('conf.subtitle_all') }}</p>
      </div>
      <button v-if="auth.isTeacher" class="cl-create" @click="showModal = true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        {{ t('conf.create') }}
      </button>
    </header>

    <div class="cl-layout">
      <main class="cl-main">
        <div class="cl-bar">
          <div class="cl-tabs" role="tablist">
            <button v-for="tb in tabs" :key="tb.key" role="tab" :aria-selected="filters.status === tb.key"
                    :class="{ on: filters.status === tb.key }" @click="setStatus(tb.key)">
              <i v-if="tb.key === 'active' && counts.live" class="dot"></i>{{ tb.label }}<span>{{ tb.count }}</span>
            </button>
          </div>
          <input v-model="filters.q" type="search" :placeholder="t('conf.search')" @input="onSearch" />
        </div>

        <div v-if="loading" class="cl-center"><div class="spin-ring"></div></div>

        <div v-else-if="!items.length" class="cl-card">
          <ConferenceEmpty
            :title="filtersActive ? t('conf.no_results') : (filters.status === 'ended' ? t('conf.nothing_history') : t('conf.empty_title'))"
            :text="filtersActive ? '' : (auth.isTeacher ? t('conf.empty_teacher') : t('conf.empty_student'))"
          >
            <button v-if="auth.isTeacher && !filtersActive" class="cl-create" @click="showModal = true">{{ t('conf.create') }}</button>
          </ConferenceEmpty>
        </div>

        <template v-else>
          <section v-if="liveItems.length" class="block">
            <h2 class="sec"><i class="dot"></i>{{ t('conf.section_live') }}</h2>
            <div class="live-grid">
              <ConferenceLiveCard v-for="c in liveItems" :key="c.id" :item="c" kind="live" />
            </div>
          </section>

          <section v-else-if="filters.status === 'active'" class="block">
            <div v-if="nextItem" class="live-grid"><ConferenceLiveCard :item="nextItem" kind="next" /></div>
            <p v-else class="quiet">{{ t('conf.nothing_live') }}</p>
          </section>

          <section v-for="g in groups" :key="g.key" class="day">
            <h3>{{ g.label }}</h3>
            <div class="cl-card">
              <NuxtLink v-for="c in g.items" :key="c.id" :to="`/conferences/${c.id}`" class="row">
                <span class="time">
                  <b>{{ timeOf(c) }}</b>
                  <small v-if="c.duration_minutes">{{ c.duration_minutes }} {{ t('conf.unit_min') }}</small>
                </span>
                <span class="body">
                  <b>{{ c.title }}</b>
                  <small v-if="c.description">{{ c.description }}</small>
                  <span class="chips">
                    <span v-if="!classId && c.class_id" class="chip"><i :style="{ background: tint(c.class_id) }"></i>{{ c.class_name }}</span>
                    <span v-else-if="!c.class_id" class="chip staff"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>{{ t('conf.staff_only') }}</span>
                    <span class="chip mode">{{ t('conf.mode.' + c.mode) }}</span>
                  </span>
                </span>
                <span class="end">
                  <ConferenceAvatars :people="c.attendees || []" :total="c.participants" :size="26" />
                  <ConferenceStatus :status="c.status" />
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                </span>
              </NuxtLink>
            </div>
          </section>

          <nav v-if="pages > 1" class="cl-pager">
            <button :disabled="page <= 1" @click="go(page - 1)" aria-label="‹">‹</button>
            <span>{{ page }} / {{ pages }}</span>
            <button :disabled="page >= pages" @click="go(page + 1)" aria-label="›">›</button>
          </nav>
        </template>
      </main>

      <aside class="cl-rail">
        <section class="rail-card">
          <h4>{{ t('conf.summary') }}</h4>
          <button class="stat" @click="setStatus('active')">
            <span class="ico live"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12a7 7 0 0114 0M8.500 12a3.500 3.500 0 017 0"/><circle cx="12" cy="12" r="1.200" fill="currentColor"/></svg></span>
            <span class="txt"><b>{{ counts.live }}</b>{{ t('conf.stat_live') }}</span>
          </button>
          <button class="stat" @click="setStatus('active')">
            <span class="ico soon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>
            <span class="txt"><b>{{ counts.scheduled }}</b>{{ t('conf.stat_upcoming') }}</span>
          </button>
          <button class="stat" @click="setStatus('ended')">
            <span class="ico done"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></span>
            <span class="txt"><b>{{ counts.ended }}</b>{{ t('conf.stat_ended') }}</span>
          </button>
        </section>

        <section v-if="!classId && (classes.length > 1 || auth.isTeacher)" class="rail-card">
          <h4>{{ t('conf.subjects') }}</h4>
          <button :class="['subj', { on: !filters.class_id && !filters.audience }]" @click="setClass(0)">
            <span class="sn"><i class="all">∗</i>{{ t('conf.all_courses') }}</span><em>{{ classTotal }}</em>
          </button>
          <button v-if="auth.isTeacher" :class="['subj', { on: filters.audience === 'staff' }]" @click="setStaff">
            <span class="sn"><i class="lock"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg></i>{{ t('conf.staff_rail') }}</span><em>{{ staffCount }}</em>
          </button>
          <button v-for="c in classes" :key="c.id" :class="['subj', { on: filters.class_id === c.id }]" @click="setClass(c.id)">
            <span class="sn"><i :style="{ background: tint(c.id) }">{{ c.name.charAt(0).toUpperCase() }}</i>{{ c.name }}</span><em>{{ c.count ?? 0 }}</em>
          </button>
        </section>
      </aside>
    </div>

    <ConferenceCreateModal v-if="showModal" :fixed-class="classId || null" :classes="classes" @close="showModal = false" @saved="onSaved" />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '~/stores/auth.store'
import { useI18n } from '~/composables/useI18n'
import { useToast } from '~/composables/useToast'
import { useConferencesSvc, parseServerDate, type ConferenceListItem } from '~/services/conferences'

type Status = 'active' | 'ended' | ''

const props = defineProps<{ classId?: number | null }>()
const auth = useAuthStore()
const { t, lang } = useI18n()
const toast = useToast()
const svc = useConferencesSvc()
const router = useRouter()

const PAGE_SIZE = 20
const items = ref<ConferenceListItem[]>([])
const classes = ref<{ id: number; name: string; count?: number }[]>([])
const counts = ref({ live: 0, scheduled: 0, ended: 0, all: 0 })
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const showModal = ref(false)
// Открываем на «Сейчас»: сначала то, что идёт, потом история.
const staffCount = ref(0)
const filters = reactive({ class_id: 0, audience: '' as '' | 'staff', status: 'active' as Status, q: '' })
let poll: ReturnType<typeof setInterval> | null = null
let searchTimer: ReturnType<typeof setTimeout> | null = null

const pages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const filtersActive = computed(() => !!(filters.q || (!props.classId && (filters.class_id || filters.audience))))
const className = computed(() => classes.value.find(c => c.id === props.classId)?.name ?? '')
const classTotal = computed(() => classes.value.reduce((n, c) => n + (c.count ?? 0), 0))

const tabs = computed(() => [
  { key: 'active' as Status, label: t('conf.tab_now'), count: counts.value.live + counts.value.scheduled },
  { key: 'ended' as Status, label: t('conf.tab_history'), count: counts.value.ended },
  { key: '' as Status, label: t('conf.tab_all'), count: counts.value.all },
])

const TINTS = ['#0a93a8', '#e0883a', '#7a63e0', '#2fa56a', '#d9546e', '#4a86e8']
const tint = (id: number) => TINTS[Math.abs(id) % TINTS.length]

const liveItems = computed(() => (filters.status === 'ended' ? [] : items.value.filter(c => c.status === 'live')))
const rest = computed(() => items.value.filter(c => c.status !== 'live' || filters.status === 'ended'))
const nextItem = computed(() => {
  const t0 = Date.now()
  return rest.value.find(c => c.status === 'scheduled' && c.scheduled_at && (parseServerDate(c.scheduled_at)?.getTime() ?? 0) > t0) ?? null
})

const dateOf = (c: ConferenceListItem) => parseServerDate(c.scheduled_at || c.started_at || c.created_at) ?? new Date()
const locale = computed(() => (lang.value === 'kk' ? 'kk-KZ' : lang.value === 'en' ? 'en-GB' : 'ru-RU'))
const timeOf = (c: ConferenceListItem) => dateOf(c).toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' })

const dayLabel = (d: Date) => {
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((start(d) - start(new Date())) / 86400000)
  if (diff === 0) return t('conf.day_today')
  if (diff === 1) return t('conf.day_tomorrow')
  if (diff === -1) return t('conf.day_yesterday')
  const label = d.toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

const groups = computed(() => {
  const out: { key: string; label: string; items: ConferenceListItem[] }[] = []
  for (const c of rest.value) {
    const d = dateOf(c)
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    const last = out[out.length - 1]
    if (last && last.key === key) last.items.push(c)
    else out.push({ key, label: dayLabel(d), items: [c] })
  }
  return out
})

const load = async (silent = false) => {
  if (!silent) loading.value = true
  try {
    const r = await svc.mine({
      status: filters.status, q: filters.q.trim(), page: page.value, page_size: PAGE_SIZE,
      class_id: props.classId || filters.class_id || null, audience: filters.audience,
    })
    items.value = r.items; total.value = r.total; classes.value = r.classes; counts.value = r.counts; staffCount.value = r.staff_count ?? 0
  } catch { if (!silent) toast.err(t('conf.error')) }
  finally { loading.value = false }
}

const reload = () => { page.value = 1; load() }
const setStatus = (s: Status) => { filters.status = s; reload() }
const setClass = (id: number) => { filters.class_id = id; filters.audience = ''; reload() }
const setStaff = () => { filters.audience = 'staff'; filters.class_id = 0; reload() }
const onSearch = () => { if (searchTimer) clearTimeout(searchTimer); searchTimer = setTimeout(reload, 300) }
const go = (p: number) => { page.value = p; load() }
const onSaved = (c: { id: number }) => { showModal.value = false; router.push(`/conferences/${c.id}`) }

onMounted(() => { load(); poll = setInterval(() => load(true), 15000) })
onUnmounted(() => { if (poll) clearInterval(poll); if (searchTimer) clearTimeout(searchTimer) })
</script>

<style scoped>
.cl{padding:28px clamp(20px,4vw,56px) 64px;width:100%;box-sizing:border-box;overflow-y:auto;height:100%}
.cl-head{position:relative;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:30px 34px;margin-bottom:28px;border-radius:var(--r-2xl);overflow:hidden;background:linear-gradient(120deg,#dff6fa 0%,#f1fbfd 55%,#fff 100%);border:1px solid rgba(var(--teal-rgb),.18)}
.deco{position:absolute;right:150px;top:50%;transform:translateY(-50%) rotate(-6deg);color:var(--teal);opacity:.13;pointer-events:none}
.cl-titles{position:relative}
.cl-titles h1{margin:2px 0 6px;font-size:34px;font-weight:800;letter-spacing:-.03em;color:var(--text1);line-height:1.1}
.cl-titles p{margin:0;font-size:15px;color:var(--text3)}
.cl-back{display:inline-flex;align-items:center;gap:4px;font-size:13px;color:var(--text3);text-decoration:none}
.cl-create{position:relative;display:inline-flex;align-items:center;gap:8px;padding:13px 22px;border-radius:99px;border:0;background:var(--teal);color:#fff;font-weight:700;font-size:14px;cursor:pointer;white-space:nowrap;box-shadow:0 10px 22px -8px rgba(var(--teal-rgb),.65);transition:transform .15s,background .15s}
.cl-create:hover{background:var(--teal-h)}
.cl-create:active{transform:scale(.97)}
.cl-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:32px;align-items:start}
.cl-main{min-width:0}

.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff4d3d;animation:dp 1.6s infinite}
.cl-bar{display:flex;gap:14px;align-items:center;margin-bottom:8px;flex-wrap:wrap}
.cl-tabs{display:flex;gap:4px;padding:4px;background:var(--glass2);border-radius:99px;overflow-x:auto;max-width:100%}
.cl-tabs button{display:inline-flex;align-items:center;gap:8px;padding:9px 16px;border:0;border-radius:99px;background:transparent;color:var(--text3);font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .15s,color .15s}
.cl-tabs button span{font-size:12px;opacity:.7;font-variant-numeric:tabular-nums}
.cl-tabs button.on{background:var(--surface);color:var(--text1);box-shadow:var(--sh-xs)}
.cl-bar input{flex:1;min-width:180px;padding:11px 16px;border-radius:99px;border:1px solid var(--border2);background:var(--surface);color:var(--text1);font:inherit;font-size:14px}
.cl-center{display:flex;justify-content:center;padding:60px 0}

.block{margin-top:22px}
.sec{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:18px;font-weight:800;letter-spacing:-.02em;color:var(--text1)}
.live-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px}
.quiet{margin:0;padding:20px 22px;border-radius:var(--r-xl);background:var(--glass);border:1px dashed var(--border2);color:var(--text3);font-size:14px}

.day h3{margin:28px 0 10px;font-size:15px;font-weight:700;color:var(--text1)}
.cl-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-xl);box-shadow:var(--sh-sm);overflow:hidden}
.row{display:grid;grid-template-columns:76px minmax(0,1fr) auto;gap:18px;align-items:center;padding:16px 20px;border-bottom:1px solid var(--border);text-decoration:none;color:var(--text2);transition:background .12s}
.row:last-child{border-bottom:0}
.row:hover{background:linear-gradient(90deg,rgba(var(--teal-rgb),.06),transparent)}
.row:focus-visible{outline:2px solid var(--teal);outline-offset:-2px}
.time{display:grid;gap:2px;padding-right:18px;border-right:3px solid rgba(var(--teal-rgb),.28)}
.time b{font-size:18px;font-weight:800;color:var(--text1);font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.time small{font-size:12px;color:var(--text4)}
.body{display:grid;gap:3px;min-width:0}
.body>b{font-size:15px;font-weight:700;color:var(--text1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.body>small{font-size:13px;color:var(--text3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chips{display:flex;gap:6px;margin-top:5px;flex-wrap:wrap}
.chip{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:99px;background:var(--glass2);font-size:12px;color:var(--text3)}
.chip i{width:8px;height:8px;border-radius:50%}
.chip.staff{background:#ede9fe;color:#5b3fc4;font-weight:600}
.end{display:flex;align-items:center;gap:14px;color:var(--text4)}

.cl-pager{display:flex;justify-content:center;align-items:center;gap:14px;margin-top:20px;font-size:13px;color:var(--text3)}
.cl-pager button{width:34px;height:34px;border-radius:50%;border:1px solid var(--border2);background:var(--surface);color:var(--text1);cursor:pointer;font-size:16px}
.cl-pager button:disabled{opacity:.4;cursor:default}

.cl-rail{position:sticky;top:0;display:grid;gap:16px}
.rail-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-xl);box-shadow:var(--sh-sm);padding:18px}
.rail-card h4{margin:0 0 10px;font-size:14px;font-weight:700;color:var(--text1)}
.stat{display:flex;align-items:center;gap:12px;width:100%;padding:8px 6px;margin:0 -6px;border:0;border-radius:var(--r-md);background:none;cursor:pointer;text-align:left;color:var(--text3);font-size:13px}
.stat:hover{background:var(--glass)}
.ico{width:38px;height:38px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.ico.live{background:#fee4e0;color:#e5392b}
.ico.soon{background:var(--teal-l);color:var(--teal-d)}
.ico.done{background:var(--green-l);color:var(--green)}
.txt{display:grid;gap:1px}
.txt b{font-size:22px;font-weight:800;letter-spacing:-.03em;color:var(--text1);font-variant-numeric:tabular-nums;line-height:1.05}
.subj{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:8px 10px;margin:0 -2px;border:0;border-radius:var(--r-md);background:none;color:var(--text2);font-size:14px;cursor:pointer;text-align:left}
.sn{display:flex;align-items:center;gap:10px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sn i{width:24px;height:24px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-style:normal;font-weight:700;flex-shrink:0}
.sn i.all{background:var(--surface3);color:var(--text3)}
.sn i.lock{background:#ede9fe;color:#5b3fc4}
.subj em{font-style:normal;font-size:12px;color:var(--text4);font-variant-numeric:tabular-nums}
.subj:hover{background:var(--glass)}
.subj.on{background:var(--teal-l);color:var(--teal-d);font-weight:600}

@keyframes dp{0%,100%{opacity:1}50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){.dot{animation:none}}
@media (max-width:1100px){
  .cl-layout{grid-template-columns:1fr}
  .cl-rail{position:static;order:-1}
  .rail-card:first-child{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
  .rail-card:first-child h4{grid-column:1/-1;margin-bottom:0}
  .stat{flex-direction:column;align-items:flex-start;gap:8px}
  .rail-card:nth-child(2){display:none}
}
@media (max-width:640px){
  .cl{padding:16px 14px 40px}
  .cl-head{flex-direction:column;align-items:stretch;padding:22px 20px}
  .deco{right:-30px}
  .cl-titles h1{font-size:27px}
  .live-grid{grid-template-columns:1fr}
  .row{grid-template-columns:58px minmax(0,1fr);padding:14px}
  .time{padding-right:12px}
  .end{grid-column:2;justify-content:space-between}
}
</style>
