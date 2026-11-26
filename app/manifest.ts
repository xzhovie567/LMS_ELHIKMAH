import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'LMS El Hikmah - Portal Belajar Sekolah',
    short_name: 'LMS El Hikmah',
    description: 'Platform pembelajaran digital sekolah bebas iklan dan responsif untuk HP & Smartboard kelas.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#059669',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  }
}
