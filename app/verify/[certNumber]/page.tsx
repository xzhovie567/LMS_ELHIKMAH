'use client'
export const dynamic = 'force-dynamic';
import { useEffect, useState, use } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { ShieldCheck, XCircle, Loader2, Award } from 'lucide-react'

interface VerifiedCert {
  certificate_number: string
  student_name: string
  course_title: string
  average_score: number
  issued_at: string
}

export default function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ certNumber: string }>
}) {
  const { certNumber } = use(params)
  const supabase = createClient()
  const [data, setData] = useState<VerifiedCert | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function checkCert() {
      const { data: found } = await supabase
        .from('certificates')
        .select('certificate_number, student_name, course_title, average_score, issued_at')
        .eq('certificate_number', decodeURIComponent(certNumber))
        .maybeSingle()

      setData((found as VerifiedCert) || null)
      setLoading(false)
    }
    checkCert()
  }, [certNumber, supabase])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Memverifikasi Keaslian Sertifikat...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-8 text-center space-y-5">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-3.5 py-1.5 rounded-full">
          <Award className="w-4 h-4" />
          LKP. El Hikmah Education Center
        </div>

        {data ? (
          <>
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-9 h-9" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Sertifikat Sah &amp; Terverifikasi</h1>
              <p className="text-xs text-slate-500 mt-1">
                Tercatat resmi pada database kelulusan LKP. El Hikmah Education Center
              </p>
            </div>

            <div className="bg-slate-50 rounded-2xl p-5 text-left space-y-3 text-sm border border-slate-200/80">
              <div>
                <span className="text-xs text-slate-500 block">Nomor Sertifikat</span>
                <span className="font-mono font-bold text-slate-900">{data.certificate_number}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Nama Peserta</span>
                <span className="font-bold text-slate-900 text-base">{data.student_name}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Program Pelatihan</span>
                <span className="font-semibold text-emerald-800">{data.course_title}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <span className="text-xs text-slate-500 block">Nilai Akhir</span>
                  <span className="font-bold text-slate-900">{data.average_score} / 100</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Tanggal Terbit</span>
                  <span className="font-semibold text-slate-900">
                    {new Date(data.issued_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <span className="text-xs text-slate-500 block">Ditandatangani Secara Digital Oleh</span>
                <span className="font-bold text-slate-800">Muhammad Shofiullah, A.Md, S.Th.I</span>
                <span className="text-xs text-slate-500 block">Managing Director / Instructor</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <XCircle className="w-9 h-9" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Sertifikat Tidak Ditemukan</h1>
            <p className="text-sm text-slate-600">
              Nomor sertifikat <strong>{decodeURIComponent(certNumber)}</strong> tidak terdaftar di sistem kami.
            </p>
          </>
        )}

        <div className="pt-2">
          <Link href="/" className="text-xs font-semibold text-emerald-700 hover:underline">
            Kembali ke Portal LMS El Hikmah
          </Link>
        </div>
      </div>
    </div>
  )
}
