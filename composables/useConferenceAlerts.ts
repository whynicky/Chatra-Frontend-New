import { ref, readonly } from 'vue'
import { useConferencesSvc, type UpcomingConference } from '~/services/conferences'

const POLL_MS = 20_000

// Общее состояние на всё приложение: опрос идёт один раз, баннер читают все.
const live = ref<UpcomingConference[]>([])
const dismissed = ref<Set<number>>(new Set())
let timer: ReturnType<typeof setInterval> | null = null
let busy = false

/** Опрашивает /conferences/upcoming и держит список идущих конференций. */
export const useConferenceAlerts = () => {
  const refresh = async () => {
    if (busy) return
    busy = true
    try {
      const all = await useConferencesSvc().upcoming()
      live.value = all.filter(c => c.status === 'live')
    } catch { /* сеть моргнула — баннер просто не обновится */ }
    finally { busy = false }
  }

  const start = () => {
    if (timer) return
    refresh()
    timer = setInterval(refresh, POLL_MS)
  }
  const stop = () => { if (timer) { clearInterval(timer); timer = null } }
  const dismiss = (id: number) => { dismissed.value = new Set(dismissed.value).add(id) }
  const visible = () => live.value.filter(c => !dismissed.value.has(c.id))

  return { live: readonly(live), start, stop, refresh, dismiss, visible }
}
