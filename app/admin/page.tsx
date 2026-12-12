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
  Unlock,
  ClipboardList,
  CheckCircle2,
  Layers,
  ShieldCheck,
  Sparkles,
  Clock,
  Search,
  BarChart3,
  UserCog,
  Mail,
  KeyRound,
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

interface StudentSubmission {
  id: string
  lesson_id: string
  user_id: string
  answer_text: string | null
  submission_url: string | null
  score: number | null
  teacher_feedback: string | null
  submitted_at: string
  profiles?: { full_name: string | null } | { full_name: string | null }[]
}

interface EnrolledStudent {
  user_id: string
  full_name: string
}

interface UserProfileItem {
  id: string
  full_name: string | null
  email: string | null
  role: string | null
  created_at?: string
}

interface StudentGlobalSummary {
  user_id: string
  full_name: string
  course_title: string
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
  const [userRole, setUserRole] = useState<string>('instructor')
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string>('')
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [togglingCert, setTogglingCert] = useState(false)

  // Tab Panel Guru & Admin
  const [adminTab, setAdminTab] = useState<
    'bab' | 'form_materi' | 'akses_siswa' | 'buat_kelas' | 'rekap_semua_siswa' | 'kelola_pengajar'
  >('bab')

  // State Buat Kelas
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('Bahasa Inggris')
  const [classGroup, setClassGroup] = useState('Level Beginner')
  const [inviteCode, setInviteCode] = useState('')
  const [description, setDescription] = useState('')
  const [creatingCourse, setCreatingCourse] = useState(false)

  // State Form Bab
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null)
  const [lessonTitle, setLessonTitle] = useState('')
  const [slideUrl, setSlideUrl] = useState('')
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [mpiUrl, setMpiUrl] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [orderIndex, setOrderIndex] = useState(1)
  const [minScore, setMinScore] = useState(75)
  const [savingLesson, setSavingLesson] = useState(false)

  // State Kuis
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

  // State Tugas
  const [taskLesson, setTaskLesson] = useState<Lesson | null>(null)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskInstructions, setTaskInstructions] = useState('')
  const [taskAttachmentUrl, setTaskAttachmentUrl] = useState('')
  const [hasExistingTask, setHasExistingTask] = useState(false)
  const [savingTask, setSavingTask] = useState(false)
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([])
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score: string; feedback: string }>>({})
  const [savingGradeId, setSavingGradeId] = useState<string | null>(null)

  // State Kontrol Akses & Progres Siswa per Bab
  const [students, setStudents] = useState<EnrolledStudent[]>([])
  const [selectedStudentId, setSelectedStudentId] = useState<string>('')
  const [studentAccessMap, setStudentAccessMap] = useState<Record<string, AccessMode>>({})
  const [studentCompletedSet, setStudentCompletedSet] = useState<Set<string>>(new Set())
  const [studentQuizScores, setStudentQuizScores] = useState<Record<string, number>>({})
  const [studentTaskScores, setStudentTaskScores] = useState<Record<string, number | null>>({})
  const [loadingAccess, setLoadingAccess] = useState(false)
  const [savingAccessLessonId, setSavingAccessLessonId] = useState<string | null>(null)

  // State Rekap Progres Semua Siswa di Kelas Aktif
  const [classSummaryList, setClassSummaryList] = useState<StudentGlobalSummary[]>([])
  const [loadingClassSummary, setLoadingClassSummary] = useState(false)

  // State Pengaturan Akun, Role & Reset Sandi (Khusus Admin)
  const [allUsers, setAllUsers] = useState<UserProfileItem[]>([])
  const [userSearch, setUserSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'instructor' | 'admin'>('all')
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState<string | null>(null)
  const [editingNameUserId, setEditingNameUserId] = useState<string | null>(null)
  const [editNameValue, setEditNameValue] = useState('')
  const [resettingUserId, setResettingUserId] = useState<string | null>(null)
  const [newPasswordValue, setNewPasswordValue] = useState('')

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

    const role = (prof?.role || 'instructor').toLowerCase()
    if (role !== 'instructor' && role !== 'teacher' && role !== 'admin') {
      router.push('/dashboard')
      return
    }

    setUserId(user.id)
    setUserRole(role)

    let courseQuery = supabase
      .from('courses')
      .select('*, profiles(full_name)')
      .order('created_at', { ascending: false })

    if (role !== 'admin') {
      courseQuery = courseQuery.eq('instructor_id', user.id)
    }

    const { data: fetchedCourses } = await courseQuery

    if (fetchedCourses) {
      setCourses(fetchedCourses as Course[])
      if (fetchedCourses.length > 0 && !selectedCourseId) {
        setSelectedCourseId(fetchedCourses[0].id)
      } else if (fetchedCourses.length === 0) {
        setAdminTab(role === 'admin' ? 'kelola_pengajar' : 'buat_kelas')
      }
    }
    setLoading(false)
  }, [router, selectedCourseId, supabase])

  const loadAllProfiles = useCallback(async () => {
    setLoadingUsers(true)
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, created_at')
      .order('full_name', { ascending: true })

    setAllUsers((data as UserProfileItem[]) || [])
    setLoadingUsers(false)
  }, [supabase])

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

  const loadCourseStudents = useCallback(
    async (cId: string) => {
      if (!cId) return
      const { data } = await supabase
        .from('enrollments')
        .select('user_id, profiles(full_name)')
        .eq('course_id', cId)

      const list: EnrolledStudent[] = (data || []).map((row: any) => {
        const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
        return {
          user_id: row.user_id,
          full_name: prof?.full_name || 'Siswa Tanpa Nama',
        }
      })

      setStudents(list)
      if (list.length > 0) {
        setSelectedStudentId((prev) => (list.some((s) => s.user_id === prev) ? prev : list[0].user_id))
      } else {
        setSelectedStudentId('')
        setStudentAccessMap({})
        setStudentCompletedSet(new Set())
        setStudentQuizScores({})
        setStudentTaskScores({})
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
      const currentCourse = courses.find((c) => c.id === cId)
      const lessonIds = courseLessons.map((l) => l.id)

      const [{ data: progData }, { data: quizData }, { data: subData }] =
        lessonIds.length > 0
          ? await Promise.all([
              supabase
                .from('lesson_progress')
                .select('user_id, lesson_id')
                .eq('is_completed', true)
                .in('lesson_id', lessonIds),
              supabase
                .from('lesson_quiz_attempts')
                .select('user_id, score')
                .in('lesson_id', lessonIds),
              supabase
                .from('lesson_submissions')
                .select('user_id, score')
                .in('lesson_id', lessonIds),
            ])
          : [{ data: [] }, { data: [] }, { data: [] }]

      const summaries: StudentGlobalSummary[] = enrolledList.map((st) => {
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
        const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0

        return {
          user_id: st.user_id,
          full_name: st.full_name,
          course_title: currentCourse?.title || '-',
          done_count: doneCount,
          total_lessons: total,
          pct,
          avg_quiz: avgQuiz,
          avg_task: avgTask,
        }
      })

      setClassSummaryList(summaries)
      setLoadingClassSummary(false)
    },
    [courses, supabase]
  )

  const loadStudentAccessOverrides = useCallback(
    async (studentId: string, courseLessons: Lesson[]) => {
      if (!studentId || courseLessons.length === 0) {
        setStudentAccessMap({})
        setStudentCompletedSet(new Set())
        setStudentQuizScores({})
        setStudentTaskScores({})
        return
      }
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
        if (
          item.access_status === 'locked' ||
          item.access_status === 'unlocked' ||
          item.access_status === 'auto'
        ) {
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

  const loadQuestionsForLesson = async (lesson: Lesson) => {
    setTaskLesson(null)
    setQuizLesson(lesson)
    resetQuestionForm()
    const { data } = await supabase
      .from('lesson_questions')
      .select('*')
      .eq('lesson_id', lesson.id)
      .order('order_index', { ascending: true })

    setQuestions((data as Question[]) || [])
  }

  const loadTaskForLesson = async (lesson: Lesson) => {
    setQuizLesson(null)
    setTaskLesson(lesson)
    setTaskTitle('')
    setTaskInstructions('')
    setTaskAttachmentUrl('')
    setHasExistingTask(false)
    setSubmissions([])

    const [{ data: existingTask }, { data: subs }] = await Promise.all([
      supabase.from('lesson_assignments').select('*').eq('lesson_id', lesson.id).maybeSingle(),
      supabase
        .from('lesson_submissions')
        .select('*, profiles(full_name)')
        .eq('lesson_id', lesson.id)
        .order('submitted_at', { ascending: false }),
    ])

    if (existingTask) {
      setHasExistingTask(true)
      setTaskTitle(existingTask.title || '')
      setTaskInstructions(existingTask.instructions || '')
      setTaskAttachmentUrl(existingTask.attachment_url || '')
    } else {
      setTaskTitle(`Tugas Praktik - ${lesson.title}`)
    }

    const subList = (subs as StudentSubmission[]) || []
    setSubmissions(subList)

    const drafts: Record<string, { score: string; feedback: string }> = {}
    subList.forEach((s) => {
      drafts[s.id] = {
        score: s.score !== null && s.score !== undefined ? String(s.score) : '',
        feedback: s.teacher_feedback || '',
      }
    })
    setGradeDrafts(drafts)
  }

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
    if (selectedStudentId && lessons.length > 0) {
      loadStudentAccessOverrides(selectedStudentId, lessons)
    }
  }, [selectedStudentId, lessons, loadStudentAccessOverrides])

  useEffect(() => {
    if (adminTab === 'rekap_semua_siswa' && selectedCourseId) {
      loadClassStudentsSummary(selectedCourseId, lessons, students)
    }
  }, [adminTab, selectedCourseId, lessons, students, loadClassStudentsSummary])

  useEffect(() => {
    if (adminTab === 'kelola_pengajar' && userRole === 'admin') {
      loadAllProfiles()
    }
  }, [adminTab, userRole, loadAllProfiles])

  const handleChangeUserRole = async (targetUserId: string, newRole: 'student' | 'instructor' | 'admin') => {
    if (targetUserId === userId && newRole !== 'admin') {
      if (!confirm('Yakin menurunkan role akun Anda sendiri? Menu Admin akan tertutup.')) {
        return
      }
    }

    setUpdatingRoleUserId(targetUserId)
    const { error } = await supabase
      .from('profiles')
      .update({ role: newRole })
      .eq('id', targetUserId)

    if (!error) {
      setAllUsers((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, role: newRole } : u))
      )
    } else {
      alert('Gagal mengubah role pengguna: ' + error.message)
    }
    setUpdatingRoleUserId(null)
  }

  const handleSaveEditedName = async (targetUserId: string) => {
    if (!editNameValue.trim()) return
    setUpdatingRoleUserId(targetUserId)
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: editNameValue.trim() })
      .eq('id', targetUserId)

    if (!error) {
      setAllUsers((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, full_name: editNameValue.trim() } : u))
      )
      setEditingNameUserId(null)
    } else {
      alert('Gagal memperbarui nama: ' + error.message)
    }
    setUpdatingRoleUserId(null)
  }

  const handleResetUserPassword = async (targetUser: UserProfileItem) => {
    if (!newPasswordValue.trim() || newPasswordValue.trim().length < 6) {
      alert('Masukkan kata sandi baru minimal 6 karakter.')
      return
    }

    setUpdatingRoleUserId(targetUser.id)
    try {
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUserId: targetUser.id,
          newPassword: newPasswordValue.trim(),
        }),
      })
      const result = await res.json()
      if (!res.ok) {
        alert('Gagal mereset sandi: ' + (result.error || 'Terjadi kesalahan'))
      } else {
        alert(
          `Berhasil! Sandi untuk ${targetUser.full_name || targetUser.email} sudah diubah menjadi "${newPasswordValue.trim()}" dan emailnya otomatis terkonfirmasi.`
        )
        setResettingUserId(null)
        setNewPasswordValue('')
      }
    } catch (err: any) {
      alert('Gagal menghubungi server: ' + err.message)
    }
    setUpdatingRoleUserId(null)
  }

  const handleDeleteUserProfile = async (targetUser: UserProfileItem) => {
    if (targetUser.id === userId) {
      alert('Anda tidak dapat menghapus akun Admin yang sedang aktif digunakan.')
      return
    }
    if (!confirm(`Hapus profil akun "${targetUser.full_name || 'Pengguna'}" dari daftar?`)) return
    setUpdatingRoleUserId(targetUser.id)
    const { error } = await supabase.from('profiles').delete().eq('id', targetUser.id)
    if (!error) {
      setAllUsers((prev) => prev.filter((u) => u.id !== targetUser.id))
    } else {
      alert('Gagal menghapus profil: ' + error.message)
    }
    setUpdatingRoleUserId(null)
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

  const handleSetStudentAccess = async (lessonId: string, status: AccessMode) => {
    if (!selectedStudentId) return
    setSavingAccessLessonId(lessonId)
    const { error } = await supabase.from('student_lesson_access').upsert(
      {
        user_id: selectedStudentId,
        lesson_id: lessonId,
        access_status: status,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,lesson_id' }
    )

    if (!error) {
      setStudentAccessMap((prev) => ({ ...prev, [lessonId]: status }))
    } else {
      alert('Gagal menyimpan aturan akses: ' + error.message)
    }
    setSavingAccessLessonId(null)
  }

  const handleBulkLessonAccess = async (lessonId: string, status: AccessMode) => {
    if (students.length === 0) {
      alert('Belum ada siswa yang terdaftar di kelas ini.')
      return
    }
    const labelAksi =
      status === 'locked'
        ? 'MENGUNCI PAKSA'
        : status === 'unlocked'
        ? 'MEMBUKA PAKSA'
        : 'MENGEMBALIKAN KE OTOMATIS (KKM)'

    if (!confirm(`Yakin ingin ${labelAksi} bab ini untuk seluruh (${students.length}) siswa di kelas ini?`)) {
      return
    }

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

    if (!error) {
      if (selectedStudentId) {
        setStudentAccessMap((prev) => ({ ...prev, [lessonId]: status }))
      }
      alert(`Berhasil! Status bab telah diperbarui untuk seluruh (${students.length}) siswa.`)
    } else {
      alert('Gagal mengatur akses massal: ' + error.message)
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
      setAdminTab('bab')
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
    const extraYoutube = slideUrl.trim() && youtubeUrl.trim() ? `[YT:${youtubeUrl.trim()}]\n` : ''
    const finalContent = (extraYoutube + lessonContent.trim()).trim() || null
    const finalMpiUrl = mpiUrl.trim() || null
    const validMinScore = Math.max(0, Math.min(100, Number(minScore) || 0))

    if (editingLessonId) {
      const { error } = await supabase
        .from('lessons')
        .update({
          title: lessonTitle.trim(),
          youtube_url: primaryUrl,
          mpi_url: finalMpiUrl,
          content: finalContent,
          order_index: Number(orderIndex) || 1,
          min_score: validMinScore,
        })
        .eq('id', editingLessonId)

      if (!error) {
        resetLessonForm()
        await loadLessons(selectedCourseId)
        setAdminTab('bab')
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
        min_score: validMinScore,
      })

      if (!error) {
        resetLessonForm(lessons.length + 2)
        await loadLessons(selectedCourseId)
        setAdminTab('bab')
      } else {
        alert('Gagal menambah materi: ' + error.message)
      }
    }

    setSavingLesson(false)
  }

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskLesson || !taskTitle.trim() || !taskInstructions.trim()) return
    setSavingTask(true)

    const { error } = await supabase.from('lesson_assignments').upsert(
      {
        lesson_id: taskLesson.id,
        title: taskTitle.trim(),
        instructions: taskInstructions.trim(),
        attachment_url: taskAttachmentUrl.trim() || null,
      },
      { onConflict: 'lesson_id' }
    )

    if (!error) {
      setHasExistingTask(true)
      alert('Lembar tugas berhasil disimpan dan langsung tampil di halaman siswa!')
    } else {
      alert('Gagal menyimpan lembar tugas: ' + error.message)
    }
    setSavingTask(false)
  }

  const handleDeleteTask = async () => {
    if (!taskLesson) return
    if (!confirm('Hapus lembar tugas dari bab ini?')) return
    await supabase.from('lesson_assignments').delete().eq('lesson_id', taskLesson.id)
    setHasExistingTask(false)
    setTaskInstructions('')
    setTaskAttachmentUrl('')
  }

  const handleSaveSubmissionGrade = async (subId: string) => {
    const draft = gradeDrafts[subId]
    if (!draft) return
    const numScore = draft.score.trim() === '' ? null : Number(draft.score)
    if (numScore !== null && (isNaN(numScore) || numScore < 0 || numScore > 100)) {
      alert('Nilai harus berupa angka antara 0 sampai 100.')
      return
    }

    setSavingGradeId(subId)
    const { error } = await supabase
      .from('lesson_submissions')
      .update({
        score: numScore,
        teacher_feedback: draft.feedback.trim() || null,
        graded_at: new Date().toISOString(),
      })
      .eq('id', subId)

    if (!error && taskLesson) {
      await loadTaskForLesson(taskLesson)
    } else if (error) {
      alert('Gagal menyimpan nilai tugas: ' + error.message)
    }
    setSavingGradeId(null)
  }

  const handleSaveSingleQuestion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!quizLesson || !qText.trim() || !optA.trim() || !optB.trim() || !optC.trim() || !optD.trim()) return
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
    if (!confirm('Hapus materi ini beserta seluruh soal kuis & tugas di dalamnya?')) return
    await supabase.from('lessons').delete().eq('id', lessonId)
    if (quizLesson?.id === lessonId) setQuizLesson(null)
    if (taskLesson?.id === lessonId) setTaskLesson(null)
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

      const { data: allTaskGrades } =
        lessonIds.length > 0
          ? await supabase
              .from('lesson_submissions')
              .select('user_id, lesson_id, score')
              .in('lesson_id', lessonIds)
          : { data: [] }

      const rows = (enrollments || []).map((enr, idx) => {
        const prof = Array.isArray(enr.profiles) ? enr.profiles[0] : enr.profiles
        const studentName = prof?.full_name || 'Siswa'
        const doneCount = (allProgress || []).filter((p) => p.user_id === enr.user_id).length

        const studentScores = (allScores || []).filter((s) => s.user_id === enr.user_id)
        const avgQuiz =
          studentScores.length > 0
            ? Math.round(studentScores.reduce((acc, cur) => acc + cur.score, 0) / studentScores.length)
            : 0

        const studentTasks = (allTaskGrades || []).filter(
          (t) => t.user_id === enr.user_id && t.score !== null && t.score !== undefined
        )
        const avgTask =
          studentTasks.length > 0
            ? Math.round(studentTasks.reduce((acc, cur) => acc + Number(cur.score), 0) / studentTasks.length)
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
          'Rata-rata Nilai Kuis': studentScores.length > 0 ? avgQuiz : 'Belum Kuis',
          'Rata-rata Nilai Tugas': studentTasks.length > 0 ? avgTask : 'Belum Dinilai',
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
        Memuat Panel Admin &amp; Guru...
      </div>
    )
  }

  const activeCourse = courses.find((c) => c.id === selectedCourseId)
  const isCertOn = Boolean(activeCourse?.certificate_enabled)
  const studentDoneCount = lessons.filter((l) => studentCompletedSet.has(l.id)).length
  const studentProgressPct =
    lessons.length > 0 ? Math.round((studentDoneCount / lessons.length) * 100) : 0

  const filteredUsers = allUsers.filter((u) => {
    const keyword = userSearch.toLowerCase()
    const matchesSearch =
      (u.full_name || 'Pengguna Tanpa Nama').toLowerCase().includes(keyword) ||
      (u.email || '').toLowerCase().includes(keyword)
    const roleNorm = (u.role || 'student').toLowerCase()
    const matchesRole =
      roleFilter === 'all' ||
      (roleFilter === 'instructor'
        ? roleNorm === 'instructor' || roleNorm === 'teacher'
        : roleNorm === roleFilter)
    return matchesSearch && matchesRole
  })

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard"
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 shrink-0"
            >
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
                Kelola Bab, Progres Belajar Siswa, Akses Kelas &amp; Pengaturan Akun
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
        {/* BAR PEMILIH KELAS + TAB WORKSPACE GURU & ADMIN */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {userRole === 'admin' ? 'Semua Kelas Terdaftar:' : 'Kelas Aktif Dikelola:'}
            </span>
            <select
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value)
                resetLessonForm(1)
                setQuizLesson(null)
                setTaskLesson(null)
              }}
              className="w-full sm:w-auto px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-slate-50"
            >
              {courses.length === 0 && <option value="">Belum ada kelas</option>}
              {courses.map((c) => {
                const instProf = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles
                const instLabel =
                  userRole === 'admin' && instProf?.full_name ? ` • Guru: ${instProf.full_name}` : ''
                return (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.class_group || 'Umum'}) — Kode: {c.invite_code}
                    {instLabel}
                  </option>
                )
              })}
            </select>
          </div>

          <div
            className={`grid grid-cols-2 ${
              userRole === 'admin' ? 'sm:grid-cols-6' : 'sm:grid-cols-5'
            } gap-2 pt-3 border-t border-slate-100`}
          >
            <button
              type="button"
              onClick={() => setAdminTab('bab')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${
                adminTab === 'bab'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" />
              Daftar Bab ({lessons.length})
            </button>
            <button
              type="button"
              onClick={() => {
                if (!editingLessonId) resetLessonForm()
                setAdminTab('form_materi')
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${
                adminTab === 'form_materi'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              {editingLessonId ? `Edit Bab ${orderIndex}` : '+ Tambah Bab'}
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('akses_siswa')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${
                adminTab === 'akses_siswa'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Akses per Siswa
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('rekap_semua_siswa')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${
                adminTab === 'rekap_semua_siswa'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              Progres Semua Siswa
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('buat_kelas')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${
                adminTab === 'buat_kelas'
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              Buat Kelas
            </button>
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={() => setAdminTab('kelola_pengajar')}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold border transition ${
                  adminTab === 'kelola_pengajar'
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-purple-50/70 text-purple-900 border-purple-200 hover:bg-purple-100'
                }`}
              >
                <UserCog className="w-4 h-4 shrink-0" />
                Pengaturan Akun
              </button>
            )}
          </div>
        </div>

        {/* TAB 6: PENGATURAN AKUN, ROLE & RESET SANDI (KHUSUS ADMIN) */}
        {adminTab === 'kelola_pengajar' && userRole === 'admin' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <UserCog className="w-5 h-5 text-purple-600" />
                  Pengaturan Akun, Role &amp; Reset Sandi ({allUsers.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Atur hak akses akun (<strong>Siswa</strong>, <strong>Instruktur</strong>, atau{' '}
                  <strong>Admin</strong>), reset kata sandi siswa lupa password, atau ubah nama akun.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as any)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-slate-50"
                >
                  <option value="all">Semua Role</option>
                  <option value="admin">Admin</option>
                  <option value="instructor">Instruktur</option>
                  <option value="student">Siswa</option>
                </select>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Cari nama atau email..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50"
                  />
                </div>
              </div>
            </div>

            {loadingUsers ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                Memuat daftar akun terdaftar...
              </div>
            ) : filteredUsers.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">
                Tidak ada akun yang cocok dengan filter pencarian Anda.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredUsers.map((u) => {
                  const currentRole = (u.role || 'student').toLowerCase()
                  const isBusy = updatingRoleUserId === u.id
                  const isEditingThisName = editingNameUserId === u.id
                  const isResettingThisUser = resettingUserId === u.id

                  return (
                    <div
                      key={u.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          {isEditingThisName ? (
                            <div className="flex items-center gap-2 max-w-sm">
                              <input
                                type="text"
                                value={editNameValue}
                                onChange={(e) => setEditNameValue(e.target.value)}
                                className="px-2.5 py-1 rounded-lg border border-purple-300 text-xs font-semibold bg-white w-full"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSaveEditedName(u.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingNameUserId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-bold text-sm text-slate-900 truncate">
                                {u.full_name || 'Pengguna Tanpa Nama'}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNameUserId(u.id)
                                  setEditNameValue(u.full_name || '')
                                }}
                                className="text-slate-400 hover:text-purple-700 p-1 rounded"
                                title="Ubah Nama Akun"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              {u.id === userId && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                                  Akun Anda
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1 font-mono text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                              <Mail className="w-3 h-3 text-purple-600 shrink-0" />
                              {u.email || 'Email belum tersinkron'}
                            </span>
                            <span>
                              Role:{' '}
                              <span
                                className={`font-bold uppercase ${
                                  currentRole === 'admin'
                                    ? 'text-purple-700'
                                    : currentRole === 'instructor' || currentRole === 'teacher'
                                    ? 'text-emerald-700'
                                    : 'text-slate-600'
                                }`}
                              >
                                {currentRole === 'admin'
                                  ? 'Admin Utama'
                                  : currentRole === 'instructor' || currentRole === 'teacher'
                                  ? 'Instruktur / Guru'
                                  : 'Siswa'}
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleChangeUserRole(u.id, 'student')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                              currentRole === 'student'
                                ? 'bg-slate-800 text-white border-slate-800'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            Siswa
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleChangeUserRole(u.id, 'instructor')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                              currentRole === 'instructor' || currentRole === 'teacher'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                            }`}
                          >
                            Instruktur
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleChangeUserRole(u.id, 'admin')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                              currentRole === 'admin'
                                ? 'bg-purple-600 text-white border-purple-600'
                                : 'bg-white text-purple-700 border-purple-200 hover:bg-purple-50'
                            }`}
                          >
                            Admin
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              if (isResettingThisUser) {
                                setResettingUserId(null)
                                setNewPasswordValue('')
                              } else {
                                setResettingUserId(u.id)
                                setNewPasswordValue('Elhikmah123')
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition"
                            title="Ganti Kata Sandi & Aktifkan Akun"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset Sandi
                          </button>
                          {u.id !== userId && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteUserProfile(u)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                              title="Hapus Profil Akun"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isResettingThisUser && (
                        <div className="pt-2.5 border-t border-amber-200/80 bg-amber-50/70 p-3 rounded-xl flex flex-col sm:flex-row sm:items-center gap-2">
                          <span className="text-xs font-bold text-amber-900 shrink-0">
                            Sandi Baru (min. 6 karakter):
                          </span>
                          <input
                            type="text"
                            value={newPasswordValue}
                            onChange={(e) => setNewPasswordValue(e.target.value)}
                            placeholder="Ketik sandi baru..."
                            className="px-3 py-1.5 rounded-lg border border-amber-300 text-xs font-mono bg-white flex-1"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResetUserPassword(u)}
                              className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                            >
                              {isBusy ? 'Menyimpan...' : 'Simpan Sandi Baru'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResettingUserId(null)
                                setNewPasswordValue('')
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-semibold"
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: REKAP PROGRES BELAJAR SELURUH SISWA DI KELAS AKTIF */}
        {adminTab === 'rekap_semua_siswa' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600" />
                  Rekap Progres Belajar Tiap Siswa — {activeCourse?.title || 'Kelas'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pantau perbandingan ketuntasan bab, rata-rata nilai kuis CBT, dan tugas seluruh siswa.
                </p>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 self-start">
                Total: {students.length} Siswa
              </span>
            </div>

            {loadingClassSummary ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                Menghitung progres belajar seluruh siswa...
              </div>
            ) : classSummaryList.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">
                Belum ada siswa yang bergabung di kelas ini.
              </p>
            ) : (
              <div className="space-y-3">
                {classSummaryList.map((item, idx) => (
                  <div
                    key={item.user_id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                        <p className="font-bold text-sm text-slate-900 truncate">{item.full_name}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                          Tuntas: {item.done_count}/{item.total_lessons} Bab ({item.pct}%)
                        </span>
                        <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold">
                          Rata-rata Kuis: {item.avg_quiz !== null ? item.avg_quiz : 'Belum Kuis'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold">
                          Rata-rata Tugas: {item.avg_task !== null ? item.avg_task : 'Belum Dinilai'}
                        </span>
                      </div>
                      <div className="w-full max-w-md h-2 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                        <div
                          className="h-full bg-emerald-600 transition-all"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(item.user_id)
                        setAdminTab('akses_siswa')
                      }}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold shrink-0"
                    >
                      Detail &amp; Kunci Bab →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: BUAT KELAS BARU */}
        {adminTab === 'buat_kelas' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm max-w-2xl mx-auto">
            <h2 className="font-bold text-slate-900 text-lg mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5 text-sky-600" />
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
        )}

        {/* TAB 3: KONTROL KUNCI, PROGRES & AKSES BAB PER SISWA */}
        {adminTab === 'akses_siswa' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-amber-600" />
                  Progres &amp; Kontrol Akses Bab per Siswa
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pantau capaian bab, nilai kuis/tugas siswa, serta atur gembok bab secara individual.
                </p>
              </div>
              <div className="w-full sm:w-72">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Pilih Siswa di Kelas Ini ({students.length}):
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-slate-50"
                >
                  {students.length === 0 && <option value="">Belum ada siswa bergabung</option>}
                  {students.map((st) => (
                    <option key={st.user_id} value={st.user_id}>
                      {st.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {students.length > 0 && !loadingAccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs font-semibold text-emerald-950">
                  Ringkasan Progres:{' '}
                  <span className="font-bold text-emerald-700">
                    {studentDoneCount} dari {lessons.length} Bab Tuntas ({studentProgressPct}%)
                  </span>
                </div>
                <div className="w-full sm:w-48 h-2 bg-emerald-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{ width: `${studentProgressPct}%` }}
                  />
                </div>
              </div>
            )}

            {students.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">
                Belum ada siswa yang bergabung ke kelas ini menggunakan kode undangan.
              </p>
            ) : loadingAccess ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
                Memuat progres &amp; pengaturan akses siswa...
              </div>
            ) : (
              <div className="space-y-3">
                {lessons.map((l) => {
                  const currentMode: AccessMode = studentAccessMap[l.id] || 'auto'
                  const isBusy = savingAccessLessonId === l.id
                  const isDone = studentCompletedSet.has(l.id)
                  const qScore = studentQuizScores[l.id]
                  const hasSubmittedTask = Object.prototype.hasOwnProperty.call(studentTaskScores, l.id)
                  const tScore = studentTaskScores[l.id]

                  return (
                    <div
                      key={l.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isDone
                          ? 'border-emerald-200 bg-emerald-50/30'
                          : 'border-slate-200 bg-slate-50/50'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="font-bold text-sm text-slate-900 truncate">
                          {l.order_index}. {l.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 font-semibold">
                            KKM: {l.min_score ?? 75}
                          </span>

                          {isDone ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Selesai
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                              <Clock className="w-3 h-3" /> Belum Selesai
                            </span>
                          )}

                          {qScore !== undefined && (
                            <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-bold">
                              Nilai Kuis: {qScore}
                            </span>
                          )}

                          {hasSubmittedTask && (
                            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">
                              {tScore !== null ? `Nilai Tugas: ${tScore}` : 'Tugas Terkirim'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSetStudentAccess(l.id, 'auto')}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                            currentMode === 'auto'
                              ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Otomatis (KKM)
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSetStudentAccess(l.id, 'locked')}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                            currentMode === 'locked'
                              ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                              : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                          }`}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Kunci Paksa
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSetStudentAccess(l.id, 'unlocked')}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                            currentMode === 'unlocked'
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                              : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                          }`}
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          Buka Paksa
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: FORM TAMBAH / EDIT MATERI + KKM */}
        {adminTab === 'form_materi' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            {courses.length === 0 ? (
              <p className="text-sm text-slate-500">
                Silakan buat kelas baru terlebih dahulu pada tab Buat Kelas.
              </p>
            ) : (
              <form
                onSubmit={handleSaveLesson}
                className={`space-y-4 p-5 rounded-xl border ${
                  editingLessonId ? 'bg-sky-50/70 border-sky-300' : 'bg-slate-50 border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-sm font-bold text-slate-800">
                    {editingLessonId ? `Mode Edit Bab ${orderIndex}` : `Tambah Bab Baru ke ${activeCourse?.title}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      resetLessonForm()
                      setAdminTab('bab')
                    }}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline"
                  >
                    Kembali ke Daftar Bab
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Urutan Bab</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={orderIndex}
                      onChange={(e) => setOrderIndex(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-semibold text-amber-800 mb-1">KKM Lulus</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      required
                      value={minScore}
                      onChange={(e) => setMinScore(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-amber-300 text-sm font-bold bg-white"
                    />
                  </div>
                  <div className="sm:col-span-4">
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
                    rows={3}
                    value={lessonContent}
                    onChange={(e) => setLessonContent(e.target.value)}
                    placeholder="Tulis instruksi belajar singkat..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingLesson}
                  className={`w-full py-3 rounded-xl text-white font-semibold text-sm transition ${
                    editingLessonId ? 'bg-sky-600 hover:bg-sky-700' : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {savingLesson
                    ? 'Menyimpan...'
                    : editingLessonId
                    ? 'Simpan Perubahan Bab'
                    : '+ Simpan & Tambahkan Bab ke Kelas'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 1: DAFTAR BAB, SERTIFIKAT, PANEL KUIS & PANEL LEMBAR TUGAS */}
        {adminTab === 'bab' && (
          <div className="space-y-6">
            {activeCourse && (
              <div
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isCertOn ? 'bg-emerald-50/80 border-emerald-200' : 'bg-amber-50/80 border-amber-200'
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
                  {togglingCert ? 'Menyimpan...' : isCertOn ? 'Matikan Sertifikat (OFF)' : 'Aktifkan Sertifikat (ON)'}
                </button>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Daftar Bab Tersimpan ({lessons.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    resetLessonForm()
                    setAdminTab('form_materi')
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Bab Baru
                </button>
              </div>

              {lessons.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Belum ada materi di kelas ini. Klik &quot;+ Tambah Bab&quot; di atas.
                </p>
              ) : (
                lessons.map((l) => (
                  <div
                    key={l.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                      quizLesson?.id === l.id || taskLesson?.id === l.id
                        ? 'border-indigo-400 bg-indigo-50/30'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm text-slate-900 truncate">
                          {l.order_index}. {l.title}
                        </p>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                          KKM: {l.min_score ?? 75}
                        </span>
                      </div>
                      {l.youtube_url && (
                        <p className="text-xs text-emerald-700 flex items-center gap-1 truncate">
                          {l.youtube_url.includes('youtube') || l.youtube_url.includes('youtu.be') ? (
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

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditLesson(l)}
                        className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 transition"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit Materi
                      </button>

                      <button
                        type="button"
                        onClick={() => loadQuestionsForLesson(l)}
                        className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg border transition ${
                          quizLesson?.id === l.id
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                        }`}
                      >
                        <HelpCircle className="w-3.5 h-3.5" /> Kuis
                      </button>

                      <button
                        type="button"
                        onClick={() => loadTaskForLesson(l)}
                        className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg border transition ${
                          taskLesson?.id === l.id
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200'
                        }`}
                      >
                        <ClipboardList className="w-3.5 h-3.5" /> Lembar Tugas
                      </button>

                      <button
                        type="button"
                        disabled={savingAccessLessonId === l.id}
                        onClick={() => handleBulkLessonAccess(l.id, 'locked')}
                        className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition"
                        title="Kunci bab ini untuk semua siswa"
                      >
                        <Lock className="w-3.5 h-3.5" /> Kunci Semua
                      </button>

                      <button
                        type="button"
                        disabled={savingAccessLessonId === l.id}
                        onClick={() => handleBulkLessonAccess(l.id, 'unlocked')}
                        className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition"
                        title="Buka bab ini untuk semua siswa"
                      >
                        <Unlock className="w-3.5 h-3.5" /> Buka Semua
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

            {/* PANEL KELOLA LEMBAR TUGAS SISWA & PENILAIAN */}
            {taskLesson && (
              <div className="p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase text-indigo-800">
                      Lembar Tugas Praktik &amp; Pengumpulan Karya
                    </span>
                    <h4 className="font-bold text-slate-900 text-base">
                      {taskLesson.order_index}. {taskLesson.title}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTaskLesson(null)}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form
                  onSubmit={handleSaveTask}
                  className="space-y-3 bg-white p-4 rounded-xl border border-indigo-200/80"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Judul Lembar Tugas
                    </label>
                    <input
                      type="text"
                      required
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="Contoh: Tugas Praktik Dialog Perkenalan Diri"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Instruksi Tugas untuk Siswa
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={taskInstructions}
                      onChange={(e) => setTaskInstructions(e.target.value)}
                      placeholder="Tuliskan perintah tugas secara jelas..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Link Lampiran Contoh / Template LKPD (Opsional)
                    </label>
                    <input
                      type="url"
                      value={taskAttachmentUrl}
                      onChange={(e) => setTaskAttachmentUrl(e.target.value)}
                      placeholder="https://docs.google.com/..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {hasExistingTask ? (
                      <button
                        type="button"
                        onClick={handleDeleteTask}
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Hapus Tugas Bab Ini
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      disabled={savingTask}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                    >
                      {savingTask ? 'Menyimpan...' : 'Simpan Lembar Tugas'}
                    </button>
                  </div>
                </form>

                <div className="space-y-2.5">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-indigo-900">
                    Kiriman Tugas Siswa ({submissions.length})
                  </h5>

                  {submissions.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-white p-4 rounded-xl border border-slate-200 text-center">
                      Belum ada siswa yang mengumpulkan tugas pada bab ini.
                    </p>
                  ) : (
                    submissions.map((sub) => {
                      const prof = Array.isArray(sub.profiles) ? sub.profiles[0] : sub.profiles
                      const studentName = prof?.full_name || 'Siswa'
                      const draft = gradeDrafts[sub.id] || { score: '', feedback: '' }
                      return (
                        <div
                          key={sub.id}
                          className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-slate-900 text-sm">{studentName}</p>
                            <span className="text-[11px] text-slate-400">
                              Dikirim:{' '}
                              {new Date(sub.submitted_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>

                          {sub.answer_text && (
                            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-700 whitespace-pre-line">
                              {sub.answer_text}
                            </div>
                          )}

                          {sub.submission_url && (
                            <a
                              href={sub.submission_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg border border-indigo-200"
                            >
                              Buka Link Tugas / Karya Siswa
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}

                          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              placeholder="Nilai (0-100)"
                              value={draft.score}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [sub.id]: { ...draft, score: e.target.value },
                                }))
                              }
                              className="w-full sm:w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                            />
                            <input
                              type="text"
                              placeholder="Catatan / umpan balik guru..."
                              value={draft.feedback}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [sub.id]: { ...draft, feedback: e.target.value },
                                }))
                              }
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300"
                            />
                            <button
                              type="button"
                              disabled={savingGradeId === sub.id}
                              onClick={() => handleSaveSubmissionGrade(sub.id)}
                              className="inline-flex items-center justify-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {savingGradeId === sub.id ? '...' : 'Simpan Nilai'}
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )}

            {/* PANEL KELOLA & EDIT SOAL KUIS BAB */}
            {quizLesson && (
              <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase text-amber-800">
                      Bank Soal Pemahaman (Syarat Lulus Bab — KKM {quizLesson.min_score ?? 75})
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

                <form
                  onSubmit={handleSaveSingleQuestion}
                  className={`space-y-2.5 p-4 rounded-xl border ${
                    editingQuestionId ? 'bg-sky-50 border-sky-300' : 'bg-white border-amber-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-700">
                      {editingQuestionId ? '✏️ Edit Soal Terpilih' : '+ Tambah Soal Satuan'}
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
                        editingQuestionId ? 'bg-sky-600 hover:bg-sky-700' : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      {editingQuestionId ? 'Simpan Perubahan Soal' : 'Simpan Soal'}
                    </button>
                  </div>
                </form>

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

                <div className="space-y-2">
                  {questions.map((q, i) => (
                    <div
                      key={q.id}
                      className={`p-3 rounded-xl border flex items-start justify-between gap-2 text-xs ${
                        editingQuestionId === q.id ? 'bg-sky-50 border-sky-400' : 'bg-white border-slate-200'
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
          </div>
        )}
      </main>
    </div>
  )
}
