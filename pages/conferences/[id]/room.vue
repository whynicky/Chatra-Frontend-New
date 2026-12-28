<template>
  <div class="room" @click="leaveMenu = false; reactOpen = false">
    <div v-if="state === 'connecting'" class="room-msg"><div class="spin-ring"></div><p>{{ t('conf.connecting') }}</p></div>
    <div v-else-if="state !== 'ready'" class="room-msg">
      <p>{{ state === 'waiting' ? t('conf.waiting') : state === 'ended' ? t('conf.ended_msg') : errorText }}</p>
      <NuxtLink :to="`/conferences/${confId}`" class="back-btn">{{ t('general.back') }}</NuxtLink>
    </div>

    <template v-else>
      <header class="top">
        <strong class="title">{{ title }}</strong>
        <span class="timer"><i></i>{{ elapsed }}</span>
      </header>

      <button v-if="soundBlocked && (!avatarLesson || qaSession)" class="sound-bar" @click="enableSound">
        <ConfIcon name="volume" :size="18" />{{ t('conf.enable_sound') }}
      </button>

      <div v-if="!avatarLesson && screenOn && !selfBannerHidden" class="self-banner">
        <span class="dot"></span><b>{{ t('conf.you_share') }}</b>
        <button class="stop" @click="toggleScreen">{{ t('conf.stop_share') }}</button>
        <button class="close" :aria-label="t('conf.hide')" @click="selfBannerHidden = true"><ConfIcon name="x" :size="16" /></button>
      </div>

      <div class="body">
        <div ref="stageEl" class="stage" @pointermove="pokeWho" @pointerdown="pokeWho">
          <ConferenceAvatarQuestion v-if="avatarLesson && qaSession && qaSession.askerIdentity === localIdentity" :lesson="avatarLesson" :slide-index="qaSession.slideIndex" @close="finishQa" @question="onQaQuestion" @state="onQaState" @media="publishQaMedia" />
          <ConferenceAvatarQuestionAudience v-else-if="avatarLesson && qaSession" :lesson="avatarLesson" :slide-index="qaSession.slideIndex" :asker-name="qaSession.askerName" :question="qaSession.question" :caption="qaSession.caption" :status="qaSession.status" :video-track="qaRemoteVideoTrack" />
          <ConferenceAvatarStream v-else-if="avatarLesson" :lesson="avatarLesson" :controller="lectureController" :auto-start-at="lectureAutoStartAt" :incoming="lectureSync" @change="onLectureChange" @progress="lectureIndex = $event" />
          <!-- Демонстрация экрана: экран крупно, лица — лентой (её можно скрыть). -->
          <div v-else-if="presenter" :class="['pres', { solo: peopleHidden }]">
            <div class="pres-main">
              <ConferenceTile :participant="presenter" source="screen" :tick="tick" :you-label="t('conf.you')" fill />
              <transition name="fade">
                <div v-if="whoShown && !whoDismissed" class="pres-bar">
                  <span class="who">
                    {{ presenter.name || presenter.identity }} {{ t('conf.shares') }}
                    <button class="who-x" :aria-label="t('conf.hide')" @click="dismissWho"><ConfIcon name="x" :size="14" /></button>
                  </span>
                  <button class="toggle" @click="peopleHidden = !peopleHidden">
                    <ConfIcon name="users" :size="15" />{{ peopleHidden ? t('conf.show_people') : t('conf.hide_people') }}
                  </button>
                </div>
              </transition>
              <button v-if="!whoShown || whoDismissed" class="people-fab" :aria-label="peopleHidden ? t('conf.show_people') : t('conf.hide_people')" @click="peopleHidden = !peopleHidden">
                <ConfIcon name="users" :size="18" />
              </button>
            </div>
            <div v-if="!peopleHidden" class="strip">
              <ConferenceTile v-for="p in stripPeople" :key="p.identity" :participant="p" source="camera" :tick="tick" :you-label="t('conf.you')" :hand="hands.has(p.identity)" compact />
              <div v-if="ordered.length > stripPeople.length" class="more-chip">+{{ ordered.length - stripPeople.length }}</div>
            </div>
          </div>

          <div v-else-if="duo && duoMain && duoPip" class="duo">
            <div :class="['main-tile', { clickable: duoSwapped }]" :title="duoSwapped ? t('conf.unpin') : ''" @click="duoSwapped && swapDuo()">
              <ConferenceTile :participant="duoMain" source="camera" :tick="tick" :you-label="t('conf.you')" :hand="hands.has(duoMain.identity)" fill />
            </div>
            <div class="pip" role="button" tabindex="0" :title="t('conf.pin')" @click="swapDuo" @keydown.enter="swapDuo">
              <ConferenceTile :participant="duoPip" source="camera" :tick="tick" :you-label="t('conf.you')" :hand="hands.has(duoPip.identity)" fill compact />
            </div>
          </div>

          <!-- Закреплённый участник (клик по плитке): он крупно, остальные лентой. -->
          <div v-else-if="spotlight" :class="['pres', { solo: peopleHidden }]">
            <div class="pres-main main-tile clickable" :title="t('conf.unpin')" @click="pinned = null">
              <ConferenceTile :participant="spotlight" source="camera" :tick="tick" :you-label="t('conf.you')" :hand="hands.has(spotlight.identity)" fill />
              <button class="people-fab on" :aria-label="peopleHidden ? t('conf.show_people') : t('conf.hide_people')" @click.stop="peopleHidden = !peopleHidden">
                <ConfIcon name="users" :size="18" />
              </button>
            </div>
            <div v-if="!peopleHidden" class="strip">
              <div v-for="p in spotStrip" :key="p.identity" class="clickable" :title="t('conf.pin')" @click="pinned = p.identity">
                <ConferenceTile :participant="p" source="camera" :tick="tick" :you-label="t('conf.you')" :hand="hands.has(p.identity)" compact />
              </div>
            </div>
          </div>

          <div v-else class="gallery">
            <div class="grid" :style="tilesStyle">
              <div v-for="p in pagePeople" :key="p.identity" class="cell clickable" :title="t('conf.pin')" @click="pinned = p.identity" :style="{ width: tiles.w + 'px', height: tiles.h + 'px' }">
                <ConferenceTile :participant="p" source="camera" :tick="tick" :you-label="t('conf.you')" :hand="hands.has(p.identity)" fill />
              </div>
            </div>
            <div v-if="pageCount > 1" class="pager">
              <button :disabled="gridPage <= 0" aria-label="‹" @click="gridPage--">‹</button>
              <span>{{ gridPage + 1 }} / {{ pageCount }}</span>
              <button :disabled="gridPage >= pageCount - 1" aria-label="›" @click="gridPage++">›</button>
            </div>
          </div>
        </div>

        <div v-if="panel && !avatarLesson" class="scrim" @click="panel = null"></div>
        <aside v-if="panel && !avatarLesson" class="side" @click.stop>
          <div class="side-head">
            <h3>{{ panel === 'people' ? `${t('conf.people')} (${participants.length})` : avatarLesson ? t('conf.live_questions') : t('conf.chat') }}</h3>
            <button class="x" :aria-label="t('conf.hide')" @click="panel = null"><ConfIcon name="x" :size="20" /></button>
          </div>
          <template v-if="panel === 'people'">
            <ul class="people">
              <li v-for="p in sortedPeople" :key="p.identity">
                <span class="ava" :style="{ background: 'hsl(' + (p.identity.length * 47 % 360) + ' 38% 40%)' }">{{ initialOf(p) }}</span>
                <span class="pname">
                  <span v-if="hands.has(p.identity)">✋ </span>{{ p.name || p.identity }}<em v-if="p.isLocal"> ({{ t('conf.you') }})</em>
                </span>
                <span class="state-ico">
                  <ConfIcon :name="p.isMicrophoneEnabled ? 'mic' : 'mic-off'" :size="15" :class="{ muted: !p.isMicrophoneEnabled }" />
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
                <div class="msg-meta"><b>{{ m.own ? t('conf.you') : m.name }}</b><time>{{ m.time }}</time></div>
                <span>{{ m.text }}</span>
              </div>
            </div>
            <form class="chat-form" @submit.prevent="sendChat">
              <input v-model="draft" maxlength="500" :placeholder="avatarLesson ? t(isHost ? 'conf.answer_placeholder' : 'conf.question_placeholder') : t('conf.chat_placeholder')" />
              <button class="send" :disabled="!draft.trim()" aria-label="send"><ConfIcon name="send" :size="18" /></button>
            </form>
          </template>
        </aside>
      </div>

      <footer :class="['bar', { 'avatar-only': !!avatarLesson }]">
        <div class="bar-left"><span class="bar-time">{{ elapsed }}</span><span class="bar-title">{{ title }}</span></div>
        <div class="bar-mid">
          <template v-if="!avatarLesson">
            <button :class="['rb', { off: !micOn }]" :title="t('conf.mic')" :aria-label="t('conf.mic')" @click="toggleMic"><ConfIcon :name="micOn ? 'mic' : 'mic-off'" /></button>
            <button :class="['rb', { off: !camOn }]" :disabled="!canVideo" :title="t('conf.cam')" :aria-label="t('conf.cam')" @click="toggleCam"><ConfIcon :name="camOn ? 'video' : 'video-off'" /></button>
            <button v-if="canShareUi" :class="['rb', 'share-btn', { on: screenOn }]" :title="t('conf.screen')" :aria-label="t('conf.screen')" @click="toggleScreen"><ConfIcon name="screen" /></button>
            <button :class="['rb', { on: handUp }]" :title="t('conf.hand')" :aria-label="t('conf.hand')" @click="toggleHand"><ConfIcon name="hand" /></button>
            <div class="react-wrap" @click.stop>
              <button :class="['rb', 'react-btn', { on: reactOpen }]" :title="t('conf.react')" :aria-label="t('conf.react')" @click="reactOpen = !reactOpen">👏</button>
              <div v-if="reactOpen" class="react-menu">
                <button v-for="e in REACTIONS" :key="e" :aria-label="e" @click="sendReaction(e)">{{ e }}</button>
              </div>
            </div>
            <button class="rb mob-only" :class="{ on: panel === 'people' }" :title="t('conf.people')" :aria-label="t('conf.people')" @click="togglePanel('people')">
              <ConfIcon name="users" /><em v-if="hands.size" class="badge">{{ hands.size }}</em>
            </button>
            <button class="rb mob-only" :class="{ on: panel === 'chat' }" :title="t('conf.chat')" :aria-label="t('conf.chat')" @click="togglePanel('chat')">
              <ConfIcon name="chat" /><em v-if="unreadChat" class="badge">{{ unreadChat }}</em>
            </button>
          </template>
          <button v-if="avatarLesson && !qaSession" class="rb qa-launch" @click="requestQa"><ConfIcon name="chat" :size="17" /><span>{{ t('conf.ask_avatar') }}</span></button>
          <div class="leave-wrap" @click.stop>
            <button class="rb leave" :title="t('conf.leave')" :aria-label="t('conf.leave')" @click="isHost ? (leaveMenu = !leaveMenu) : leave()"><ConfIcon name="hangup" /><span v-if="avatarLesson">{{ t('conf.leave') }}</span></button>
            <div v-if="leaveMenu" class="leave-menu">
              <button @click="leave">{{ t('conf.leave') }}</button>
              <button class="danger" @click="endForAll">{{ t('conf.end') }}</button>
            </div>
          </div>
        </div>
        <div v-if="!avatarLesson" class="bar-right">
          <button :class="['rb flat', { on: panel === 'people' }]" :title="t('conf.people')" :aria-label="t('conf.people')" @click="togglePanel('people')">
            <ConfIcon name="users" /><span class="cnt">{{ participants.length }}</span><em v-if="hands.size" class="badge">{{ hands.size }}</em>
          </button>
          <button :class="['rb flat', { on: panel === 'chat' }]" :title="t(avatarLesson ? 'conf.live_questions' : 'conf.chat')" :aria-label="t(avatarLesson ? 'conf.live_questions' : 'conf.chat')" @click="togglePanel('chat')">
            <ConfIcon name="chat" /><em v-if="unreadChat" class="badge">{{ unreadChat }}</em>
          </button>
        </div>
      </footer>
      <div class="reactions" aria-live="polite">
        <span v-for="r in floating" :key="r.id" class="react-float" :style="{ left: r.x + '%' }">
          {{ r.emoji }}<small>{{ r.name }}</small>
        </span>
      </div>
    </template>
    <div ref="audioBox" class="audio-box"></div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { Room, RoomEvent, Track, DisconnectReason, type Participant, type RemoteTrack } from 'livekit-client'
import ConfIcon from '~/components/conference/ConfIcon.vue'
import { useI18n } from '~/composables/useI18n'
import { useToast } from '~/composables/useToast'
import { useAuthStore } from '~/stores/auth.store'
import { useConferencesSvc, formatDuration, parseServerDate } from '~/services/conferences'
import { useAvatarLessonsSvc, type AvatarLesson, type LectureSyncState } from '~/services/avatarLessons'

definePageMeta({ layout: 'default' })
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const toast = useToast()
const svc = useConferencesSvc()
const avatarSvc = useAvatarLessonsSvc()
const authUserId = () => useAuthStore().user?.id
const apiBase = useRuntimeConfig().public.apiBase as string
type QaSession = {
  id: string
  askerIdentity: string
  askerName: string
  slideIndex: number
  question: string
  source: 'text' | 'voice' | null
  status: string
  caption: string
  note: string
  resumeAfter: boolean
}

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
const avatarLesson = ref<AvatarLesson | null>(null)
const lectureSync = ref<LectureSyncState | null>(null)
const qaSession = ref<QaSession | null>(null)
const qaRemoteVideoTrack = ref<MediaStreamTrack | null>(null)
const lectureIndex = ref(0)
const lectureAutoStartAt = ref<number | null>(null)
let lastLectureSync: LectureSyncState | null = null
const isHost = ref(false)
const canVideo = ref(true)
const canScreen = ref(true)
const panel = ref<'people' | 'chat' | null>(null)
const hands = ref(new Set<string>())
const REACTIONS = ['👏', '👍', '❤️', '😂', '🎉', '🤔']
const reactOpen = ref(false)
const floating = ref<{ id: number; emoji: string; name: string; x: number }[]>([])
let reactSeq = 0
const showReaction = (emoji: string, name: string) => {
  const id = ++reactSeq
  floating.value = [...floating.value.slice(-19), { id, emoji, name, x: Math.round(Math.random() * 70) }]
  setTimeout(() => { floating.value = floating.value.filter(r => r.id !== id) }, 3000)
}
const sendReaction = (emoji: string) => {
  reactOpen.value = false
  sendData({ t: 'reaction', emoji })
  showReaction(emoji, t('conf.you'))
}
const handUp = ref(false)
const messages = ref<{ id: number; name: string; text: string; own: boolean; time: string }[]>([])
const unreadChat = ref(0)
const draft = ref('')
const peopleHidden = ref(false)
const gridPage = ref(0)
const STRIP_MAX = 8
const stageEl = ref<HTMLElement | null>(null)
const stageBox = ref({ w: 0, h: 0 })
const narrow = computed(() => stageBox.value.w > 0 && stageBox.value.w < 640)
const PER_PAGE = computed(() => (narrow.value ? 6 : 12))
const leaveMenu = ref(false)
const pinned = ref<string | null>(null)
const soundBlocked = ref(false)
const whoShown = ref(true)
const whoDismissed = ref(false)
const selfBannerHidden = ref(false)
const canShareUi = computed(() => canScreen.value && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia)
let whoTimer: ReturnType<typeof setTimeout> | null = null
let resizeObs: ResizeObserver | null = null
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
const qaPublishedTracks = new Map<string, MediaStreamTrack>()
let qaStateTimer: ReturnType<typeof setTimeout> | null = null
let startedAt = Date.now()
let clock: ReturnType<typeof setInterval> | null = null
let leftByUser = false

const participants = computed<Participant[]>(() => {
  void tick.value
  return room ? [room.localParticipant, ...Array.from(room.remoteParticipants.values())] : []
})
const localIdentity = computed(() => { void tick.value; return room?.localParticipant.identity ?? '' })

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
  const per = PER_PAGE.value
  if (me >= per) { const [self] = sorted.splice(me, 1); sorted.splice(per - 1, 0, self) }
  return sorted
})

const pageCount = computed(() => Math.max(1, Math.ceil(ordered.value.length / PER_PAGE.value)))
const pagePeople = computed(() => {
  const page = Math.min(gridPage.value, pageCount.value - 1)
  return ordered.value.slice(page * PER_PAGE.value, (page + 1) * PER_PAGE.value)
})

// Двое в комнате: собеседник на весь экран, себя — маленьким окошком (как в Meet).
const duo = computed(() => ordered.value.length === 2 && pagePeople.value.length === 2)
const duoOther = computed(() => ordered.value.find(p => !p.isLocal) ?? null)
const duoSelf = computed(() => ordered.value.find(p => p.isLocal) ?? null)
// В паре по умолчанию собеседник крупно, а вы в углу; клик по своему окошку меняет их местами (как в Zoom).
const duoSwapped = computed(() => !!duoSelf.value && pinned.value === duoSelf.value.identity)
const duoMain = computed(() => (duoSwapped.value ? duoSelf.value : duoOther.value))
const duoPip = computed(() => (duoSwapped.value ? duoOther.value : duoSelf.value))
const swapDuo = () => { pinned.value = duoSwapped.value || !duoSelf.value ? null : duoSelf.value.identity }

// Закреплённый, если он ещё в комнате (ушёл — закрепление снимается само).
const spotlight = computed<Participant | null>(() => {
  void tick.value
  return pinned.value ? participants.value.find(p => p.identity === pinned.value) ?? null : null
})
const spotStrip = computed(() => ordered.value.filter(p => p.identity !== pinned.value).slice(0, STRIP_MAX))
watch(spotlight, v => { if (!v) pinned.value = null })

// Размер плиток подбираем так, чтобы они занимали максимум площади сцены без прокрутки.
const tiles = computed(() => {
  const n = duo.value ? 0 : pagePeople.value.length
  const { w, h } = stageBox.value
  const gap = narrow.value ? 6 : 10
  const reserve = pageCount.value > 1 ? 44 : 0
  const H = Math.max(0, h - reserve)
  if (!n || w < 40 || H < 40) return { w: 0, h: 0, cols: 1, gap }
  const ratios = narrow.value && w < H ? [3 / 4, 1, 16 / 9] : [16 / 9]
  let best = { w: 0, h: 0, cols: 1, gap }
  for (const r of ratios) {
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols)
      let tw = (w - gap * (cols - 1)) / cols
      let th = (H - gap * (rows - 1)) / rows
      if (tw / th > r) tw = th * r; else th = tw / r
      if (tw > best.w) best = { w: Math.floor(tw), h: Math.floor(th), cols, gap }
    }
  }
  return best
})
const tilesStyle = computed(() => ({
  width: `${tiles.value.cols * tiles.value.w + (tiles.value.cols - 1) * tiles.value.gap}px`,
  gap: `${tiles.value.gap}px`,
}))

watch(() => pageCount.value, c => { if (gridPage.value >= c) gridPage.value = c - 1 })

// Кто показывает экран (первый из показывающих).
// Свою демонстрацию себе не показываем (иначе «зеркало в зеркале»): вместо этого — компактная плашка.
const presenter = computed<Participant | null>(() => {
  void tick.value
  return participants.value.find(p => !p.isLocal && p.getTrackPublication(Track.Source.ScreenShare)?.track) ?? null
})

const pokeWho = () => {
  if (whoDismissed.value) return
  whoShown.value = true
  if (whoTimer) clearTimeout(whoTimer)
  whoTimer = setTimeout(() => { whoShown.value = false }, 4000)
}
const dismissWho = () => { whoDismissed.value = true; whoShown.value = false }
watch(() => presenter.value?.identity, id => { whoDismissed.value = false; if (id) pokeWho() })
watch(screenOn, () => { selfBannerHidden.value = false })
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
const nowHM = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const sendData = (msg: Record<string, unknown>) =>
  room?.localParticipant.publishData(enc.encode(JSON.stringify(msg)), { reliable: true, topic: TOPIC }).catch(() => {}) ?? Promise.resolve()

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
    messages.value.push({ id: ++msgSeq, name: p.name || p.identity, text: m.text.slice(0, 500), own: false, time: nowHM() })
    if (panel.value === 'chat') scrollChat(); else unreadChat.value++
  } else if (m.t === 'reaction' && typeof m.emoji === 'string' && REACTIONS.includes(m.emoji)) {
    showReaction(m.emoji, p.name || p.identity)
  } else if (m.t === 'hand') {
    const next = new Set(hands.value)
    m.up ? next.add(p.identity) : next.delete(p.identity)
    hands.value = next
  } else if (m.t === 'lower' && room) {
    // Просьба опустить руку: действует только от ведущего (его токен — roomAdmin).
    if ((m.identity === room.localParticipant.identity || m.identity === '*') && hostIdentities.has(p.identity)) setHand(false)
  } else if (m.t === 'qa-request' && lectureController.value && !qaSession.value && m.snapshot) {
    startQaSession(p.identity, p.name || p.identity, m.snapshot)
  } else if (m.t === 'qa-start' && (p.identity === lectureLeaderIdentity.value || p.identity === previousLectureLeader.value) && m.session && m.lecture) {
    applyQaStart(m.session as QaSession, m.lecture as LectureSyncState)
  } else if (m.t === 'qa-question' && qaSession.value?.id === m.id && qaSession.value.askerIdentity === p.identity && typeof m.text === 'string') {
    qaSession.value = { ...qaSession.value, question: m.text.slice(0, 500), slideIndex: Number.isInteger(m.slideIndex) ? m.slideIndex : qaSession.value.slideIndex, source: m.source === 'voice' ? 'voice' : 'text' }
  } else if (m.t === 'qa-state' && qaSession.value?.id === m.id && qaSession.value.askerIdentity === p.identity && m.state) {
    qaSession.value = { ...qaSession.value, status: String(m.state.status || 'answering'), slideIndex: Number.isInteger(m.state.slideIndex) ? m.state.slideIndex : qaSession.value.slideIndex, caption: String(m.state.caption || '').slice(-500), note: String(m.state.note || '') }
  } else if (m.t === 'qa-end' && qaSession.value?.id === m.id && qaSession.value.askerIdentity === p.identity && m.lecture) {
    applyQaEnd(m.lecture as LectureSyncState, m.id)
  } else if (m.t === 'conf-end') {
    void confirmConferenceEnded()
  } else if (m.t === 'lecture' && (p.identity === lectureLeaderIdentity.value || p.identity === previousLectureLeader.value || !lastLectureSync) && m.state && Number.isInteger(m.state.index)) {
    lastLectureSync = m.state as LectureSyncState
    lectureSync.value = m.state as LectureSyncState
  }
}

const confirmConferenceEnded = async () => {
  // The host broadcasts before deleting the LiveKit room. Confirm against the
  // API so a stray or delayed data packet cannot end an active conference.
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      if ((await svc.get(confId.value)).status === 'ended') {
        state.value = 'ended'
        await cleanup()
        return
      }
    } catch { /* retry briefly while the host's end request reaches the API */ }
    await new Promise(resolve => setTimeout(resolve, 250))
  }
}

const sendChat = () => {
  const text = draft.value.trim()
  if (!text) return
  sendData({ t: 'chat', text })
  messages.value.push({ id: ++msgSeq, name: '', text, own: true, time: nowHM() })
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

// Если преподаватель не вошёл, самый давно подключённый участник ведёт общий плеер.
const lectureLeaderIdentity = computed(() => {
  void tick.value
  const onlineHost = participants.value.find(p => hostIdentities.has(p.identity))
  if (onlineHost) return onlineHost.identity
  const oldest = [...participants.value].sort((a, b) => {
    const ta = a.joinedAt?.getTime() ?? Number.MAX_SAFE_INTEGER
    const tb = b.joinedAt?.getTime() ?? Number.MAX_SAFE_INTEGER
    return ta - tb || a.identity.localeCompare(b.identity)
  })[0]
  return oldest?.identity ?? null
})
const lectureController = computed(() => lectureLeaderIdentity.value === room?.localParticipant.identity)
const previousLectureLeader = ref<string | null>(null)
watch(lectureLeaderIdentity, (next, previous) => {
  if (next !== previous) previousLectureLeader.value = previous ?? null
})

const onLectureChange = (sync: LectureSyncState) => {
  lastLectureSync = sync
  lectureSync.value = sync
  sendData({ t: 'lecture', state: sync })
}

const applyQaStart = (session: QaSession, paused: LectureSyncState) => {
  qaSession.value = { ...session }
  qaRemoteVideoTrack.value = null
  lectureIndex.value = paused.index
  lastLectureSync = paused
  lectureSync.value = paused
}

const startQaSession = (askerIdentity: string, askerName: string, snapshot: Partial<LectureSyncState>) => {
  if (qaSession.value) return
  const index = Math.max(0, Math.min(Number(snapshot.index) || 0, (avatarLesson.value?.slides.length ?? 1) - 1))
  const time = Math.max(0, Number(snapshot.time) || 0) + (snapshot.playing ? Math.max(0, Date.now() - (Number(snapshot.sentAt) || Date.now())) / 1000 : 0)
  const seq = Math.max(lastLectureSync?.seq ?? 0, Number(snapshot.seq) || 0) + 1
  const paused: LectureSyncState = { index, time, playing: false, ended: !!snapshot.ended, sentAt: Date.now(), seq }
  const session: QaSession = {
    id: `${Date.now()}-${askerIdentity}`, askerIdentity, askerName, slideIndex: index,
    question: '', source: null, status: 'connecting', caption: '', note: '',
    resumeAfter: !!snapshot.playing && !snapshot.ended,
  }
  applyQaStart(session, paused)
  sendData({ t: 'qa-start', session, lecture: paused })
}

const requestQa = () => {
  if (!avatarLesson.value || qaSession.value || !localIdentity.value) return
  const current = lastLectureSync
  const snapshot: Partial<LectureSyncState> = current
    ? { ...current, time: current.time + (current.playing ? Math.max(0, Date.now() - current.sentAt) / 1000 : 0), sentAt: Date.now() }
    // No playback sync exists until the scheduled start. Preserve the countdown
    // instead of treating the lecture as already playing after a question.
    : { index: lectureIndex.value, time: 0, playing: false, sentAt: Date.now(), seq: 0 }
  const requester = room?.localParticipant
  if (!requester) return
  if (lectureController.value) startQaSession(requester.identity, requester.name || requester.identity, snapshot)
  else sendData({ t: 'qa-request', snapshot })
}

const onQaQuestion = (payload: { text: string; slideIndex: number; source: 'text' | 'voice' }) => {
  if (!qaSession.value || qaSession.value.askerIdentity !== localIdentity.value) return
  qaSession.value = { ...qaSession.value, question: payload.text.slice(0, 500), slideIndex: payload.slideIndex, source: payload.source }
  sendData({ t: 'qa-question', id: qaSession.value.id, ...payload })
}

const onQaState = (state: { status: string; slideIndex: number; caption: string; note: string }) => {
  if (!qaSession.value || qaSession.value.askerIdentity !== localIdentity.value) return
  qaSession.value = { ...qaSession.value, ...state, caption: state.caption.slice(-500) }
  if (qaStateTimer) clearTimeout(qaStateTimer)
  const id = qaSession.value.id
  qaStateTimer = setTimeout(() => sendData({ t: 'qa-state', id, state }), 160)
}

const publishQaMedia = async ({ track, name }: { track: MediaStreamTrack; name: string }) => {
  if (!room || !qaSession.value || qaSession.value.askerIdentity !== localIdentity.value || track.readyState !== 'live' || qaPublishedTracks.has(track.id)) return
  qaPublishedTracks.set(track.id, track)
  try {
    await room.localParticipant.publishTrack(track, { name, source: track.kind === 'video' ? Track.Source.Camera : Track.Source.Microphone })
  } catch {
    qaPublishedTracks.delete(track.id)
    toast.err(t('conf.gemini_error'))
  }
}

const unpublishQaMedia = async () => {
  const tracks = [...qaPublishedTracks.values()]
  qaPublishedTracks.clear()
  await Promise.allSettled(tracks.map(track => room?.localParticipant.unpublishTrack(track, false)))
}

const applyQaEnd = (resumed: LectureSyncState, sessionId?: string) => {
  if (sessionId && qaSession.value?.id !== sessionId) return
  qaSession.value = null
  qaRemoteVideoTrack.value = null
  lastLectureSync = resumed
  lectureSync.value = resumed
  lectureIndex.value = resumed.index
}

const finishQa = async () => {
  const session = qaSession.value
  if (!session || session.askerIdentity !== localIdentity.value) return
  const paused = lastLectureSync ?? lectureSync.value
  const resumed: LectureSyncState = {
    index: paused?.index ?? session.slideIndex,
    time: paused?.time ?? 0,
    playing: session.resumeAfter && !paused?.ended,
    ended: !!paused?.ended,
    sentAt: Date.now(),
    seq: (paused?.seq ?? 0) + 1,
  }
  await unpublishQaMedia()
  sendData({ t: 'qa-end', id: session.id, lecture: resumed })
  applyQaEnd(resumed, session.id)
}

const initialOf = (p: Participant) => (p.name || p.identity || '?').trim().slice(0, 1).toUpperCase()
const userIdOf = (p: Participant) => Number(p.identity.replace(/^u/, ''))

onMounted(async () => {
  window.addEventListener('pagehide', onPageHide)
  try {
    const res = await svc.join(confId.value)
    title.value = res.conference.title
    classId.value = res.conference.class_id
    if (res.conference.avatar_lesson_id && res.conference.class_id) {
      const lessons = await avatarSvc.streamable(res.conference.class_id).catch(() => [])
      avatarLesson.value = lessons.find(item => item.id === res.conference.avatar_lesson_id) ?? null
    }
    isHost.value = res.is_host
    canVideo.value = res.can_video
    canScreen.value = res.can_screen_share
    hostIdentities.add(`u${res.conference.created_by}`)
    if (res.is_host) hostIdentities.add(`u${authUserId()}`)
    startedAt = parseServerDate(res.conference.started_at)?.getTime() ?? Date.now()
    lectureAutoStartAt.value = avatarLesson.value ? startedAt + 120_000 : null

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
    room.on(ev.ParticipantConnected, (p: Participant) => {
      if (handUp.value) sendData({ t: 'hand', up: true })
      if ((lectureController.value || hostIdentities.has(p.identity)) && lastLectureSync) setTimeout(() => sendData({ t: 'lecture', state: lastLectureSync }), 300)
      if (lectureController.value && qaSession.value) setTimeout(() => sendData({ t: 'qa-start', session: qaSession.value, lecture: lastLectureSync }), 350)
    }) // Новичок получает состояние лекции и поднятые руки.
    room.on(ev.ParticipantDisconnected, (p: Participant) => {
      if (hands.value.has(p.identity)) { const n = new Set(hands.value); n.delete(p.identity); hands.value = n }
      if (qaSession.value?.askerIdentity === p.identity) {
        const session = qaSession.value
        const paused = lastLectureSync
        const resumed: LectureSyncState = { index: paused?.index ?? session.slideIndex, time: paused?.time ?? 0, playing: session.resumeAfter && !paused?.ended, ended: !!paused?.ended, sentAt: Date.now(), seq: (paused?.seq ?? 0) + 1 }
        if (lectureController.value) sendData({ t: 'qa-end', id: session.id, lecture: resumed })
        applyQaEnd(resumed, session.id)
      }
    })
    room.on(ev.TrackSubscribed, (track: RemoteTrack, publication: any, participant: Participant) => {
      if (track.kind === Track.Kind.Audio && audioBox.value) audioBox.value.appendChild(track.attach())
      if (track.kind === Track.Kind.Video && publication?.trackName === 'avatar-answer-video' && participant.identity === qaSession.value?.askerIdentity) {
        qaRemoteVideoTrack.value = track.mediaStreamTrack
      }
      bump()
    })
    room.on(ev.AudioPlaybackStatusChanged, () => { soundBlocked.value = !!room && !room.canPlaybackAudio })
    room.on(ev.TrackUnsubscribed, (track: RemoteTrack, publication: any, participant: Participant) => {
      if (publication?.trackName === 'avatar-answer-video' && participant.identity === qaSession.value?.askerIdentity) qaRemoteVideoTrack.value = null
      track.detach().forEach(el => el.remove())
      bump()
    })
    room.on(ev.Disconnected, (reason?: DisconnectReason) => {
      if (leftByUser) return
      // Удалён ведущим или комната закрыта — показываем понятное сообщение.
      if (reason === DisconnectReason.PARTICIPANT_REMOVED) { errorText.value = t('conf.kicked'); state.value = 'error' }
      else state.value = 'ended'
    })

    await room.connect(res.url, res.token)
    state.value = 'ready'
    soundBlocked.value = !room.canPlaybackAudio
    bump() // показать себя и тех, кто уже в комнате, не дожидаясь событий
    await nextTick()
    if (stageEl.value) {
      resizeObs = new ResizeObserver(([e]) => { stageBox.value = { w: Math.floor(e.contentRect.width), h: Math.floor(e.contentRect.height) } })
      resizeObs.observe(stageEl.value)
    }
    // Ведущий входит с микрофоном и камерой; студенты — с выключенными микрофоном.
    if (isHost.value && !avatarLesson.value) {
      await room.localParticipant.setMicrophoneEnabled(true).catch(() => toast.err(t('conf.media_denied')))
      await room.localParticipant.setCameraEnabled(true).catch(() => {})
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
// Со звуком вкладки/системы: без audio: true браузер не отдаёт звук, и участники слышат тишину.
const toggleScreen = async () => {
  const on = !screenOn.value
  const opts = on ? { audio: true, systemAudio: 'include', selfBrowserSurface: 'exclude', surfaceSwitching: 'include', contentHint: 'detail' } : undefined
  await room?.localParticipant.setScreenShareEnabled(on, opts as any).catch(() => {})
  syncLocal()
}
const enableSound = async () => { await room?.startAudio().catch(() => {}); soundBlocked.value = !!room && !room.canPlaybackAudio }

const cleanup = async () => {
  leftByUser = true
  if (clock) clearInterval(clock)
  await room?.disconnect().catch(() => {})
  room = null
}

const leave = async () => {
  leaveMenu.value = false
  await cleanup()
  svc.leave(confId.value).catch(() => {})
  router.push(`/conferences/${confId.value}`)
}

const endForAll = async () => {
  leaveMenu.value = false
  if (!window.confirm(t('conf.finish_confirm'))) return
  await sendData({ t: 'conf-end' })
  try { await svc.end(confId.value) } catch { toast.err(t('conf.error')); return }
  await cleanup()
  router.push({ path: `/conferences/${confId.value}`, query: { tab: 'people' } })
}

const mute = (p: Participant) => svc.mute(confId.value, userIdOf(p)).catch(() => toast.err(t('conf.error')))
const kick = (p: Participant) => svc.kick(confId.value, userIdOf(p)).catch(() => toast.err(t('conf.error')))

onBeforeUnmount(() => { resizeObs?.disconnect(); if (whoTimer) clearTimeout(whoTimer); window.removeEventListener('pagehide', onPageHide); if (!leftByUser) { cleanup(); svc.leave(confId.value).catch(() => {}) } })
</script>
<style scoped>
.room{position:fixed;inset:0;z-index:1000;background:#202124;color:#e8eaed;display:flex;flex-direction:column;font-family:inherit}
.room-msg{margin:auto;text-align:center;display:grid;gap:16px;justify-items:center;padding:24px}
.back-btn{padding:10px 20px;border-radius:99px;background:#3c4043;color:#fff;text-decoration:none;font-weight:600;font-size:14px}
button{font-family:inherit}
.top{display:none;align-items:center;gap:10px;padding:10px 14px}
.title{flex:1;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.timer{display:inline-flex;align-items:center;gap:7px;font-size:13px;color:#9aa0a6;font-variant-numeric:tabular-nums}
.timer i{width:8px;height:8px;border-radius:50%;background:#ea4335;animation:rp 1.4s infinite}
@keyframes rp{0%,100%{opacity:1}50%{opacity:.35}}
.sound-bar{position:absolute;z-index:6;top:14px;left:50%;transform:translateX(-50%);display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:99px;border:0;background:#fff;color:#202124;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.4)}
.self-banner{position:absolute;z-index:5;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:6px 6px 6px 14px;border-radius:99px;background:#2d2f33;box-shadow:0 6px 24px rgba(0,0,0,.4);font-size:13px;white-space:nowrap;max-width:calc(100% - 20px)}
.self-banner .dot{width:8px;height:8px;border-radius:50%;background:#34a853;flex-shrink:0}
.self-banner b{font-weight:600;overflow:hidden;text-overflow:ellipsis}
.self-banner .stop{padding:7px 14px;border-radius:99px;border:0;background:#ea4335;color:#fff;font-size:12px;font-weight:600;cursor:pointer}
.self-banner .close{width:30px;height:30px;border-radius:50%;border:0;background:transparent;color:#9aa0a6;cursor:pointer;display:grid;place-items:center}
.self-banner .close:hover{background:#3c4043;color:#fff}
.body{flex:1;min-height:0;display:flex;gap:12px;padding:12px 12px 4px;position:relative}
.stage{flex:1;min-width:0;min-height:0;display:flex;position:relative}
.gallery{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.grid{display:flex;flex-wrap:wrap;justify-content:center;align-content:center}
.cell{flex-shrink:0}
.pager{display:flex;align-items:center;gap:12px;font-size:13px;color:#9aa0a6;height:44px}
.pager button{width:30px;height:30px;border-radius:50%;border:0;background:#3c4043;color:#fff;cursor:pointer;font-size:16px}
.pager button:disabled{opacity:.35;cursor:default}
.duo{flex:1;min-width:0;min-height:0;position:relative;display:flex}
.duo>.main-tile{flex:1;min-width:0}
.main-tile{display:flex}
.main-tile>.tile,.main-tile>:first-child{flex:1}
.clickable{cursor:pointer}
.pip{cursor:pointer;transition:transform .15s}
.pip:hover{transform:scale(1.03)}
.strip .clickable{border-radius:12px}
.cell.clickable:hover{filter:brightness(1.08)}
.pip{position:absolute;right:12px;bottom:12px;width:min(26%,220px);min-width:104px;aspect-ratio:16/9;border-radius:10px;overflow:hidden;box-shadow:0 6px 20px rgba(0,0,0,.5)}
.pres{flex:1;min-width:0;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 224px;gap:10px}
.pres.solo{grid-template-columns:minmax(0,1fr)}
.pres-main{position:relative;min-width:0;min-height:0;display:flex}
.pres-main>:first-child{flex:1}
.pres-bar{position:absolute;left:12px;right:12px;top:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;pointer-events:none}
.pres-bar>*{pointer-events:auto}
.who{display:inline-flex;align-items:center;gap:8px;padding:5px 5px 5px 14px;border-radius:99px;background:rgba(32,33,36,.82);font-size:13px;backdrop-filter:blur(8px);min-width:0}
.who-x{width:26px;height:26px;border-radius:50%;border:0;background:transparent;color:#bdc1c6;cursor:pointer;display:grid;place-items:center;flex-shrink:0}
.who-x:hover{background:rgba(255,255,255,.14);color:#fff}
.toggle{display:inline-flex;align-items:center;gap:7px;padding:8px 14px;border-radius:99px;border:0;background:rgba(32,33,36,.82);color:#fff;font-size:12px;font-weight:600;cursor:pointer;backdrop-filter:blur(8px);white-space:nowrap}
.toggle:hover{background:rgba(60,64,67,.95)}
.people-fab{position:absolute;top:12px;right:12px;width:38px;height:38px;border-radius:50%;border:0;background:rgba(32,33,36,.7);color:#fff;cursor:pointer;display:grid;place-items:center;opacity:.55;transition:opacity .15s}
.people-fab:hover{opacity:1}
.fade-enter-active,.fade-leave-active{transition:opacity .25s}
.fade-enter-from,.fade-leave-to{opacity:0}
.strip{display:flex;flex-direction:column;gap:8px;overflow-y:auto;min-height:0}
.strip>*{flex-shrink:0}
.more-chip{align-self:center;padding:6px 14px;border-radius:99px;background:#3c4043;font-size:12px;color:#bdc1c6}
.scrim{display:none}
.side{width:340px;flex-shrink:0;background:#2d2f33;border-radius:16px;padding:16px 14px 14px;display:flex;flex-direction:column;min-height:0;box-shadow:0 4px 24px rgba(0,0,0,.28)}
.side-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;padding:0 4px}
.side-head h3{margin:0;font-size:16px;font-weight:600}
.x{width:34px;height:34px;border-radius:50%;background:none;border:0;color:#bdc1c6;cursor:pointer;display:grid;place-items:center}
.x:hover{background:#3c4043;color:#fff}
.people{list-style:none;margin:0;padding:0;display:grid;gap:2px;overflow:auto;align-content:start;flex:1;min-height:0}
.people li{display:flex;align-items:center;gap:10px;font-size:14px;padding:6px 4px;border-radius:10px}
.people li:hover{background:rgba(255,255,255,.05)}
.ava{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:14px;flex-shrink:0;color:#fff}
.pname{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pname em{color:#9aa0a6;font-style:normal}
.state-ico{color:#9aa0a6;display:grid}
.state-ico .muted{color:#f28b82}
.mini{padding:5px 10px;border-radius:8px;border:0;background:#3c4043;color:#fff;font-size:12px;cursor:pointer}
.mini.danger{background:#8b2c25}
.mini.wide{width:100%;margin-top:10px;padding:10px}
.chat-list{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:2px 4px;margin-bottom:10px}
.chat-empty{font-size:13px;color:#9aa0a6;margin:auto;text-align:center;max-width:220px;line-height:1.5}
.msg{display:grid;gap:3px;font-size:14px;line-height:1.4;word-break:break-word;max-width:88%;align-self:flex-start;background:#3c4043;padding:8px 12px;border-radius:4px 14px 14px 14px}
.msg.own{align-self:flex-end;background:rgba(var(--teal-rgb),.32);border-radius:14px 4px 14px 14px}
.msg-meta{display:flex;gap:8px;align-items:baseline}
.msg-meta b{font-size:12px;color:#bdc1c6;font-weight:600}
.msg-meta time{font-size:11px;color:#80868b}
.chat-form{display:flex;gap:8px;align-items:center;background:#202124;border-radius:99px;padding:4px 4px 4px 14px}
.chat-form input{flex:1;min-width:0;padding:8px 0;border:0;background:transparent;color:#fff;font-size:14px;outline:none}
.send{width:36px;height:36px;border-radius:50%;border:0;background:var(--teal);color:#fff;cursor:pointer;display:grid;place-items:center;flex-shrink:0}
.send:disabled{background:#3c4043;color:#80868b;cursor:default}
.bar{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;padding:12px 18px calc(12px + env(safe-area-inset-bottom,0px))}
.bar-left{display:flex;align-items:center;gap:12px;min-width:0;font-size:14px}
.bar-time{font-variant-numeric:tabular-nums;color:#e8eaed;flex-shrink:0}
.bar-title{color:#9aa0a6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-left:12px;border-left:1px solid #3c4043}
.bar-mid{display:flex;align-items:center;gap:10px}
.bar-right{display:flex;align-items:center;justify-content:flex-end;gap:6px}
.rb{position:relative;width:48px;height:48px;border-radius:50%;border:0;background:#3c4043;color:#e8eaed;display:grid;place-items:center;cursor:pointer;flex-shrink:0;transition:background .15s,transform .1s,border-radius .2s}
.rb:hover{background:#4a4e52}
.rb:active{transform:scale(.94)}
.rb.off{background:#ea4335;color:#fff}
.rb.off:hover{background:#d93025}
.rb.on{background:#a8e6f0;color:#0b3a42}
.rb.flat{background:transparent;width:auto;min-width:48px;border-radius:24px;display:flex;gap:6px;align-items:center;justify-content:center;padding:0 12px}
.rb.flat:hover{background:#3c4043}
.rb.flat.on{background:#a8e6f0;color:#0b3a42}
.rb:disabled{opacity:.4;cursor:default}
.rb.leave{width:64px;border-radius:24px;background:#ea4335;color:#fff}
.rb.leave:hover{background:#d93025}
.rb.leave span{font-size:12px;font-weight:650}
.bar.avatar-only .rb.leave{display:flex;width:auto;min-width:112px;align-items:center;justify-content:center;gap:8px;padding:0 16px;border-radius:99px}
.rb.qa-launch{display:flex;width:auto;min-width:164px;align-items:center;justify-content:center;gap:9px;padding:0 18px;border-radius:24px;background:var(--teal);color:#fff;font-size:13px;font-weight:700}
.rb.qa-launch:hover{background:var(--teal-h)}
.cnt{font-size:13px;font-weight:600}
.badge{position:absolute;top:2px;right:2px;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:var(--teal);color:#fff;font-size:10px;font-weight:700;font-style:normal;display:grid;place-items:center;box-shadow:0 0 0 2px #202124}
.mob-only{display:none}
.leave-wrap{position:relative}
.leave-menu{position:absolute;bottom:58px;left:50%;transform:translateX(-50%);min-width:210px;background:#2d2f33;border-radius:14px;padding:6px;box-shadow:0 10px 32px rgba(0,0,0,.5);display:grid;gap:2px;z-index:8}
.leave-menu button{padding:12px 14px;border-radius:10px;border:0;background:transparent;color:#e8eaed;font-size:14px;text-align:left;cursor:pointer}
.leave-menu button:hover{background:#3c4043}
.leave-menu .danger{color:#f28b82}
.audio-box{display:none}
.react-wrap{position:relative;display:flex}
.react-btn{font-size:22px;line-height:1}
.react-menu{position:absolute;bottom:58px;left:50%;transform:translateX(-50%);display:flex;gap:4px;padding:6px;background:#2d2f33;border-radius:99px;box-shadow:0 10px 32px rgba(0,0,0,.5);z-index:8;white-space:nowrap}
.react-menu button{width:40px;height:40px;border-radius:50%;border:0;background:transparent;font-size:22px;cursor:pointer}
.react-menu button:hover{background:#3c4043}
.reactions{position:absolute;right:20px;bottom:100px;width:140px;height:260px;pointer-events:none;z-index:9;overflow:hidden}
.react-float{position:absolute;bottom:0;display:flex;flex-direction:column;align-items:center;font-size:34px;animation:rise 3s ease-out forwards}
.react-float small{margin-top:2px;padding:1px 7px;border-radius:8px;background:rgba(32,33,36,.75);color:#e8eaed;font-size:11px;font-weight:600;white-space:nowrap}
@keyframes rise{0%{transform:translateY(0);opacity:0}10%{opacity:1}85%{opacity:1}100%{transform:translateY(-240px);opacity:0}}
@media (prefers-reduced-motion:reduce){.react-float{animation-duration:.01s}}
@media (max-width:760px){
  .top{display:flex}
  .body{padding:0 6px;gap:0}
  .pres,.pres.solo{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto;gap:6px}
  .strip{flex-direction:row;overflow-x:auto;overflow-y:hidden}
  .strip>*{width:112px}
  .pres-bar{top:8px;left:8px;right:8px}
  .toggle{padding:8px 10px;font-size:0;gap:0}
  .toggle :deep(svg){width:17px;height:17px}
  .who{font-size:12px}
  .scrim{display:block;position:absolute;inset:0;background:rgba(0,0,0,.45);z-index:6}
  .side{position:absolute;left:0;right:0;bottom:0;width:auto;height:72%;max-height:calc(100% - 20px);border-radius:20px 20px 0 0;z-index:7;animation:sheet .25s ease}
  @keyframes sheet{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
  .bar{grid-template-columns:1fr;padding:10px 8px calc(10px + env(safe-area-inset-bottom,0px))}
  .bar-left,.bar-right{display:none}
  .bar-mid{justify-content:center;gap:8px}
  .rb{width:46px;height:46px}
  .rb.leave{width:58px}
  .mob-only{display:grid}
  .pip{width:96px;min-width:0;aspect-ratio:3/4;right:8px;bottom:8px}
  .self-banner{top:48px}
  .sound-bar{top:48px}
}
@media (max-width:520px){.share-btn{display:none}}
@media (max-width:370px){
  .bar-mid{gap:5px}
  .rb{width:42px;height:42px}
  .rb.leave{width:52px}
}
@media (prefers-reduced-motion:reduce){.side{animation:none}.fade-enter-active,.fade-leave-active{transition:none}}
</style>
