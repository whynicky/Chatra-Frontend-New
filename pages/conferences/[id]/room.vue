<template>
  <div class="room">
    <div v-if="state === 'connecting'" class="room-msg"><div class="spin-ring"></div><p>{{ t('conf.connecting') }}</p></div>
    <div v-else-if="state !== 'ready'" class="room-msg">
      <p>{{ state === 'waiting' ? t('conf.waiting') : state === 'ended' ? t('conf.ended_msg') : errorText }}</p>
      <NuxtLink :to="`/conferences/${confId}`" class="back-btn">{{ t('general.back') }}</NuxtLink>
    </div>

    <template v-else>
      <header class="top">
        <strong class="title">{{ title }}</strong>
        <div class="meta">
          <span class="timer"><i></i>{{ elapsed }}</span>
        </div>
      </header>

      <div class="body">
        <div class="stage">
          <!-- Демонстрация экрана: экран на всю сцену, лица — лентой сбоку (её можно скрыть). -->
          <div v-if="presenter" :class="['pres', { solo: peopleHidden }]">
            <div class="pres-main">
              <div v-if="presenter.isLocal" class="self-share">
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
                <b>{{ t('conf.you_share') }}</b>
                <button class="mini danger" @click="toggleScreen">{{ t('conf.stop_share') }}</button>
              </div>
              <ConferenceTile v-else :participant="presenter" source="screen" :tick="tick" :you-label="t('conf.you')" fill />
              <div class="pres-bar">
                <span class="who">{{ presenter.isLocal ? t('conf.you') : (presenter.name || presenter.identity) }} {{ t('conf.shares') }}</span>
                <button class="toggle" @click="peopleHidden = !peopleHidden">
                  {{ peopleHidden ? t('conf.show_people') : t('conf.hide_people') }}
                </button>
              </div>
            </div>
            <div v-if="!peopleHidden" class="strip">
              <ConferenceTile v-for="p in stripPeople" :key="p.identity" :participant="p" source="camera" :tick="tick" :you-label="t('conf.you')" :hand="hands.has(p.identity)" />
              <div v-if="ordered.length > stripPeople.length" class="more-chip">+{{ ordered.length - stripPeople.length }}</div>
            </div>
          </div>

          <div v-else class="gallery">
            <div class="grid" :class="`n${Math.min(pagePeople.length, 9)}`">
              <ConferenceTile v-for="p in pagePeople" :key="p.identity" :participant="p" source="camera" :tick="tick" :you-label="t('conf.you')" :hand="hands.has(p.identity)" />
            </div>
            <div v-if="pageCount > 1" class="pager">
              <button :disabled="gridPage <= 0" aria-label="‹" @click="gridPage--">‹</button>
              <span>{{ gridPage + 1 }} / {{ pageCount }}</span>
              <button :disabled="gridPage >= pageCount - 1" aria-label="›" @click="gridPage++">›</button>
            </div>
          </div>
        </div>

        <aside v-if="panel" class="side">
          <div class="side-head">
            <h3>{{ panel === 'people' ? `${t('conf.people')} (${participants.length})` : t('conf.chat') }}</h3>
            <button class="x" aria-label="×" @click="panel = null">×</button>
          </div>
          <template v-if="panel === 'people'">
            <ul class="people">
              <li v-for="p in sortedPeople" :key="p.identity">
                <span class="ava">{{ (p.name || p.identity).slice(0, 1).toUpperCase() }}</span>
                <span class="pname">
                  <span v-if="hands.has(p.identity)">✋ </span>{{ p.name || p.identity }}<em v-if="p.isLocal"> ({{ t('conf.you') }})</em>
                </span>
                <template v-if="isHost && !p.isLocal">
                  <button v-if="hands.has(p.identity)" class="mini" @click="lowerHand(p)">{{ t('conf.lower_hand') }}</button>
                  <button class="mini" @click="mute(p)">{{ t('conf.mute') }}</button>
                  <button class="mini danger" @click="kick(p)">{{ t('conf.kick') }}</button>
                </template>
              </li>
            </ul>
            <button v-if="isHost && hands.size" class="mini wide" @click="lowerAllHands">{{ t('conf.lower_all') }}</button>
          </template>
          <template v-else>
            <div ref="chatList" class="chat-list">
              <p v-if="!messages.length" class="chat-empty">{{ t('conf.chat_empty') }}</p>
              <div v-for="m in messages" :key="m.id" :class="['msg', { own: m.own }]">
                <b>{{ m.own ? t('conf.you') : m.name }}</b>
                <span>{{ m.text }}</span>
              </div>
            </div>
            <form class="chat-form" @submit.prevent="sendChat">
              <input v-model="draft" maxlength="500" :placeholder="t('conf.chat_placeholder')" />
              <button class="send" :disabled="!draft.trim()" aria-label="→">→</button>
            </form>
          </template>
        </aside>
      </div>

      <footer class="bar">
        <button :class="['ctl', { off: !micOn }]" @click="toggleMic">
          <svg v-if="micOn" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8"/></svg>
          <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 005.12 2.12M15 9.34V4a3 3 0 00-5.94-.6M17 16.95A7 7 0 015 12v-2m14 0v2a7 7 0 01-.11 1.23M12 19v4M8 23h8"/></svg>
          <span>{{ t('conf.mic') }}</span>
        </button>
        <button :class="['ctl', { off: !camOn }]" :disabled="!canVideo" @click="toggleCam">
          <svg v-if="camOn" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
          <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 16v1a2 2 0 01-2 2H3a2 2 0 01-2-2V7a2 2 0 012-2h2m5.66 0H14a2 2 0 012 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          <span>{{ t('conf.cam') }}</span>
        </button>
        <button :class="['ctl', { on: screenOn }]" :disabled="!canScreen" @click="toggleScreen">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
          <span>{{ t('conf.screen') }}</span>
        </button>
        <button :class="['ctl', { on: panel === 'people' }]" @click="togglePanel('people')">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>
          <span>{{ t('conf.people') }} ({{ participants.length }})</span>
          <em v-if="hands.size" class="badge">✋{{ hands.size }}</em>
        </button>
        <button :class="['ctl', { on: panel === 'chat' }]" @click="togglePanel('chat')">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
          <span>{{ t('conf.chat') }}</span>
          <em v-if="unreadChat" class="badge">{{ unreadChat }}</em>
        </button>
        <button :class="['ctl', { on: handUp }]" @click="toggleHand">
          <span class="emoji">✋</span>
          <span>{{ t('conf.hand') }}</span>
        </button>
        <button class="ctl leave" @click="leave">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.68 13.31a16 16 0 003.41 2.6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7 2 2 0 011.72 2v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91"/><line x1="23" y1="1" x2="1" y2="23"/></svg>
          <span>{{ t('conf.leave') }}</span>
        </button>
        <button v-if="isHost" class="ctl end" @click="endForAll"><span>{{ t('conf.end') }}</span></button>
      </footer>
    </template>
    <div ref="audioBox" class="audio-box"></div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { Room, RoomEvent, Track, DisconnectReason, type Participant, type RemoteTrack } from 'livekit-client'
import { useI18n } from '~/composables/useI18n'
import { useToast } from '~/composables/useToast'
import { useAuthStore } from '~/stores/auth.store'
import { useConferencesSvc, formatDuration, parseServerDate } from '~/services/conferences'

definePageMeta({ layout: 'default' })
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const toast = useToast()
const svc = useConferencesSvc()
const authUserId = () => useAuthStore().user?.id
const apiBase = useRuntimeConfig().public.apiBase as string

// Закрыли вкладку без кнопки «Выйти» — сообщаем серверу, иначе время присутствия тянулось бы до конца конференции.
const onPageHide = () => {
  if (leftByUser) return
  try {
    fetch(`${apiBase}/conferences/${confId.value}/leave`, {
      method: 'POST', keepalive: true, headers: { Authorization: `Bearer ${useAuthStore().token}` },
    })
  } catch { /* страница уже закрывается */ }
}

const confId = computed(() => Number(route.params.id))
const state = ref<'connecting' | 'waiting' | 'ready' | 'ended' | 'error'>('connecting')
const errorText = ref('')
const title = ref('')
const classId = ref<number | null>(null)
const mode = ref<'video' | 'practice' | 'audio'>('video')
const isHost = ref(false)
const canVideo = ref(true)
const canScreen = ref(true)
const panel = ref<'people' | 'chat' | null>(null)
const hands = ref(new Set<string>())
const handUp = ref(false)
const messages = ref<{ id: number; name: string; text: string; own: boolean }[]>([])
const unreadChat = ref(0)
const draft = ref('')
const peopleHidden = ref(false)
const gridPage = ref(0)
const PER_PAGE = 12
const STRIP_MAX = 8
const SPEAKER_WINDOW_MS = 8000
const spokeAt = new Map<string, number>()
const chatList = ref<HTMLElement | null>(null)
const tick = ref(0)
const micOn = ref(false)
const camOn = ref(false)
const screenOn = ref(false)
const elapsed = ref('0:00')
const audioBox = ref<HTMLElement | null>(null)

let room: Room | null = null
let startedAt = Date.now()
let clock: ReturnType<typeof setInterval> | null = null
let leftByUser = false

const participants = computed<Participant[]>(() => {
  void tick.value
  return room ? [room.localParticipant, ...Array.from(room.remoteParticipants.values())] : []
})

// Порядок плиток как в Zoom: недавно говорившие первыми, затем с включённым микрофоном, затем с камерой.
// Внутри группы порядок стабилен (по порядку входа), чтобы плитки не прыгали.
const ordered = computed<Participant[]>(() => {
  void tick.value
  const now = Date.now()
  const list = participants.value
  const index = new Map(list.map((p, i) => [p.identity, i]))
  const score = (p: Participant) =>
    (now - (spokeAt.get(p.identity) ?? 0) < SPEAKER_WINDOW_MS ? 4 : 0) + (p.isMicrophoneEnabled ? 2 : 0) + (p.isCameraEnabled ? 1 : 0)
  const sorted = [...list].sort((a, b) => score(b) - score(a) || index.get(a.identity)! - index.get(b.identity)!)
  // Себя оставляем на первой странице, даже если молчим.
  const me = sorted.findIndex(p => p.isLocal)
  if (me >= PER_PAGE) { const [self] = sorted.splice(me, 1); sorted.splice(PER_PAGE - 1, 0, self) }
  return sorted
})

const pageCount = computed(() => Math.max(1, Math.ceil(ordered.value.length / PER_PAGE)))
const pagePeople = computed(() => {
  const page = Math.min(gridPage.value, pageCount.value - 1)
  return ordered.value.slice(page * PER_PAGE, (page + 1) * PER_PAGE)
})

// Кто показывает экран (первый из показывающих).
const presenter = computed<Participant | null>(() => {
  void tick.value
  return participants.value.find(p => p.getTrackPublication(Track.Source.ScreenShare)?.track || (p.isLocal && p.isScreenShareEnabled)) ?? null
})
const stripPeople = computed(() => ordered.value.slice(0, STRIP_MAX))

const bump = () => { tick.value++ ; syncLocal() }
const syncLocal = () => {
  const lp = room?.localParticipant
  if (!lp) return
  micOn.value = lp.isMicrophoneEnabled
  camOn.value = lp.isCameraEnabled
  screenOn.value = lp.isScreenShareEnabled
}

const sortedPeople = computed(() =>
  [...participants.value].sort((a, b) => Number(hands.value.has(b.identity)) - Number(hands.value.has(a.identity))))

// ── Чат и «поднять руку» идут по data-каналу LiveKit (история не хранится).
const TOPIC = 'conf'
const enc = new TextEncoder()
const dec = new TextDecoder()
let msgSeq = 0

const sendData = (msg: Record<string, unknown>) =>
  room?.localParticipant.publishData(enc.encode(JSON.stringify(msg)), { reliable: true, topic: TOPIC }).catch(() => {})

const scrollChat = async () => { await nextTick(); if (chatList.value) chatList.value.scrollTop = chatList.value.scrollHeight }

const togglePanel = (name: 'people' | 'chat') => {
  panel.value = panel.value === name ? null : name
  if (panel.value === 'chat') { unreadChat.value = 0; scrollChat() }
}

const onData = (payload: Uint8Array, p?: Participant, _kind?: unknown, topic?: string) => {
  if (topic !== TOPIC || !p) return
  let m: any
  try { m = JSON.parse(dec.decode(payload)) } catch { return }
  if (m.t === 'chat' && typeof m.text === 'string') {
    messages.value.push({ id: ++msgSeq, name: p.name || p.identity, text: m.text.slice(0, 500), own: false })
    if (panel.value === 'chat') scrollChat(); else unreadChat.value++
  } else if (m.t === 'hand') {
    const next = new Set(hands.value)
    m.up ? next.add(p.identity) : next.delete(p.identity)
    hands.value = next
  } else if (m.t === 'lower' && room) {
    // Просьба опустить руку: действует только от ведущего (его токен — roomAdmin).
    if ((m.identity === room.localParticipant.identity || m.identity === '*') && hostIdentities.has(p.identity)) setHand(false)
  }
}

const sendChat = () => {
  const text = draft.value.trim()
  if (!text) return
  sendData({ t: 'chat', text })
  messages.value.push({ id: ++msgSeq, name: '', text, own: true })
  draft.value = ''
  scrollChat()
}

const setHand = (up: boolean) => {
  handUp.value = up
  const id = room?.localParticipant.identity
  if (id) { const next = new Set(hands.value); up ? next.add(id) : next.delete(id); hands.value = next }
  sendData({ t: 'hand', up })
}
const toggleHand = () => setHand(!handUp.value)
const lowerHand = (p: Participant) => sendData({ t: 'lower', identity: p.identity })
const lowerAllHands = () => sendData({ t: 'lower', identity: '*' })

// Ведущего узнаём по токену: сервер отдаёт is_host только нам самим, поэтому
// «ведущий» для остальных — тот, чей identity совпал с created_by (см. onMounted).
const hostIdentities = new Set<string>()

const userIdOf = (p: Participant) => Number(p.identity.replace(/^u/, ''))

onMounted(async () => {
  window.addEventListener('pagehide', onPageHide)
  try {
    const res = await svc.join(confId.value)
    title.value = res.conference.title
    classId.value = res.conference.class_id
    mode.value = res.conference.mode
    isHost.value = res.is_host
    canVideo.value = res.can_video
    canScreen.value = res.can_screen_share
    hostIdentities.add(`u${res.conference.created_by}`)
    if (res.is_host) hostIdentities.add(`u${authUserId()}`)
    startedAt = parseServerDate(res.conference.started_at)?.getTime() ?? Date.now()

    room = new Room({ adaptiveStream: true, dynacast: true })
    const ev = RoomEvent
    for (const e of [ev.ParticipantConnected, ev.ParticipantDisconnected, ev.TrackPublished, ev.TrackUnpublished,
      ev.TrackMuted, ev.TrackUnmuted, ev.LocalTrackPublished, ev.LocalTrackUnpublished]) {
      room.on(e as any, bump)
    }
    room.on(ev.ActiveSpeakersChanged, (speakers: Participant[]) => {
      const t0 = Date.now()
      for (const sp of speakers) spokeAt.set(sp.identity, t0)
      bump()
    })
    room.on(ev.DataReceived, onData as any)
    room.on(ev.ParticipantConnected, () => { if (handUp.value) sendData({ t: 'hand', up: true }) }) // новичок узнает о поднятой руке
    room.on(ev.ParticipantDisconnected, (p: Participant) => {
      if (hands.value.has(p.identity)) { const n = new Set(hands.value); n.delete(p.identity); hands.value = n }
    })
    room.on(ev.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio && audioBox.value) audioBox.value.appendChild(track.attach())
      bump()
    })
    room.on(ev.TrackUnsubscribed, (track: RemoteTrack) => { track.detach().forEach(el => el.remove()); bump() })
    room.on(ev.Disconnected, (reason?: DisconnectReason) => {
      if (leftByUser) return
      // Удалён ведущим или комната закрыта — показываем понятное сообщение.
      if (reason === DisconnectReason.PARTICIPANT_REMOVED) { errorText.value = t('conf.kicked'); state.value = 'error' }
      else state.value = 'ended'
    })

    await room.connect(res.url, res.token)
    state.value = 'ready'
    // Ведущий входит с микрофоном (и камерой в видеоконференции); студенты — с выключенными.
    if (isHost.value) {
      await room.localParticipant.setMicrophoneEnabled(true).catch(() => toast.err(t('conf.media_denied')))
      if (mode.value === 'video') await room.localParticipant.setCameraEnabled(true).catch(() => {})
    }
    syncLocal()
    clock = setInterval(() => { elapsed.value = formatDuration(Math.max(0, Math.floor((Date.now() - startedAt) / 1000))) }, 1000)
  } catch (e: any) {
    const status = e?.response?.status
    if (status === 409 && e?.response?.data?.detail?.includes('завершена')) state.value = 'ended'
    else if (status === 409) state.value = 'waiting'
    else { state.value = 'error'; errorText.value = e?.response?.data?.detail || t('conf.error') }
  }
})

const toggleMic = async () => { await room?.localParticipant.setMicrophoneEnabled(!micOn.value).catch(() => toast.err(t('conf.media_denied'))); syncLocal() }
const toggleCam = async () => { await room?.localParticipant.setCameraEnabled(!camOn.value).catch(() => toast.err(t('conf.media_denied'))); syncLocal() }
const toggleScreen = async () => { await room?.localParticipant.setScreenShareEnabled(!screenOn.value).catch(() => {}); syncLocal() }

const cleanup = async () => {
  leftByUser = true
  if (clock) clearInterval(clock)
  await room?.disconnect().catch(() => {})
  room = null
}

const leave = async () => {
  await cleanup()
  svc.leave(confId.value).catch(() => {})
  router.push(`/conferences/${confId.value}`)
}

const endForAll = async () => {
  if (!window.confirm(t('conf.finish_confirm'))) return
  try { await svc.end(confId.value) } catch { toast.err(t('conf.error')); return }
  await cleanup()
  router.push({ path: `/conferences/${confId.value}`, query: { tab: 'people' } })
}

const mute = (p: Participant) => svc.mute(confId.value, userIdOf(p)).catch(() => toast.err(t('conf.error')))
const kick = (p: Participant) => svc.kick(confId.value, userIdOf(p)).catch(() => toast.err(t('conf.error')))

onBeforeUnmount(() => { window.removeEventListener('pagehide', onPageHide); if (!leftByUser) { cleanup(); svc.leave(confId.value).catch(() => {}) } })
</script>
<style scoped>
.room{position:fixed;inset:0;z-index:1000;background:#0b0c0e;color:#fff;display:flex;flex-direction:column}
.room-msg{margin:auto;text-align:center;display:grid;gap:16px;justify-items:center;padding:24px}
.back-btn{padding:10px 20px;border-radius:99px;background:#2c2c2e;color:#fff;text-decoration:none;font-weight:600;font-size:14px}
.top{display:flex;align-items:center;gap:14px;padding:14px 20px}
.title{flex:1;font-size:15px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.meta{display:flex;align-items:center;gap:12px;font-size:13px;color:#a1a1a6}
.timer{display:inline-flex;align-items:center;gap:7px;font-variant-numeric:tabular-nums}
.timer i{width:8px;height:8px;border-radius:50%;background:#ef4444;animation:rp 1.4s infinite}
@keyframes rp{0%,100%{opacity:1}50%{opacity:.35}}
.body{flex:1;min-height:0;display:flex;gap:12px;padding:0 14px}
.stage{flex:1;min-width:0;min-height:0;display:flex}
.gallery{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;overflow:auto}
.grid{width:100%;display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));align-content:center}
.grid.n1{max-width:960px}
.grid.n2,.grid.n3,.grid.n4{grid-template-columns:repeat(2,1fr);max-width:1100px}
.pager{display:flex;align-items:center;gap:12px;font-size:13px;color:#a1a1a6}
.pager button{width:32px;height:32px;border-radius:50%;border:0;background:#26272b;color:#fff;cursor:pointer;font-size:16px}
.pager button:disabled{opacity:.35;cursor:default}
.pres{flex:1;min-width:0;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 248px;gap:10px}
.pres.solo{grid-template-columns:minmax(0,1fr)}
.pres-main{position:relative;min-width:0;min-height:0;display:flex}
.pres-main>:first-child{flex:1}
.pres-bar{position:absolute;left:12px;right:12px;bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;pointer-events:none}
.pres-bar>*{pointer-events:auto}
.who{padding:6px 12px;border-radius:99px;background:rgba(0,0,0,.62);font-size:12px;backdrop-filter:blur(8px)}
.toggle{padding:7px 14px;border-radius:99px;border:0;background:rgba(0,0,0,.62);color:#fff;font-size:12px;font-weight:600;cursor:pointer;backdrop-filter:blur(8px)}
.toggle:hover{background:rgba(0,0,0,.8)}
.self-share{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;border-radius:14px;background:linear-gradient(160deg,#10343c,#0b1d22);border:1px solid #1d4a55;color:#9bf0ff}
.self-share b{color:#fff;font-size:16px}
.strip{display:flex;flex-direction:column;gap:8px;overflow-y:auto;min-height:0}
.strip>*{flex-shrink:0}
.more-chip{align-self:center;padding:6px 14px;border-radius:99px;background:#26272b;font-size:12px;color:#a1a1a6}
.side{width:320px;flex-shrink:0;background:#17181b;border:1px solid #26272b;border-radius:16px;padding:14px;display:flex;flex-direction:column;min-height:0}
.side-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.side-head h3{margin:0;font-size:14px;font-weight:700}
.x{background:none;border:0;color:#a1a1a6;font-size:22px;cursor:pointer;line-height:1}
.people{list-style:none;margin:0;padding:0;display:grid;gap:8px;overflow:auto}
.people li{display:flex;align-items:center;gap:8px;font-size:13px}
.ava{width:30px;height:30px;border-radius:50%;background:var(--teal);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0}
.pname{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pname em{color:#a1a1a6;font-style:normal}
.mini{padding:4px 9px;border-radius:8px;border:0;background:#2c2c2e;color:#fff;font-size:12px;cursor:pointer}
.mini.danger{background:#7f1d1d}
.mini.wide{width:100%;margin-top:10px;padding:8px}
.chat-list{flex:1;min-height:0;overflow:auto;display:grid;gap:8px;align-content:start;margin-bottom:10px}
.chat-empty{font-size:13px;color:#a1a1a6;margin:0}
.msg{display:grid;gap:2px;font-size:13px;background:#26272b;padding:7px 11px;border-radius:12px;word-break:break-word}
.msg.own{background:rgba(var(--teal-rgb),.28)}
.msg b{font-size:11px;color:#a1a1a6;font-weight:600}
.chat-form{display:flex;gap:6px}
.chat-form input{flex:1;min-width:0;padding:10px 12px;border-radius:12px;border:0;background:#26272b;color:#fff;font-size:13px}
.send{width:40px;border-radius:12px;border:0;background:var(--teal);color:#fff;cursor:pointer;font-size:16px}
.send:disabled{opacity:.4;cursor:default}
.bar{display:flex;justify-content:center;align-items:stretch;flex-wrap:wrap;gap:8px;padding:14px 14px calc(14px + env(safe-area-inset-bottom,0px))}
.ctl{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-width:76px;padding:10px 12px;border-radius:14px;border:0;background:transparent;color:#e5e5ea;font-size:12px;font-weight:500;cursor:pointer;transition:background .15s}
.ctl:hover{background:#1f2023}
.ctl.off{color:#f87171}
.ctl.on{background:rgba(var(--teal-rgb),.22);color:#5ee0f0}
.ctl:disabled{opacity:.35;cursor:default}
.ctl .emoji{font-size:20px;line-height:22px}
.ctl.leave{background:#dc2626;color:#fff;min-width:84px}
.ctl.leave:hover{background:#b91c1c}
.ctl.end{flex-direction:row;align-self:center;color:#f87171;font-size:12px;min-width:0}
.badge{position:absolute;top:4px;right:8px;font-style:normal;padding:1px 6px;border-radius:99px;background:var(--teal);color:#fff;font-size:10px;font-weight:700}
.audio-box{display:none}
@media (max-width:760px){
  .pres,.pres.solo{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto}
  .strip{flex-direction:row;overflow-x:auto;overflow-y:hidden}
  .strip>*{width:132px}
  .side{position:absolute;right:10px;left:10px;top:56px;bottom:96px;width:auto;z-index:3}
  .grid,.grid.n2,.grid.n3,.grid.n4{grid-template-columns:1fr 1fr}
  .ctl{min-width:58px;padding:8px 6px;font-size:10px}
  .ctl svg{width:20px;height:20px}
}
</style>
