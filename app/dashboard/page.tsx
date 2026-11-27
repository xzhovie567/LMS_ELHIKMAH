'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import {
  BookOpen,
  LogOut,
  PlusCircle,
  GraduationCap,
  LayoutDashboard,
  ArrowRight,
  Loader2,
  CheckCircle2,
} from 'lucide-react'

interface Profile {
  id: string
  full_name: string
  role: 'student' | 'instructor' | 'admin'
}

interface CourseItem {
  id: string
  title: string
  subject: string
  class_group: string | null
  description: string | null
  invite_code: string | null
  totalLessons: number
  completedLessons: number
}

export default function DashboardPage() {
  const router = useRouter()
  const supabase = createClient()

  const [profile, setProfile] = useState<Profile | null>(null)
  const [courses, setCourses] = useState<CourseItem[]>([])
  const [inviteCode, setInviteCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      router.push('/login')
      return
    }
const { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle()

    if (prof) {
      setProfile(prof as Profile)
    } else {
      setProfile({
        id: user.id,
        full_name: user.user_metadata?.full_name || user.email || 'Guru',
        role: 'instructor',
      })
    }

    const { data: enrollments } = await supabase
      .from('enrollments')
      .select('course_id, courses(id, title, subject, class_group, description, invite_code)')
      .eq('user_id', user.id)

    const { data: progressRows } = await supabase
      .from('lesson_progress')
      .select('lesson_id')
      .eq('user_id', user.id)
      .eq('is_completed', true)

    const completedSet = new Set((progressRows || []).map((p) => p.lesson_id))

    const formatted: CourseItem[] = []
    if (enrollments) {
      for (const item of enrollments) {
        const c = Array.isArray(item.courses) ? item.courses[0] : item.courses
        if (!c) continue

        const { data: lessons } = await supabase
          .from('lessons')
          .select('id')
          .eq('course_id', c.id)

        const total = lessons?.length || 0
        const done = (lessons || []).filter((l) => completedSet.has(l.id)).length

        formatted.push({
          id: c.id,
          title: c.title,
          subject: c.subject,
          class_group: c.class_group,
          description: c.description,
          invite_code: c.invite_code,
          totalLessons: total,
          completedLessons: done,
        })
      }
    }

    setCourses(formatted)
    setLoading(false)
  }, [router, supabase])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteCode.trim() || !profile) return

    setJoining(true)
    setFeedback(null)

    try {
      const { data: course, error: findErr } = await supabase
        .from('courses')
        .select('id, title')
        .ilike('invite_code', inviteCode.trim())
        .single()

      if (findErr || !course) {
        setFeedback({ type: 'error', text: 'Kode kelas tidak ditemukan. Periksa kembali kode dari guru Anda.' })
        setJoining(false)
        return
      }

      const { error: enrollErr } = await supabase.from('enrollments').insert({
        user_id: profile.id,
        course_id: course.id,
      })

      if (enrollErr) {
        if (enrollErr.code === '23505') {
          setFeedback({ type: 'error', text: `Anda sudah terdaftar di kelas "${course.title}".` })
        } else {
          throw enrollErr
        }
      } else {
        setFeedback({ type: 'success', text: `Berhasil bergabung ke kelas "${course.title}"!` })
        setInviteCode('')
        await loadData()
      }
    } catch {
      setFeedback({ type: 'error', text: 'Gagal bergabung ke kelas. Coba beberapa saat lagi.' })
    } finally {
      setJoining(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Memuat ruang belajar...
      </div>
    )
  }

  const isTeacherOrAdmin = profile?.role === 'instructor' || profile?.role === 'admin'

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 leading-none">LMS El Hikmah</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Halo, <span className="font-semibold text-slate-700">{profile?.full_name}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isTeacherOrAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-xl transition"
              >
                <LayoutDashboard className="w-4 h-4" />
                Panel Guru
              </Link>
            )}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-red-600 text-xs sm:text-sm font-medium px-3 py-2 rounded-xl border border-slate-200 hover:border-red-200 transition"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 mb-8 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-emerald-600" />
                Gabung Kelas Baru
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Masukkan kode undangan kelas yang dibagikan oleh guru mata pelajaran Anda.
              </p>
            </div>

            <form onSubmit={handleJoinClass} className="flex gap-2 w-full md:w-auto">
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="KODE KELAS (cth: MTK8A)"
                className="flex-1 md:w-56 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                disabled={joining || !inviteCode.trim()}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition disabled:opacity-50"
              >
                {joining ? 'Memproses...' : 'Gabung'}
              </button>
            </form>
          </div>

          {feedback && (
            <div
              className={`mt-4 p-3 rounded-xl text-sm ${
                feedback.type === 'error'
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-emerald-600" />
            Daftar Kelas Saya ({courses.length})
          </h2>
        </div>

        {courses.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <p className="text-slate-600 font-medium mb-1">Anda belum bergabung di kelas mana pun.</p>
            <p className="text-sm text-slate-500">
              Ketik kode kelas di kolom atas untuk mulai mengakses materi pelajaran.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {courses.map((course) => {
              const pct =
                course.totalLessons > 0
                  ? Math.round((course.completedLessons / course.totalLessons) * 100)
                  : 0

              return (
                <Link
                  key={course.id}
                  href={`/courses/${course.id}`}
                  className="group bg-white rounded-2xl border border-slate-200 hover:border-emerald-400 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700">
                        {course.subject}
                      </span>
                      {course.class_group && (
                        <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                          {course.class_group}
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-slate-900 text-lg group-hover:text-emerald-600 transition line-clamp-2 mb-2">
                      {course.title}
                    </h3>
                    <p className="text-sm text-slate-500 line-clamp-2 mb-4">
                      {course.description || 'Klik untuk membuka materi pembelajaran.'}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        {course.completedLessons}/{course.totalLessons} Bab Selesai
                      </span>
                      <span className="font-bold text-emerald-700">{pct}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-3">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-end text-xs font-semibold text-emerald-600 group-hover:translate-x-0.5 transition">
                      Buka Ruang Belajar <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
