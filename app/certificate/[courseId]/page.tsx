'use client'
export const dynamic = 'force-dynamic';
import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { ArrowLeft, Printer, ShieldCheck, Loader2, CheckCircle2, Columns2, Rows3, Sparkles, FlaskConical } from 'lucide-react'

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

type ColumnLayoutMode = 'auto' | '1' | '2'

const SAMPLE_13_MODULES: LessonTranscriptItem[] = Array.from({ length: 13 }, (_, i) => ({
  id: `sample-${i + 1}`,
  title: [
    'Introduction & Interface Overview',
    'Document Setup & Page Formatting',
    'Typography, Styles & Paragraph Alignment',
    'Working with Tables & Structured Data',
    'Inserting Graphics, Shapes & SmartArt',
    'Headers, Footers & Page Numbering',
    'Section Breaks & Multi-Column Layouts',
    'Automated Table of Contents & References',
    'Citations, Footnotes & Bibliography',
    'Mail Merge & Automated Document Batching',
    'Document Review, Comments & Track Changes',
    'Document Security, Protection & Export',
    'Final Practical Project & Competency Evaluation',
  ][i],
  order_index: i + 1,
  score: i % 3 === 0 ? 100 : i % 3 === 1 ? 95 : 90,
}))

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
        <linearGradient id={`${patternId}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#B8860B" />
          <stop offset="30%" stopColor="#E6C25A" />
          <stop offset="50%" stopColor="#FFF0A8" />
          <stop offset="70%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#8B6508" />
        </linearGradient>

        <linearGradient id={`${patternId}-emerald`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0D4A2E" />
          <stop offset="50%" stopColor="#166534" />
          <stop offset="100%" stopColor="#0D4A2E" />
        </linearGradient>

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
      </defs>

      <rect x="0" y="0" width="1122" height="794" fill="#FFFFFF" />

      <rect
        x="12"
        y="12"
        width="1098"
        height="770"
        fill="none"
        stroke={`url(#${patternId}-gold)`}
        strokeWidth="3.5"
      />

      <rect
        x="25"
        y="25"
        width="1072"
        height="744"
        fill="none"
        stroke={`url(#${patternId}-emerald)`}
        strokeWidth="20"
      />
      <rect
        x="25"
        y="25"
        width="1072"
        height="744"
        fill="none"
        stroke={`url(#${patternId}-guilloche)`}
        strokeWidth="18"
      />

      <rect
        x="36"
        y="36"
        width="1050"
        height="722"
        fill="none"
        stroke={`url(#${patternId}-gold)`}
        strokeWidth="2.8"
      />
      <rect
        x="43"
        y="43"
        width="1036"
        height="708"
        fill="none"
        stroke="#0F5132"
        strokeWidth="1.2"
        strokeOpacity="0.7"
      />
      <rect
        x="48"
        y="48"
        width="1026"
        height="698"
        fill="none"
        stroke={`url(#${patternId}-gold)`}
        strokeWidth="1.4"
      />

      {[
        'translate(44, 44)',
        'translate(1078, 44) scale(-1, 1)',
        'translate(44, 750) scale(1, -1)',
        'translate(1078, 750) scale(-1, -1)',
      ].map((transform, i) => (
        <g key={i} transform={transform}>
          <path
            d="M0,0 L72,0 C56,9 46,19 39,33 C30,22 19,16 0,14 Z"
            fill="#0F5132"
            stroke={`url(#${patternId}-gold)`}
            strokeWidth="1.8"
          />
          <path
            d="M0,0 L0,72 C9,56 19,46 33,39 C22,30 16,19 14,0 Z"
            fill="#0F5132"
            stroke={`url(#${patternId}-gold)`}
            strokeWidth="1.8"
          />
          <path
            d="M6,6 C29,6 45,17 60,4 M6,6 C6,29 17,45 4,60 M10,10 C33,16 43,33 37,47 C26,41 16,32 10,10 Z"
            fill="none"
            stroke={`url(#${patternId}-gold)`}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="17" cy="17" r="4.8" fill={`url(#${patternId}-gold)`} />
          <circle cx="17" cy="17" r="2" fill="#0F5132" />
          <circle cx="36" cy="10" r="2.3" fill={`url(#${patternId}-gold)`} />
          <circle cx="10" cy="36" r="2.3" fill={`url(#${patternId}-gold)`} />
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
  const [isAdmin, setIsAdmin] = useState(false)
  const [columnMode, setColumnMode] = useState<ColumnLayoutMode>('auto')
  const [simulate13Units, setSimulate13Units] = useState(false)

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
        supabase.from('profiles').select('full_name, role').eq('id', user.id).maybeSingle(),
        supabase.from('courses').select('title, certificate_enabled').eq('id', courseId).single(),
        supabase
          .from('lessons')
          .select('id, title, order_index')
          .eq('course_id', courseId)
          .order('order_index', { ascending: true }),
      ])

      const userIsAdmin = profile?.role === 'admin'
      setIsAdmin(userIsAdmin)

      const lessonList = lessons || []
      const lessonIds = lessonList.map((l) => l.id)
      if (!course || lessonIds.length === 0) {
        setErrorMsg('Training program data not found.')
        setLoading(false)
        return
      }

      if (!course.certificate_enabled && !userIsAdmin) {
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

      const hasCompletedAll = (progress?.length || 0) >= lessonIds.length
      if (!hasCompletedAll && !userIsAdmin) {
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
      const studentName = profile?.full_name || user.email?.split('@')[0] || 'Participant'

      if (userIsAdmin && (!hasCompletedAll || !course.certificate_enabled)) {
        setCert({
          id: 'admin-preview',
          certificate_number: `ELH-${year}-PREVIEW`,
          student_name: studentName,
          course_title: course.title,
          average_score: avgScore,
          issued_at: new Date().toISOString(),
        })
        setLoading(false)
        return
      }

      const randomDigits = Math.floor(100000 + Math.random() * 900000)
      const certNumber = `ELH-${year}-${randomDigits}`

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

  const activeTranscript = isAdmin && simulate13Units ? SAMPLE_13_MODULES : transcript
  const verifyUrl = `${originUrl}/verify/${cert.certificate_number}`
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(verifyUrl)}`
  const formattedDate = new Date(cert.issued_at).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
  const formattedStudentName = formatTitleCase(cert.student_name)

  const effectiveMode: ColumnLayoutMode = isAdmin ? columnMode : 'auto'
  const useTwoColumns =
    activeTranscript.length > 1 &&
    (effectiveMode === '2' || (effectiveMode === 'auto' && activeTranscript.length > 12))

  const midPoint = Math.ceil(activeTranscript.length / 2)
  const leftColumnItems = activeTranscript.slice(0, midPoint)
  const rightColumnItems = activeTranscript.slice(midPoint)
  const isCompactSingleCol = !useTwoColumns && activeTranscript.length > 9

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

      {/* Top Action Bar */}
      <div className="max-w-[297mm] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-sm print:hidden">
        <Link
          href={`/courses/${courseId}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Course
        </Link>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
              Admin Preview
            </span>

            <button
              type="button"
              onClick={() => setSimulate13Units((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                simulate13Units
                  ? 'bg-amber-50 border-amber-400 text-amber-900 shadow-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              {simulate13Units ? 'Simulasi 13 Bab: ON' : 'Tes Simulasi 13 Bab'}
            </button>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setColumnMode('auto')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  columnMode === 'auto'
                    ? 'bg-white text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Auto ({activeTranscript.length > 12 ? '2 Kolom' : '1 Kolom'})
              </button>
              <button
                type="button"
                onClick={() => setColumnMode('1')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  columnMode === '1'
                    ? 'bg-white text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Rows3 className="w-3.5 h-3.5" />
                1 Kolom
              </button>
              <button
                type="button"
                onClick={() => setColumnMode('2')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  columnMode === '2'
                    ? 'bg-white text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                2 Kolom
              </button>
            </div>
          </div>
        )}

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow transition"
        >
          <Printer className="w-4 h-4" />
          Print / Save PDF (2 Pages)
        </button>
      </div>

      {/* Container for Both A4 Landscape Pages */}
      <div className="overflow-x-auto pb-6 space-y-8 print:overflow-visible print:pb-0 print:space-y-0">
        {/* ==================== PAGE 1: CERTIFICATE OF COMPLETION ==================== */}
        <div className="cert-page-sheet w-[297mm] h-[210mm] mx-auto bg-white shadow-2xl relative overflow-hidden box-border print:shadow-none print:m-0">
          <OrnateCertificateFrame patternId="cert-p1" />

          {/* Subtle Center Watermark Emblem */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-[1]">
            <img
              src="/logo.webp"
              alt=""
              className="w-[340px] h-[340px] object-contain opacity-[0.045]"
            />
          </div>

          <div className="relative z-10 w-full h-full px-28 py-14 flex flex-col justify-between">
            {/* Header with Logo */}
            <div className="text-center border-b border-amber-600/35 pb-2.5">
              <div className="flex justify-center mb-1">
                <img
                  src="/logo.webp"
                  alt="LKP El Hikmah Logo"
                  className="h-14 w-auto object-contain"
                />
              </div>
              <p className="text-xs font-bold tracking-[0.26em] uppercase text-emerald-900">
                LKP. El Hikmah Education Center
              </p>
              <h1 className="text-[32px] leading-tight font-serif font-bold tracking-[0.12em] text-emerald-950 mt-0.5 uppercase">
                CERTIFICATE OF COMPLETION
              </h1>
              <p className="text-xs font-mono text-slate-600 mt-0.5">
                Certificate No: <span className="font-bold text-slate-900">{cert.certificate_number}</span>
              </p>
            </div>

           {/* Recipient & Program Details — Grand & Balanced Typography */}
            <div className="text-center my-auto py-1 space-y-2.5">
              <p className="text-[15px] italic font-serif tracking-wide text-slate-700">
                This certificate is proudly presented to
              </p>

              {/* Participant Name with Double Classic Gold Rule */}
              <div className="inline-block px-10 pb-2 border-b-2 border-amber-500/80 relative">
                <h2
                  style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
                  className="text-[46px] leading-none font-bold tracking-wide text-emerald-950"
                >
                  {formattedStudentName}
                </h2>
                <div className="h-[1px] bg-amber-600/40 w-3/4 mx-auto mt-2" />
              </div>

              <p className="text-[15px] italic font-serif tracking-wide text-slate-700 max-w-2xl mx-auto pt-1 leading-relaxed">
                in recognition of successfully completing all instructional modules and competency assessments in the training program
              </p>

              {/* Prominent Course Title */}
              <div className="py-1">
                <div className="flex items-center justify-center gap-3 text-amber-600/80 text-xs mb-1">
                  <span className="h-[1px] w-16 bg-amber-500/50" />
                  <span>✦</span>
                  <span className="h-[1px] w-16 bg-amber-500/50" />
                </div>
                <p
                  style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
                  className="text-[32px] leading-snug font-bold uppercase tracking-[0.06em] text-emerald-950 px-4"
                >
                  “{cert.course_title}”
                </p>
              </div>

              <div className="pt-0.5">
                <span className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-bold tracking-wide shadow-2xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-800" />
                  Successfully Passed with Final Score: {cert.average_score} / 100 — {getGradeLabel(cert.average_score)}
                </span>
              </div>
            </div>

            {/* Footer: Left Verification QR | Right Managing Director Signature & Large Stamp */}
            <div className="pt-2 border-t border-amber-600/35 flex items-end justify-between gap-6">
              <div className="flex items-center gap-3 text-left max-w-sm">
                <img
                  src={qrImageUrl}
                  alt="Digital Verification QR Code"
                  className="w-20 h-20 border-2 border-amber-600/40 p-1 rounded-lg bg-white shrink-0"
                />
                <div className="text-[11px] text-slate-600 space-y-0.5">
                  <p className="font-bold text-emerald-950 text-xs">Digital Verification</p>
                  <p className="leading-snug">
                    Scan this QR code or visit the official link below to verify authenticity:
                  </p>
                  <p className="font-mono text-[10px] text-emerald-800 break-all">{verifyUrl}</p>
                </div>
              </div>

              <div className="text-center min-w-[290px]">
                <p className="text-xs text-slate-700">Issued on {formattedDate}</p>
                <p className="text-xs font-bold text-emerald-950 mt-0.5">
                  Managing Director
                </p>

                <div className="relative h-24 flex items-center justify-center -mb-3 mt-0.5">
                  <img
                    src="/ttd.png"
                    alt="Managing Director Signature"
                    className="h-28 w-auto object-contain relative z-10 translate-y-1 mix-blend-multiply"
                  />
                  <img
                    src="/stempel.png"
                    alt="Official Institution Stamp"
                    className="h-36 w-36 object-contain absolute left-1 -top-4 z-20 opacity-95 pointer-events-none mix-blend-multiply"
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
        <div className="cert-page-sheet w-[297mm] h-[210mm] mx-auto bg-white shadow-2xl relative overflow-hidden box-border print:shadow-none print:m-0">
          <OrnateCertificateFrame patternId="cert-p2" />

          <div className="relative z-10 w-full h-full px-28 py-16 flex flex-col justify-between">
            {/* Page 2 Header */}
            <div className="flex items-center justify-between border-b border-amber-600/30 pb-2.5">
              <div className="flex items-center gap-3">
                <img
                  src="/logo.webp"
                  alt="LKP El Hikmah Logo"
                  className="h-11 w-auto object-contain"
                />
                <div>
                  <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-emerald-900">
                    LKP. El Hikmah Education Center
                  </p>
                  <h2 className="text-lg font-serif font-bold text-emerald-950">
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

            {/* Curriculum & Assessment Section */}
            <div className="my-auto py-2 space-y-2">
              {useTwoColumns ? (
                <div className="grid grid-cols-2 gap-4 items-start">
                  <div className="border border-emerald-900/30 rounded-sm overflow-hidden">
                    <table className="w-full text-[11px] bg-white">
                      <thead>
                        <tr className="bg-emerald-900 text-white">
                          <th className="py-1.5 px-2 text-center font-bold uppercase w-9">No</th>
                          <th className="py-1.5 px-2.5 text-left font-bold uppercase">Course Module</th>
                          <th className="py-1.5 px-2 text-center font-bold uppercase w-16">Score</th>
                          <th className="py-1.5 px-2 text-center font-bold uppercase w-20">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {leftColumnItems.map((item, idx) => (
                          <tr key={item.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                            <td className="py-1 px-2 text-center font-semibold text-slate-700">{idx + 1}</td>
                            <td className="py-1 px-2.5 font-medium text-slate-900 leading-tight">{item.title}</td>
                            <td className="py-1 px-2 text-center font-bold text-slate-800">{item.score}</td>
                            <td className="py-1 px-2 text-center text-emerald-800 font-bold">PASSED</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {rightColumnItems.length > 0 && (
                    <div className="border border-emerald-900/30 rounded-sm overflow-hidden">
                      <table className="w-full text-[11px] bg-white">
                        <thead>
                          <tr className="bg-emerald-900 text-white">
                            <th className="py-1.5 px-2 text-center font-bold uppercase w-9">No</th>
                            <th className="py-1.5 px-2.5 text-left font-bold uppercase">Course Module</th>
                            <th className="py-1.5 px-2 text-center font-bold uppercase w-16">Score</th>
                            <th className="py-1.5 px-2 text-center font-bold uppercase w-20">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {rightColumnItems.map((item, idx) => (
                            <tr key={item.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                              <td className="py-1 px-2 text-center font-semibold text-slate-700">
                                {midPoint + idx + 1}
                              </td>
                              <td className="py-1 px-2.5 font-medium text-slate-900 leading-tight">{item.title}</td>
                              <td className="py-1 px-2 text-center font-bold text-slate-800">{item.score}</td>
                              <td className="py-1 px-2 text-center text-emerald-800 font-bold">PASSED</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <div className="border border-emerald-900/30 rounded-sm overflow-hidden">
                  <table className={`w-full bg-white ${isCompactSingleCol ? 'text-[11px]' : 'text-xs'}`}>
                    <thead>
                      <tr className="bg-emerald-900 text-white">
                        <th className={`${isCompactSingleCol ? 'py-1.5' : 'py-2'} px-3 text-center font-bold uppercase tracking-wider w-12`}>
                          No
                        </th>
                        <th className={`${isCompactSingleCol ? 'py-1.5' : 'py-2'} px-4 text-left font-bold uppercase tracking-wider`}>
                          Course Module / Learning Material
                        </th>
                        <th className={`${isCompactSingleCol ? 'py-1.5' : 'py-2'} px-3 text-center font-bold uppercase tracking-wider w-28`}>
                          Score
                        </th>
                        <th className={`${isCompactSingleCol ? 'py-1.5' : 'py-2'} px-3 text-center font-bold uppercase tracking-wider w-32`}>
                          Predicate
                        </th>
                        <th className={`${isCompactSingleCol ? 'py-1.5' : 'py-2'} px-3 text-center font-bold uppercase tracking-wider w-28`}>
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeTranscript.map((item, idx) => (
                        <tr
                          key={item.id}
                          className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}
                        >
                          <td className={`${isCompactSingleCol ? 'py-1' : 'py-1.5'} px-3 text-center font-semibold text-slate-700`}>
                            {idx + 1}
                          </td>
                          <td className={`${isCompactSingleCol ? 'py-1' : 'py-1.5'} px-4 font-medium text-slate-900`}>
                            {item.title}
                          </td>
                          <td className={`${isCompactSingleCol ? 'py-1' : 'py-1.5'} px-3 text-center font-bold text-slate-800`}>
                            {item.score} / 100
                          </td>
                          <td className={`${isCompactSingleCol ? 'py-1' : 'py-1.5'} px-3 text-center text-slate-700`}>
                            {getGradeLabel(item.score)}
                          </td>
                          <td className={`${isCompactSingleCol ? 'py-1' : 'py-1.5'} px-3 text-center`}>
                            <span className="inline-flex items-center gap-1 text-emerald-800 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              COMPLETED
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Cumulative Final Score Summary Bar */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-sm px-4 py-2 flex items-center justify-between text-xs font-bold text-emerald-950">
                <span className="uppercase tracking-wide">
                  Final Cumulative Score &amp; Overall Predicate ({activeTranscript.length} Modules Completed)
                </span>
                <div className="flex items-center gap-6">
                  <span className="text-emerald-900 text-sm">{cert.average_score} / 100</span>
                  <span className="text-emerald-900">{getGradeLabel(cert.average_score)}</span>
                  <span className="px-2.5 py-0.5 rounded bg-emerald-800 text-white text-[11px]">
                    PASSED
                  </span>
                </div>
              </div>
            </div>

            {/* Page 2 Footer */}
            <div className="pt-2 border-t border-amber-600/30 flex items-end justify-between gap-6">
              <div className="text-[11px] text-slate-600 max-w-md space-y-0.5">
                <p className="font-bold text-emerald-950">Grading Scale &amp; Authenticity Note:</p>
                <p className="leading-snug">
                  90–100: A (Excellent) • 80–89: B (Very Good) • 70–79: C (Good). Official attachment to Certificate No.{' '}
                  <span className="font-mono font-semibold text-slate-900">{cert.certificate_number}</span> • Verify at{' '}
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
                    className="h-32 w-32 object-contain absolute left-3 -top-4 z-20 opacity-95 pointer-events-none mix-blend-multiply"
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
