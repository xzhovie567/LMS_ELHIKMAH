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

function OrnateCertificateFrame({ patternId }: { patternId: string }) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 w-full h-full z-0"
      viewBox="0 0 1122 794"
      preserveAspectRatio="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Warm Ivory Parchment Radial Gradient */}
        <radialGradient id={`${patternId}-bg`} cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="70%" stopColor="#FAF6EA" />
          <stop offset="100%" stopColor="#F2EAD5" />
        </radialGradient>

        {/* Metallic Gold Gradient */}
        <linearGradient id={`${patternId}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#B8860B" />
          <stop offset="30%" stopColor="#E6C25A" />
          <stop offset="50%" stopColor="#FFF0A8" />
          <stop offset="70%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#8B6508" />
        </linearGradient>

        {/* Deep Emerald Green Gradient */}
        <linearGradient id={`${patternId}-emerald`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0D4A2E" />
          <stop offset="50%" stopColor="#166534" />
          <stop offset="100%" stopColor="#0D4A2E" />
        </linearGradient>

        {/* Classical Guilloche / Lattice Border Pattern */}
        <pattern id={`${patternId}-guilloche`} x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M0 12 Q6 0 12 12 T24 12 M0 12 Q6 24 12 12 T24 12"
            fill="none"
            stroke="#D4AF37"
            strokeWidth="0.9"
            strokeOpacity="0.65"
          />
          <circle cx="12" cy="12" r="2.2" fill="none" stroke="#FDE68A" strokeWidth="0.8" strokeOpacity="0.7" />
        </pattern>

        {/* Subtle Center Watermark Guilloche */}
        <pattern id={`${patternId}-watermark`} x="0" y="0" width="60" height="60" patternUnits="userSpaceOnUse">
          <circle cx="30" cy="30" r="26" fill="none" stroke="#C5A059" strokeWidth="0.45" strokeOpacity="0.18" />
          <circle cx="30" cy="30" r="18" fill="none" stroke="#166534" strokeWidth="0.35" strokeOpacity="0.12" />
        </pattern>
      </defs>

      {/* Parchment Base */}
      <rect x="0" y="0" width="1122" height="794" fill={`url(#${patternId}-bg)`} />
      <rect x="44" y="44" width="1034" height="706" fill={`url(#${patternId}-watermark)`} />

      {/* Outer Gold Trim */}
      <rect
        x="12"
        y="12"
        width="1098"
        height="770"
        fill="none"
        stroke={`url(#${patternId}-gold)`}
        strokeWidth="3.5"
      />

      {/* Wide Ornate Emerald Frame Band */}
      <rect
        x="26"
        y="26"
        width="1070"
        height="742"
        fill="none"
        stroke={`url(#${patternId}-emerald)`}
        strokeWidth="22"
      />
      {/* Guilloche Overlay inside Emerald Frame Band */}
      <rect
        x="26"
        y="26"
        width="1070"
        height="742"
        fill="none"
        stroke={`url(#${patternId}-guilloche)`}
        strokeWidth="20"
      />

      {/* Inner Double Gold Filigree Frames */}
      <rect
        x="38"
        y="38"
        width="1046"
        height="718"
        fill="none"
        stroke={`url(#${patternId}-gold)`}
        strokeWidth="3"
      />
      <rect
        x="45"
        y="45"
        width="1032"
        height="704"
        fill="none"
        stroke="#0F5132"
        strokeWidth="1.2"
        strokeOpacity="0.7"
      />
      <rect
        x="50"
        y="50"
        width="1022"
        height="694"
        fill="none"
        stroke={`url(#${patternId}-gold)`}
        strokeWidth="1.5"
      />

      {/* Elaborate Classical Scrollwork Corners */}
      {[
        'translate(46, 46)',
        'translate(1076, 46) scale(-1, 1)',
        'translate(46, 748) scale(1, -1)',
        'translate(1076, 748) scale(-1, -1)',
      ].map((transform, i) => (
        <g key={i} transform={transform}>
          {/* Corner Shield Background */}
          <path
            d="M0,0 L105,0 C82,12 68,26 58,46 C44,30 28,22 0,20 Z"
            fill="#0F5132"
            stroke={`url(#${patternId}-gold)`}
            strokeWidth="2"
          />
          <path
            d="M0,0 L0,105 C12,82 26,68 46,58 C30,44 22,28 20,0 Z"
            fill="#0F5132"
            stroke={`url(#${patternId}-gold)`}
            strokeWidth="2"
          />
          {/* Gold Flourish Curves */}
          <path
            d="M8,8 C42,8 65,24 88,6 M8,8 C8,42 24,65 6,88 M14,14 C48,22 62,48 54,68 C38,60 22,46 14,14 Z"
            fill="none"
            stroke={`url(#${patternId}-gold)`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="24" cy="24" r="6" fill={`url(#${patternId}-gold)`} />
          <circle cx="24" cy="24" r="2.5" fill="#0F5132" />
          <circle cx="52" cy="14" r="3" fill={`url(#${patternId}-gold)`} />
          <circle cx="14" cy="52" r="3" fill={`url(#${patternId}-gold)`} />
        </g>
      ))}
    </svg>
  )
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
        <div className="cert-page-sheet w-[297mm] h-[210mm] mx-auto shadow-2xl relative overflow-hidden box-border print:shadow-none print:m-0">
          <OrnateCertificateFrame patternId="cert-p1" />

          <div className="relative z-10 w-full h-full px-16 py-12 flex flex-col justify-between">
            {/* Header with Logo */}
            <div className="text-center border-b border-amber-600/30 pb-3">
              <div className="flex justify-center mb-1.5">
                <img
                  src="/logo.webp"
                  alt="LKP El Hikmah Logo"
                  className="h-16 w-auto object-contain drop-shadow-sm"
                />
              </div>
              <p className="text-xs font-bold tracking-[0.24em] uppercase text-emerald-900">
                LKP. El Hikmah Education Center
              </p>
              <h1 className="text-[32px] leading-tight font-serif font-bold tracking-wider text-emerald-950 mt-0.5">
                CERTIFICATE OF COMPLETION
              </h1>
              <p className="text-xs font-mono text-slate-600 mt-0.5">
                Certificate No: <span className="font-bold text-slate-900">{cert.certificate_number}</span>
              </p>
            </div>

            {/* Recipient & Program Details */}
            <div className="text-center my-auto py-1 space-y-2">
              <p className="text-sm italic font-serif text-slate-700">
                This is proudly presented to:
              </p>
              <h2 className="text-[42px] leading-tight font-serif font-bold text-emerald-950 underline decoration-amber-500 decoration-2 underline-offset-8 px-6">
                {formattedStudentName}
              </h2>
              <p className="text-sm text-slate-700 max-w-2xl mx-auto pt-1 leading-relaxed">
                For successfully completing all instructional modules and competency assessments in the training program:
              </p>
              <p className="text-2xl font-serif font-bold text-emerald-950 tracking-tight">
                “{cert.course_title}”
              </p>
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-emerald-900/10 border border-emerald-800/30 text-emerald-900 text-xs font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-800" />
                  Successfully Passed with Final Score: {cert.average_score} / 100 — {getGradeLabel(cert.average_score)}
                </span>
              </div>
            </div>

            {/* Footer: Left Verification QR | Right Managing Director Signature & Stamp */}
            <div className="pt-2 border-t border-amber-600/30 flex items-end justify-between gap-6">
              {/* Left: Digital Verification */}
              <div className="flex items-center gap-3 text-left max-w-sm pb-1">
                <img
                  src={qrImageUrl}
                  alt="Digital Verification QR Code"
                  className="w-20 h-20 border-2 border-amber-600/40 p-1 rounded-lg bg-white shrink-0 shadow-sm"
                />
                <div className="text-[11px] text-slate-600 space-y-0.5">
                  <p className="font-bold text-emerald-950 text-xs">Digital Verification</p>
                  <p className="leading-snug">
                    Scan this QR code or visit the official link below to verify authenticity:
                  </p>
                  <p className="font-mono text-[10px] text-emerald-800 break-all">{verifyUrl}</p>
                </div>
              </div>

              {/* Right: Large Signature & Overlapping Official Stamp Touching Name */}
              <div className="text-center min-w-[290px]">
                <p className="text-xs text-slate-700">Issued on {formattedDate}</p>
                <p className="text-xs font-bold text-emerald-950 mt-0.5">
                  Managing Director
                </p>

                {/* Signature + Overlapping Stamp Reaching Down to Name */}
                <div className="relative h-24 flex items-center justify-center -mb-3 mt-0.5">
                  <img
                    src="/ttd.png"
                    alt="Managing Director Signature"
                    className="h-28 w-auto object-contain relative z-10 translate-y-1 mix-blend-multiply"
                  />
                  <img
                    src="/stempel.png"
                    alt="Official Institution Stamp"
                    className="h-28 w-28 object-contain absolute left-5 -top-1 z-20 opacity-95 pointer-events-none mix-blend-multiply"
                  />
                </div>

                <div className="relative z-30">
                  <p className="font-bold text-sm text-slate-950 underline underline-offset-4">
                    Muhammad Shofiullah, A.Md, S.Th.I
                  </p>
                  <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                    LKP. El Hikmah Education Center
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ==================== PAGE 2: COURSE MATERIALS & TRANSCRIPT ==================== */}
        <div className="cert-page-sheet w-[297mm] h-[210mm] mx-auto shadow-2xl relative overflow-hidden box-border print:shadow-none print:m-0">
          <OrnateCertificateFrame patternId="cert-p2" />

          <div className="relative z-10 w-full h-full px-16 py-12 flex flex-col justify-between">
            {/* Page 2 Header */}
            <div className="flex items-center justify-between border-b border-amber-600/30 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src="/logo.webp"
                  alt="LKP El Hikmah Logo"
                  className="h-12 w-auto object-contain"
                />
                <div>
                  <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-emerald-900">
                    LKP. El Hikmah Education Center
                  </p>
                  <h2 className="text-xl font-serif font-bold text-emerald-950">
                    COURSE MATERIALS &amp; COMPETENCY TRANSCRIPT
                  </h2>
                </div>
              </div>

              <div className="text-right text-xs space-y-0.5">
                <p className="font-mono text-slate-600">
                  Certificate No: <span className="font-bold text-slate-900">{cert.certificate_number}</span>
                </p>
                <p className="text-slate-700">
                  Participant: <span className="font-bold text-emerald-950">{formattedStudentName}</span>
                </p>
                <p className="text-slate-700">
                  Program: <span className="font-semibold text-emerald-900">{cert.course_title}</span>
                </p>
              </div>
            </div>

            {/* Curriculum & Assessment Table */}
            <div className="my-auto py-2">
              <table className="w-full border-collapse text-xs bg-white/90 shadow-sm">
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
                      className={idx % 2 === 0 ? 'bg-white/95' : 'bg-amber-50/40'}
                    >
                      <td className="py-2 px-3 text-center font-semibold text-slate-700 border border-amber-700/25">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-4 font-medium text-slate-900 border border-amber-700/25">
                        {item.title}
                      </td>
                      <td className="py-2 px-4 text-center font-bold text-slate-800 border border-amber-700/25">
                        {item.score} / 100
                      </td>
                      <td className="py-2 px-4 text-center text-slate-700 border border-amber-700/25">
                        {getGradeLabel(item.score)}
                      </td>
                      <td className="py-2 px-4 text-center border border-amber-700/25">
                        <span className="inline-flex items-center gap-1 text-emerald-800 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          COMPLETED
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-emerald-900/10 font-bold text-emerald-950">
                    <td colSpan={2} className="py-2.5 px-4 text-right uppercase tracking-wide border border-amber-700/30">
                      Final Cumulative Score &amp; Overall Predicate
                    </td>
                    <td className="py-2.5 px-4 text-center text-emerald-900 text-sm border border-amber-700/30">
                      {cert.average_score} / 100
                    </td>
                    <td className="py-2.5 px-4 text-center text-emerald-900 border border-amber-700/30">
                      {getGradeLabel(cert.average_score)}
                    </td>
                    <td className="py-2.5 px-4 text-center text-emerald-900 border border-amber-700/30">
                      PASSED
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Page 2 Footer */}
            <div className="pt-2 border-t border-amber-600/30 flex items-end justify-between gap-6">
              <div className="text-[11px] text-slate-600 max-w-md space-y-1 pb-1">
                <p className="font-bold text-emerald-950">Grading Scale &amp; Authenticity Note:</p>
                <p>
                  90–100: A (Excellent) • 80–89: B (Very Good) • 70–79: C (Good). This transcript is an official attachment to Certificate No.{' '}
                  <span className="font-mono font-semibold text-slate-900">{cert.certificate_number}</span> and can be verified online at{' '}
                  <span className="font-mono text-emerald-800">{verifyUrl}</span>.
                </p>
              </div>

              <div className="text-center min-w-[290px]">
                <p className="text-xs text-slate-700">Issued on {formattedDate}</p>
                <p className="text-xs font-bold text-emerald-950 mt-0.5">
                  Managing Director
                </p>

                <div className="relative h-20 flex items-center justify-center -mb-3 mt-0.5">
                  <img
                    src="/ttd.png"
                    alt="Managing Director Signature"
                    className="h-24 w-auto object-contain relative z-10 translate-y-1 mix-blend-multiply"
                  />
                  <img
                    src="/stempel.png"
                    alt="Official Institution Stamp"
                    className="h-24 w-24 object-contain absolute left-7 -top-1 z-20 opacity-95 pointer-events-none mix-blend-multiply"
                  />
                </div>

                <div className="relative z-30">
                  <p className="font-bold text-xs text-slate-950 underline underline-offset-4">
                    Muhammad Shofiullah, A.Md, S.Th.I
                  </p>
                  <p className="text-[10px] font-medium text-slate-600 mt-0.5">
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
