'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Trash2, X, Pencil, ExternalLink, CheckCircle2 } from 'lucide-react'

interface Lesson {
  id: string
  title: string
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

export function TaskPanel({ lesson, onClose }: { lesson: Lesson; onClose: () => void }) {
  const supabase = createClient()
  const [taskTitle, setTaskTitle] = useState('')
  const [taskInstructions, setTaskInstructions] = useState('')
  const [taskAttachmentUrl, setTaskAttachmentUrl] = useState('')
  const [hasExistingTask, setHasExistingTask] = useState(false)
  const [savingTask, setSavingTask] = useState(false)
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([])
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score: string; feedback: string }>>({})
  const [savingGradeId, setSavingGradeId] = useState<string | null>(null)

  const loadTask = useCallback(async () => {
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
      setHasExistingTask(false)
      setTaskTitle(`Tugas Praktik - ${lesson.title}`)
      setTaskInstructions('')
      setTaskAttachmentUrl('')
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
  }, [lesson.id, lesson.title, supabase])

  useEffect(() => {
    loadTask()
  }, [loadTask])

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskTitle.trim() || !taskInstructions.trim()) return
    setSavingTask(true)
    const { error } = await supabase.from('lesson_assignments').upsert(
      {
        lesson_id: lesson.id,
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
    if (!confirm('Hapus lembar tugas dari bab ini?')) return
    await supabase.from('lesson_assignments').delete().eq('lesson_id', lesson.id)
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
    if (!error) await loadTask()
    else alert('Gagal menyimpan nilai tugas: ' + error.message)
    setSavingGradeId(null)
  }

  return (
    <div className="p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold uppercase text-indigo-800">
            Lembar Tugas Praktik &amp; Pengumpulan Karya
          </span>
          <h4 className="font-bold text-slate-900 text-base">
            {lesson.order_index}. {lesson.title}
          </h4>
        </div>
        <button
          type="button"
          onClick={onClose}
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
          <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Lembar Tugas</label>
          <input
            type="text"
            required
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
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
            const draft = gradeDrafts[sub.id] || { score: '', feedback: '' }
            return (
              <div
                key={sub.id}
                className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-900 text-sm">{prof?.full_name || 'Siswa'}</p>
                  <span className="text-[11px] text-slate-400">
                    Dikirim: {new Date(sub.submitted_at).toLocaleDateString('id-ID')}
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
                    Buka Link Tugas / Karya Siswa <ExternalLink className="w-3.5 h-3.5" />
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
  )
}

export function QuizPanel({ lesson, onClose }: { lesson: Lesson; onClose: () => void }) {
  const supabase = createClient()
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

  const loadQuestions = useCallback(async () => {
    const { data } = await supabase
      .from('lesson_questions')
      .select('*')
      .eq('lesson_id', lesson.id)
      .order('order_index', { ascending: true })
    setQuestions((data as Question[]) || [])
  }, [lesson.id, supabase])

  useEffect(() => {
    loadQuestions()
  }, [loadQuestions])

  const resetForm = () => {
    setEditingQuestionId(null)
    setQText('')
    setOptA('')
    setOptB('')
    setOptC('')
    setOptD('')
    setCorrectOpt('A')
  }

  const handleSaveSingleQuestion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!qText.trim() || !optA.trim() || !optB.trim() || !optC.trim() || !optD.trim()) return
    setSavingQuestion(true)
    if (editingQuestionId) {
      await supabase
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
    } else {
      await supabase.from('lesson_questions').insert({
        lesson_id: lesson.id,
        question_text: qText.trim(),
        option_a: optA.trim(),
        option_b: optB.trim(),
        option_c: optC.trim(),
        option_d: optD.trim(),
        correct_option: correctOpt,
        order_index: questions.length + 1,
      })
    }
    resetForm()
    await loadQuestions()
    setSavingQuestion(false)
  }

  const handleBulkImportQuestions = async () => {
    if (!bulkText.trim()) return
    setSavingQuestion(true)
    const payloads = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const parts = line.split('|').map((p) => p.trim())
        if (parts.length < 6) return null
        const key = parts[5].toUpperCase()
        if (!['A', 'B', 'C', 'D'].includes(key)) return null
        return {
          lesson_id: lesson.id,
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

    if (payloads.length > 0) {
      await supabase.from('lesson_questions').insert(payloads)
      setBulkText('')
      await loadQuestions()
    } else {
      alert('Format belum sesuai: Pertanyaan | Opsi A | Opsi B | Opsi C | Opsi D | Kunci(A/B/C/D)')
    }
    setSavingQuestion(false)
  }

  return (
    <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold uppercase text-amber-800">
            Bank Soal Pemahaman (KKM {lesson.min_score ?? 75})
          </span>
          <h4 className="font-bold text-slate-900 text-base">
            {lesson.order_index}. {lesson.title} ({questions.length} Soal)
          </h4>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form
        onSubmit={handleSaveSingleQuestion}
        className="space-y-2.5 p-4 rounded-xl border bg-white border-amber-200/80"
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-slate-700">
            {editingQuestionId ? '✏️ Edit Soal Terpilih' : '+ Tambah Soal Satuan'}
          </p>
          {editingQuestionId && (
            <button type="button" onClick={resetForm} className="text-xs text-slate-600 underline">
              Batal Edit
            </button>
          )}
        </div>
        <input
          type="text"
          required
          value={qText}
          onChange={(e) => setQText(e.target.value)}
          placeholder="Tulis pertanyaan..."
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            required
            value={optA}
            onChange={(e) => setOptA(e.target.value)}
            placeholder="Opsi A"
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
          />
          <input
            type="text"
            required
            value={optB}
            onChange={(e) => setOptB(e.target.value)}
            placeholder="Opsi B"
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
          />
          <input
            type="text"
            required
            value={optC}
            onChange={(e) => setOptC(e.target.value)}
            placeholder="Opsi C"
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
          />
          <input
            type="text"
            required
            value={optD}
            onChange={(e) => setOptD(e.target.value)}
            placeholder="Opsi D"
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
          />
        </div>
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600">Kunci Jawaban:</span>
            <select
              value={correctOpt}
              onChange={(e) => setCorrectOpt(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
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
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            {editingQuestionId ? 'Simpan Perubahan Soal' : 'Simpan Soal'}
          </button>
        </div>
      </form>

      {!editingQuestionId && (
        <div className="space-y-2 bg-white p-4 rounded-xl border border-amber-200/80">
          <p className="text-xs font-bold text-slate-700">⚡ Impor Cepat Banyak Soal (1 Baris = 1 Soal)</p>
          <textarea
            rows={3}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder="Pertanyaan | Opsi A | Opsi B | Opsi C | Opsi D | B"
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
            className="p-3 rounded-xl border bg-white border-slate-200 flex items-start justify-between gap-2 text-xs"
          >
            <div>
              <p className="font-bold text-slate-800">
                {i + 1}. {q.question_text}
              </p>
              <p className="text-slate-500 mt-1">
                A. {q.option_a} | B. {q.option_b} | C. {q.option_c} | D. {q.option_d}{' '}
                <span className="font-bold text-emerald-700">(Kunci: {q.correct_option})</span>
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingQuestionId(q.id)
                  setQText(q.question_text)
                  setOptA(q.option_a)
                  setOptB(q.option_b)
                  setOptC(q.option_c)
                  setOptD(q.option_d)
                  setCorrectOpt(q.correct_option)
                }}
                className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await supabase.from('lesson_questions').delete().eq('id', q.id)
                  await loadQuestions()
                }}
                className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
