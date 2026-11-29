'use client'
export const dynamic = 'force-dynamic';
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import * as XLSX from 'xlsx'
import { createClient } from '@/utils/supabase/client'
import {
  ArrowLeft,
  Plus,
  FileSpreadsheet,
  BookOpen,
  Video,
  Globe,
  Loader2,
  Trash2,
  HelpCircle,
  X,
  Pencil,
  ExternalLink,
  Award,
  Lock,
} from 'lucide-react'

interface Course {
  id: string
  title: string
  subject: string
  class_group: string | null
  invite_code: string | null
  description: string | null
  certificate_enabled?: boolean
}

interface Lesson {
  id: string
  course_id: string
  title: string
  youtube_url: string | null
  mpi_url: string | null
  content: string | null
  order_index: number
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
    return {
      slide: '',
      yt: primary,
      mpi: lesson.mpi_url?.trim() || '',
      text: rawContent,
    }
  }

  return {
    slide: primary,
    yt: extractedYt,
    mpi: lesson.mpi_url?.trim() || '',
    text: rawContent,
  }
}

export default function AdminTeacherPage() {
  const router = useRouter()
  const supabase = createClient()

  const [userId, setUserId] = useState<string | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string>('')
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [togglingCert, setTogglingCert] = useState(false)

  // Form Buat Kelas Baru
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('Matematika')
  const [classGroup, setClassGroup] = useState('Kelas 8A')
  const [inviteCode, setInviteCode] = useState('')
  const [description, setDescription] = useState('')
  const [creatingCourse, setCreatingCourse] = useState(false)

  // Form Tambah / Edit Materi (3 Sumber)
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null)
  const [lessonTitle, setLessonTitle] = useState('')
  const [slideUrl, setSlideUrl] = useState('')
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [mpiUrl, setMpiUrl] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [orderIndex, setOrderIndex] = useState(1)
  const [savingLesson, setSavingLesson] = useState(false)

  // Kelola & Edit Soal Kuis Bab (5 - 20 Soal)
  const [quizLesson, setQuizLesson] = useState<Lesson | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null)
  const [qText, setQText] = useState('')
  const [optA, setOptA] = useState('')
  const [optB, setOptB] = useState('')
  const [optC, setOptC] = useState('')
  const [optD, setOptD] = useState('')
  const [correctOpt, setCorrectOpt] = useState<'A' | 'B' | 'C' | 'D'>('A')
  const [bulkText, setBulkText] = useState('')
  const [savingQuestion, setSavingQuestion] = useState(false)

  const loadTeacherData = useCallback(async () => {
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
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    const role = prof?.role || 'instructor'
    if (role !== 'instructor' && role !== 'admin') {
      router.push('/dashboard')
      return
    }

    setUserId(user.id)

    const { data: myCourses } = await supabase
      .from('courses')
      .select('*')
      .eq('instructor_id', user.id)
      .order('created_at', { ascending: false })

    if (myCourses) {
      setCourses(myCourses)
      if (myCourses.length > 0 && !selectedCourseId) {
        setSelectedCourseId(myCourses[0].id)
      }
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
      if (!editingLessonId) {
        setOrderIndex((data?.length || 0) + 1)
      }
    },
    [editingLessonId, supabase]
  )

  const loadQuestionsForLesson = async (lesson: Lesson) => {
    setQuizLesson(lesson)
    resetQuestionForm()
    const { data } = await supabase
      .from('lesson_questions')
      .select('*')
      .eq('lesson_id', lesson.id)
      .order('order_index', { ascending: true })
    setQuestions((data as Question[]) || [])
  }

  useEffect(() => {
    loadTeacherData()
  }, [loadTeacherData])

  useEffect(() => {
    if (selectedCourseId) {
      loadLessons(selectedCourseId)
    }
  }, [selectedCourseId, loadLessons])

  const resetLessonForm = (nextOrder?: number) => {
    setEditingLessonId(null)
    setLessonTitle('')
    setSlideUrl('')
    setYoutubeUrl('')
    setMpiUrl('')
    setLessonContent('')
    setOrderIndex(nextOrder ?? lessons.length + 1)
  }

  const startEditLesson = (lesson: Lesson) => {
    const parsed = splitLessonFields(lesson)
    setEditingLessonId(lesson.id)
    setOrderIndex(lesson.order_index)
    setLessonTitle(lesson.title)
    setSlideUrl(parsed.slide)
    setYoutubeUrl(parsed.yt)
    setMpiUrl(parsed.mpi)
    setLessonContent(parsed.text)
  }

  const resetQuestionForm = () => {
    setEditingQuestionId(null)
    setQText('')
    setOptA('')
    setOptB('')
    setOptC('')
    setOptD('')
    setCorrectOpt('A')
  }

  const startEditQuestion = (q: Question) => {
    setEditingQuestionId(q.id)
    setQText(q.question_text)
    setOptA(q.option_a)
    setOptB(q.option_b)
    setOptC(q.option_c)
    setOptD(q.option_d)
    setCorrectOpt(q.correct_option)
  }

  const handleToggleCertificate = async (course: Course) => {
    setTogglingCert(true)
    const nextStatus = !course.certificate_enabled
    const { error } = await supabase
      .from('courses')
      .update({ certificate_enabled: nextStatus })
      .eq('id', course.id)

    if (!error) {
      setCourses((prev) =>
        prev.map((c) => (c.id === course.id ? { ...c, certificate_enabled: nextStatus } : c))
      )
    } else {
      alert('Gagal mengubah status sertifikat: ' + error.message)
    }
    setTogglingCert(false)
  }

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userId || !title.trim() || !inviteCode.trim()) return
    setCreatingCourse(true)

    const { data, error } = await supabase
      .from('courses')
      .insert({
        instructor_id: userId,
        title: title.trim(),
        subject: subject.trim(),
        class_group: classGroup.trim(),
        invite_code: inviteCode.trim().toUpperCase(),
        description: description.trim(),
        is_published: true,
        certificate_enabled: false,
      })
      .select()
      .single()

    if (!error && data) {
      setCourses((prev) => [data, ...prev])
      setSelectedCourseId(data.id)
      setTitle('')
      setInviteCode('')
      setDescription('')
    } else if (error) {
      alert('Gagal membuat kelas: ' + error.message)
    }
    setCreatingCourse(false)
  }

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCourseId || !lessonTitle.trim()) return
    setSavingLesson(true)

    const primaryUrl = slideUrl.trim() || youtubeUrl.trim() || null
    const extraYoutube =
      slideUrl.trim() && youtubeUrl.trim() ? `[YT:${youtubeUrl.trim()}]\n` : ''
    const finalContent = (extraYoutube + lessonContent.trim()).trim() || null
    const finalMpiUrl = mpiUrl.trim() || null

    if (editingLessonId) {
      const { error } = await supabase
        .from('lessons')
        .update({
          title: lessonTitle.trim(),
          youtube_url: primaryUrl,
          mpi_url: finalMpiUrl,
          content: finalContent,
          order_index: Number(orderIndex) || 1,
        })
        .eq('id', editingLessonId)

      if (!error) {
        resetLessonForm()
        await loadLessons(selectedCourseId)
      } else {
        alert('Gagal memperbarui bab: ' + error.message)
      }
    } else {
      const { error } = await supabase.from('lessons').insert({
        course_id: selectedCourseId,
        title: lessonTitle.trim(),
        youtube_url: primaryUrl,
        mpi_url: finalMpiUrl,
        content: finalContent,
        order_index: Number(orderIndex) || 1,
      })

      if (!error) {
        resetLessonForm(lessons.length + 2)
        await loadLessons(selectedCourseId)
      } else {
        alert('Gagal menambah materi: ' + error.message)
      }
    }
    setSavingLesson(false)
  }

  const handleSaveSingleQuestion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!quizLesson || !qText.trim() || !optA.trim() || !optB.trim() || !optC.trim() || !optD.trim())
      return
    setSavingQuestion(true)

    if (editingQuestionId) {
      const { error } = await supabase
        .from('lesson_questions')
        .update({
          question_text: qText.trim(),
          option_a: optA.trim(),
          option_b: optB.trim(),
          option_c: optC.trim(),
          option_d: optD.trim(),
          correct_option: correctOpt,
        })
        .eq('id', editingQuestionId)

      if (!error) {
        await loadQuestionsForLesson(quizLesson)
      } else {
        alert('Gagal memperbarui soal: ' + error.message)
      }
    } else {
      const { error } = await supabase.from('lesson_questions').insert({
        lesson_id: quizLesson.id,
        question_text: qText.trim(),
        option_a: optA.trim(),
        option_b: optB.trim(),
        option_c: optC.trim(),
        option_d: optD.trim(),
        correct_option: correctOpt,
        order_index: questions.length + 1,
      })

      if (!error) {
        await loadQuestionsForLesson(quizLesson)
      } else {
        alert('Gagal menyimpan soal: ' + error.message)
      }
    }
    setSavingQuestion(false)
  }

  const handleBulkImportQuestions = async () => {
    if (!quizLesson || !bulkText.trim()) return
    setSavingQuestion(true)

    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)

    const payloads = lines
      .map((line, idx) => {
        const parts = line.split('|').map((p) => p.trim())
        if (parts.length < 6) return null
        const key = parts[5].toUpperCase()
        if (!['A', 'B', 'C', 'D'].includes(key)) return null
        return {
          lesson_id: quizLesson.id,
          question_text: parts[0],
          option_a: parts[1],
          option_b: parts[2],
          option_c: parts[3],
          option_d: parts[4],
          correct_option: key,
          order_index: questions.length + idx + 1,
        }
      })
      .filter(Boolean)

    if (payloads.length === 0) {
      alert(
        'Format belum sesuai. Gunakan pemisah tanda garis tegak (|):\nPertanyaan | Opsi A | Opsi B | Opsi C | Opsi D | Kunci'
      )
      setSavingQuestion(false)
      return
    }

    const { error } = await supabase.from('lesson_questions').insert(payloads)
    if (!error) {
      setBulkText('')
      await loadQuestionsForLesson(quizLesson)
    } else {
      alert('Gagal impor soal: ' + error.message)
    }
    setSavingQuestion(false)
  }

  const handleDeleteQuestion = async (qId: string) => {
    if (!quizLesson) return
    await supabase.from('lesson_questions').delete().eq('id', qId)
    await loadQuestionsForLesson(quizLesson)
  }

  const handleDeleteLesson = async (lessonId: string) => {
    if (!confirm('Hapus materi ini beserta seluruh soal kuis di dalamnya?')) return
    await supabase.from('lessons').delete().eq('id', lessonId)
    if (quizLesson?.id === lessonId) setQuizLesson(null)
    if (editingLessonId === lessonId) resetLessonForm()
    await loadLessons(selectedCourseId)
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

      const { data: courseLessons } = await supabase
        .from('lessons')
        .select('id, title, order_index')
        .eq('course_id', selectedCourseId)
        .order('order_index', { ascending: true })

      const lessonIds = (courseLessons || []).map((l) => l.id)

      const { data: allProgress } =
        lessonIds.length > 0
          ? await supabase
              .from('lesson_progress')
              .select('user_id, lesson_id, is_completed')
              .in('lesson_id', lessonIds)
              .eq('is_completed', true)
          : { data: [] }

      const { data: allScores } =
        lessonIds.length > 0
          ? await supabase
              .from('lesson_quiz_attempts')
              .select('user_id, lesson_id, score')
              .in('lesson_id', lessonIds)
          : { data: [] }

      const rows = (enrollments || []).map((enr, idx) => {
        const prof = Array.isArray(enr.profiles) ? enr.profiles[0] : enr.profiles
        const studentName = prof?.full_name || 'Siswa'
        const doneCount = (allProgress || []).filter((p) => p.user_id === enr.user_id).length
        const studentScores = (allScores || []).filter((s) => s.user_id === enr.user_id)
        const avgScore =
          studentScores.length > 0
            ? Math.round(
                studentScores.reduce((acc, cur) => acc + cur.score, 0) / studentScores.length
              )
            : 0
        const total = lessonIds.length
        const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0

        return {
          No: idx + 1,
          'Nama Siswa': studentName,
          'Mata Pelajaran': currentCourse?.subject || '',
          Kelas: currentCourse?.class_group || '',
          'Bab Selesai': doneCount,
          'Total Bab': total,
          'Persentase (%)': `${pct}%`,
          'Rata-rata Nilai Kuis': studentScores.length > 0 ? avgScore : 'Belum Kuis',
          'Tanggal Bergabung': new Date(enr.enrolled_at).toLocaleDateString('id-ID'),
        }
      })

      const worksheet = XLSX.utils.json_to_sheet(
        rows.length > 0 ? rows : [{ Info: 'Belum ada siswa yang bergabung di kelas ini.' }]
      )
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Progres & Nilai')
      const safeTitle = (currentCourse?.title || 'Kelas').replace(/[^a-zA-Z0-9]/g, '_')
      XLSX.writeFile(workbook, `Rekap_${safeTitle}.xlsx`)
    } finally {
      setExporting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Memuat Panel Guru...
      </div>
    )
  }

  const activeCourse = courses.find((c) => c.id === selectedCourseId)
  const isCertOn = Boolean(activeCourse?.certificate_enabled)

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="font-bold text-slate-900">Panel Guru & Manajemen Kelas</h1>
              <p className="text-xs text-slate-500">
                Kelola Google Slides/PDF, Video, Kartu Peluncur MPI, & Rekap Excel
              </p>
            </div>
          </div>

          {selectedCourseId && (
            <button
              onClick={handleExportExcel}
              disabled={exporting}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {exporting ? 'Mengunduh...' : 'Export Rekap Excel (.xlsx)'}
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h2 className="font-bold text-slate-900 text-lg mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-600" />
              Buat Kelas / Program Baru
            </h2>

            <form onSubmit={handleCreateCourse} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Judul Kelas / Program
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Survival English"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Mata Pelajaran / Bidang
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Bahasa Inggris"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Rombel / Batch
                  </label>
                  <input
                    type="text"
                    value={classGroup}
                    onChange={(e) => setClassGroup(e.target.value)}
                    placeholder="Level Beginner"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Kode Undangan Kelas (Untuk Siswa)
                </label>
                <input
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: ELH-SE01"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Keterangan singkat program..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={creatingCourse}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition"
              >
                {creatingCourse ? 'Menyimpan...' : 'Simpan & Buat Kelas'}
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-600" />
                Kelola 3 Sumber Materi & Soal
              </h2>

              <select
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value)
                  resetLessonForm(1)
                  setQuizLesson(null)
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-slate-50"
              >
                {courses.length === 0 && <option value="">Belum ada kelas</option>}
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.class_group || 'Umum'}) — Kode: {c.invite_code}
                  </option>
                ))}
              </select>
            </div>

            {/* SAKELAR ON/OFF SERTIFIKAT KELULUSAN */}
            {activeCourse && (
              <div
                className={`mb-5 p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isCertOn
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-amber-50/70 border-amber-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {isCertOn ? (
                    <Award className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Status Penerbitan Sertifikat:{' '}
                      <span className={isCertOn ? 'text-emerald-700' : 'text-amber-800'}>
                        {isCertOn ? 'AKTIF (ON)' : 'DIKUNCI SEMENTARA (OFF)'}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {isCertOn
                        ? 'Siswa yang menuntaskan seluruh bab dapat langsung mencetak sertifikat QR.'
                        : 'Sertifikat disembunyikan sementara Anda mencicil penyusunan bab & kompetensi.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={togglingCert}
                  onClick={() => handleToggleCertificate(activeCourse)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition shrink-0 ${
                    isCertOn
                      ? 'bg-slate-800 hover:bg-slate-900 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {togglingCert
                    ? 'Menyimpan...'
                    : isCertOn
                    ? 'Matikan Sertifikat (OFF)'
                    : 'Aktifkan Sertifikat (ON)'}
                </button>
              </div>
            )}

            {courses.length === 0 ? (
              <p className="text-sm text-slate-500">
                Silakan buat kelas baru terlebih dahulu di formulir sebelah kiri.
              </p>
            ) : (
              <>
                <form
                  onSubmit={handleSaveLesson}
                  className={`space-y-3.5 mb-6 p-4 rounded-xl border ${
                    editingLessonId
                      ? 'bg-sky-50/70 border-sky-300'
                      : 'bg-slate-50 border-slate-200/80'
                  }`}
                >
                  {editingLessonId && (
                    <div className="flex items-center justify-between pb-2 border-b border-sky-200">
                      <span className="text-xs font-bold uppercase tracking-wider text-sky-800">
                        Mode Edit Bab {orderIndex}
                      </span>
                      <button
                        type="button"
                        onClick={() => resetLessonForm()}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline"
                      >
                        Batal Edit
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-3">
                    <div className="col-span-1">
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Urutan Bab
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={orderIndex}
                        onChange={(e) => setOrderIndex(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Judul Bab / Materi
                      </label>
                      <input
                        type="text"
                        required
                        value={lessonTitle}
                        onChange={(e) => setLessonTitle(e.target.value)}
                        placeholder="Contoh: Bab 1 - Personal Identity & Daily Interactions"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-emerald-700 mb-1">
                      1. Sumber Pertama: Link Google Slides / PDF / Presentasi (Tampil di Layar)
                    </label>
                    <input
                      type="url"
                      value={slideUrl}
                      onChange={(e) => setSlideUrl(e.target.value)}
                      placeholder="https://docs.google.com/presentation/d/... atau link PDF Google Drive"
                      className="w-full px-3.5 py-2 rounded-xl border border-emerald-300 text-sm bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      2. Sumber Kedua: Link Video YouTube Penjelasan (Opsional)
                    </label>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-amber-800 mb-1">
                      3. Sumber Ketiga: Kartu Peluncur MPI Interaktif (Google Sites, Genially, Wordwall)
                    </label>
                    <input
                      type="url"
                      value={mpiUrl}
                      onChange={(e) => setMpiUrl(e.target.value)}
                      placeholder="https://sites.google.com/view/... (Dibuka Layar Penuh)"
                      className="w-full px-3.5 py-2 rounded-xl border border-amber-300 text-sm bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Ringkasan Materi / Instruksi Belajar
                    </label>
                    <textarea
                      rows={2}
                      value={lessonContent}
                      onChange={(e) => setLessonContent(e.target.value)}
                      placeholder="Tulis instruksi belajar singkat..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingLesson}
                    className={`w-full py-2.5 rounded-xl text-white font-semibold text-sm transition ${
                      editingLessonId
                        ? 'bg-sky-600 hover:bg-sky-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {savingLesson
                      ? 'Menyimpan...'
                      : editingLessonId
                      ? 'Simpan Perubahan Bab'
                      : '+ Tambahkan Bab ke Kelas'}
                  </button>
                </form>

                {/* Daftar Bab */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Daftar Bab Tersimpan ({lessons.length})
                  </h3>

                  {lessons.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4 text-center">
                      Belum ada materi di kelas ini.
                    </p>
                  ) : (
                    lessons.map((l) => (
                      <div
                        key={l.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                          editingLessonId === l.id
                            ? 'border-sky-400 bg-sky-50/40'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {l.order_index}. {l.title}
                          </p>
                          {l.youtube_url && (
                            <p className="text-xs text-emerald-700 flex items-center gap-1 truncate">
                              {l.youtube_url.includes('youtube') ||
                              l.youtube_url.includes('youtu.be') ? (
                                <Video className="w-3.5 h-3.5 text-red-600 shrink-0" />
                              ) : (
                                <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              )}
                              {l.youtube_url}
                            </p>
                          )}
                          {l.mpi_url && (
                            <p className="text-xs text-amber-700 flex items-center gap-1 truncate">
                              <ExternalLink className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              MPI: {l.mpi_url}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditLesson(l)}
                            className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 transition"
                            title="Edit Judul / Slide / Video / MPI Bab"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => loadQuestionsForLesson(l)}
                            className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            Soal Kuis
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteLesson(l.id)}
                            className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                            title="Hapus Materi"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* PANEL KELOLA & EDIT SOAL KUIS BAB (5 - 20 SOAL) */}
                {quizLesson && (
                  <div className="mt-6 p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold uppercase text-amber-800">
                          Bank Soal Pemahaman (Syarat Lulus Bab)
                        </span>
                        <h4 className="font-bold text-slate-900 text-base">
                          {quizLesson.order_index}. {quizLesson.title} ({questions.length} Soal)
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setQuizLesson(null)
                          resetQuestionForm()
                        }}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-800"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Input / Edit 1 Soal */}
                    <form
                      onSubmit={handleSaveSingleQuestion}
                      className={`space-y-2.5 p-4 rounded-xl border ${
                        editingQuestionId
                          ? 'bg-sky-50 border-sky-300'
                          : 'bg-white border-amber-200/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-slate-700">
                          {editingQuestionId
                            ? '✏️ Edit Soal Terpilih'
                            : '+ Tambah Soal Satuan'}
                        </p>
                        {editingQuestionId && (
                          <button
                            type="button"
                            onClick={resetQuestionForm}
                            className="text-xs text-slate-600 underline"
                          >
                            Batal Edit
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        required
                        value={qText}
                        onChange={(e) => setQText(e.target.value)}
                        placeholder="Tulis pertanyaan pemahaman..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={optA}
                          onChange={(e) => setOptA(e.target.value)}
                          placeholder="Opsi A"
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                        <input
                          type="text"
                          required
                          value={optB}
                          onChange={(e) => setOptB(e.target.value)}
                          placeholder="Opsi B"
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                        <input
                          type="text"
                          required
                          value={optC}
                          onChange={(e) => setOptC(e.target.value)}
                          placeholder="Opsi C"
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                        <input
                          type="text"
                          required
                          value={optD}
                          onChange={(e) => setOptD(e.target.value)}
                          placeholder="Opsi D"
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-600">Kunci Jawaban:</span>
                          <select
                            value={correctOpt}
                            onChange={(e) => setCorrectOpt(e.target.value as 'A' | 'B' | 'C' | 'D')}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                          >
                            <option value="A">A</option>
                            <option value="B">B</option>
                            <option value="C">C</option>
                            <option value="D">D</option>
                          </select>
                        </div>
                        <button
                          type="submit"
                          disabled={savingQuestion}
                          className={`px-4 py-2 rounded-lg text-white text-xs font-bold ${
                            editingQuestionId
                              ? 'bg-sky-600 hover:bg-sky-700'
                              : 'bg-emerald-600 hover:bg-emerald-700'
                          }`}
                        >
                          {editingQuestionId ? 'Simpan Perubahan Soal' : 'Simpan Soal'}
                        </button>
                      </div>
                    </form>

                    {/* Impor Cepat Massal (5-20 Soal Sekaligus) */}
                    {!editingQuestionId && (
                      <div className="space-y-2 bg-white p-4 rounded-xl border border-amber-200/80">
                        <p className="text-xs font-bold text-slate-700">
                          ⚡ Impor Cepat 5–20 Soal Sekaligus (1 Baris = 1 Soal)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Format: <code>Pertanyaan | Opsi A | Opsi B | Opsi C | Opsi D | Kunci(A/B/C/D)</code>
                        </p>
                        <textarea
                          rows={4}
                          value={bulkText}
                          onChange={(e) => setBulkText(e.target.value)}
                          placeholder={`What do you say when you meet someone in the morning? | Good night | Good morning | Good bye | See you | B\nHow do you ask someone's name politely? | Who are you? | Give me name | May I know your name? | Tell name | C`}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={handleBulkImportQuestions}
                          disabled={savingQuestion}
                          className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                        >
                          Impor Semua Soal di Atas
                        </button>
                      </div>
                    )}

                    {/* Daftar Soal Tersimpan */}
                    <div className="space-y-2">
                      {questions.map((q, i) => (
                        <div
                          key={q.id}
                          className={`p-3 rounded-xl border flex items-start justify-between gap-2 text-xs ${
                            editingQuestionId === q.id
                              ? 'bg-sky-50 border-sky-400'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div>
                            <p className="font-bold text-slate-800">
                              {i + 1}. {q.question_text}
                            </p>
                            <p className="text-slate-500 mt-1">
                              A. {q.option_a} | B. {q.option_b} | C. {q.option_c} | D. {q.option_d}{' '}
                              <span className="font-bold text-emerald-700">
                                (Kunci: {q.correct_option})
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditQuestion(q)}
                              className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"
                              title="Edit Soal"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuestion(q.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                              title="Hapus Soal"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
