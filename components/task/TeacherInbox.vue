<template>
  <div class="tp">
    <FeedHeader :title="t('task.title')" :subtitle="subtitle">
      <template #deco>
        <svg width="200" height="200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=".6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>
      </template>
      <TaskRing v-if="counts.all" :done="counts.graded" :total="counts.all" :size="104" />
    </FeedHeader>

    <div class="tp-layout">
      <main class="tp-main">
        <div class="bar fd-rise" style="--i:1">
          <SegTabs :model-value="tab" :items="tabs" @update:model-value="setTab($event as Tab)" />
          <input v-model="q" class="fd-search" type="search" :placeholder="t('task.rv_search')" @input="onSearch" />
        </div>
        <template v-if="!loading">
          <div v-if="counts.attention && tab !== 'graded'" class="alert fd-rise" style="--i:1">
            <span class="alert-ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.010" y2="16"/></svg></span>
            <span class="alert-txt"><b>{{ t('task.rv_attention') }}: {{ counts.attention }}</b><small>{{ t('task.rv_attention_sub') }}</small></span>
            <button class="alert-go" @click="attentionOnly = !attentionOnly">{{ attentionOnly ? t('task.rv_show_all') : t('task.rv_show') }}</button>
          </div>

          <TaskNext v-if="oldest && tab === 'pending' && !attentionOnly && !q" :to="linkOf(oldest)" :title="oldest.student_name"
                    :class-name="`${oldest.assignment_title}, ${oldest.class_name}`" :since="parseUtc(oldest.submitted_at)"
                    :tag="t('task.rv_oldest')" :clock-label="t('task.rv_waiting_for')" :cta="t('task.rv_check')" class="next fd-rise" style="--i:2" />
        </template>

        <FeedSkeleton v-if="loading" :groups="2" :rows="3" />

        <div v-else-if="!groups.length" class="fd-card fd-rise" style="--i:4">
          <TaskEmpty
            :title="counts.all === 0 && !q ? t('task.rv_empty_title') : q || classId ? t('task.no_results') : t('task.rv_done_title')"
            :text="counts.all === 0 && !q ? t('task.rv_empty_text') : q || classId ? '' : t('task.rv_done_text')"
          />
        </div>

        <section v-for="(g, gi) in groups" v-else :key="g.key" class="grp fd-rise" :style="{ '--i': 4 + gi }">
          <h3>{{ g.title }}<small>{{ g.className }}</small><span>{{ g.items.length }}</span></h3>
          <TransitionGroup tag="div" name="fd-list" class="fd-card">
            <NuxtLink v-for="it in g.items" :key="it.id" :to="linkOf(it)" class="row">
              <span class="ava" aria-hidden="true">{{ initial(it.student_name) }}</span>
              <span class="body">
                <b>{{ it.student_name }}</b>
                <span class="chips">
                  <span class="chip">{{ t('task.rv_submitted') }} {{ ago(it.submitted_at) }}</span>
                  <span v-if="it.needs_review" class="chip attn">{{ t('task.rv_chip_review') }}</span>
                  <span v-else-if="it.late" class="chip">{{ t('task.rv_chip_late') }}</span>
                  <span v-if="it.graded_by === 'ai' && it.score != null" class="chip">{{ t('task.rv_graded_by_ai') }}</span>
                </span>
              </span>
              <span class="end">
                <span v-if="it.score != null" class="grade"><b>{{ it.score }}</b><small>/{{ it.max_score }}</small></span>
                <span v-else :class="['wait', { long: waitMs(it) > 3 * 86400000 }]">{{ t('task.rv_waits') }} {{ span(waitMs(it)) }}</span>
                <svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
              </span>
            </NuxtLink>
          </TransitionGroup>
        </section>

        <nav v-if="pages > 1" class="pager">
          <button :disabled="page <= 1" aria-label="‹" @click="go(page - 1)">‹</button>
          <span>{{ page }} / {{ pages }}</span>
          <button :disabled="page >= pages" aria-label="›" @click="go(page + 1)">›</button>
        </nav>
      </main>

      <aside class="tp-rail">
        <section v-if="classes.length" class="rail-card fd-card fd-rise" style="--i:3">
          <h4>{{ t('task.subjects') }}</h4>
          <button :class="['subj', { on: !classId }]" @click="setClass(0)">
            <span class="sn"><i class="all">∗</i>{{ t('task.all_subjects') }}</span>
            <span class="cnt"><em v-if="counts.pending + counts.attention" class="hot">{{ counts.pending + counts.attention }}</em></span>
          </button>
          <button v-for="c in classes" :key="c.id" :class="['subj', { on: classId === c.id }]" @click="setClass(c.id)">
            <span class="sn"><i>{{ c.name.charAt(0).toUpperCase() }}</i>{{ c.name }}</span>
            <span class="cnt"><em v-if="c.pending" class="hot">{{ c.pending }}</em></span>
          </button>
        </section>

        <section v-if="dueSoon.length" class="rail-card fd-card fd-rise" style="--i:4">
          <h4>{{ t('task.rv_due_soon') }}</h4>
          <NuxtLink v-for="d in dueSoon" :key="d.assignment_id" :to="`/classes/${d.class_id}/assignments/${d.assignment_id}`" class="due">
            <span class="dtop"><b>{{ d.title }}</b><small>{{ t('task.in') }} {{ span(parseUtc(d.due_date).getTime() - now) }}</small></span>
            <span class="bar-wrap"><i :style="{ width: pct(d) + '%' }"></i></span>
            <span class="dsub">{{ d.class_name }}<em>{{ d.submitted }} {{ t('task.rv_of') }} {{ d.total }} {{ t('task.rv_handed') }}</em></span>
          </NuxtLink>
        </section>

        <section v-if="todayConfs.length" class="rail-card fd-card fd-rise" style="--i:5">
          <h4>{{ t('task.today_confs') }}</h4>
          <NuxtLink v-for="c in todayConfs" :key="c.id" :to="`/conferences/${c.id}`" class="conf">
            <span class="ctime" :class="{ live: c.status === 'live' }">{{ c.status === 'live' ? t('task.live_now') : timeOf(c) }}</span>
            <span class="cbody"><b>{{ c.title }}</b><small>{{ c.class_name || t('conf.staff_meeting') }}</small></span>
          </NuxtLink>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useToast } from '~/composables/useToast'
import { parseUtc } from '~/composables/useDeadline'
import { useAssignmentsSvc, type InboxItem, type InboxDue } from '~/services/assignments'
import { useConferencesSvc, parseServerDate, type UpcomingConference } from '~/services/conferences'

type Tab = 'pending' | 'graded' | 'all'

const { t, lang } = useI18n()
const toast = useToast()
const svc = useAssignmentsSvc()
const confSvc = useConferencesSvc()

const PAGE_SIZE = 30
const items = ref<InboxItem[]>([])
const classes = ref<{ id: number; name: string; pending: number }[]>([])
const dueSoon = ref<InboxDue[]>([])
const counts = ref({ pending: 0, attention: 0, graded: 0, all: 0 })
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const tab = ref<Tab>('pending')
const q = ref('')
const classId = ref(0)
const attentionOnly = ref(false)
const confs = ref<UpcomingConference[]>([])
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | null = null
let searchTimer: ReturnType<typeof setTimeout> | null = null
let poll: ReturnType<typeof setInterval> | null = null

const locale = computed(() => (lang.value === 'kk' ? 'kk-KZ' : lang.value === 'en' ? 'en-GB' : 'ru-RU'))
const pages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const waiting = computed(() => counts.value.pending + counts.value.attention)

const subtitle = computed(() => {
  if (!counts.value.all) return t('task.rv_empty_text')
  return waiting.value ? `${t('task.rv_sub')}: ${waiting.value}.` : t('task.rv_all_done')
})

const tabs = computed(() => [
  { key: 'pending', label: t('task.rv_tab_pending'), count: waiting.value, dot: counts.value.attention > 0 },
  { key: 'graded', label: t('task.rv_tab_graded'), count: counts.value.graded },
  { key: 'all', label: t('task.rv_tab_all'), count: counts.value.all },
])

const linkOf = (it: InboxItem) => `/classes/${it.class_id}/assignments/${it.assignment_id}`
const initial = (name: string) => (name || '?').trim().charAt(0).toUpperCase()
const oldest = computed(() => (page.value === 1 ? items.value.find(i => i.score == null) ?? null : null))

const span = (ms: number) => {
  const min = Math.max(1, Math.floor(ms / 60000))
  const d = Math.floor(min / 1440)
  const h = Math.floor((min % 1440) / 60)
  const m = min % 60
  if (d >= 1) return `${d} ${t('task.d')}${h ? ` ${h} ${t('task.h')}` : ''}`
  if (h >= 1) return `${h} ${t('task.h')}${m ? ` ${m} ${t('task.m')}` : ''}`
  return `${m} ${t('task.m')}`
}
const waitMs = (it: InboxItem) => now.value - parseUtc(it.submitted_at).getTime()
const ago = (iso: string) => `${span(now.value - parseUtc(iso).getTime())} ${t('task.rv_ago')}`
const pct = (d: InboxDue) => (d.total ? Math.min(100, Math.round((d.submitted / d.total) * 100)) : 0)

// Группы по заданию: преподаватель проверяет «пачкой» одно задание. Порядок групп — по самой старой сдаче.
const groups = computed(() => {
  const list = attentionOnly.value ? items.value.filter(i => i.needs_review) : items.value
  const out: { key: number; title: string; className: string; items: InboxItem[] }[] = []
  const byId = new Map<number, (typeof out)[number]>()
  for (const it of list) {
    let g = byId.get(it.assignment_id)
    if (!g) { g = { key: it.assignment_id, title: it.assignment_title, className: it.class_name, items: [] }; byId.set(it.assignment_id, g); out.push(g) }
    g.items.push(it)
  }
  return out
})

const todayConfs = computed(() => confs.value
  .filter(c => c.status === 'live' || (c.scheduled_at && new Date(parseServerDate(c.scheduled_at)!).toDateString() === new Date(now.value).toDateString()))
  .slice(0, 4))
const timeOf = (c: UpcomingConference) => parseServerDate(c.scheduled_at)?.toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' }) ?? ''

const load = async (silent = false) => {
  if (!silent) loading.value = true
  try {
    const r = await svc.inbox({ status: tab.value, class_id: classId.value || null, q: q.value.trim(), page: page.value, page_size: PAGE_SIZE })
    items.value = r.items; total.value = r.total; classes.value = r.classes; counts.value = r.counts; dueSoon.value = r.due_soon
  } catch { if (!silent) toast.err(t('task.error')) }
  finally { loading.value = false }
}

const reload = () => { page.value = 1; attentionOnly.value = false; load() }
const setTab = (k: Tab) => { tab.value = k; reload() }
const setClass = (id: number) => { classId.value = id; reload() }
const onSearch = () => { if (searchTimer) clearTimeout(searchTimer); searchTimer = setTimeout(reload, 300) }
const go = (p: number) => { page.value = p; load() }

onMounted(() => {
  load()
  confSvc.upcoming().then(r => { confs.value = r }).catch(() => {})
  clock = setInterval(() => { now.value = Date.now() }, 30000)
  poll = setInterval(() => load(true), 60000)
})
onUnmounted(() => { if (clock) clearInterval(clock); if (poll) clearInterval(poll); if (searchTimer) clearTimeout(searchTimer) })
</script>

<style scoped>
.tp{padding:28px clamp(20px,4vw,56px) 72px;width:100%;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;height:100%}
.tp-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:32px;align-items:start}
.tp-main{min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:0}

.alert{position:relative;display:flex;align-items:center;gap:14px;padding:16px 20px 16px 26px;margin-bottom:18px;border-radius:var(--fd-card-r);background:var(--surface);border:1px solid var(--border);box-shadow:var(--fd-shadow);overflow:hidden}
.alert::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--teal)}
.alert-ico{width:40px;height:40px;border-radius:12px;background:var(--teal-l);color:var(--teal-d);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.alert-txt{display:grid;gap:2px;flex:1;min-width:0}
.alert-txt b{font-size:15px;color:var(--text1)}
.alert-txt small{font-size:13px;color:var(--text3)}
.alert-go{height:36px;padding:0 16px;border:0;border-radius:99px;background:var(--glass2);color:var(--text1);font:inherit;font-size:13px;font-weight:700;cursor:pointer;transition:background .18s,transform .18s var(--fd-ease)}
.alert-go:hover{background:var(--glass);transform:translateY(-1px)}
.next{margin-bottom:24px}

.bar{display:flex;gap:12px;align-items:center;margin-bottom:20px;flex-wrap:wrap}
.bar .fd-search{flex:1;min-width:200px}

.grp{margin-top:28px}
.grp h3{display:flex;align-items:baseline;gap:10px;margin:0 0 12px;font-size:15px;font-weight:700;color:var(--text1)}
.grp h3 small{font-size:13px;font-weight:500;color:var(--text4)}
.grp h3 span{margin-left:auto;font-size:12px;font-weight:600;color:var(--text4)}

.row{position:relative;display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:16px;align-items:center;padding:16px 22px;border-bottom:1px solid var(--border);text-decoration:none;color:var(--text2);transition:background .2s var(--fd-ease)}
.row:last-child{border-bottom:0}
.row:hover{background:linear-gradient(90deg,rgba(var(--teal-rgb),.07),transparent 70%)}
.row:active{background:rgba(var(--teal-rgb),.1)}
.row:focus-visible{outline:2px solid var(--teal);outline-offset:-2px}
.chev{transition:transform .25s var(--fd-ease),color .2s}
.row:hover .chev{transform:translateX(3px);color:var(--teal)}
.ava{width:40px;height:40px;border-radius:50%;background:var(--glass2);color:var(--text2);display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;transition:background .2s,color .2s}
.row:hover .ava{background:var(--teal);color:#fff}
.body{display:grid;gap:6px;min-width:0}
.body>b{font-size:15px;font-weight:700;color:var(--text1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{display:inline-flex;align-items:center;height:22px;padding:0 10px;border-radius:99px;background:var(--glass2);font-size:12px;color:var(--text3)}
.chip.attn{background:var(--teal-l);color:var(--teal-d);font-weight:700}
.end{display:flex;align-items:center;gap:14px;color:var(--text4)}
.wait{font-size:13px;font-weight:600;color:var(--text2);font-variant-numeric:tabular-nums;white-space:nowrap}
.wait.long{color:#d93a2c}
.grade{display:flex;align-items:baseline;gap:1px;padding:4px 12px;border-radius:12px;background:var(--glass2);color:var(--text1)}
.grade b{font-size:18px;font-weight:800;letter-spacing:-.02em}
.grade small{font-size:12px;font-weight:600;opacity:.8}

.pager{display:flex;justify-content:center;align-items:center;gap:14px;margin-top:24px;font-size:13px;color:var(--text3)}
.pager button{width:36px;height:36px;border-radius:50%;border:1px solid var(--border2);background:var(--surface);color:var(--text1);cursor:pointer;font-size:16px;box-shadow:var(--fd-shadow);transition:transform .15s var(--fd-ease)}
.pager button:hover:not(:disabled){transform:translateY(-1px)}
.pager button:disabled{opacity:.4;cursor:default}

.tp-rail{position:sticky;top:0;display:grid;gap:16px}
.rail-card{padding:18px}
.rail-card h4{margin:0 0 10px;font-size:14px;font-weight:700;color:var(--text1)}
.subj{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;height:40px;padding:0 10px;margin:0 -2px;border:0;border-radius:var(--r-md);background:none;color:var(--text2);font-size:14px;cursor:pointer;text-align:left;transition:background .18s,color .18s}
.subj:hover{background:var(--glass)}
.subj.on{background:var(--teal-l);color:var(--teal-d);font-weight:600}
.sn{display:flex;align-items:center;gap:10px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sn i{width:24px;height:24px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;background:var(--glass2);color:var(--text3);font-size:12px;font-style:normal;font-weight:700;flex-shrink:0;transition:background .18s,color .18s}
.subj.on .sn i{background:var(--teal);color:#fff}
.cnt em{font-style:normal;display:inline-block;min-width:20px;height:20px;line-height:20px;padding:0 7px;border-radius:99px;font-size:12px;text-align:center;font-variant-numeric:tabular-nums}
.cnt em.hot{background:var(--teal);color:#fff;font-weight:700}
.due{display:grid;gap:7px;padding:10px 8px;margin:0 -8px;border-radius:var(--r-md);text-decoration:none;transition:background .18s}
.due:hover{background:var(--glass)}
.dtop{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
.dtop b{font-size:13px;color:var(--text1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dtop small{font-size:12px;color:var(--text4);white-space:nowrap;font-variant-numeric:tabular-nums}
.bar-wrap{height:6px;border-radius:99px;background:var(--glass2);overflow:hidden}
.bar-wrap i{display:block;height:100%;border-radius:99px;background:var(--teal);transition:width .8s var(--fd-ease)}
.dsub{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--text4)}
.dsub em{font-style:normal;color:var(--text3);font-variant-numeric:tabular-nums}
.conf{display:grid;grid-template-columns:64px minmax(0,1fr);gap:10px;align-items:center;padding:8px;margin:0 -8px;border-radius:var(--r-md);text-decoration:none;transition:background .18s}
.conf:hover{background:var(--glass)}
.ctime{font-size:13px;font-weight:800;color:var(--text1);font-variant-numeric:tabular-nums}
.ctime.live{color:var(--teal-d);font-size:12px}
.cbody{display:grid;gap:1px;min-width:0}
.cbody b{font-size:13px;color:var(--text1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cbody small{font-size:12px;color:var(--text4)}

@media (max-width:1100px){
  .tp-layout{grid-template-columns:minmax(0,1fr)}
  .tp-rail{position:static;grid-template-columns:minmax(0,1fr)}
  .rail-card:has(.subj){display:none}
}
@media (max-width:640px){
  .tp{padding:16px 14px 44px}
  .row{grid-template-columns:36px minmax(0,1fr);padding:14px}
  .ava{width:36px;height:36px}
  .end{grid-column:2;justify-content:space-between}
}
@media (prefers-reduced-motion:reduce){.row,.chev,.ava,.alert-go,.bar-wrap i{transition:none}}
</style>
