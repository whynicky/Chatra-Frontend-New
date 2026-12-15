<template>
  <div class="tp">
    <FeedHeader :title="t('task.title')" :subtitle="subtitle">
      <template #deco>
        <svg width="200" height="200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=".6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>
      </template>
      <TaskRing v-if="all.length" :done="doneCount" :total="all.length" :size="104" />
    </FeedHeader>

    <div class="tp-layout">
      <main class="tp-main">
        <template v-if="!loading">
          <NuxtLink v-if="overdueTasks.length && tab !== 'done'" :to="linkOf(overdueTasks[0])" class="alert fd-rise" style="--i:1">
            <span class="alert-ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.290 3.860L1.820 18a2 2 0 001.710 3h16.940a2 2 0 001.710-3L13.710 3.860a2 2 0 00-3.420 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.010" y2="17"/></svg></span>
            <span class="alert-txt"><b>{{ t('task.alert_title') }}: {{ overdueTasks.length }}</b><small>{{ t('task.alert_sub') }}</small></span>
            <span class="alert-go">{{ t('task.open') }}</span>
          </NuxtLink>

          <TaskNext v-if="nextTask && tab !== 'done'" :to="linkOf(nextTask)" :title="nextTask.title" :class-name="nextTask.className"
                    :deadline="nextTask.deadline!" class="next fd-rise" style="--i:2" />
        </template>

        <div class="bar fd-rise" style="--i:3">
          <SegTabs v-model="tab" :items="tabs" />
          <input v-model="q" class="fd-search" type="search" :placeholder="t('task.search')" />
        </div>

        <FeedSkeleton v-if="loading" :groups="2" :rows="3" />

        <div v-else-if="!groups.length" class="fd-card fd-rise" style="--i:4">
          <TaskEmpty
            :title="all.length === 0 ? t('task.empty_title') : q || subjectId ? t('task.no_results') : t('task.done_title')"
            :text="all.length === 0 ? t('task.empty_text') : q || subjectId ? '' : t('task.done_text')"
          />
        </div>

        <section v-for="(g, gi) in groups" v-else :key="g.key" :class="['grp', g.key, 'fd-rise']" :style="{ '--i': 4 + gi }">
          <h3><i v-if="g.key === 'overdue'" class="dot"></i>{{ g.label }}<span>{{ g.items.length }}</span></h3>
          <TransitionGroup tag="div" name="fd-list" class="fd-card">
            <NuxtLink v-for="task in g.items" :key="task.id" :to="linkOf(task)" :class="['row', rowState(task)]">
              <span class="mark" aria-hidden="true">
                <svg v-if="task.submission" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
              </span>
              <span class="body">
                <b>{{ task.title }}</b>
                <span class="chips">
                  <span class="chip">{{ task.className }}</span>
                  <span v-if="task.maxScore" class="chip">{{ task.maxScore }} {{ t('task.points') }}</span>
                  <span v-if="isNew(task)" class="chip new">{{ t('task.new') }}</span>
                </span>
              </span>
              <span class="end">
                <template v-if="task.submission">
                  <span v-if="task.submission.grade" class="grade"><b>{{ task.submission.grade.score }}</b><small>/{{ task.maxScore }}</small></span>
                  <span v-else :class="['state', task.submission.status === 'late' ? 'late' : 'wait']">{{ task.submission.status === 'late' ? t('task.status_late') : t('task.status_submitted') }}</span>
                </template>
                <span v-else-if="task.deadline" :class="['due', dueTone(task)]">
                  <b>{{ dueText(task) }}</b>
                  <small>{{ dueDate(task) }}</small>
                </span>
                <svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
              </span>
            </NuxtLink>
          </TransitionGroup>
        </section>
      </main>

      <aside class="tp-rail">
        <section v-if="classList.length" class="rail-card fd-card fd-rise" style="--i:3">
          <h4>{{ t('task.subjects') }}</h4>
          <button :class="['subj', { on: !subjectId }]" @click="subjectId = 0">
            <span class="sn"><i class="all">∗</i>{{ t('task.all_subjects') }}</span>
            <span class="cnt"><em v-if="overdueTasks.length" class="red">{{ overdueTasks.length }}</em><em>{{ openTasks.length }}</em></span>
          </button>
          <button v-for="c in classList" :key="c.id" :class="['subj', { on: subjectId === c.id }]" @click="subjectId = c.id">
            <span class="sn"><i>{{ c.name.charAt(0).toUpperCase() }}</i>{{ c.name }}</span>
            <span class="cnt"><em v-if="c.overdue" class="red">{{ c.overdue }}</em><em>{{ c.open }}</em></span>
          </button>
        </section>

        <section v-if="todayConfs.length" class="rail-card fd-card fd-rise" style="--i:4">
          <h4>{{ t('task.today_confs') }}</h4>
          <NuxtLink v-for="c in todayConfs" :key="c.id" :to="`/conferences/${c.id}`" class="conf">
            <span class="ctime" :class="{ live: c.status === 'live' }">{{ c.status === 'live' ? t('task.live_now') : timeOf(c) }}</span>
            <span class="cbody"><b>{{ c.title }}</b><small>{{ c.class_name }}</small></span>
          </NuxtLink>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '~/stores/auth.store'
import { useI18n } from '~/composables/useI18n'
import { useToast } from '~/composables/useToast'
import { parseUtc } from '~/composables/useDeadline'
import { useAssignmentsSvc, type Submission } from '~/services/assignments'
import { useClassesSvc } from '~/services/classes'
import { useConferencesSvc, parseServerDate, type UpcomingConference } from '~/services/conferences'

definePageMeta({ layout: 'default' })

const auth = useAuthStore()
const router = useRouter()
const { t, lang } = useI18n()
const toast = useToast()
const assignSvc = useAssignmentsSvc()
const classesSvc = useClassesSvc()
const confSvc = useConferencesSvc()

// Страница студента; у преподавателя другая работа (проверка) — отправляем на главную.
if (auth.user && auth.user.role !== 'student') router.replace('/')

interface Task {
  id: number
  classId: number
  className: string
  title: string
  maxScore: number
  deadline: Date | null
  createdAt: Date
  submission: Submission | null
}

const loading = ref(true)
const all = ref<Task[]>([])
const classNames = ref<Map<number, string>>(new Map())
const confs = ref<UpcomingConference[]>([])
const tab = ref<'todo' | 'done' | 'all'>('todo')
const q = ref('')
const subjectId = ref(0)
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | null = null

const locale = computed(() => (lang.value === 'kk' ? 'kk-KZ' : lang.value === 'en' ? 'en-GB' : 'ru-RU'))
const linkOf = (task: Task) => `/classes/${task.classId}/assignments/${task.id}`

// ── разбор: что просрочено, что открыто, что сдано
const isOverdue = (x: Task) => !x.submission && !!x.deadline && x.deadline.getTime() < now.value
const doneCount = computed(() => all.value.filter(x => x.submission).length)
const overdueTasks = computed(() => all.value.filter(isOverdue).sort((a, b) => b.deadline!.getTime() - a.deadline!.getTime()))
const openTasks = computed(() => all.value.filter(x => !x.submission && !isOverdue(x)))
const nextTask = computed(() => openTasks.value.filter(x => x.deadline).sort((a, b) => a.deadline!.getTime() - b.deadline!.getTime())[0] ?? null)

const classList = computed(() => [...classNames.value].map(([id, name]) => ({
  id, name,
  overdue: all.value.filter(x => x.classId === id && isOverdue(x)).length,
  open: all.value.filter(x => x.classId === id && !x.submission && !isOverdue(x)).length,
})).filter(c => all.value.some(x => x.classId === c.id)))

const filtered = computed(() => {
  const needle = q.value.trim().toLowerCase()
  return all.value.filter(x => (!subjectId.value || x.classId === subjectId.value) && (!needle || x.title.toLowerCase().includes(needle)))
})
const tabs = computed(() => {
  const f = filtered.value
  const todo = f.filter(x => !x.submission).length
  return [
    { key: 'todo' as const, label: t('task.tab_todo'), count: todo, dot: overdueTasks.value.length > 0 },
    { key: 'done' as const, label: t('task.tab_done'), count: f.length - todo },
    { key: 'all' as const, label: t('task.tab_all'), count: f.length },
  ]
})

const dayDiff = (d: Date) => {
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  return Math.round((start(d) - start(new Date(now.value))) / 86400000)
}

const groups = computed(() => {
  const f = filtered.value
  const out: { key: string; label: string; items: Task[] }[] = []
  const push = (key: string, label: string, items: Task[]) => { if (items.length) out.push({ key, label, items }) }
  const todo = f.filter(x => !x.submission)
  if (tab.value !== 'done') {
    const byDeadline = (a: Task, b: Task) => (a.deadline?.getTime() ?? 0) - (b.deadline?.getTime() ?? 0)
    push('overdue', t('task.g_overdue'), todo.filter(isOverdue).sort((a, b) => b.deadline!.getTime() - a.deadline!.getTime()))
    const open = todo.filter(x => !isOverdue(x))
    push('today', t('task.g_today'), open.filter(x => x.deadline && dayDiff(x.deadline) === 0).sort(byDeadline))
    push('tomorrow', t('task.g_tomorrow'), open.filter(x => x.deadline && dayDiff(x.deadline) === 1).sort(byDeadline))
    push('week', t('task.g_week'), open.filter(x => x.deadline && dayDiff(x.deadline) >= 2 && dayDiff(x.deadline) <= 7).sort(byDeadline))
    push('later', t('task.g_later'), open.filter(x => x.deadline && dayDiff(x.deadline) > 7).sort(byDeadline))
    push('none', t('task.g_none'), open.filter(x => !x.deadline))
  }
  if (tab.value !== 'todo') {
    push('done', t('task.g_done'), f.filter(x => x.submission).sort((a, b) =>
      parseUtc(b.submission!.submitted_at).getTime() - parseUtc(a.submission!.submitted_at).getTime()))
  }
  return out
})

const subtitle = computed(() => {
  if (!all.value.length) return t('task.empty_text')
  const parts: string[] = []
  if (overdueTasks.value.length) parts.push(`${t('task.sub_overdue')}: ${overdueTasks.value.length}`)
  if (openTasks.value.length) parts.push(`${t('task.sub_todo')}: ${openTasks.value.length}`)
  return parts.length ? parts.join('. ') + '.' : t('task.all_done_sub')
})

// ── подписи
const span = (ms: number) => {
  const min = Math.max(1, Math.floor(ms / 60000))
  const d = Math.floor(min / 1440)
  const h = Math.floor((min % 1440) / 60)
  const m = min % 60
  if (d >= 1) return `${d} ${t('task.d')}${h ? ` ${h} ${t('task.h')}` : ''}`
  if (h >= 1) return `${h} ${t('task.h')}${m ? ` ${m} ${t('task.m')}` : ''}`
  return `${m} ${t('task.m')}`
}
const dueText = (x: Task) => {
  const diff = x.deadline!.getTime() - now.value
  return diff >= 0 ? `${t('task.in')} ${span(diff)}` : `${t('task.overdue_by')} ${span(-diff)}`
}
const dueDate = (x: Task) => x.deadline!.toLocaleString(locale.value, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const dueTone = (x: Task) => {
  const diff = x.deadline!.getTime() - now.value
  return diff < 0 ? 'bad' : ''
}
const rowState = (x: Task) => (x.submission ? 'done' : isOverdue(x) ? 'overdue' : '')
const isNew = (x: Task) => !x.submission && now.value - x.createdAt.getTime() < 3 * 86400000

const todayConfs = computed(() => confs.value
  .filter(c => c.status === 'live' || (c.scheduled_at && dayDiff(parseServerDate(c.scheduled_at)!) === 0))
  .slice(0, 4))
const timeOf = (c: UpcomingConference) => parseServerDate(c.scheduled_at)?.toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' }) ?? ''

const load = async () => {
  try {
    const [classes, assignments, subs] = await Promise.all([
      classesSvc.list(), assignSvc.list(), assignSvc.mySubmissions().catch(() => [] as Submission[]),
    ])
    const names = new Map<number, string>(classes.map((c: any) => [c.id, c.name || `#${c.id}`]))
    classNames.value = names
    const bySub = new Map(subs.map(s => [String(s.assignment_id), s]))
    all.value = assignments
      .filter(a => a.is_active && names.has(a.class_id))
      .map(a => ({
        id: a.id, classId: a.class_id, className: names.get(a.class_id)!, title: a.title, maxScore: a.max_score,
        deadline: a.deadline ? parseUtc(a.deadline) : null, createdAt: parseUtc(a.created_at),
        submission: bySub.get(String(a.id)) ?? null,
      }))
  } catch { toast.err(t('task.error')) }
  finally { loading.value = false }
}

onMounted(() => {
  load()
  confSvc.upcoming().then(r => { confs.value = r }).catch(() => {})
  clock = setInterval(() => { now.value = Date.now() }, 30000)
})
onUnmounted(() => { if (clock) clearInterval(clock) })
</script>
<style scoped>
.tp{padding:28px clamp(20px,4vw,56px) 72px;width:100%;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;height:100%}
.tp-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:32px;align-items:start}
.tp-main{min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:0}

.alert{position:relative;display:flex;align-items:center;gap:14px;padding:16px 20px 16px 26px;margin-bottom:18px;border-radius:var(--fd-card-r);background:var(--surface);border:1px solid var(--border);box-shadow:var(--fd-shadow);overflow:hidden;text-decoration:none;color:var(--text1);transition:transform .25s var(--fd-ease),box-shadow .25s}
.alert::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:#e5392b}
.alert:hover{transform:translateY(-2px);box-shadow:var(--fd-shadow-hover)}
.alert:active{transform:scale(.995)}
.alert-ico{width:40px;height:40px;border-radius:12px;background:var(--glass2);color:#e5392b;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.alert-txt{display:grid;gap:2px;flex:1;min-width:0}
.alert-txt b{font-size:15px}
.alert-txt small{font-size:13px;color:var(--text3)}
.alert-go{display:inline-flex;align-items:center;height:36px;padding:0 16px;border-radius:99px;background:var(--glass2);color:var(--text1);font-size:13px;font-weight:700}
.next{margin-bottom:24px}

.bar{display:flex;gap:12px;align-items:center;margin-bottom:8px;flex-wrap:wrap}
.bar .fd-search{flex:1;min-width:200px}

.grp{margin-top:28px}
.grp h3{display:flex;align-items:center;gap:10px;margin:0 0 12px;font-size:15px;font-weight:700;color:var(--text1)}
.grp h3 span{font-size:12px;font-weight:600;color:var(--text4)}
.grp.overdue h3{color:#c62d20}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#e5392b;animation:tdp 1.6s infinite}
@keyframes tdp{0%,100%{opacity:1}50%{opacity:.35}}

.row{position:relative;display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:16px;align-items:center;padding:18px 22px;border-bottom:1px solid var(--border);text-decoration:none;color:var(--text2);transition:background .2s var(--fd-ease)}
.row:last-child{border-bottom:0}
.row:hover{background:linear-gradient(90deg,rgba(var(--teal-rgb),.07),transparent 70%)}
.row:active{background:rgba(var(--teal-rgb),.1)}
.row:focus-visible{outline:2px solid var(--teal);outline-offset:-2px}
.row::before{content:'';position:absolute;left:0;top:12px;bottom:12px;width:4px;border-radius:0 4px 4px 0;background:transparent}
.row.overdue::before{background:#e5392b}
.chev{transition:transform .25s var(--fd-ease),color .2s}
.row:hover .chev{transform:translateX(3px);color:var(--teal)}
.mark{width:26px;height:26px;border-radius:50%;border:2px solid var(--border2);display:flex;align-items:center;justify-content:center;color:#fff;flex-shrink:0;transition:border-color .2s,transform .25s var(--fd-ease)}
.row:hover .mark{border-color:var(--teal);transform:scale(1.06)}
.row.overdue .mark{border-color:#e5392b}
.row.done .mark{background:var(--teal);border-color:transparent}
.body{display:grid;gap:6px;min-width:0}
.body>b{font-size:15px;font-weight:700;color:var(--text1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row.done .body>b{color:var(--text2);font-weight:600}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{display:inline-flex;align-items:center;height:22px;padding:0 10px;border-radius:99px;background:var(--glass2);font-size:12px;color:var(--text3)}
.chip.new{background:var(--teal-l);color:var(--teal-d);font-weight:700}
.end{display:flex;align-items:center;gap:14px;color:var(--text4)}
.due{display:grid;gap:2px;text-align:right}
.due b{font-size:14px;color:var(--text1);font-variant-numeric:tabular-nums}
.due small{font-size:12px;color:var(--text4)}
.due.bad b{color:#d93a2c}
.state{display:inline-flex;align-items:center;height:26px;padding:0 12px;border-radius:99px;font-size:12px;font-weight:700;background:var(--glass2);color:var(--text2)}
.grade{display:flex;align-items:baseline;gap:1px;padding:4px 12px;border-radius:12px;background:var(--glass2);color:var(--text1)}
.grade b{font-size:18px;font-weight:800;letter-spacing:-.02em}
.grade small{font-size:12px;font-weight:600;opacity:.8}

.tp-rail{position:sticky;top:0;display:grid;gap:16px}
.rail-card{padding:18px}
.rail-card h4{margin:0 0 10px;font-size:14px;font-weight:700;color:var(--text1)}
.subj{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;height:40px;padding:0 10px;margin:0 -2px;border:0;border-radius:var(--r-md);background:none;color:var(--text2);font-size:14px;cursor:pointer;text-align:left;transition:background .18s,color .18s}
.subj:hover{background:var(--glass)}
.subj.on{background:var(--teal-l);color:var(--teal-d);font-weight:600}
.sn{display:flex;align-items:center;gap:10px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sn i{width:24px;height:24px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;background:var(--glass2);color:var(--text3);font-size:12px;font-style:normal;font-weight:700;flex-shrink:0;transition:background .18s,color .18s}
.subj.on .sn i{background:var(--teal);color:#fff}
.cnt{display:flex;gap:5px;flex-shrink:0}
.cnt em{font-style:normal;min-width:20px;height:20px;line-height:20px;padding:0 7px;border-radius:99px;background:var(--glass2);font-size:12px;color:var(--text3);text-align:center;font-variant-numeric:tabular-nums}
.cnt em.red{background:#e5392b;color:#fff;font-weight:700}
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
  .row{grid-template-columns:24px minmax(0,1fr);padding:16px 14px}
  .end{grid-column:2;justify-content:space-between}
  .due{text-align:left}
}
@media (prefers-reduced-motion:reduce){.dot{animation:none}.alert,.row,.chev,.mark{transition:none}}
</style>
