import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'LMS El Hikmah | Portal Pembelajaran Sekolah',
  description: 'Portal LMS Sekolah terpadu untuk Siswa, Guru, dan Layar Kelas IFP.',
  manifest: '/manifest.webmanifest',
}

export const viewport: Viewport = {
  themeColor: '#059669',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="id">
      <body className="antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  )
}
