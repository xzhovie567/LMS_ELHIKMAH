'use client'
export const dynamic = 'force-dynamic';
import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { ArrowLeft, Printer, Award, ShieldCheck, Loader2 } from 'lucide-react'

interface CertificateData {
  id: string
  certificate_number: string
  student_name: string
  course_title: string
  average_score: number
  issued_at: string
}

export default function CertificatePage({
  params,
}: {
  params: Promise<{ courseId: string }>
}) {
  const { courseId } = use(params)
  const router = useRouter()
  const supabase = createClient()

  const [cert, setCert] = useState<CertificateData | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [originUrl, setOriginUrl] = useState('https://lms-elhikmah.vercel.app')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin)
    }

    async function prepareCertificate() {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const [{ data: profile }, { data: course }, { data: lessons }] = await Promise.all([
        supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
        supabase.from('courses').select('title, certificate_enabled').eq('id', courseId).single(),
        supabase.from('lessons').select('id').eq('course_id', courseId),
      ])

      const lessonIds = (lessons || []).map((l) => l.id)
      if (!course || lessonIds.length === 0) {
        setErrorMsg('Data program pelatihan tidak ditemukan.')
        setLoading(false)
        return
      }

      if (!course.certificate_enabled) {
        setErrorMsg('Sertifikat untuk program ini belum diaktifkan karena penyusunan materi masih berlangsung.')
        setLoading(false)
        return
      }

      const { data: progress } = await supabase
        .from('lesson_progress')
        .select('lesson_id')
        .eq('user_id', user.id)
        .in('lesson_id', lessonIds)
        .eq('is_completed', true)

      if ((progress?.length || 0) < lessonIds.length) {
        setErrorMsg('Anda belum menyelesaikan seluruh bab pada pelatihan ini.')
        setLoading(false)
        return
      }

      const { data: existing } = await supabase
        .from('certificates')
        .select('*')
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .maybeSingle()

      if (existing) {
        setCert(existing as CertificateData)
        setLoading(false)
        return
      }

      const { data: attempts } = await supabase
        .from('lesson_quiz_attempts')
        .select('score')
        .eq('user_id', user.id)
        .in('lesson_id', lessonIds)

      const avgScore =
        attempts && attempts.length > 0
          ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)
          : 100

      const year = new Date().getFullYear()
      const randomDigits = Math.floor(100000 + Math.random() * 900000)
      const certNumber = `ELH-${year}-${randomDigits}`
      const studentName = profile?.full_name || user.email?.split('@')[0] || 'Peserta Pelatihan'

      const { data: created, error } = await supabase
        .from('certificates')
        .insert({
          certificate_number: certNumber,
          user_id: user.id,
          course_id: courseId,
          student_name: studentName,
          course_title: course.title,
          average_score: avgScore,
        })
        .select()
        .single()

      if (error || !created) {
        setErrorMsg('Gagal menerbitkan sertifikat: ' + (error?.message || ''))
      } else {
        setCert(created as CertificateData)
      }
      setLoading(false)
    }

    prepareCertificate()
  }, [courseId, router, supabase])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Menyiapkan Sertifikat Resmi...
      </div>
    )
  }

  if (errorMsg || !cert) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-slate-700 font-semibold max-w-md">{errorMsg || 'Sertifikat belum tersedia.'}</p>
        <Link
          href={`/courses/${courseId}`}
          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
        >
          Kembali ke Materi Pelatihan
        </Link>
      </div>
    )
  }

  const verifyUrl = `${originUrl}/verify/${cert.certificate_number}`
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(verifyUrl)}`
  const formattedDate = new Date(cert.issued_at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="min-h-screen bg-slate-200 py-6 px-4 print:bg-white print:p-0">
      <div className="max-w-5xl mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-sm print:hidden">
        <Link
          href={`/courses/${courseId}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Kelas
        </Link>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 hidden sm:inline">
            Tips: Pilih <strong>Save as PDF</strong> &amp; orientasi <strong>Landscape</strong> saat mencetak
          </span>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow transition"
          >
            <Printer className="w-4 h-4" />
            Cetak / Simpan PDF
          </button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto bg-white shadow-xl border-[12px] border-double border-emerald-800 p-8 sm:p-12 relative overflow-hidden print:shadow-none print:max-w-none print:w-full">
        <div className="border-2 border-amber-500/70 p-6 sm:p-10 relative">
          <div className="text-center space-y-1.5 border-b border-slate-200 pb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 mb-1">
              <Award className="w-7 h-7" />
            </div>
            <p className="text-xs sm:text-sm font-bold tracking-[0.2em] uppercase text-emerald-800">
              LKP. El Hikmah Education Center
            </p>
            <h1 className="text-3xl sm:text-4xl font-serif font-bold tracking-wide text-slate-900 pt-1">
              SERTIFIKAT KELULUSAN
            </h1>
            <p className="text-xs sm:text-sm font-mono text-slate-500">
              Nomor: <span className="font-bold text-slate-800">{cert.certificate_number}</span>
            </p>
          </div>

          <div className="text-center py-8 space-y-4">
            <p className="text-sm sm:text-base text-slate-600">
              Diberikan dengan bangga kepada:
            </p>
            <h2 className="text-2xl sm:text-4xl font-serif font-bold text-emerald-950 underline decoration-amber-400 decoration-2 underline-offset-8 px-4">
              {cert.student_name}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto pt-2 leading-relaxed">
              Telah berhasil menyelesaikan seluruh rangkaian materi dan evaluasi uji pemahaman pada program pelatihan:
            </p>
            <p className="text-lg sm:text-2xl font-bold text-slate-900">
              “{cert.course_title}”
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold">
              <ShieldCheck className="w-4 h-4" />
              Dinyatakan LULUS dengan Nilai Akhir: {cert.average_score} / 100
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="text-center sm:text-left text-xs text-slate-500 max-w-xs space-y-1">
              <p className="font-semibold text-slate-700">Verifikasi Keaslian Digital:</p>
              <p>
                Pindai QR Code di samping atau kunjungi tautan resmi untuk memvalidasi keabsahan sertifikat ini:
              </p>
              <p className="font-mono text-[11px] text-emerald-700 break-all">{verifyUrl}</p>
            </div>

            <div className="text-center space-y-2">
              <p className="text-xs sm:text-sm text-slate-700">Diterbitkan pada {formattedDate}</p>
              <p className="text-xs font-semibold text-slate-600">
                Managing Director / Instructor,
              </p>
              <div className="flex justify-center py-1">
                <img
                  src={qrImageUrl}
                  alt="QR Code Tanda Tangan Digital"
                  className="w-24 h-24 border border-slate-200 p-1 rounded-lg bg-white"
                />
              </div>
              <div>
                <p className="font-bold text-sm sm:text-base text-slate-900 underline underline-offset-4">
                  Muhammad Shofiullah, A.Md, S.Th.I
                </p>
                <p className="text-xs text-slate-500">LKP. El Hikmah Education Center</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
