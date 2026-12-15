'use client'
export const dynamic = 'force-dynamic';
import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { ArrowLeft, Printer, ShieldCheck, Loader2, CheckCircle2 } from 'lucide-react'

interface CertificateData {
  id: string
  certificate_number: string
  student_name: string
  course_title: string
  average_score: number
  issued_at: string
}

interface LessonTranscriptItem {
  id: string
  title: string
  order_index: number
  score: number
}

function formatTitleCase(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (word.includes('.')) return word
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    })
    .join(' ')
}

function getGradeLabel(score: number): string {
  if (score >= 90) return 'A (Excellent)'
  if (score >= 80) return 'B (Very Good)'
  if (score >= 70) return 'C (Good)'
  return 'Pass'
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
  const [transcript, setTranscript] = useState<LessonTranscriptItem[]>([])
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
        supabase
          .from('lessons')
          .select('id, title, order_index')
          .eq('course_id', courseId)
          .order('order_index', { ascending: true }),
      ])

      const lessonList = lessons || []
      const lessonIds = lessonList.map((l) => l.id)
      if (!course || lessonIds.length === 0) {
        setErrorMsg('Training program data not found.')
        setLoading(false)
        return
      }

      if (!course.certificate_enabled) {
        setErrorMsg('The certificate for this program is not yet enabled as course materials are still being finalized.')
        setLoading(false)
        return
      }

      const [{ data: progress }, { data: attempts }] = await Promise.all([
        supabase
          .from('lesson_progress')
          .select('lesson_id')
          .eq('user_id', user.id)
          .in('lesson_id', lessonIds)
          .eq('is_completed', true),
        supabase
          .from('lesson_quiz_attempts')
          .select('lesson_id, score')
          .eq('user_id', user.id)
          .in('lesson_id', lessonIds),
      ])

      if ((progress?.length || 0) < lessonIds.length) {
        setErrorMsg('You have not completed all modules in this training program.')
        setLoading(false)
        return
      }

      // Build per-lesson best score transcript
      const bestScoreByLesson = new Map<string, number>()
      ;(attempts || []).forEach((a) => {
        const current = bestScoreByLesson.get(a.lesson_id) ?? 0
        if (a.score > current) {
          bestScoreByLesson.set(a.lesson_id, a.score)
        }
      })

      const transcriptItems: LessonTranscriptItem[] = lessonList.map((lesson, idx) => ({
        id: lesson.id,
        title: lesson.title,
        order_index: lesson.order_index ?? idx + 1,
        score: bestScoreByLesson.get(lesson.id) ?? 100,
      }))
      setTranscript(transcriptItems)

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

      const avgScore =
        transcriptItems.length > 0
          ? Math.round(transcriptItems.reduce((sum, item) => sum + item.score, 0) / transcriptItems.length)
          : 100

      const year = new Date().getFullYear()
      const randomDigits = Math.floor(100000 + Math.random() * 900000)
      const certNumber = `ELH-${year}-${randomDigits}`
      const studentName = profile?.full_name || user.email?.split('@')[0] || 'Participant'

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
        setErrorMsg('Failed to issue certificate: ' + (error?.message || ''))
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
        Preparing Official Certificate &amp; Transcript...
      </div>
    )
  }

  if (errorMsg || !cert) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-slate-700 font-semibold max-w-md">{errorMsg || 'Certificate is not available yet.'}</p>
        <Link
          href={`/courses/${courseId}`}
          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
        >
          Back to Course Materials
        </Link>
      </div>
    )
  }

  const verifyUrl = `${originUrl}/verify/${cert.certificate_number}`
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(verifyUrl)}`
  const formattedDate = new Date(cert.issued_at).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
  const formattedStudentName = formatTitleCase(cert.student_name)

  return (
    <div className="min-h-screen bg-slate-200 py-6 px-4 print:bg-white print:p-0 print:min-h-0">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }
          html,
          body {
            width: 297mm;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .cert-page-sheet {
            width: 297mm !important;
            height: 210mm !important;
            page-break-after: always;
            break-after: page;
            overflow: hidden !important;
          }
          .cert-page-sheet:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      {/* Top Action Bar (Hidden when printing/saving PDF) */}
      <div className="max-w-[297mm] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-sm print:hidden">
        <Link
          href={`/courses/${courseId}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Course
        </Link>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 hidden sm:inline">
            2 Pages (Certificate + Course Materials) • Select <strong>Save as PDF</strong> &amp; <strong>A4 Landscape</strong>
          </span>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow transition"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF (2 Pages)
          </button>
        </div>
      </div>

      {/* Container for Both A4 Landscape Pages */}
      <div className="overflow-x-auto pb-6 space-y-8 print:overflow-visible print:pb-0 print:space-y-0">
        {/* ==================== PAGE 1: CERTIFICATE OF COMPLETION ==================== */}
        <div className="cert-page-sheet w-[297mm] h-[210mm] mx-auto bg-gradient-to-br from-amber-50/40 via-white to-emerald-50/30 shadow-2xl border-[12px] border-double border-emerald-800 p-5 relative overflow-hidden box-border flex flex-col justify-between print:shadow-none print:m-0">
          {/* Decorative Corner Accents */}
          <div className="pointer-events-none absolute top-3 left-3 w-12 h-12 border-t-4 border-l-4 border-amber-500/80" />
          <div className="pointer-events-none absolute top-3 right-3 w-12 h-12 border-t-4 border-r-4 border-amber-500/80" />
          <div className="pointer-events-none absolute bottom-3 left-3 w-12 h-12 border-b-4 border-l-4 border-amber-500/80" />
          <div className="pointer-events-none absolute bottom-3 right-3 w-12 h-12 border-b-4 border-r-4 border-amber-500/80" />

          {/* Inner Gold Border */}
          <div className="w-full h-full border-2 border-amber-500/80 px-10 py-6 flex flex-col justify-between relative">
            {/* Header with Logo */}
            <div className="text-center border-b border-slate-200/90 pb-3">
              <div className="flex justify-center mb-1.5">
                <img
                  src="/logo.webp"
                  alt="LKP El Hikmah Logo"
                  className="h-14 w-auto object-contain"
                />
              </div>
              <p className="text-xs font-bold tracking-[0.22em] uppercase text-emerald-800">
                LKP. El Hikmah Education Center
              </p>
              <h1 className="text-3xl font-serif font-bold tracking-wider text-slate-900 mt-1">
                CERTIFICATE OF COMPLETION
              </h1>
              <p className="text-xs font-mono text-slate-500 mt-0.5">
                Certificate No: <span className="font-bold text-slate-800">{cert.certificate_number}</span>
              </p>
            </div>

            {/* Recipient & Program Details */}
            <div className="text-center my-auto py-2 space-y-2.5">
              <p className="text-sm italic text-slate-600">
                This is proudly presented to:
              </p>
              <h2 className="text-4xl font-serif font-bold text-emerald-950 underline decoration-amber-400 decoration-2 underline-offset-8 px-6">
                {formattedStudentName}
              </h2>
              <p className="text-sm text-slate-600 max-w-2xl mx-auto pt-1 leading-relaxed">
                For successfully completing all instructional modules and competency assessments in the training program:
              </p>
              <p className="text-2xl font-bold text-slate-900 tracking-tight">
                “{cert.course_title}”
              </p>
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  Successfully Passed with Final Score: {cert.average_score} / 100 — {getGradeLabel(cert.average_score)}
                </span>
              </div>
            </div>

            {/* Footer: Left Verification QR | Right Managing Director Signature & Stamp */}
            <div className="pt-3 border-t border-slate-200/90 flex items-end justify-between gap-6">
              {/* Left: Digital Verification */}
              <div className="flex items-center gap-3 text-left max-w-sm">
                <img
                  src={qrImageUrl}
                  alt="Digital Verification QR Code"
                  className="w-20 h-20 border border-slate-200 p-1 rounded-lg bg-white shrink-0"
                />
                <div className="text-[11px] text-slate-500 space-y-0.5">
                  <p className="font-bold text-slate-700 text-xs">Digital Verification</p>
                  <p className="leading-snug">
                    Scan this QR code or visit the official link below to verify authenticity:
                  </p>
                  <p className="font-mono text-[10px] text-emerald-700 break-all">{verifyUrl}</p>
                </div>
              </div>

              {/* Right: Signature & Official Stamp */}
              <div className="text-center min-w-[260px]">
                <p className="text-xs text-slate-700">Issued on {formattedDate}</p>
                <p className="text-xs font-semibold text-slate-700 mt-0.5">
                  Managing Director
                </p>

                {/* Signature + Overlapping Stamp */}
                <div className="relative h-20 flex items-center justify-center my-0.5">
                  <img
                    src="/ttd.png"
                    alt="Managing Director Signature"
                    className="h-16 w-auto object-contain relative z-10"
                  />
                  <img
                    src="/stempel.png"
                    alt="Official Institution Stamp"
                    className="h-20 w-20 object-contain absolute left-6 -top-1 z-20 opacity-90 pointer-events-none"
                  />
                </div>

                <div>
                  <p className="font-bold text-sm text-slate-900 underline underline-offset-4">
                    Muhammad Shofiullah, A.Md, S.Th.I
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    LKP. El Hikmah Education Center
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ==================== PAGE 2: COURSE MATERIALS & TRANSCRIPT ==================== */}
        <div className="cert-page-sheet w-[297mm] h-[210mm] mx-auto bg-white shadow-2xl border-[12px] border-double border-emerald-800 p-5 relative overflow-hidden box-border flex flex-col justify-between print:shadow-none print:m-0">
          {/* Decorative Corner Accents */}
          <div className="pointer-events-none absolute top-3 left-3 w-12 h-12 border-t-4 border-l-4 border-amber-500/80" />
          <div className="pointer-events-none absolute top-3 right-3 w-12 h-12 border-t-4 border-r-4 border-amber-500/80" />
          <div className="pointer-events-none absolute bottom-3 left-3 w-12 h-12 border-b-4 border-l-4 border-amber-500/80" />
          <div className="pointer-events-none absolute bottom-3 right-3 w-12 h-12 border-b-4 border-r-4 border-amber-500/80" />

          {/* Inner Gold Border */}
          <div className="w-full h-full border-2 border-amber-500/80 px-10 py-6 flex flex-col justify-between relative">
            {/* Page 2 Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src="/logo.webp"
                  alt="LKP El Hikmah Logo"
                  className="h-11 w-auto object-contain"
                />
                <div>
                  <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-emerald-800">
                    LKP. El Hikmah Education Center
                  </p>
                  <h2 className="text-xl font-serif font-bold text-slate-900">
                    COURSE MATERIALS &amp; COMPETENCY TRANSCRIPT
                  </h2>
                </div>
              </div>

              <div className="text-right text-xs space-y-0.5">
                <p className="font-mono text-slate-500">
                  Certificate No: <span className="font-bold text-slate-800">{cert.certificate_number}</span>
                </p>
                <p className="text-slate-600">
                  Participant: <span className="font-bold text-slate-900">{formattedStudentName}</span>
                </p>
                <p className="text-slate-600">
                  Program: <span className="font-semibold text-emerald-800">{cert.course_title}</span>
                </p>
              </div>
            </div>

            {/* Curriculum & Assessment Table */}
            <div className="my-auto py-3">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-900 text-white">
                    <th className="py-2.5 px-3 text-center font-bold uppercase tracking-wider w-14 border border-emerald-900">
                      No
                    </th>
                    <th className="py-2.5 px-4 text-left font-bold uppercase tracking-wider border border-emerald-900">
                      Course Module / Learning Material
                    </th>
                    <th className="py-2.5 px-4 text-center font-bold uppercase tracking-wider w-32 border border-emerald-900">
                      Assessment Score
                    </th>
                    <th className="py-2.5 px-4 text-center font-bold uppercase tracking-wider w-36 border border-emerald-900">
                      Predicate
                    </th>
                    <th className="py-2.5 px-4 text-center font-bold uppercase tracking-wider w-32 border border-emerald-900">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {transcript.map((item, idx) => (
                    <tr
                      key={item.id}
                      className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/80'}
                    >
                      <td className="py-2 px-3 text-center font-semibold text-slate-700 border border-slate-200">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-4 font-medium text-slate-900 border border-slate-200">
                        {item.title}
                      </td>
                      <td className="py-2 px-4 text-center font-bold text-slate-800 border border-slate-200">
                        {item.score} / 100
                      </td>
                      <td className="py-2 px-4 text-center text-slate-700 border border-slate-200">
                        {getGradeLabel(item.score)}
                      </td>
                      <td className="py-2 px-4 text-center border border-slate-200">
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          COMPLETED
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-emerald-50 font-bold text-slate-900">
                    <td colSpan={2} className="py-2.5 px-4 text-right uppercase tracking-wide border border-emerald-200">
                      Final Cumulative Score &amp; Overall Predicate
                    </td>
                    <td className="py-2.5 px-4 text-center text-emerald-900 text-sm border border-emerald-200">
                      {cert.average_score} / 100
                    </td>
                    <td className="py-2.5 px-4 text-center text-emerald-900 border border-emerald-200">
                      {getGradeLabel(cert.average_score)}
                    </td>
                    <td className="py-2.5 px-4 text-center text-emerald-800 border border-emerald-200">
                      PASSED
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Page 2 Footer */}
            <div className="pt-3 border-t border-slate-200 flex items-end justify-between gap-6">
              <div className="text-[11px] text-slate-500 max-w-md space-y-1">
                <p className="font-semibold text-slate-700">Grading Scale &amp; Authenticity Note:</p>
                <p>
                  90–100: A (Excellent) • 80–89: B (Very Good) • 70–79: C (Good). This transcript is an official attachment to Certificate No.{' '}
                  <span className="font-mono font-semibold text-slate-700">{cert.certificate_number}</span> and can be verified online at{' '}
                  <span className="font-mono text-emerald-700">{verifyUrl}</span>.
                </p>
              </div>

              <div className="text-center min-w-[260px]">
                <p className="text-xs text-slate-700">Issued on {formattedDate}</p>
                <p className="text-xs font-semibold text-slate-700 mt-0.5">
                  Managing Director
                </p>

                <div className="relative h-16 flex items-center justify-center my-0.5">
                  <img
                    src="/ttd.png"
                    alt="Managing Director Signature"
                    className="h-14 w-auto object-contain relative z-10"
                  />
                  <img
                    src="/stempel.png"
                    alt="Official Institution Stamp"
                    className="h-16 w-16 object-contain absolute left-8 -top-0.5 z-20 opacity-90 pointer-events-none"
                  />
                </div>

                <div>
                  <p className="font-bold text-xs text-slate-900 underline underline-offset-4">
                    Muhammad Shofiullah, A.Md, S.Th.I
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    LKP. El Hikmah Education Center
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
