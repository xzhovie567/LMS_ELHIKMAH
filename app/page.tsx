import Link from 'next/link'
import { BookOpen, Monitor, Smartphone, ShieldCheck, ArrowRight } from 'lucide-react'

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-emerald-50/70 via-white to-slate-50">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-sm">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900">LMS El Hikmah</span>
              <span className="hidden sm:inline-block ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                Portal Sekolah
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-slate-600 hover:text-slate-900 px-3 py-2"
            >
              Masuk
            </Link>
            <Link
              href="/login?mode=register"
              className="text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl shadow-sm transition"
            >
              Daftar Akun
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-semibold mb-6">
            <ShieldCheck className="w-4 h-4" />
            100% Bebas Iklan • Ringan • Siap Layar Kelas IFP & HP Siswa
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight mb-5">
            Ruang Belajar Digital Terpadu <span className="text-emerald-600">El Hikmah</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed mb-8">
            Akses materi pelajaran, video pembelajaran terkurasi, dan pantau perkembangan belajar siswa dalam satu portal sekolah yang cepat dan ramah perangkat.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-7 py-3.5 rounded-xl shadow-md transition text-base"
            >
              Masuk ke Ruang Belajar
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              href="/login?mode=register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-7 py-3.5 rounded-xl border border-slate-300 transition text-base"
            >
              Buat Akun Siswa / Guru
            </Link>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mt-16">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <Smartphone className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-2">Pasang di HP Tanpa Play Store</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Mendukung teknologi PWA. Siswa cukup buka lewat browser HP lalu pilih &ldquo;Tambahkan ke Layar Utama&rdquo; untuk akses instan layaknya aplikasi native.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <Monitor className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-2">Mode Layar Sentuh Kelas (IFP)</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Tombol navigasi besar dan pemutar video bersih bebas gangguan rekomendasi iklan untuk ditampilkan langsung di Smartboard / IFP kelas.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-2">Rekap Progres & Ekspor Excel</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Setiap guru mapel mengelola kelasnya masing-masing menggunakan kode undangan dan dapat mengunduh rekap kehadiran/progres ke Excel (.xlsx).
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} LMS El Hikmah • Sistem Pembelajaran Internal Sekolah
      </footer>
    </div>
  )
}
