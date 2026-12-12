'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/utils/supabase/client'
import { downloadReceiptJpg } from '@/utils/receiptJpg'
import { Wallet, Download, Trash2, Plus, Loader2, CheckCircle2, ExternalLink } from 'lucide-react'

interface StudentOption {
  id: string
  full_name: string | null
  email: string | null
}

interface PaymentRecord {
  id: string
  reference_no: string
  user_id: string
  payment_type: string
  period_label: string
  amount: number
  status: string
  paid_at: string
  profiles?: { full_name: string | null } | { full_name: string | null }[]
}

function generateReferenceNo(): string {
  const now = new Date()
  const yy = String(now.getFullYear()).slice(-2)
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `ELH-${yy}${mm}${dd}-${rand}`
}

export default function PaymentTab() {
  const supabase = createClient()
  const [students, setStudents] = useState<StudentOption[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [printingId, setPrintingId] = useState<string | null>(null)

  const [selectedUserId, setSelectedUserId] = useState('')
  const [paymentType, setPaymentType] = useState('PEMBAYARAN BULANAN')
  const [periodLabel, setPeriodLabel] = useState('Desember 2026')
  const [amount, setAmount] = useState(75000)
  const [paidDate, setPaidDate] = useState(() => new Date().toISOString().slice(0, 10))

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [{ data: usersData }, { data: payData }] = await Promise.all([
        supabase.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
        supabase.from('payments').select('*').order('created_at', { ascending: false }),
      ])

      const userList = (usersData as StudentOption[]) || []
      setStudents(userList)
      if (userList.length > 0 && !selectedUserId) {
        setSelectedUserId(userList[0].id)
      }

      const nameMap = new Map(userList.map((u) => [u.id, u.full_name]))
      const enriched = ((payData as PaymentRecord[]) || []).map((p) => ({
        ...p,
        profiles: { full_name: nameMap.get(p.user_id) || 'Siswa El-Hikmah' },
      }))
      setPayments(enriched)
    } finally {
      setLoading(false)
    }
  }, [selectedUserId, supabase])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUserId || !periodLabel.trim()) return
    setSaving(true)

    try {
      const refNo = generateReferenceNo()
      const res = await fetch('/api/admin/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          payload: {
            reference_no: refNo,
            user_id: selectedUserId,
            payment_type: paymentType.trim().toUpperCase() || 'PEMBAYARAN BULANAN',
            period_label: periodLabel.trim(),
            amount: Number(amount) || 0,
            status: 'verified',
            paid_at: new Date(paidDate).toISOString(),
          },
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        alert('Gagal menyimpan pembayaran: ' + (json.error || 'Server error'))
      } else {
        await loadData()
      }
    } catch (err: any) {
      alert('Gagal menghubungi server: ' + (err?.message || 'Unknown error'))
    } finally {
      setSaving(false)
    }
  }

  const handlePrintJpg = async (item: PaymentRecord) => {
    setPrintingId(item.id)
    try {
      const prof = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles
      await downloadReceiptJpg({
        reference_no: item.reference_no,
        student_name: prof?.full_name || 'Siswa El-Hikmah',
        payment_type: item.payment_type,
        period_label: item.period_label,
        paid_at: item.paid_at,
        amount: item.amount,
        status: item.status,
      })
    } finally {
      setPrintingId(null)
    }
  }

  const handleDeletePayment = async (id: string, refNo: string) => {
    if (!confirm(`Hapus transaksi ${refNo}?`)) return
    const res = await fetch('/api/admin/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id }),
    })
    if (res.ok) {
      setPayments((prev) => prev.filter((p) => p.id !== id))
    } else {
      const json = await res.json()
      alert('Gagal menghapus transaksi: ' + (json.error || 'Error'))
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
        Memuat data pembayaran &amp; struk...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div>
          <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Wallet className="w-5 h-5 text-emerald-600" />
            Catat Pembayaran &amp; Terbitkan Struk Resmi (.JPG)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Admin menginput pembayaran siswa; struk otomatis terverifikasi dan bisa langsung diunduh
            sebagai gambar JPG oleh Admin maupun Siswa.
          </p>
        </div>

        <form onSubmit={handleCreatePayment} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Nama Siswa</label>
            <select
              required
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-slate-50"
            >
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.full_name || st.email || 'Siswa Tanpa Nama'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis Pembayaran</label>
            <input
              type="text"
              required
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value)}
              placeholder="PEMBAYARAN BULANAN"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Periode / Bulan</label>
            <input
              type="text"
              required
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              placeholder="Contoh: Desember 2026"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nominal (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Bayar</label>
              <input
                type="date"
                required
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Menerbitkan Struk...' : 'Simpan & Terbitkan Struk Terverifikasi'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Riwayat Transaksi Terverifikasi ({payments.length})
        </h3>

        {payments.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">
            Belum ada data pembayaran yang dicatat.
          </p>
        ) : (
          <div className="space-y-2.5">
            {payments.map((item) => {
              const prof = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-sm text-slate-900 truncate">
                        {prof?.full_name || 'Siswa'}
                      </p>
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200/80 text-slate-700">
                        {item.reference_no}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-3 h-3" /> Terverifikasi
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {item.payment_type} • <strong>{item.period_label}</strong> •{' '}
                      <span className="font-bold text-amber-800">
                        Rp {Number(item.amount).toLocaleString('id-ID')},-
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`/verify/${encodeURIComponent(item.reference_no)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Cek QR
                    </a>
                    <button
                      type="button"
                      disabled={printingId === item.id}
                      onClick={() => handlePrintJpg(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {printingId === item.id ? 'Memproses...' : 'Cetak JPG'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePayment(item.id, item.reference_no)}
                      className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
