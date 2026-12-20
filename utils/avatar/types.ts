// Общие типы занятия с аватаром (без зависимости от @google/genai: нам нужны
// только поля, которые реально читает контроллер).

export interface LessonSlide {
  title: string
  /** Что студент видит на слайде. */
  points: string[]
  /** Сценарий/факты для аватара (по строке на факт). Студенту не показываются. */
  notes: string
  /** Картинка слайда из презентации (необязательно). */
  image?: string
  /** Текст, который аватар произносит в записанном видео. */
  narration?: string
}

export interface LessonScript {
  title: string
  slides: LessonSlide[]
}

export type TextMode = 'lecture' | 'resume' | 'textQuestion' | 'questionReady'

/** Что контроллер отправляет аватару на каждом шаге занятия. */
export function lessonMessage(script: LessonScript, index: number, mode: TextMode, question?: string) {
  const slide = script.slides[index]
  const facts = (slide.notes || '').split('\n').map(s => s.trim()).filter(Boolean)
  return JSON.stringify({
    mode,
    slide: { id: `slide-${index + 1}`, title: slide.title, facts: facts.length ? facts : slide.points },
    question,
  })
}

export interface LiveContent {
  modelTurn?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] }
  turnComplete?: boolean
  interrupted?: boolean
  generationComplete?: boolean
  interactionStatus?: string
  inputTranscription?: { text?: string; finished?: boolean }
  outputTranscription?: { text?: string }
}

export interface LiveRealtimeInput {
  text?: string
  audio?: { data: string; mimeType: string }
  activityStart?: Record<string, never>
  activityEnd?: Record<string, never>
}

export interface QuestionRecord {
  slideIndex: number
  source: 'text' | 'voice'
  text: string
}

export type SessionTokens = {
  gemini(signal: AbortSignal): Promise<{ token: string; model: string }>
  simli(signal: AbortSignal): Promise<{ session_token: string }>
  /** Необязательный отчёт о расходе токенов Gemini за сеанс (для админской статистики). */
  report?(usage: { prompt_tokens: number; completion_tokens: number }): void
}

export const SESSION_MAX_SECONDS = 600
