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
} from 'lucide-react'

interface Course {
  id: string
  title: string
  subject: string
  class_group: string | null
  invite_code: string | null
  description: string | null
}

interface Lesson {
  id: string
  course_id: string
  title: string
  youtube_url: string | null
  content: string | null
  order_index: number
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

  // Form Buat Kelas Baru
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('Matematika')
  const [classGroup, setClassGroup] = useState('Kelas 8A')
  const [inviteCode, setInviteCode] = useState('')
  const [description, setDescription] = useState('')
  const [creatingCourse, setCreatingCourse] = useState(false)

  // Form Tambah Materi (MPI Utama + YouTube Pendukung)
  const [lessonTitle, setLessonTitle] = useState('')
  const [mpiUrl, setMpiUrl] = useState('')
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [orderIndex, setOrderIndex] = useState(1)
  const [creatingLesson, setCreatingLesson] = useState(false)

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
      setOrderIndex((data?.length || 0) + 1)
    },
    [supabase]
  )

  useEffect(() => {
    loadTeacherData()
  }, [loadTeacherData])

  useEffect(() => {
    if (selectedCourseId) {
      loadLessons(selectedCourseId)
    }
  }, [selectedCourseId, loadLessons])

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
      alert('Gagal membuat kelas (pastikan kode undangan unik): ' + error.message)
    }

    setCreatingCourse(false)
  }

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCourseId || !lessonTitle.trim()) return
    setCreatingLesson(true)

    // Simpan MPI sebagai sumber utama (di youtube_url) dan YouTube sebagai sumber kedua (di awal content)
    const primaryUrl = mpiUrl.trim() || youtubeUrl.trim() || null
    const extraYoutube = mpiUrl.trim() && youtubeUrl.trim() ? `[YT:${youtubeUrl.trim()}]\n` : ''
    const finalContent = (extraYoutube + lessonContent.trim()).trim() || null

    const { error } = await supabase.from('lessons').insert({
      course_id: selectedCourseId,
      title: lessonTitle.trim(),
      youtube_url: primaryUrl,
      content: finalContent,
      order_index: Number(orderIndex) || 1,
    })

    if (!error) {
      setLessonTitle('')
      setMpiUrl('')
      setYoutubeUrl('')
      setLessonContent('')
      await loadLessons(selectedCourseId)
    } else {
      alert('Gagal menambah materi: ' + error.message)
    }

    setCreatingLesson(false)
  }

  const handleDeleteLesson = async (lessonId: string) => {
    if (!confirm('Hapus materi ini?')) return
    await supabase.from('lessons').delete().eq('id', lessonId)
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
              .select('user_id, lesson_id, is_completed, completed_at')
              .in('lesson_id', lessonIds)
              .eq('is_completed', true)
          : { data: [] }

      const rows = (enrollments || []).map((enr, idx) => {
        const prof = Array.isArray(enr.profiles) ? enr.profiles[0] : enr.profiles
        const studentName = prof?.full_name || 'Siswa'
        const doneCount = (allProgress || []).filter((p) => p.user_id === enr.user_id).length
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
          'Tanggal Bergabung': new Date(enr.enrolled_at).toLocaleDateString('id-ID'),
        }
      })

      const worksheet = XLSX.utils.json_to_sheet(
        rows.length > 0
          ? rows
          : [{ Info: 'Belum ada siswa yang bergabung di kelas ini.' }]
      )
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Progres')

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
              <p className="text-xs text-slate-500">Kelola MPI interaktif, video materi, & rekap Excel</p>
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-600" />
                Kelola Materi MPI & Video
              </h2>

              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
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

            {courses.length === 0 ? (
              <p className="text-sm text-slate-500">
                Silakan buat kelas baru terlebih dahulu di formulir sebelah kiri.
              </p>
            ) : (
              <>
                <form onSubmit={handleCreateLesson} className="space-y-3.5 mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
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
                      1. Sumber Utama: Link MPI Interaktif (Google Sites, Canva, Genially, Wordwall)
                    </label>
                    <input
                      type="url"
                      value={mpiUrl}
                      onChange={(e) => setMpiUrl(e.target.value)}
                      placeholder="https://sites.google.com/... atau link Canva / Genially / Wordwall"
                      className="w-full px-3.5 py-2 rounded-xl border border-emerald-300 text-sm bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      2. Sumber Kedua: Link Video YouTube Pendukung (Opsional)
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
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Ringkasan Materi / Instruksi Tugas Siswa
                    </label>
                    <textarea
                      rows={3}
                      value={lessonContent}
                      onChange={(e) => setLessonContent(e.target.value)}
                      placeholder="Tulis instruksi belajar atau catatan materi di sini..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={creatingLesson}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition"
                  >
                    {creatingLesson ? 'Menambahkan...' : '+ Tambahkan Bab ke Kelas'}
                  </button>
                </form>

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
                        className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-white"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {l.order_index}. {l.title}
                          </p>
                          {l.youtube_url && (
                            <p className="text-xs text-emerald-700 flex items-center gap-1 mt-0.5 truncate">
                              {l.youtube_url.includes('youtube') || l.youtube_url.includes('youtu.be') ? (
                                <Video className="w-3.5 h-3.5 text-red-600 shrink-0" />
                              ) : (
                                <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              )}
                              {l.youtube_url}
                            </p>
                          )}
                        </div>
                        <button
                          onClick={() => handleDeleteLesson(l.id)}
                          className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                          title="Hapus Materi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
