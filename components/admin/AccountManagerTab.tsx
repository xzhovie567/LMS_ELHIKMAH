'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Loader2, Trash2, Pencil, Search, UserCog, Mail, KeyRound } from 'lucide-react'

interface UserProfileItem {
  id: string
  full_name: string | null
  email: string | null
  role: string | null
  created_at?: string
}

export default function AccountManagerTab({ currentUserId }: { currentUserId: string | null }) {
  const supabase = createClient()
  const [allUsers, setAllUsers] = useState<UserProfileItem[]>([])
  const [userSearch, setUserSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'instructor' | 'admin'>('all')
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState<string | null>(null)
  const [editingNameUserId, setEditingNameUserId] = useState<string | null>(null)
  const [editNameValue, setEditNameValue] = useState('')
  const [resettingUserId, setResettingUserId] = useState<string | null>(null)
  const [newPasswordValue, setNewPasswordValue] = useState('')

  const loadAllProfiles = useCallback(async () => {
    setLoadingUsers(true)
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, created_at')
      .order('full_name', { ascending: true })
    setAllUsers((data as UserProfileItem[]) || [])
    setLoadingUsers(false)
  }, [supabase])

  useEffect(() => {
    loadAllProfiles()
  }, [loadAllProfiles])

  const handleChangeUserRole = async (targetUserId: string, newRole: 'student' | 'instructor' | 'admin') => {
    if (targetUserId === currentUserId && newRole !== 'admin') {
      if (!confirm('Yakin menurunkan role akun Anda sendiri? Menu Admin akan tertutup.')) return
    }
    setUpdatingRoleUserId(targetUserId)
    const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', targetUserId)
    if (!error) {
      setAllUsers((prev) => prev.map((u) => (u.id === targetUserId ? { ...u, role: newRole } : u)))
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
    if (targetUser.id === currentUserId) {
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

  const filteredUsers = allUsers.filter((u) => {
    const keyword = userSearch.toLowerCase()
    const matchesSearch =
      (u.full_name || 'Pengguna Tanpa Nama').toLowerCase().includes(keyword) ||
      (u.email || '').toLowerCase().includes(keyword)
    const roleNorm = (u.role || 'student').toLowerCase()
    const matchesRole =
      roleFilter === 'all' ||
      (roleFilter === 'instructor' ? roleNorm === 'instructor' || roleNorm === 'teacher' : roleNorm === roleFilter)
    return matchesSearch && matchesRole
  })

  return (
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
                        {u.id === currentUserId && (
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
                      <KeyRound className="w-3.5 h-3.5" /> Reset Sandi
                    </button>
                    {u.id !== currentUserId && (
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
  )
}
