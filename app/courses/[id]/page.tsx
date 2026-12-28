'use client'
export const dynamic = 'force-dynamic';

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  PlayCircle,
  FileText,
  Globe,
  ExternalLink,
  Loader2,
  Maximize2,
  Lock,
  HelpCircle,
  Award,
  RotateCcw,
  Sparkles,
  Presentation,
  Clock,
  ClipboardList,
  Send,
  Link2,
  BookOpen,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react'

interface Lesson {
  id: string
  title: string
  youtube_url: string | null
  mpi_url: string | null
  content: string | null
  order_index: number
  min_score?: number | null
}

interface Course {
  id: string
  title: string
  subject: string
  class_group: string | null
  certificate_enabled?: boolean
}

interface Question {
  id: string
  lesson_id: string
  question_text: string
  option_a: string
  option_b: string
  option_c: string
  option_d: string
  correct_option: 'A' | 'B' | 'C' | 'D'
  order_index: number
}

interface LessonAssignment {
  id: string
  lesson_id: string
  title: string
  instructions: string
  attachment_url: string | null
}

interface LessonSubmission {
  id: string
  lesson_id: string
  user_id: string
  answer_text: string | null
  submission_url: string | null
  score: number | null
  teacher_feedback: string | null
  submitted_at: string
  graded_at: string | null
}

type AccessMode = 'auto' | 'locked' | 'unlocked'

function getYoutubeEmbedUrl(url: string | null): string | null {
  if (!url) return null
  try {
    const regExp = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    const match = url.match(regExp)
    if (match && match[1]) {
      return `https://www.youtube-nocookie.com/embed/${match[1]}?rel=0&modestbranding=1`
    }
  } catch {
    return null
  }
  return null
}

function getSlideEmbedUrl(url: string | null): string | null {
  if (!url) return null
  const trimmed = url.trim()

  if (trimmed.includes('docs.google.com/presentation')) {
    const baseMatch = trimmed.match(/(https:\/\/docs\.google\.com\/presentation\/d\/[a-zA-Z0-9_-]+)/)
    if (baseMatch && baseMatch[1]) {
      return `${baseMatch[1]}/embed?start=false&loop=false&delayms=3000`
    }
  }

  if (trimmed.includes('drive.google.com/file/d/')) {
    const driveMatch = trimmed.match(/(https:\/\/drive\.google\.com\/file\/d\/[a-zA-Z0-9_-]+)/)
    if (driveMatch && driveMatch[1]) {
      return `${driveMatch[1]}/preview`
    }
  }

  return trimmed
}

function parseLessonMedia(lesson: Lesson | null) {
  if (!lesson) {
    return {
      slideEmbed: null,
      slideRawUrl: null,
      youtubeEmbed: null,
      mpiLauncherUrl: null,
      cleanContent: '',
    }
  }

  let rawContent = lesson.content || ''
  let secondaryYtUrl: string | null = null
  const ytTagMatch = rawContent.match(/^\[YT:(https?:\/\/[^\]]+)\]\s*/)
  if (ytTagMatch) {
    secondaryYtUrl = ytTagMatch[1]
    rawContent = rawContent.replace(ytTagMatch[0], '')
  }

  const primaryUrl = lesson.youtube_url?.trim() || null
  const primaryAsYt = getYoutubeEmbedUrl(primaryUrl)
  const mpiLauncherUrl = lesson.mpi_url?.trim() || null

  if (primaryAsYt) {
    return {
      slideEmbed: null,
      slideRawUrl: null,
      youtubeEmbed: primaryAsYt,
      mpiLauncherUrl,
      cleanContent: rawContent,
    }
  }

  return {
    slideEmbed: getSlideEmbedUrl(primaryUrl),
    slideRawUrl: primaryUrl,
    youtubeEmbed: getYoutubeEmbedUrl(secondaryYtUrl),
    mpiLauncherUrl,
    cleanContent: rawContent,
  }
}

export default function CoursePlayerPage() {
  const params = useParams()
  const router = useRouter()
  const courseId = params.id as string
  const supabase = createClient()

  const [course, setCourse] = useState<Course | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null)
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set())
  const [scoresMap, setScoresMap] = useState<Record<string, number>>({})
  const [accessOverrides, setAccessOverrides] = useState<Record<string, AccessMode>>({})
  const [questions, setQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({})
  const [quizResult, setQuizResult] = useState<{
    score: number
    passed: boolean
    correct: number
    total: number
  } | null>(null)
  const [submittingQuiz, setSubmittingQuiz] = useState(false)
  const [loadingQuestions, setLoadingQuestions] = useState(false)

  // Lembar Tugas Praktik Siswa
  const [assignment, setAssignment] = useState<LessonAssignment | null>(null)
  const [submission, setSubmission] = useState<LessonSubmission | null>(null)
  const [taskAnswerText, setTaskAnswerText] = useState('')
  const [taskSubmissionUrl, setTaskSubmissionUrl] = useState('')
  const [submittingTask, setSubmittingTask] = useState(false)

  // Navigasi Tab & Penguncian Tahap di Dalam Bab
  const [activeTab, setActiveTab] = useState<'materi' | 'tugas' | 'kuis'>('materi')
  const [materialReadIds, setMaterialReadIds] = useState<Set<string>>(new Set())

  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingProgress, setSavingProgress] = useState(false)
  const [ifpMode, setIfpMode] = useState(false)

  const checkLessonLocked = useCallback(
    (
      lesson: Lesson,
      idx: number,
      allLessons: Lesson[],
      doneSet: Set<string>,
      overrides: Record<string, AccessMode>
    ) => {
      const mode: AccessMode = overrides[lesson.id] || 'auto'
      if (mode === 'locked') return { locked: true, reason: 'Dikunci oleh guru' }
      if (mode === 'unlocked') return { locked: false, reason: '' }
      if (idx > 0 && !doneSet.has(allLessons[idx - 1].id)) {
        return {
          locked: true,
          reason: `Tuntaskan Bab ${allLessons[idx - 1].order_index} dulu`,
        }
      }
      return { locked: false, reason: '' }
    },
    []
  )

  const loadCourseData = useCallback(async () => {
    setLoading(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      router.push('/login')
      return
    }
    setUserId(user.id)

    const { data: courseData } = await supabase
      .from('courses')
      .select('id, title, subject, class_group, certificate_enabled')
      .eq('id', courseId)
      .single()

    if (courseData) setCourse(courseData)

    const { data: lessonData } = await supabase
      .from('lessons')
      .select('*')
      .eq('course_id', courseId)
      .order('order_index', { ascending: true })

    const { data: progressData } = await supabase
      .from('lesson_progress')
      .select('lesson_id')
      .eq('user_id', user.id)
      .eq('is_completed', true)

    const doneSet = new Set((progressData || []).map((p) => p.lesson_id))
    setCompletedIds(doneSet)
    setMaterialReadIds(new Set(doneSet))

    const { data: attemptData } = await supabase
      .from('lesson_quiz_attempts')
      .select('lesson_id, score')
      .eq('user_id', user.id)

    const sMap: Record<string, number> = {}
    ;(attemptData || []).forEach((a) => {
      sMap[a.lesson_id] = a.score
    })
    setScoresMap(sMap)

    let overrideMap: Record<string, AccessMode> = {}
    if (lessonData && lessonData.length > 0) {
      const lessonIds = lessonData.map((l) => l.id)
      const { data: accessData } = await supabase
        .from('student_lesson_access')
        .select('lesson_id, access_status')
        .eq('user_id', user.id)
        .in('lesson_id', lessonIds)

      ;(accessData || []).forEach((item: any) => {
        if (
          item.access_status === 'locked' ||
          item.access_status === 'unlocked' ||
          item.access_status === 'auto'
        ) {
          overrideMap[item.lesson_id] = item.access_status
        }
      })
      setAccessOverrides(overrideMap)
      setLessons(lessonData)

      setActiveLesson((prev) => {
        if (prev) return prev
        const firstUnlocked = lessonData.find(
          (l, idx) => !checkLessonLocked(l, idx, lessonData, doneSet, overrideMap).locked
        )
        return firstUnlocked || null
      })
    }

    setLoading(false)
  }, [checkLessonLocked, courseId, router, supabase])

  const loadLessonInteractiveData = useCallback(
    async (lessonId: string, uid: string) => {
      setLoadingQuestions(true)
      setActiveTab('materi')
      setAnswers({})
      setQuizResult(null)
      setAssignment(null)
      setSubmission(null)
      setTaskAnswerText('')
      setTaskSubmissionUrl('')

      const [{ data: qData }, { data: taskData }, { data: subData }] = await Promise.all([
        supabase
          .from('lesson_questions')
          .select('*')
          .eq('lesson_id', lessonId)
          .order('order_index', { ascending: true }),
        supabase.from('lesson_assignments').select('*').eq('lesson_id', lessonId).maybeSingle(),
        supabase
          .from('lesson_submissions')
          .select('*')
          .eq('lesson_id', lessonId)
          .eq('user_id', uid)
          .maybeSingle(),
      ])

      setQuestions((qData as Question[]) || [])

      if (taskData) {
        setAssignment(taskData as LessonAssignment)
      }

      if (subData) {
        const sub = subData as LessonSubmission
        setSubmission(sub)
        setTaskAnswerText(sub.answer_text || '')
        setTaskSubmissionUrl(sub.submission_url || '')
        setMaterialReadIds((prev) => new Set(prev).add(lessonId))
      }

      setLoadingQuestions(false)
    },
    [supabase]
  )

  useEffect(() => {
    loadCourseData()
  }, [loadCourseData])

  useEffect(() => {
    if (activeLesson?.id && userId) {
      loadLessonInteractiveData(activeLesson.id, userId)
    }
  }, [activeLesson?.id, userId, loadLessonInteractiveData])

  const markLessonCompleted = async (lessonId: string) => {
    if (!userId) return
    await supabase.from('lesson_progress').upsert(
      {
        user_id: userId,
        lesson_id: lessonId,
        is_completed: true,
        completed_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,lesson_id' }
    )
    setCompletedIds((prev) => {
      const updated = new Set(prev)
      updated.add(lessonId)
      return updated
    })
  }

  const handleConfirmMaterialRead = async () => {
    if (!activeLesson) return
    setSavingProgress(true)
    setMaterialReadIds((prev) => new Set(prev).add(activeLesson.id))

    const hasTask = Boolean(assignment)
    const hasQuizItems = questions.length > 0

    if (!hasTask && !hasQuizItems) {
      await markLessonCompleted(activeLesson.id)
    } else if (hasTask) {
      setActiveTab('tugas')
    } else if (hasQuizItems) {
      setActiveTab('kuis')
    }
    setSavingProgress(false)
  }

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userId || !activeLesson) return
    if (!taskAnswerText.trim() && !taskSubmissionUrl.trim()) {
      alert('Silakan tulis jawaban tugas dan/atau tempelkan link hasil karya Anda terlebih dahulu.')
      return
    }

    setSubmittingTask(true)
    const [copiedTask, setCopiedTask] = useState(false)

const handleCopyInstructions = async () => {
  if (!assignment?.instructions) return
  try {
    await navigator.clipboard.writeText(assignment.instructions)
    setCopiedTask(true)
    setTimeout(() => setCopiedTask(false), 2000)
  } catch {
    alert('Gagal menyalin otomatis. Silakan salin manual.')
  }
}
    const { data, error } = await supabase
      .from('lesson_submissions')
      .upsert(
        {
          lesson_id: activeLesson.id,
          user_id: userId,
          answer_text: taskAnswerText.trim() || null,
          submission_url: taskSubmissionUrl.trim() || null,
          submitted_at: new Date().toISOString(),
        },
        { onConflict: 'lesson_id,user_id' }
      )
      .select()
      .single()

    if (!error && data) {
      setSubmission(data as LessonSubmission)
      if (questions.length === 0) {
        await markLessonCompleted(activeLesson.id)
      } else {
        setActiveTab('kuis')
      }
      alert('Lembar tugas berhasil dikirim ke guru!')
    } else if (error) {
      alert('Gagal mengirim tugas: ' + error.message)
    }
    setSubmittingTask(false)
  }

  const handleSubmitQuiz = async () => {
    if (!userId || !activeLesson || questions.length === 0) return

    const unanswered = questions.filter((q) => !answers[q.id])
    if (unanswered.length > 0) {
      alert(
        `Masih ada ${unanswered.length} soal yang belum dijawab. Silakan lengkapi semua soal terlebih dahulu!`
      )
      return
    }

    setSubmittingQuiz(true)
    let correctCount = 0
    questions.forEach((q) => {
      if (answers[q.id] === q.correct_option) {
        correctCount += 1
      }
    })

    const lessonKkm = activeLesson.min_score ?? 75
    const score = Math.round((correctCount / questions.length) * 100)
    const passed = score >= lessonKkm
    const prevBest = scoresMap[activeLesson.id] ?? 0
    const bestScore = Math.max(prevBest, score)

    await supabase.from('lesson_quiz_attempts').upsert(
      {
        user_id: userId,
        lesson_id: activeLesson.id,
        score: bestScore,
        passed: passed || completedIds.has(activeLesson.id),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,lesson_id' }
    )

    setScoresMap((prev) => ({ ...prev, [activeLesson.id]: bestScore }))
    setQuizResult({ score, passed, correct: correctCount, total: questions.length })

    const taskSatisfied = !assignment || Boolean(submission)
    if (passed && taskSatisfied) {
      await markLessonCompleted(activeLesson.id)
    }

    setSubmittingQuiz(false)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Memuat materi pelajaran...
      </div>
    )
  }

  const activeLessonIdx = activeLesson ? lessons.findIndex((l) => l.id === activeLesson.id) : -1
  const activeLockState =
    activeLesson && activeLessonIdx >= 0
      ? checkLessonLocked(activeLesson, activeLessonIdx, lessons, completedIds, accessOverrides)
      : { locked: false, reason: '' }

  const activeKkm = activeLesson?.min_score ?? 75
  const { slideEmbed, slideRawUrl, youtubeEmbed, mpiLauncherUrl, cleanContent } =
    parseLessonMedia(activeLesson)
  const isCurrentCompleted = activeLesson ? completedIds.has(activeLesson.id) : false
  const isMaterialUnlockedNext = activeLesson
    ? materialReadIds.has(activeLesson.id) || isCurrentCompleted
    : false
  const hasTask = Boolean(assignment)
  const hasQuiz = questions.length > 0
  const isQuizUnlocked =
    isMaterialUnlockedNext && (!hasTask || Boolean(submission) || isCurrentCompleted)
  const savedScore = activeLesson ? scoresMap[activeLesson.id] : undefined
  const isCourseCompleted = lessons.length > 0 && lessons.every((l) => completedIds.has(l.id))
  const isCertificateEnabled = Boolean(course?.certificate_enabled)

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard"
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 shrink-0"
              title="Kembali ke Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  {course?.subject}
                </span>
                {course?.class_group && (
                  <span className="text-xs text-slate-500">{course.class_group}</span>
                )}
              </div>
              <h1 className="font-bold text-slate-900 truncate text-sm sm:text-base">
                {course?.title}
              </h1>
            </div>
          </div>

          <button
            onClick={() => setIfpMode(!ifpMode)}
            className={`hidden sm:inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-xl border transition shrink-0 ${
              ifpMode
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Maximize2 className="w-4 h-4" />
            {ifpMode ? 'Keluar Mode IFP' : 'Mode Layar IFP'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid lg:grid-cols-12 gap-6">
        <div className={ifpMode ? 'lg:col-span-12 space-y-5' : 'lg:col-span-8 space-y-5'}>
          {lessons.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
              Belum ada materi yang diunggah oleh guru pada kelas ini.
            </div>
          ) : !activeLesson || activeLockState.locked ? (
            <div className="bg-white rounded-2xl border border-amber-200 p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Akses Bab Sedang Dikunci</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {activeLockState.reason ||
                  'Seluruh bab pada kelas ini sedang dikunci sementara oleh instruktur.'}{' '}
                Silakan pilih bab lain yang terbuka pada daftar materi di samping atau hubungi guru Anda.
              </p>
            </div>
          ) : (
            <>
              {/* HEADER BAB & NAVIGASI TAB BERJENJANG (ANTI-NUMPUK) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Bab {activeLesson.order_index} • KKM {activeKkm}
                    </span>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                      {activeLesson.title}
                    </h2>
                  </div>
                  {isCurrentCompleted ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Bab Tuntas {savedScore !== undefined ? `• Skor ${savedScore}` : ''}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold shrink-0">
                      <Clock className="w-4 h-4 text-amber-600" />
                      Selesaikan Tahap 1 → {hasTask ? '2 → ' : ''}
                      {hasQuiz ? (hasTask ? '3' : '2') : ''}
                    </span>
                  )}
                </div>

                {/* BAR TAB TAHAPAN BELAJAR */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActiveTab('materi')}
                    className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition ${
                      activeTab === 'materi'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <BookOpen className="w-4 h-4 shrink-0" />
                    <span>1. Materi &amp; Media</span>
                    {isMaterialUnlockedNext && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  </button>

                  {hasTask && (
                    <button
                      type="button"
                      disabled={!isMaterialUnlockedNext}
                      onClick={() => isMaterialUnlockedNext && setActiveTab('tugas')}
                      className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition ${
                        !isMaterialUnlockedNext
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : activeTab === 'tugas'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {!isMaterialUnlockedNext ? (
                        <Lock className="w-4 h-4 shrink-0" />
                      ) : (
                        <ClipboardList className="w-4 h-4 shrink-0" />
                      )}
                      <span>2. Lembar Tugas</span>
                      {submission && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    </button>
                  )}

                  {hasQuiz && (
                    <button
                      type="button"
                      disabled={!isQuizUnlocked}
                      onClick={() => isQuizUnlocked && setActiveTab('kuis')}
                      className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition ${
                        !isQuizUnlocked
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : activeTab === 'kuis'
                          ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {!isQuizUnlocked ? (
                        <Lock className="w-4 h-4 shrink-0" />
                      ) : (
                        <HelpCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {hasTask ? '3.' : '2.'} Kuis ({questions.length} Soal)
                      </span>
                      {isCurrentCompleted && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    </button>
                  )}
                </div>
              </div>

              {/* TAB 1: MATERI & MEDIA (SLIDE, VIDEO, MPI, RINGKASAN) */}
              {activeTab === 'materi' && (
                <div className="space-y-5">
                  {slideEmbed && (
                    <div className="bg-white rounded-2xl border border-emerald-200 overflow-hidden shadow-sm">
                      <div className="bg-emerald-50/80 px-4 py-3 border-b border-emerald-100 flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                          <Presentation className="w-4 h-4 text-emerald-600" />
                          Sumber 1 • Slide / Modul PDF Materi
                        </span>
                        {slideRawUrl && (
                          <a
                            href={slideRawUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-lg transition"
                          >
                            Buka Layar Penuh
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <div className="aspect-video w-full bg-slate-100">
                        <iframe
                          src={slideEmbed}
                          title={`Materi - ${activeLesson.title}`}
                          className="w-full h-full border-0"
                          allowFullScreen
                        />
                      </div>
                    </div>
                  )}

                  {youtubeEmbed && (
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                          <PlayCircle className="w-4 h-4 text-red-600" />
                          Sumber 2 • Video Penjelasan Materi
                        </p>
                      </div>
                      <div className="bg-black aspect-video">
                        <iframe
                          src={youtubeEmbed}
                          title={activeLesson.title}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    </div>
                  )}

                  {mpiLauncherUrl && (
                    <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 border-2 border-amber-300/80 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                          <Sparkles className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                            Sumber 3 • Kartu Peluncur MPI Interaktif
                          </span>
                          <h3 className="font-bold text-slate-900 text-base mt-0.5">
                            Eksplorasi Multimedia Pembelajaran Interaktif (MPI)
                          </h3>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                            Klik tombol di samping untuk membuka media interaktif layar penuh.
                          </p>
                        </div>
                      </div>
                      <a
                        href={mpiLauncherUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm shadow transition shrink-0"
                      >
                        Luncurkan MPI
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  )}

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
                    <div className="prose max-w-none text-slate-700 whitespace-pre-line leading-relaxed text-sm sm:text-base">
                      {cleanContent ||
                        'Simak seluruh sumber materi di atas dengan saksama, lalu klik tombol di bawah untuk membuka tahap berikutnya.'}
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-slate-500">
                        {hasTask
                          ? 'Setelah selesai membaca/menonton materi, lanjutkan ke Lembar Tugas.'
                          : hasQuiz
                          ? 'Setelah selesai mempelajari materi, lanjutkan ke Kuis Pemahaman.'
                          : 'Tandai selesai jika Anda telah menuntaskan materi bab ini.'}
                      </p>
                      <button
                        type="button"
                        disabled={savingProgress}
                        onClick={handleConfirmMaterialRead}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition shrink-0"
                      >
                        {hasTask ? (
                          <>
                            <span>Selesai Materi &amp; Buka Tugas</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        ) : hasQuiz ? (
                          <>
                            <span>Selesai Materi &amp; Buka Kuis</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {isCurrentCompleted ? 'Materi Sudah Selesai' : 'Tandai Bab Selesai'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: LEMBAR TUGAS SISWA */}
              {activeTab === 'tugas' && assignment && (
                <div className="bg-white rounded-2xl border-2 border-indigo-200 p-5 sm:p-6 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-indigo-100">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <ClipboardList className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                          Lembar Tugas Siswa • Bab {activeLesson.order_index}
                        </span>
                        <h3 className="text-lg font-bold text-slate-900">{assignment.title}</h3>
                      </div>
                    </div>
                    {submission && (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg shrink-0 ${
                          submission.score !== null && submission.score !== undefined
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {submission.score !== null && submission.score !== undefined
                          ? `Dinilai Guru: ${submission.score} / 100`
                          : 'Terkirim • Menunggu Koreksi Guru'}
                      </span>
                    )}
                  </div>

                 <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-900">Instruksi Tugas:</span>
                      <button
                        type="button"
                        onClick={handleCopyInstructions}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-800 transition shrink-0"
                      >
                        {copiedTask ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedTask ? 'Tersalin!' : 'Salin Instruksi'}
                      </button>
                    </div>
                    <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-100 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                      {assignment.instructions}
                    </div>
                  </div>

                  {assignment.attachment_url && (
                    <a
                      href={assignment.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3.5 py-2 rounded-xl border border-indigo-200 transition"
                    >
                      Buka Lampiran / Template Tugas dari Guru
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {submission?.teacher_feedback && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-950">
                      <span className="font-bold block text-emerald-800 mb-0.5">
                        Catatan / Umpan Balik Instruktur:
                      </span>
                      {submission.teacher_feedback}
                    </div>
                  )}

                  <form onSubmit={handleSubmitAssignment} className="space-y-3 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Jawaban Tertulis / Laporan Praktik (Opsional jika melampirkan link)
                      </label>
                      <textarea
                        rows={4}
                        value={taskAnswerText}
                        onChange={(e) => setTaskAnswerText(e.target.value)}
                        placeholder="Ketik jawaban tugas, dialog, atau ringkasan praktik Anda di sini..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                        Link Hasil Karya / Dokumen / Video Praktik (Google Docs, Drive, Canva, YouTube)
                      </label>
                      <input
                        type="url"
                        value={taskSubmissionUrl}
                        onChange={(e) => setTaskSubmissionUrl(e.target.value)}
                        placeholder="https://docs.google.com/... atau https://drive.google.com/..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={submittingTask}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm transition"
                      >
                        <Send className="w-4 h-4" />
                        {submittingTask
                          ? 'Mengirim Tugas...'
                          : submission
                          ? 'Perbarui Kiriman Tugas'
                          : 'Kumpulkan Tugas Sekarang'}
                      </button>

                      {submission && hasQuiz && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('kuis')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs sm:text-sm"
                        >
                          <span>Lanjut ke Kuis Bab</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 3: EVALUASI / KUIS PEMAHAMAN BAB */}
              {activeTab === 'kuis' && (
                <>
                  {loadingQuestions ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                      Memuat soal pemahaman...
                    </div>
                  ) : (
                    hasQuiz && (
                      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
                          <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                              Evaluasi Pemahaman Bab {activeLesson.order_index}
                            </span>
                            <h3 className="text-lg font-bold text-slate-900">
                              Uji Pemahaman ({questions.length} Soal • KKM {activeKkm})
                            </h3>
                          </div>
                          {savedScore !== undefined && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg">
                              <Award className="w-4 h-4 text-emerald-600" />
                              Nilai Tertinggi: {savedScore}
                            </span>
                          )}
                        </div>

                        {quizResult && (
                          <div
                            className={`p-4 rounded-xl border ${
                              quizResult.passed
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                                : 'bg-rose-50 border-rose-300 text-rose-950'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div>
                                <p className="font-bold text-base">
                                  {quizResult.passed
                                    ? `Selamat! Anda Lulus dengan Nilai ${quizResult.score}`
                                    : `Nilai Anda ${quizResult.score} (Belum Mencapai KKM ${activeKkm})`}
                                </p>
                                <p className="text-xs sm:text-sm mt-0.5 opacity-90">
                                  Jawaban benar: {quizResult.correct} dari {quizResult.total} soal.{' '}
                                  {quizResult.passed
                                    ? 'Status bab otomatis Selesai dan bab berikutnya sudah terbuka!'
                                    : 'Silakan pelajari ulang materi lalu kerjakan kembali kuis ini.'}
                                </p>
                              </div>
                              {!quizResult.passed && (
                                <button
                                  onClick={() => {
                                    setQuizResult(null)
                                    setAnswers({})
                                  }}
                                  className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shrink-0"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Ulangi Kuis
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="space-y-4">
                          {questions.map((q, idx) => (
                            <div
                              key={q.id}
                              className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3"
                            >
                              <p className="font-semibold text-sm sm:text-base text-slate-900 leading-snug">
                                {idx + 1}. {q.question_text}
                              </p>
                              <div className="grid sm:grid-cols-2 gap-2.5">
                                {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                                  const optText =
                                    opt === 'A'
                                      ? q.option_a
                                      : opt === 'B'
                                      ? q.option_b
                                      : opt === 'C'
                                      ? q.option_c
                                      : q.option_d
                                  const selected = answers[q.id] === opt
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() =>
                                        setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                                      }
                                      className={`text-left p-3 rounded-xl border text-xs sm:text-sm transition flex items-start gap-2.5 ${
                                        selected
                                          ? 'bg-emerald-600 text-white border-emerald-600 font-medium shadow-sm'
                                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                                      }`}
                                    >
                                      <span
                                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                                          selected
                                            ? 'bg-white/20 text-white'
                                            : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {opt}
                                      </span>
                                      <span className="pt-0.5 leading-snug">{optText}</span>
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={handleSubmitQuiz}
                          disabled={submittingQuiz}
                          className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base shadow-sm transition"
                        >
                          {submittingQuiz
                            ? 'Menghitung Nilai...'
                            : `Kirim Jawaban & Cek Nilai (${Object.keys(answers).length}/${questions.length} Terjawab)`}
                        </button>
                      </div>
                    )
                  )}
                </>
              )}

              {/* KARTU SERTIFIKAT (HANYA MUNCUL JIKA SAKELAR GURU = ON) */}
              {isCourseCompleted && isCertificateEnabled && (
                <div className="p-6 rounded-2xl bg-gradient-to-r from-emerald-800 to-teal-700 text-white shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Selamat! Pelatihan Tuntas 100%
                    </span>
                    <h3 className="text-lg font-bold mt-0.5">
                      Sertifikat Kelulusan Resmi Anda Telah Terbit
                    </h3>
                    <p className="text-xs text-emerald-100 mt-1">
                      Dilengkapi QR Code tanda tangan digital dari LKP. El Hikmah Education Center.
                    </p>
                  </div>
                  <Link
                    href={`/certificate/${courseId}`}
                    className="shrink-0 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm shadow transition"
                  >
                    Lihat &amp; Unduh Sertifikat
                  </Link>
                </div>
              )}

              {/* INFO JIKA SEMUA BAB SAAT INI SELESAI TAPI SERTIFIKAT MASIH OFF */}
              {isCourseCompleted && !isCertificateEnabled && (
                <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm">
                      Seluruh Bab Tersedia Saat Ini Sudah Tuntas!
                    </h4>
                    <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                      Instruktur sedang melengkapi modul dan kompetensi lanjutan untuk program ini.
                      Tombol sertifikat akan muncul otomatis setelah seluruh kurikulum diterbitkan.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sidebar Daftar Bab */}
        {!ifpMode && (
          <aside className="lg:col-span-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm sticky top-24">
              <h3 className="font-bold text-slate-900 mb-3">
                Daftar Materi ({lessons.length} Bab)
              </h3>
              <div className="space-y-2">
                {lessons.map((lesson, idx) => {
                  const isActive = activeLesson?.id === lesson.id
                  const isDone = completedIds.has(lesson.id)
                  const lockStatus = checkLessonLocked(
                    lesson,
                    idx,
                    lessons,
                    completedIds,
                    accessOverrides
                  )
                  const isLocked = lockStatus.locked
                  const isYtOnly = Boolean(getYoutubeEmbedUrl(lesson.youtube_url))
                  const lessonScore = scoresMap[lesson.id]

                  return (
                    <button
                      key={lesson.id}
                      disabled={isLocked}
                      onClick={() => !isLocked && setActiveLesson(lesson)}
                      className={`w-full text-left p-3.5 rounded-xl border transition flex items-start gap-3 ${
                        isLocked
                          ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-75'
                          : isActive
                          ? 'bg-emerald-50/80 border-emerald-400 text-emerald-950'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {isLocked ? (
                        <Lock className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                      ) : isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" />
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-snug">
                          {lesson.order_index}. {lesson.title}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1 text-xs text-slate-500">
                          {isLocked ? (
                            <span className="text-slate-400">{lockStatus.reason}</span>
                          ) : lesson.youtube_url && !isYtOnly ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <Presentation className="w-3.5 h-3.5" />
                              Slide/PDF {lesson.mpi_url ? '+ MPI' : ''}
                            </span>
                          ) : isYtOnly ? (
                            <span className="inline-flex items-center gap-1 text-red-600">
                              <PlayCircle className="w-3.5 h-3.5" />
                              Video {lesson.mpi_url ? '+ MPI' : ''}
                            </span>
                          ) : lesson.mpi_url ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                              <Globe className="w-3.5 h-3.5" />
                              MPI Interaktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <FileText className="w-3.5 h-3.5" />
                              Bacaan
                            </span>
                          )}

                          {lessonScore !== undefined && (
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                              Skor: {lessonScore}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </aside>
        )}
      </main>
    </div>
  )
}
