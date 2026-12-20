import { useApi } from './api'
import type { LessonSlide, SessionTokens } from '~/utils/avatar/types'

export type AvatarLanguage = 'ru' | 'en' | 'kk'

export type RenderStatus = 'none' | 'pending' | 'rendering' | 'ready' | 'failed'

export interface LectureSyncState { index: number; time: number; playing: boolean; sentAt: number; seq: number; ended?: boolean }

export interface AvatarLesson {
  id: number
  lecture_id: number
  class_id: number
  title: string
  avatar_name: string
  language: AvatarLanguage
  slides: LessonSlide[]
  is_published: boolean
  render_status: RenderStatus
  render_error: string
  /** Ссылки на записанное видео по слайдам (null — слайд ещё не записан). */
  videos: (string | null)[]
  created_at: string
  updated_at: string
}

export interface AvatarLessonState {
  lesson: AvatarLesson | null
  can_edit: boolean
}

export interface AvatarLessonInput {
  title: string
  avatar_name: string
  language: AvatarLanguage
  slides: LessonSlide[]
  is_published: boolean
}

export interface AvatarQuestionRow {
  id: number
  slide_index: number
  slide_title: string
  source: 'text' | 'voice'
  text: string
  created_at: string
}

/** Текст ошибки сервера (detail) — он уже на человеческом языке. */
export const avatarErrorMessage = (e: any, fallback: string): string => {
  const detail = e?.response?.data?.detail
  if (typeof detail === 'string' && detail) return detail
  // Ошибки валидации FastAPI приходят списком — человеку они ни о чём не скажут.
  return fallback
}

export const useAvatarLessonsSvc = () => {
  const api = useApi()

  return {
    forLecture: async (lectureId: number): Promise<AvatarLessonState> => {
      const { data } = await api.get(`/avatar-lessons/by-lecture/${lectureId}`)
      return { lesson: data?.lesson ?? null, can_edit: !!data?.can_edit }
    },

    /** id лекций класса, у которых есть доступное занятие с аватаром. */
    lectureIdsWithAvatar: async (classId: number): Promise<number[]> => {
      const { data } = await api.get('/avatar-lessons', { params: { class_id: classId } })
      return Array.isArray(data) ? data : []
    },

    streamable: async (classId: number): Promise<AvatarLesson[]> => {
      const { data } = await api.get('/avatar-lessons/streamable', { params: { class_id: classId } })
      return Array.isArray(data) ? data : []
    },

    save: async (lectureId: number, body: AvatarLessonInput): Promise<AvatarLesson> => {
      const { data } = await api.put(`/avatar-lessons/by-lecture/${lectureId}`, body)
      return data
    },

    /** ИИ-черновик слайдов по материалам лекции (ничего не сохраняет). */
    generate: async (lectureId: number, language: AvatarLanguage, slidesCount: number): Promise<{ title: string; slides: LessonSlide[] }> => {
      const { data } = await api.post(`/avatar-lessons/by-lecture/${lectureId}/generate`,
        { language, slides_count: slidesCount }, { timeout: 90_000 })
      return data
    },

    /** Лекция из файлов: презентация (pptx/pdf) и/или текст (docx/txt/md). Видео запишется в фоне. */
    importFiles: async (lectureId: number, files: { presentation?: File | null; script?: File | null; language?: AvatarLanguage; avatarName?: string }): Promise<AvatarLesson> => {
      const form = new FormData()
      if (files.presentation) form.append('presentation', files.presentation)
      if (files.script) form.append('script', files.script)
      form.append('language', files.language ?? 'ru')
      if (files.avatarName) form.append('avatar_name', files.avatarName)
      form.append('publish', 'true')
      const { data } = await api.post(`/avatar-lessons/by-lecture/${lectureId}/import`, form, { timeout: 180_000 })
      return data
    },

    /** Записать (дозаписать) видео лекции; force — заново целиком. */
    render: async (lessonId: number, force = false): Promise<AvatarLesson> => {
      const { data } = await api.post(`/avatar-lessons/${lessonId}/render`, null, { params: { force } })
      return data
    },

    remove: async (lessonId: number): Promise<void> => {
      await api.delete(`/avatar-lessons/${lessonId}`)
    },

    /** Токены сеанса: ключи Gemini/Simli остаются на сервере. */
    tokens: (lessonId: number): SessionTokens => ({
      gemini: async (signal) => {
        try {
          const { data } = await api.post(`/avatar-lessons/${lessonId}/gemini-token`, null, { signal })
          return data
        } catch (e: any) {
          if (signal.aborted) throw signal.reason
          throw new Error(avatarErrorMessage(e, 'Не удалось получить токен Gemini.'), { cause: e })
        }
      },
      report: (usage) => {
        api.post(`/avatar-lessons/${lessonId}/usage`, usage).catch(() => {})
      },
      simli: async (signal) => {
        try {
          const { data } = await api.post(`/avatar-lessons/${lessonId}/simli-token`, null, { signal })
          return data
        } catch (e: any) {
          if (signal.aborted) throw signal.reason
          throw new Error(avatarErrorMessage(e, 'Не удалось получить токен Simli.'), { cause: e })
        }
      },
    }),

    addQuestion: async (lessonId: number, q: { slide_index: number; source: 'text' | 'voice'; text: string }) => {
      await api.post(`/avatar-lessons/${lessonId}/questions`, q)
    },

    questions: async (lessonId: number, slideIndex?: number): Promise<AvatarQuestionRow[]> => {
      const { data } = await api.get(`/avatar-lessons/${lessonId}/questions`, {
        params: slideIndex != null ? { slide_index: slideIndex } : undefined,
      })
      return Array.isArray(data) ? data : []
    },
  }
}
