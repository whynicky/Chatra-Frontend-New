import { useApi } from './api'

export interface Criterion {
  name: string
  weight: number
}

export interface Assignment {
  id: number
  class_id: number
  title: string
  description?: string
  criteria: string // JSON string
  max_score: number
  deadline?: string
  created_at: string
  is_active: boolean
  created_by: number
  reference_solution_url?: string
}

export interface SubmissionCreate {
  text_content?: string
  file_url?: string
  file_urls?: string[]
  student_name?: string
}

export interface Submission {
  id: number
  assignment_id: number
  student_id: number
  student_name?: string   // returned by backend if supported
  student_email?: string  // returned by backend if supported
  file_url?: string
  file_urls?: string   // JSON string of URL list
  text_content?: string
  variant_number?: number
  submitted_at: string
  status: 'submitted' | 'grading' | 'graded' | 'late' | 'needs_review'
  grade?: Grade
  // Только для учителя (бэкенд обнуляет эти поля в студенческих ответах).
  // Заполнены только для фото-сдач, прошедших vision-проверку.
  ai_confidence?: number | null
  ai_review_reasons?: string | null // JSON-список строк
}

export interface Grade {
  id: number
  submission_id: number
  score: number
  feedback?: string
  criteria_scores?: string // JSON string
  graded_at: string
  graded_by: 'ai' | 'teacher'
}

export interface AiGradeResult {
  status: 'graded' | 'needs_review'
  grade: Grade | null
  ai_confidence: number | null
  ai_review_reasons: string | null // JSON-список строк
}

export interface InboxItem {
  id: number
  assignment_id: number
  assignment_title: string
  max_score: number
  class_id: number
  class_name: string
  student_id: number
  student_name: string
  submitted_at: string
  status: string
  needs_review: boolean
  late: boolean
  score: number | null
  graded_by: string | null
}

export interface InboxDue {
  assignment_id: number
  title: string
  class_id: number
  class_name: string
  due_date: string
  submitted: number
  total: number
}

export interface InboxPage {
  items: InboxItem[]
  total: number
  page: number
  page_size: number
  classes: { id: number; name: string; pending: number }[]
  counts: { pending: number; attention: number; graded: number; all: number }
  due_soon: InboxDue[]
}

export const useAssignmentsSvc = () => {
  const api = useApi()

  return {
    /** Очередь проверки преподавателя/админа по всем предметам (только чтение). */
    inbox: async (params: { status?: 'pending' | 'graded' | 'all'; class_id?: number | null; q?: string; page?: number; page_size?: number }): Promise<InboxPage> =>
      (await api.get('/assignments/teacher/inbox', { params: { ...params, class_id: params.class_id || undefined, q: params.q || undefined } })).data,

    list: async (classId?: number, opts?: { limit?: number; offset?: number }): Promise<Assignment[]> => {
      const params: Record<string, any> = {}
      if (classId !== undefined) params.class_id = classId
      if (opts?.limit != null) params.limit = opts.limit
      if (opts?.offset != null) params.offset = opts.offset
      const { data } = await api.get('/assignments/', { params })
      return data
    },

    get: async (id: number): Promise<Assignment> => {
      const { data } = await api.get(`/assignments/${id}`)
      return data
    },

    create: async (body: {
      class_id: number
      title: string
      description?: string
      criteria: Criterion[]
      deadline?: string
      reference_solution_url?: string
    }): Promise<Assignment> => {
      const { data } = await api.post('/assignments/', body)
      return data
    },

    update: async (id: number, body: Partial<{
      title: string
      description: string
      criteria: Criterion[]
      deadline: string
      is_active: boolean
      reference_solution_url: string
      // exclude_none на бэкенде отбрасывает deadline: undefined/null — этот
      // флаг единственный способ явно снять дедлайн, а не пустая строка
      // (даты, в отличие от reference_solution_url, не парсятся из "").
      clear_deadline: boolean
    }>): Promise<Assignment> => {
      const { data } = await api.put(`/assignments/${id}`, body)
      return data
    },

    delete: async (id: number): Promise<void> => {
      await api.delete(`/assignments/${id}`)
    },

    submit: async (assignmentId: number, body: SubmissionCreate): Promise<Submission> => {
      const { data } = await api.post(`/assignments/${assignmentId}/submit`, body)
      return data
    },

    // Fixed path: /assignments/student/my-submissions (avoids route conflict with /{id})
    mySubmissions: async (opts?: { limit?: number; offset?: number }): Promise<Submission[]> => {
      // Оценка может появиться, пока страница задания уже открыта или лежит в
      // back/forward cache браузера. Уникальный параметр не даёт Safari и
      // встроенным WebView вернуть устаревший персональный ответ из HTTP-кэша.
      const params: Record<string, any> = { _fresh: Date.now() }
      if (opts?.limit != null) params.limit = opts.limit
      if (opts?.offset != null) params.offset = opts.offset
      const { data } = await api.get('/assignments/student/my-submissions', { params })
      return data
    },

    // cohortId — просмотр сдач прошлых учебных лет преподавателем.
    // По умолчанию бэкенд отдаёт только сдачи активного потока.
    getSubmissions: async (assignmentId: number, cohortId?: number, opts?: { limit?: number; offset?: number }): Promise<Submission[]> => {
      const params: Record<string, any> = {}
      if (cohortId != null) params.cohort_id = cohortId
      if (opts?.limit != null) params.limit = opts.limit
      if (opts?.offset != null) params.offset = opts.offset
      const { data } = await api.get(`/assignments/${assignmentId}/submissions`, { params })
      return data
    },

    getSubmission: async (subId: number): Promise<Submission> => {
      const { data } = await api.get(`/submissions/${subId}`)
      return data
    },

    retractSubmission: async (subId: number): Promise<void> => {
      await api.delete(`/submissions/${subId}`)
    },

    aiGrade: async (subId: number): Promise<AiGradeResult> => {
      const { data } = await api.post(`/submissions/${subId}/ai-grade`)
      return data
    },

    saveGrade: async (subId: number, body: {
      score: number
      feedback?: string
      criteria_scores?: any[]
      graded_by: string
    }): Promise<Grade> => {
      const { data } = await api.post(`/submissions/${subId}/grade`, body)
      return data
    },

    getGrade: async (subId: number): Promise<Grade> => {
      const { data } = await api.get(`/submissions/${subId}/grade`)
      return data
    },
  }
}
