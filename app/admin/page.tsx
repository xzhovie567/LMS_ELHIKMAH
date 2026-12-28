'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import * as XLSX from 'xlsx'
import { createClient } from '@/utils/supabase/client'
import AccountManagerTab from '@/components/admin/AccountManagerTab'
import CreateCourseTab from '@/components/admin/CreateCourseTab'
import PaymentTab from '@/components/admin/PaymentTab'
import { QuizPanel, TaskPanel } from '@/components/admin/QuizAndTaskPanels'
import {
  ArrowLeft,
  Plus,
  FileSpreadsheet,
  BookOpen,
  Loader2,
  Trash2,
  HelpCircle,
  Pencil,
  Lock,
  Unlock,
  ClipboardList,
  Layers,
  ShieldCheck,
  BarChart3,
  UserCog,
  Wallet,
  Check,
  X,
  Award,
} from 'lucide-react'

interface Course {
  id: string
  instructor_id?: string
  title: string
  subject: string
  class_group: string | null
  invite_code: string | null
  description: string | null
  certificate_enabled?: boolean
  profiles?: { full_name: string | null } | { full_name: string | null }[]
}

interface Lesson {
  id: string
  course_id: string
  title: string
  youtube_url: string | null
  mpi_url: string | null
  content: string | null
  order_index: number
  min_score?: number | null
}

interface EnrolledStudent {
  user_id: string
  full_name: string
}

interface InstructorOption {
  id: string
  full_name: string
}

interface StudentGlobalSummary {
  user_id: string
  full_name: string
  done_count: number
  total_lessons: number
  pct: number
  avg_quiz: number | null
  avg_task: number | null
}

type AccessMode = 'auto' | 'locked' | 'unlocked'

function splitLessonFields(lesson: Lesson) {
  let rawContent = lesson.content || ''
  let extractedYt = ''
  const ytTagMatch = rawContent.match(/^\[YT:(https?:\/\/[^\]]+)\]\s*/)
  if (ytTagMatch) {
    extractedYt = ytTagMatch[1]
    rawContent = rawContent.replace(ytTagMatch[0], '')
  }
  const primary = lesson.youtube_url?.trim() || ''
  const isPrimaryYt = primary.includes('youtube.com') || primary.includes('youtu.be')
  if (isPrimaryYt) {
    return { slide: '', yt: primary, mpi: lesson.mpi_url?.trim() || '', text: rawContent }
  }
  return { slide: primary, yt: extractedYt, mpi: lesson.mpi_url?.trim() || '', text: rawContent }
}

export default function AdminTeacherPage() {
  const router = useRouter()
  const supabase = createClient()

  const [userId, setUserId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string>('instructor')
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string>('')
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [instructors, setInstructors] = useState<InstructorOption[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [togglingCert, setTogglingCert] = useState(false)

  // Edit Nama Rombel / Kelas
  const [isEditingCourse, setIsEditingCourse] = useState(false)
  const [editCourseTitle, setEditCourseTitle] = useState('')
  const [editCourseGroup, setEditCourseGroup] = useState('')
  const [editCourseSubject, setEditCourseSubject] = useState('')
  const [editCourseCode, setEditCourseCode] = useState('')
  const [editCourseDesc, setEditCourseDesc] = useState('')
  const [editInstructorId, setEditInstructorId] = useState('')
  const [savingCourse, setSavingCourse] = useState(false)

  const [adminTab, setAdminTab] = useState<
    'bab' | 'form_materi' | 'akses_siswa' | 'buat_kelas' | 'rekap_semua_siswa' | 'kelola_pengajar' | 'pembayaran'
  >('bab')

  // Form Materi
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null)
  const [lessonTitle, setLessonTitle] = useState('')
  const [slideUrl, setSlideUrl] = useState('')
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [mpiUrl, setMpiUrl] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [orderIndex, setOrderIndex] = useState(1)
  const [minScore, setMinScore] = useState(75)
  const [savingLesson, setSavingLesson] = useState(false)

  // Panel Kuis & Tugas aktif
  const [quizLesson, setQuizLesson] = useState<Lesson | null>(null)
  const [taskLesson, setTaskLesson] = useState<Lesson | null>(null)

  // Siswa & Akses
  const [students, setStudents] = useState<EnrolledStudent[]>([])
  const [selectedStudentId, setSelectedStudentId] = useState<string>('')
  const [studentAccessMap, setStudentAccessMap] = useState<Record<string, AccessMode>>({})
  const [studentCompletedSet, setStudentCompletedSet] = useState<Set<string>>(new Set())
  const [studentQuizScores, setStudentQuizScores] = useState<Record<string, number>>({})
  const [studentTaskScores, setStudentTaskScores] = useState<Record<string, number | null>>({})
  const [loadingAccess, setLoadingAccess] = useState(false)
  const [savingAccessLessonId, setSavingAccessLessonId] = useState<string | null>(null)

  // Rekap Kelas
  const [classSummaryList, setClassSummaryList] = useState<StudentGlobalSummary[]>([])
  const [loadingClassSummary, setLoadingClassSummary] = useState(false)

  const loadTeacherData = useCallback(async () => {
    setLoading(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      router.push('/login')
      return
    }
    const { data: prof } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
    const role = (prof?.role || 'instructor').toLowerCase()
    if (role !== 'instructor' && role !== 'teacher' && role !== 'admin') {
      router.push('/dashboard')
      return
    }
    setUserId(user.id)
    setUserRole(role)

    if (role === 'admin') {
      const { data: guruList } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('role', ['instructor', 'teacher', 'admin'])
        .order('full_name', { ascending: true })
      setInstructors(
        (guruList || []).map((g: any) => ({
          id: g.id,
          full_name: g.full_name || 'Tanpa Nama',
        }))
      )
    }

    let courseQuery = supabase
      .from('courses')
      .select('*, profiles(full_name)')
      .order('created_at', { ascending: false })
    if (role !== 'admin') courseQuery = courseQuery.eq('instructor_id', user.id)

    const { data: fetchedCourses } = await courseQuery
    if (fetchedCourses) {
      setCourses(fetchedCourses as Course[])
      if (fetchedCourses.length > 0 && !selectedCourseId) setSelectedCourseId(fetchedCourses[0].id)
      else if (fetchedCourses.length === 0) setAdminTab(role === 'admin' ? 'kelola_pengajar' : 'buat_kelas')
    }
    setLoading(false)
  }, [router, selectedCourseId, supabase])

  const loadLessons = useCallback(
    async (cId: string) => {
      if (!cId) return
      const { data } = await supabase
        .from('lessons')
        .select('*')
        .eq('course_id', cId)
        .order('order_index', { ascending: true })
      setLessons(data || [])
      if (!editingLessonId) setOrderIndex((data?.length || 0) + 1)
    },
    [editingLessonId, supabase]
  )

  const loadCourseStudents = useCallback(
    async (cId: string) => {
      if (!cId) return
      const { data } = await supabase
        .from('enrollments')
        .select('user_id, profiles(full_name)')
        .eq('course_id', cId)
      const list: EnrolledStudent[] = (data || []).map((row: any) => {
        const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
        return { user_id: row.user_id, full_name: prof?.full_name || 'Siswa Tanpa Nama' }
      })
      setStudents(list)
      if (list.length > 0) {
        setSelectedStudentId((prev) => (list.some((s) => s.user_id === prev) ? prev : list[0].user_id))
      } else {
        setSelectedStudentId('')
      }
    },
    [supabase]
  )

  const loadClassStudentsSummary = useCallback(
    async (cId: string, courseLessons: Lesson[], enrolledList: EnrolledStudent[]) => {
      if (!cId || enrolledList.length === 0) {
        setClassSummaryList([])
        return
      }
      setLoadingClassSummary(true)
      const lessonIds = courseLessons.map((l) => l.id)
      const [{ data: progData }, { data: quizData }, { data: subData }] =
        lessonIds.length > 0
          ? await Promise.all([
              supabase
                .from('lesson_progress')
                .select('user_id, lesson_id')
                .eq('is_completed', true)
                .in('lesson_id', lessonIds),
              supabase.from('lesson_quiz_attempts').select('user_id, score').in('lesson_id', lessonIds),
              supabase.from('lesson_submissions').select('user_id, score').in('lesson_id', lessonIds),
            ])
          : [{ data: [] }, { data: [] }, { data: [] }]

      setClassSummaryList(
        enrolledList.map((st) => {
          const doneCount = (progData || []).filter((p: any) => p.user_id === st.user_id).length
          const qList = (quizData || []).filter((q: any) => q.user_id === st.user_id)
          const avgQuiz =
            qList.length > 0
              ? Math.round(qList.reduce((acc: number, cur: any) => acc + Number(cur.score), 0) / qList.length)
              : null
          const tList = (subData || []).filter(
            (t: any) => t.user_id === st.user_id && t.score !== null && t.score !== undefined
          )
          const avgTask =
            tList.length > 0
              ? Math.round(tList.reduce((acc: number, cur: any) => acc + Number(cur.score), 0) / tList.length)
              : null
          const total = courseLessons.length
          return {
            user_id: st.user_id,
            full_name: st.full_name,
            done_count: doneCount,
            total_lessons: total,
            pct: total > 0 ? Math.round((doneCount / total) * 100) : 0,
            avg_quiz: avgQuiz,
            avg_task: avgTask,
          }
        })
      )
      setLoadingClassSummary(false)
    },
    [supabase]
  )

  const loadStudentAccessOverrides = useCallback(
    async (studentId: string, courseLessons: Lesson[]) => {
      if (!studentId || courseLessons.length === 0) return
      setLoadingAccess(true)
      const lessonIds = courseLessons.map((l) => l.id)
      const [{ data: accessData }, { data: progData }, { data: quizData }, { data: subData }] =
        await Promise.all([
          supabase
            .from('student_lesson_access')
            .select('lesson_id, access_status')
            .eq('user_id', studentId)
            .in('lesson_id', lessonIds),
          supabase
            .from('lesson_progress')
            .select('lesson_id')
            .eq('user_id', studentId)
            .eq('is_completed', true)
            .in('lesson_id', lessonIds),
          supabase
            .from('lesson_quiz_attempts')
            .select('lesson_id, score')
            .eq('user_id', studentId)
            .in('lesson_id', lessonIds),
          supabase
            .from('lesson_submissions')
            .select('lesson_id, score')
            .eq('user_id', studentId)
            .in('lesson_id', lessonIds),
        ])

      const map: Record<string, AccessMode> = {}
      ;(accessData || []).forEach((item: any) => {
        if (['locked', 'unlocked', 'auto'].includes(item.access_status)) {
          map[item.lesson_id] = item.access_status
        }
      })
      setStudentAccessMap(map)
      setStudentCompletedSet(new Set((progData || []).map((p: any) => p.lesson_id)))
      const qScores: Record<string, number> = {}
      ;(quizData || []).forEach((q: any) => {
        qScores[q.lesson_id] = q.score
      })
      setStudentQuizScores(qScores)
      const tScores: Record<string, number | null> = {}
      ;(subData || []).forEach((s: any) => {
        tScores[s.lesson_id] = s.score !== null && s.score !== undefined ? Number(s.score) : null
      })
      setStudentTaskScores(tScores)
      setLoadingAccess(false)
    },
    [supabase]
  )

  useEffect(() => {
    loadTeacherData()
  }, [loadTeacherData])

  useEffect(() => {
    if (selectedCourseId) {
      loadLessons(selectedCourseId)
      loadCourseStudents(selectedCourseId)
    }
  }, [selectedCourseId, loadLessons, loadCourseStudents])

  useEffect(() => {
    if (selectedStudentId && lessons.length > 0) loadStudentAccessOverrides(selectedStudentId, lessons)
  }, [selectedStudentId, lessons, loadStudentAccessOverrides])

  useEffect(() => {
    if (adminTab === 'rekap_semua_siswa' && selectedCourseId) {
      loadClassStudentsSummary(selectedCourseId, lessons, students)
    }
  }, [adminTab, selectedCourseId, lessons, students, loadClassStudentsSummary])

  const startEditCourse = (course: Course) => {
    setEditCourseTitle(course.title || '')
    setEditCourseGroup(course.class_group || '')
    setEditCourseSubject(course.subject || '')
    setEditCourseCode(course.invite_code || '')
    setEditCourseDesc(course.description || '')
    setEditInstructorId(course.instructor_id || '')
    setIsEditingCourse(true)
  }

  const handleUpdateCourse = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCourseId || !editCourseTitle.trim()) return
    setSavingCourse(true)

    const updatedPayload: any = {
      title: editCourseTitle.trim(),
      class_group: editCourseGroup.trim() || null,
      subject: editCourseSubject.trim() || editCourseTitle.trim(),
      invite_code: editCourseCode.trim().toUpperCase() || null,
      description: editCourseDesc.trim() || null,
    }

    if (userRole === 'admin' && editInstructorId) {
      updatedPayload.instructor_id = editInstructorId
    }

    const { error } = await supabase
      .from('courses')
      .update(updatedPayload)
      .eq('id', selectedCourseId)

    if (error) {
      alert('Gagal memperbarui nama kelas: ' + error.message)
    } else {
      setCourses((prev) =>
        prev.map((c) => (c.id === selectedCourseId ? { ...c, ...updatedPayload } : c))
      )
      setIsEditingCourse(false)
    }
    setSavingCourse(false)
  }

  const resetLessonForm = (nextOrder?: number) => {
    setEditingLessonId(null)
    setLessonTitle('')
    setSlideUrl('')
    setYoutubeUrl('')
    setMpiUrl('')
    setLessonContent('')
    setOrderIndex(nextOrder ?? lessons.length + 1)
    setMinScore(75)
  }

  const startEditLesson = (lesson: Lesson) => {
    const parsed = splitLessonFields(lesson)
    setEditingLessonId(lesson.id)
    setOrderIndex(lesson.order_index)
    setMinScore(lesson.min_score ?? 75)
    setLessonTitle(lesson.title)
    setSlideUrl(parsed.slide)
    setYoutubeUrl(parsed.yt)
    setMpiUrl(parsed.mpi)
    setLessonContent(parsed.text)
    setQuizLesson(null)
    setTaskLesson(null)
    setAdminTab('form_materi')
  }

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCourseId || !lessonTitle.trim()) return
    setSavingLesson(true)
    const primaryUrl = slideUrl.trim() || youtubeUrl.trim() || null
    const extraYoutube = slideUrl.trim() && youtubeUrl.trim() ? `[YT:${youtubeUrl.trim()}]\n` : ''
    const finalContent = (extraYoutube + lessonContent.trim()).trim() || null
    const validMinScore = Math.max(0, Math.min(100, Number(minScore) || 0))
    const targetOrder = Math.max(1, Number(orderIndex) || 1)

    if (editingLessonId) {
      const currentLesson = lessons.find((l) => l.id === editingLessonId)
      const oldOrder = currentLesson?.order_index ?? targetOrder

      // Geser urutan bab lain jika nomor urutan bab yang diedit berubah
      if (targetOrder !== oldOrder) {
        if (targetOrder < oldOrder) {
          const toShift = lessons.filter(
            (l) => l.id !== editingLessonId && l.order_index >= targetOrder && l.order_index < oldOrder
          )
          await Promise.all(
            toShift.map((l) =>
              supabase.from('lessons').update({ order_index: l.order_index + 1 }).eq('id', l.id)
            )
          )
        } else {
          const toShift = lessons.filter(
            (l) => l.id !== editingLessonId && l.order_index > oldOrder && l.order_index <= targetOrder
          )
          await Promise.all(
            toShift.map((l) =>
              supabase.from('lessons').update({ order_index: l.order_index - 1 }).eq('id', l.id)
            )
          )
        }
      }

      await supabase
        .from('lessons')
        .update({
          title: lessonTitle.trim(),
          youtube_url: primaryUrl,
          mpi_url: mpiUrl.trim() || null,
          content: finalContent,
          order_index: targetOrder,
          min_score: validMinScore,
        })
        .eq('id', editingLessonId)
    } else {
      // Geser +1 semua bab yang memiliki order_index >= targetOrder saat menyisipkan di tengah
      const toShift = lessons.filter((l) => l.order_index >= targetOrder)
      if (toShift.length > 0) {
        await Promise.all(
          toShift.map((l) =>
            supabase.from('lessons').update({ order_index: l.order_index + 1 }).eq('id', l.id)
          )
        )
      }

      await supabase.from('lessons').insert({
        course_id: selectedCourseId,
        title: lessonTitle.trim(),
        youtube_url: primaryUrl,
        mpi_url: mpiUrl.trim() || null,
        content: finalContent,
        order_index: targetOrder,
        min_score: validMinScore,
      })
    }

    resetLessonForm()
    await loadLessons(selectedCourseId)
    setAdminTab('bab')
    setSavingLesson(false)
  }

  const handleSetStudentAccess = async (lessonId: string, status: AccessMode) => {
    if (!selectedStudentId) return
    setSavingAccessLessonId(lessonId)
    const { error } = await supabase
      .from('student_lesson_access')
      .upsert(
        { user_id: selectedStudentId, lesson_id: lessonId, access_status: status, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,lesson_id' }
      )
    if (error) {
      alert('Gagal mengubah akses bab: ' + error.message)
    } else {
      setStudentAccessMap((prev) => ({ ...prev, [lessonId]: status }))
    }
    setSavingAccessLessonId(null)
  }

  const handleBulkLessonAccess = async (lessonId: string, status: AccessMode) => {
    if (students.length === 0) return alert('Belum ada siswa yang terdaftar di kelas ini.')
    if (!confirm(`Ubah akses bab ini untuk seluruh (${students.length}) siswa?`)) return
    setSavingAccessLessonId(lessonId)
    const payloads = students.map((st) => ({
      user_id: st.user_id,
      lesson_id: lessonId,
      access_status: status,
      updated_at: new Date().toISOString(),
    }))
    const { error } = await supabase
      .from('student_lesson_access')
      .upsert(payloads, { onConflict: 'user_id,lesson_id' })
    if (error) {
      alert('Gagal mengubah akses massal: ' + error.message)
    } else if (selectedStudentId) {
      setStudentAccessMap((prev) => ({ ...prev, [lessonId]: status }))
    }
    setSavingAccessLessonId(null)
  }

  const handleToggleCertificate = async (course: Course) => {
    setTogglingCert(true)
    const nextStatus = !course.certificate_enabled
    const { error } = await supabase
      .from('courses')
      .update({ certificate_enabled: nextStatus })
      .eq('id', course.id)
    if (!error) {
      setCourses((prev) => prev.map((c) => (c.id === course.id ? { ...c, certificate_enabled: nextStatus } : c)))
    }
    setTogglingCert(false)
  }

  const handleExportExcel = async () => {
    if (!selectedCourseId) return
    setExporting(true)
    try {
      const currentCourse = courses.find((c) => c.id === selectedCourseId)
      const { data: enrollments } = await supabase
        .from('enrollments')
        .select('user_id, enrolled_at, profiles(full_name)')
        .eq('course_id', selectedCourseId)
      const lessonIds = lessons.map((l) => l.id)
      const [{ data: allProgress }, { data: allScores }, { data: allTaskGrades }] =
        lessonIds.length > 0
          ? await Promise.all([
              supabase
                .from('lesson_progress')
                .select('user_id')
                .in('lesson_id', lessonIds)
                .eq('is_completed', true),
              supabase.from('lesson_quiz_attempts').select('user_id, score').in('lesson_id', lessonIds),
              supabase.from('lesson_submissions').select('user_id, score').in('lesson_id', lessonIds),
            ])
          : [{ data: [] }, { data: [] }, { data: [] }]

      const rows = (enrollments || []).map((enr, idx) => {
        const prof = Array.isArray(enr.profiles) ? enr.profiles[0] : enr.profiles
        const doneCount = (allProgress || []).filter((p) => p.user_id === enr.user_id).length
        const sScores = (allScores || []).filter((s) => s.user_id === enr.user_id)
        const avgQuiz =
          sScores.length > 0 ? Math.round(sScores.reduce((a, c) => a + c.score, 0) / sScores.length) : 0
        const sTasks = (allTaskGrades || []).filter((t) => t.user_id === enr.user_id && t.score !== null)
        const avgTask =
          sTasks.length > 0 ? Math.round(sTasks.reduce((a, c) => a + Number(c.score), 0) / sTasks.length) : 0
        const total = lessonIds.length
        return {
          No: idx + 1,
          'Nama Siswa': prof?.full_name || 'Siswa',
          Kelas: currentCourse?.class_group || '',
          'Bab Selesai': `${doneCount}/${total}`,
          'Persentase (%)': `${total > 0 ? Math.round((doneCount / total) * 100) : 0}%`,
          'Rata-rata Kuis': sScores.length > 0 ? avgQuiz : 'Belum Kuis',
          'Rata-rata Tugas': sTasks.length > 0 ? avgTask : 'Belum Dinilai',
        }
      })
      const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Info: 'Belum ada siswa.' }])
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Rekap')
      XLSX.writeFile(wb, `Rekap_${(currentCourse?.title || 'Kelas').replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`)
    } finally {
      setExporting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Memuat Panel Admin &amp; Guru...
      </div>
    )
  }

  const activeCourse = courses.find((c) => c.id === selectedCourseId)
  const isCertOn = Boolean(activeCourse?.certificate_enabled)
  const studentDoneCount = lessons.filter((l) => studentCompletedSet.has(l.id)).length
  const studentProgressPct = lessons.length > 0 ? Math.round((studentDoneCount / lessons.length) * 100) : 0

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/dashboard" className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 shrink-0">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-slate-900 truncate">
                  {userRole === 'admin' ? 'Panel Admin Utama & Manajemen Kelas' : 'Panel Guru & Manajemen Kelas'}
                </h1>
                {userRole === 'admin' && (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 shrink-0">
                    Admin Mode
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate">
                Kelola Bab, Progres Belajar Siswa, Akses Kelas, Pembayaran &amp; Pengaturan Akun
              </p>
            </div>
          </div>
          {selectedCourseId && (
            <button
              onClick={handleExportExcel}
              disabled={exporting}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm transition shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {exporting ? 'Mengunduh...' : 'Rekap Excel'}
            </button>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {userRole === 'admin' ? 'Semua Kelas Terdaftar:' : 'Kelas Aktif Dikelola:'}
            </span>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value)
                  setIsEditingCourse(false)
                  resetLessonForm(1)
                  setQuizLesson(null)
                  setTaskLesson(null)
                }}
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-slate-50"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.class_group || 'Umum'}) — Kode: {c.invite_code}
                  </option>
                ))}
              </select>

              {activeCourse && (
                <button
                  type="button"
                  onClick={() => (isEditingCourse ? setIsEditingCourse(false) : startEditCourse(activeCourse))}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold transition shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {isEditingCourse ? 'Tutup Edit' : 'Edit Nama Rombel'}
                </button>
              )}
            </div>
          </div>

          {/* Inline Form Edit Nama Rombel / Kelas & Guru Pengampu */}
          {isEditingCourse && activeCourse && (
            <form
              onSubmit={handleUpdateCourse}
              className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-900">
                  Edit Identitas Rombel / Program Kursus
                </p>
                <button
                  type="button"
                  onClick={() => setIsEditingCourse(false)}
                  className="text-slate-500 hover:text-slate-800 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Nama Rombel / Judul Kursus (Tampil di Sertifikat)
                  </label>
                  <input
                    type="text"
                    required
                    value={editCourseTitle}
                    onChange={(e) => setEditCourseTitle(e.target.value)}
                    placeholder="Contoh: Word Processor — Rombel Pagi"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Nama Rombel / Kelompok Kelas
                  </label>
                  <input
                    type="text"
                    value={editCourseGroup}
                    onChange={(e) => setEditCourseGroup(e.target.value)}
                    placeholder="Contoh: Rombel A / Umum"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>
              </div>

              <div className={`grid grid-cols-1 ${userRole === 'admin' ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3`}>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Bidang / Mata Pelajaran
                  </label>
                  <input
                    type="text"
                    value={editCourseSubject}
                    onChange={(e) => setEditCourseSubject(e.target.value)}
                    placeholder="Contoh: Aplikasi Perkantoran"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Kode Kelas (Invite Code)
                  </label>
                  <input
                    type="text"
                    value={editCourseCode}
                    onChange={(e) => setEditCourseCode(e.target.value)}
                    placeholder="Contoh: ELH-WP01"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono uppercase bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Deskripsi Singkat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={editCourseDesc}
                    onChange={(e) => setEditCourseDesc(e.target.value)}
                    placeholder="Keterangan rombel..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>

                {userRole === 'admin' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Guru Pengampu
                    </label>
                    <select
                      value={editInstructorId}
                      onChange={(e) => setEditInstructorId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white text-slate-800"
                    >
                      <option value="">-- Pilih Guru --</option>
                      {instructors.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditingCourse(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCourse}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm transition"
                >
                  <Check className="w-3.5 h-3.5" />
                  {savingCourse ? 'Menyimpan...' : 'Simpan Nama Rombel'}
                </button>
              </div>
            </form>
          )}

          <div className={`grid grid-cols-2 ${userRole === 'admin' ? 'sm:grid-cols-7' : 'sm:grid-cols-5'} gap-2 pt-3 border-t border-slate-100`}>
            <button type="button" onClick={() => setAdminTab('bab')} className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${adminTab === 'bab' ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
              <Layers className="w-4 h-4 shrink-0" /> Daftar Bab ({lessons.length})
            </button>
            <button type="button" onClick={() => { if (!editingLessonId) resetLessonForm(); setAdminTab('form_materi') }} className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${adminTab === 'form_materi' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
              <BookOpen className="w-4 h-4 shrink-0" /> {editingLessonId ? `Edit Bab ${orderIndex}` : '+ Tambah Bab'}
            </button>
            <button type="button" onClick={() => setAdminTab('akses_siswa')} className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${adminTab === 'akses_siswa' ? 'bg-amber-600 text-white border-amber-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
              <ShieldCheck className="w-4 h-4 shrink-0" /> Akses per Siswa
            </button>
            <button type="button" onClick={() => setAdminTab('rekap_semua_siswa')} className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${adminTab === 'rekap_semua_siswa' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
              <BarChart3 className="w-4 h-4 shrink-0" /> Progres Semua Siswa
            </button>
            <button type="button" onClick={() => setAdminTab('buat_kelas')} className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${adminTab === 'buat_kelas' ? 'bg-sky-600 text-white border-sky-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
              <Plus className="w-4 h-4 shrink-0" /> Buat Kelas
            </button>
            {userRole === 'admin' && (
              <button type="button" onClick={() => setAdminTab('kelola_pengajar')} className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${adminTab === 'kelola_pengajar' ? 'bg-purple-600 text-white border-purple-600' : 'bg-purple-50/70 text-purple-900 border-purple-200'}`}>
                <UserCog className="w-4 h-4 shrink-0" /> Pengaturan Akun
              </button>
            )}
            {userRole === 'admin' && (
              <button type="button" onClick={() => setAdminTab('pembayaran')} className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${adminTab === 'pembayaran' ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-emerald-50/70 text-emerald-900 border-emerald-200'}`}>
                <Wallet className="w-4 h-4 shrink-0" /> Pembayaran
              </button>
            )}
          </div>
        </div>

        {adminTab === 'pembayaran' && userRole === 'admin' && <PaymentTab />}

        {adminTab === 'kelola_pengajar' && userRole === 'admin' && <AccountManagerTab currentUserId={userId} />}

        {adminTab === 'buat_kelas' && (
          <CreateCourseTab
            userId={userId}
            onCreated={(newCourse) => {
              setCourses((prev) => [newCourse, ...prev])
              setSelectedCourseId(newCourse.id)
              setAdminTab('bab')
            }}
          />
        )}

        {adminTab === 'rekap_semua_siswa' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <h2 className="font-bold text-slate-900 text-base">
              Rekap Progres Belajar — {activeCourse?.title} ({students.length} Siswa)
            </h2>
            {loadingClassSummary ? (
              <p className="text-xs text-slate-500">Menghitung progres...</p>
            ) : (
              <div className="space-y-3">
                {classSummaryList.map((item, idx) => (
                  <div key={item.user_id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 flex-1">
                      <p className="font-bold text-sm text-slate-900">#{idx + 1} {item.full_name}</p>
                      <div className="flex flex-wrap gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                          Tuntas: {item.done_count}/{item.total_lessons} ({item.pct}%)
                        </span>
                        <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold">
                          Kuis: {item.avg_quiz ?? 'Belum'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold">
                          Tugas: {item.avg_task ?? 'Belum'}
                        </span>
                      </div>
                    </div>
                    <button type="button" onClick={() => { setSelectedStudentId(item.user_id); setAdminTab('akses_siswa') }} className="px-3.5 py-2 rounded-xl bg-white hover:bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                      Detail &amp; Kunci Bab →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {adminTab === 'akses_siswa' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-900 text-base">Kontrol Akses Bab per Siswa</h2>
              <select value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-slate-50">
                {students.map((st) => (
                  <option key={st.user_id} value={st.user_id}>{st.full_name}</option>
                ))}
              </select>
            </div>
            {students.length > 0 && !loadingAccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs font-bold text-emerald-800">
                Ringkasan: {studentDoneCount} dari {lessons.length} Bab Tuntas ({studentProgressPct}%)
              </div>
            )}
            <div className="space-y-3">
              {lessons.map((l) => {
                const currentMode: AccessMode = studentAccessMap[l.id] || 'auto'
                const isBusy = savingAccessLessonId === l.id
                return (
                  <div key={l.id} className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm text-slate-900">{l.order_index}. {l.title}</p>
                      <div className="flex gap-1.5 text-[11px] mt-1">
                        <span className="px-2 py-0.5 rounded bg-slate-200/70 font-semibold">KKM: {l.min_score ?? 75}</span>
                        {studentCompletedSet.has(l.id) && <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">Selesai</span>}
                        {studentQuizScores[l.id] !== undefined && <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-bold">Kuis: {studentQuizScores[l.id]}</span>}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" disabled={isBusy} onClick={() => handleSetStudentAccess(l.id, 'auto')} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${currentMode === 'auto' ? 'bg-sky-600 text-white' : 'bg-white text-slate-600'}`}>
                        Otomatis (KKM)
                      </button>
                      <button type="button" disabled={isBusy} onClick={() => handleSetStudentAccess(l.id, 'locked')} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${currentMode === 'locked' ? 'bg-rose-600 text-white' : 'bg-white text-rose-700'}`}>
                        Kunci Paksa
                      </button>
                      <button type="button" disabled={isBusy} onClick={() => handleSetStudentAccess(l.id, 'unlocked')} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${currentMode === 'unlocked' ? 'bg-emerald-600 text-white' : 'bg-white text-emerald-700'}`}>
                        Buka Paksa
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {adminTab === 'form_materi' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <form onSubmit={handleSaveLesson} className="space-y-4 p-5 rounded-xl border bg-slate-50 border-slate-200">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-sm font-bold text-slate-800">
                  {editingLessonId ? `Edit Bab ${orderIndex}` : `Tambah Bab Baru ke ${activeCourse?.title}`}
                </span>
                <button type="button" onClick={() => { resetLessonForm(); setAdminTab('bab') }} className="text-xs underline">
                  Kembali ke Daftar Bab
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                <input type="number" min={1} required value={orderIndex} onChange={(e) => setOrderIndex(Number(e.target.value))} placeholder="Urutan" className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white" />
                <input type="number" min={0} max={100} required value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} placeholder="KKM" className="px-3 py-2 rounded-xl border border-amber-300 text-sm font-bold bg-white" />
                <input type="text" required value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} placeholder="Judul Bab / Materi" className="sm:col-span-4 px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white" />
              </div>
              <input type="url" value={slideUrl} onChange={(e) => setSlideUrl(e.target.value)} placeholder="Link Google Slides / PDF" className="w-full px-3.5 py-2 rounded-xl border border-emerald-300 text-sm bg-white" />
              <input type="url" value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="Link Video YouTube (Opsional)" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white" />
              <input type="url" value={mpiUrl} onChange={(e) => setMpiUrl(e.target.value)} placeholder="Link MPI Interaktif (Opsional)" className="w-full px-3.5 py-2 rounded-xl border border-amber-300 text-sm bg-white" />
              <textarea rows={3} value={lessonContent} onChange={(e) => setLessonContent(e.target.value)} placeholder="Ringkasan Materi / Instruksi..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white" />
              <button type="submit" disabled={savingLesson} className="w-full py-3 rounded-xl bg-emerald-600 text-white font-semibold text-sm">
                {savingLesson ? 'Menyimpan...' : editingLessonId ? 'Simpan Perubahan Bab' : '+ Simpan Bab'}
              </button>
            </form>
          </div>
        )}

        {adminTab === 'bab' && (
          <div className="space-y-6">
            {activeCourse && (
              <div className="p-4 rounded-2xl border bg-amber-50/80 border-amber-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold text-slate-900">
                  Sertifikat: {isCertOn ? 'AKTIF (ON)' : 'DIKUNCI SEMENTARA (OFF)'}
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/certificate/${activeCourse.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-emerald-800 border border-emerald-300 shadow-sm transition"
                  >
                    <Award className="w-3.5 h-3.5" />
                    Preview Sertifikat
                  </Link>
                  <button
                    type="button"
                    disabled={togglingCert}
                    onClick={() => handleToggleCertificate(activeCourse)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
                  >
                    {isCertOn ? 'Matikan Sertifikat (OFF)' : 'Aktifkan Sertifikat (ON)'}
                  </button>
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Daftar Bab Tersimpan ({lessons.length})
              </h3>
              {lessons.map((l) => (
                <div key={l.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white">
                  <div className="min-w-0 space-y-1">
                    <p className="font-semibold text-sm text-slate-900 truncate">
                      {l.order_index}. {l.title} <span className="text-[11px] px-2 py-0.5 rounded bg-amber-100 text-amber-900">KKM: {l.min_score ?? 75}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => startEditLesson(l)} className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-sky-50 text-sky-700 border border-sky-200">
                      <Pencil className="w-3.5 h-3.5" /> Edit Materi
                    </button>
                    <button type="button" onClick={() => { setTaskLesson(null); setQuizLesson(l) }} className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                      <HelpCircle className="w-3.5 h-3.5" /> Kuis
                    </button>
                    <button type="button" onClick={() => { setQuizLesson(null); setTaskLesson(l) }} className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200">
                      <ClipboardList className="w-3.5 h-3.5" /> Lembar Tugas
                    </button>
                    <button type="button" onClick={() => handleBulkLessonAccess(l.id, 'locked')} className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                      <Lock className="w-3.5 h-3.5" /> Kunci Semua
                    </button>
                    <button type="button" onClick={() => handleBulkLessonAccess(l.id, 'unlocked')} className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <Unlock className="w-3.5 h-3.5" /> Buka Semua
                    </button>
                    <button type="button" onClick={async () => { if (confirm('Hapus bab ini?')) { await supabase.from('lessons').delete().eq('id', l.id); await loadLessons(selectedCourseId) } }} className="p-2 text-slate-400 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {taskLesson && <TaskPanel lesson={taskLesson} onClose={() => setTaskLesson(null)} />}
            {quizLesson && <QuizPanel lesson={quizLesson} onClose={() => setQuizLesson(null)} />}
          </div>
        )}
      </main>
    </div>
  )
}
