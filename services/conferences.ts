import { useApi } from './api'

export type ConferenceMode = 'video' | 'practice' | 'audio'
export type ConferenceStatus = 'scheduled' | 'live' | 'ended'
export type ConferenceAudience = 'class' | 'staff'
export type AttendanceStatus = 'present' | 'partial' | 'absent'

export interface Conference {
  id: number
  class_id: number | null
  avatar_lesson_id: number | null
  audience: ConferenceAudience
  title: string
  description: string
  duration_minutes: number | null
  mode: ConferenceMode
  status: ConferenceStatus
  scheduled_at: string | null
  started_at: string | null
  ended_at: string | null
  created_at: string
  peak_participants: number
  created_by: number
}

export interface ConferenceDetail extends Conference {
  class_name: string
  host_name: string
  can_manage: boolean
}

export interface ConferenceListItem extends Conference {
  class_name: string
  participants: number
  attendees: { id: number; name: string }[]
}

export interface ConferencePage {
  items: ConferenceListItem[]
  total: number
  page: number
  page_size: number
  classes: { id: number; name: string; count?: number }[]
  counts: { live: number; scheduled: number; ended: number; all: number }
  staff_count: number
}

export interface ConferenceInput {
  audience?: ConferenceAudience
  avatar_lesson_id?: number | null
  mode?: ConferenceMode
  title: string
  description?: string
  scheduled_at?: string | null
  duration_minutes?: number | null
}

export interface UpcomingConference extends Conference {
  class_name: string
  created_at: string
}

export interface JoinResult {
  url: string
  token: string
  is_host: boolean
  can_video: boolean
  can_screen_share: boolean
  conference: Conference
}

export interface AttendanceRow {
  user_id: number
  name: string
  status: AttendanceStatus
  total_sec: number
  stay_percent: number
  joins: number
  first_joined_at: string | null
  last_left_at: string | null
}

export interface AttendanceReport {
  conference: Conference
  duration_sec: number
  students: AttendanceRow[]
  summary: null | {
    invited: number
    attended: number
    attendance_percent: number
    avg_stay_sec: number
    peak_participants: number
  }
}

/** Серверные даты — UTC без суффикса; без «Z» браузер прочтёт их как локальные. */
export const parseServerDate = (s: string | null): Date | null =>
  s ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z') : null

/** Локальное datetime-local → UTC-строка без «Z», как хранит сервер. */
export const toServerDate = (local: string): string => new Date(local).toISOString().replace('Z', '')

/** UTC с сервера → значение для <input type="datetime-local">. */
export const toLocalInput = (s: string | null): string => {
  const d = parseServerDate(s)
  if (!d) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export const formatWhen = (s: string | null, lang: string): string =>
  parseServerDate(s)?.toLocaleString(lang === 'kk' ? 'kk-KZ' : lang === 'en' ? 'en-GB' : 'ru-RU',
    { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) ?? ''

export const formatDuration = (sec: number): string => {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

export const useConferencesSvc = () => {
  const api = useApi()
  return {
    list: async (classId: number): Promise<Conference[]> =>
      (await api.get('/conferences', { params: { class_id: classId } })).data,
    upcoming: async (): Promise<UpcomingConference[]> => (await api.get('/conferences/upcoming')).data,
    mine: async (params: { status?: ConferenceStatus | 'active' | ''; class_id?: number | null; audience?: ConferenceAudience | ''; q?: string; page?: number; page_size?: number }): Promise<ConferencePage> =>
      (await api.get('/conferences/mine', { params: { ...params, status: params.status || undefined, class_id: params.class_id || undefined, audience: params.audience || undefined, q: params.q || undefined } })).data,
    get: async (id: number): Promise<ConferenceDetail> => (await api.get(`/conferences/${id}`)).data,
    update: async (id: number, body: Partial<ConferenceInput>): Promise<ConferenceDetail> => (await api.patch(`/conferences/${id}`, body)).data,
    create: async (body: ConferenceInput & { class_id?: number | null; mode?: ConferenceMode }): Promise<Conference> =>
      (await api.post('/conferences', body)).data,
    join: async (id: number): Promise<JoinResult> => (await api.post(`/conferences/${id}/join`)).data,
    leave: async (id: number) => { await api.post(`/conferences/${id}/leave`) },
    end: async (id: number): Promise<Conference> => (await api.post(`/conferences/${id}/end`)).data,
    mute: async (id: number, userId: number) => { await api.post(`/conferences/${id}/mute`, { user_id: userId }) },
    kick: async (id: number, userId: number) => { await api.post(`/conferences/${id}/kick`, { user_id: userId }) },
    report: async (id: number): Promise<AttendanceReport> => (await api.get(`/conferences/${id}/report`)).data,
  }
}
