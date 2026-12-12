'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Plus } from 'lucide-react'

export default function CreateCourseTab({
  userId,
  onCreated,
}: {
  userId: string | null
  onCreated: (newCourse: any) => void
}) {
  const supabase = createClient()
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('Bahasa Inggris')
  const [classGroup, setClassGroup] = useState('Level Beginner')
  const [inviteCode, setInviteCode] = useState('')
  const [description, setDescription] = useState('')
  const [creatingCourse, setCreatingCourse] = useState(false)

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
      setTitle('')
      setInviteCode('')
      setDescription('')
      onCreated(data)
    } else if (error) {
      alert('Gagal membuat kelas: ' + error.message)
    }
    setCreatingCourse(false)
  }

  return (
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
  )
}
