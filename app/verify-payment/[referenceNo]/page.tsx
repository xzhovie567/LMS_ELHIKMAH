import Link from 'next/link'
import { createClient } from '@supabase/supabase-js'
import { CheckCircle2, XCircle, Receipt } from 'lucide-react'

export const dynamic = 'force-dynamic'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export default async function VerifyPaymentPage({
  params,
}: {
  params: Promise<{ referenceNo: string }>
}) {
  const { referenceNo } = await params
  const rawCode = decodeURIComponent(referenceNo || '').trim()
  const supabase = getSupabase()

  const { data: payment } = await supabase
    .from('payments')
    .select('*')
    .ilike('reference_no', rawCode)
    .maybeSingle()

  if (!payment) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold tracking-wider uppercase">
            <Receipt className="w-3.5 h-3.5" />
            LKP. EL HIKMAH EDUCATION CENTER
          </div>

          <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <XCircle className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-extrabold text-slate-900">Struk Tidak Ditemukan</h1>
            <p className="text-xs text-slate-500">
              Nomor referensi <strong className="text-slate-800">{rawCode}</strong> tidak terdaftar
              di sistem pembayaran kami.
            </p>
          </div>

          <Link
            href="/"
            className="inline-block text-xs font-bold text-emerald-700 hover:underline pt-1"
          >
            Kembali ke Portal LMS El Hikmah
          </Link>
        </div>
      </main>
    )
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', payment.user_id)
    .maybeSingle()

  const paidDate = payment.paid_at
    ? new Date(payment.paid_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '-'

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 text-center space-y-5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold tracking-wider uppercase">
          <Receipt className="w-3.5 h-3.5" />
          LKP. EL HIKMAH EDUCATION CENTER
        </div>

        <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-1">
          <h1 className="text-xl font-extrabold text-slate-900">
            Struk Pembayaran Terverifikasi
          </h1>
          <p className="text-xs text-slate-500">
            Dokumen transaksi ini sah dan tercatat resmi di sistem kami.
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-4 text-left space-y-2.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">No. Referensi</span>
            <span className="font-mono font-bold text-slate-900">{payment.reference_no}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Nama Siswa</span>
            <span className="font-bold text-slate-900">{profile?.full_name || 'Siswa El-Hikmah'}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Jenis</span>
            <span className="font-semibold text-slate-800">{payment.payment_type}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Periode</span>
            <span className="font-semibold text-slate-800">{payment.period_label}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Nominal</span>
            <span className="font-extrabold text-emerald-700">
              Rp {Number(payment.amount).toLocaleString('id-ID')},-
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Tanggal Bayar</span>
            <span className="font-semibold text-slate-800">{paidDate}</span>
          </div>
        </div>

        <Link
          href="/"
          className="inline-block text-xs font-bold text-emerald-700 hover:underline pt-1"
        >
          Kembali ke Portal LMS El Hikmah
        </Link>
      </div>
    </main>
  )
}
