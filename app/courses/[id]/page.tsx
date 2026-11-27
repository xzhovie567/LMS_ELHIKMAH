'use client'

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
  Loader2,
  Maximize2,
  Lock,
} from 'lucide-react'

interface Lesson {
  id: string
  title: string
  youtube_url: string | null
  content: string | null
  order_index: number
}

interface Course {
  id: string
  title: string
  subject: string
  class_group: string | null
}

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

export default function CoursePlayerPage() {
  const params = useParams()
  const router = useRouter()
  const courseId = params.id as string
  const supabase = createClient()

  const [course, setCourse] = useState<Course | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null)
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set())
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingProgress, setSavingProgress] = useState(false)
  const [ifpMode, setIfpMode] = useState(false)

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
      .select('id, title, subject, class_group')
      .eq('id', courseId)
      .single()

    if (courseData) setCourse(courseData)

    const { data: lessonData } = await supabase
      .from('lessons')
      .select('*')
      .eq('course_id', courseId)
      .order('order_index', { ascending: true })

    if (lessonData && lessonData.length > 0) {
      setLessons(lessonData)
      setActiveLesson((prev) => prev || lessonData[0])
    }

    const { data: progressData } = await supabase
      .from('lesson_progress')
      .select('lesson_id')
      .eq('user_id', user.id)
      .eq('is_completed', true)

    setCompletedIds(new Set((progressData || []).map((p) => p.lesson_id)))
    setLoading(false)
  }, [courseId, router, supabase])

  useEffect(() => {
    loadCourseData()
  }, [loadCourseData])

  const toggleComplete = async (lessonId: string) => {
    if (!userId) return
    setSavingProgress(true)

    const alreadyDone = completedIds.has(lessonId)
    const nextState = !alreadyDone

    const { error } = await supabase.from('lesson_progress').upsert(
      {
        user_id: userId,
        lesson_id: lessonId,
        is_completed: nextState,
        completed_at: nextState ? new Date().toISOString() : null,
      },
      { onConflict: 'user_id,lesson_id' }
    )

    if (!error) {
      setCompletedIds((prev) => {
        const updated = new Set(prev)
        if (nextState) updated.add(lessonId)
        else updated.delete(lessonId)
        return updated
      })
    }

    setSavingProgress(false)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Menyiapkan materi pelajaran...
      </div>
    )
  }

  const embedUrl = getYoutubeEmbedUrl(activeLesson?.youtube_url || null)
  const isCurrentCompleted = activeLesson ? completedIds.has(activeLesson.id) : false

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
            className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-xl border transition shrink-0 ${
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
          {!activeLesson ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
              Belum ada materi yang diunggah oleh guru pada kelas ini.
            </div>
          ) : (
            <>
              {embedUrl && (
                <div className="bg-black rounded-2xl overflow-hidden shadow-md aspect-video">
                  <iframe
                    src={embedUrl}
                    title={activeLesson.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}

              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Bab {activeLesson.order_index}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                      {activeLesson.title}
                    </h2>
                  </div>

                  <button
                    onClick={() => toggleComplete(activeLesson.id)}
                    disabled={savingProgress}
                    className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm transition shrink-0 ${
                      isCurrentCompleted
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {isCurrentCompleted ? 'Selesai Dipelajari' : 'Tandai Selesai'}
                  </button>
                </div>

                <div className="mt-5 prose max-w-none text-slate-700 whitespace-pre-line leading-relaxed text-base">
                  {activeLesson.content || 'Silakan simak materi pembelajaran di atas dengan saksama.'}
                </div>
              </div>
            </>
          )}
        </div>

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
                  const isLocked = idx > 0 && !completedIds.has(lessons[idx - 1].id)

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
                        <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                          {isLocked ? (
                            <span className="text-slate-400">
                              Selesaikan Bab {lessons[idx - 1].order_index} terlebih dahulu
                            </span>
                          ) : lesson.youtube_url ? (
                            <span className="inline-flex items-center gap-1 text-red-600">
                              <PlayCircle className="w-3.5 h-3.5" /> Video
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <FileText className="w-3.5 h-3.5" /> Bacaan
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
