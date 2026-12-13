export interface ReceiptData {
  reference_no: string
  student_name: string
  payment_type: string
  period_label: string
  paid_at: string
  amount: number
  status: string
}

export async function downloadReceiptJpg(data: ReceiptData) {
  const width = 900
  const height = 1180
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Latar belakang putih bersih
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)

  // Bingkai kartu luar
  ctx.strokeStyle = '#cbd5e1'
  ctx.lineWidth = 4
  ctx.strokeRect(36, 36, width - 72, height - 72)

  // Header Hijau Emerald
  ctx.fillStyle = '#065f46'
  ctx.fillRect(36, 36, width - 72, 190)

  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 38px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('EL-HIKMAH COURSE', width / 2, 112)

  ctx.fillStyle = '#a7f3d0'
  ctx.font = '600 21px sans-serif'
  ctx.fillText('BUKTI PEMBAYARAN RESMI & TERVERIFIKASI', width / 2, 155)

  ctx.fillStyle = '#ecfdf5'
  ctx.font = '18px monospace'
  ctx.fillText(`NO. REFERENSI: ${data.reference_no}`, width / 2, 195)

  // Badge LUNAS / TERVERIFIKASI
  ctx.fillStyle = '#d1fae5'
  ctx.fillRect(width / 2 - 190, 255, 380, 56)
  ctx.fillStyle = '#065f46'
  ctx.font = 'bold 24px sans-serif'
  ctx.fillText('✓ LUNAS / TERVERIFIKASI', width / 2, 291)

  // Garis pemisah
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(80, 345)
  ctx.lineTo(width - 80, 345)
  ctx.stroke()

  // Detail Transaksi
  const formattedDate = new Date(data.paid_at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const formattedAmount = `Rp ${Number(data.amount).toLocaleString('id-ID')},-`

  const rows = [
    ['Nama Siswa', data.student_name],
    ['Jenis Pembayaran', data.payment_type],
    ['Periode / Bulan', data.period_label],
    ['Tanggal Bayar', formattedDate],
    ['Metode Validasi', 'Sistem Digital LMS El-Hikmah'],
  ]

  let y = 405
  ctx.textAlign = 'left'
  for (const [label, val] of rows) {
    ctx.fillStyle = '#64748b'
    ctx.font = '22px sans-serif'
    ctx.fillText(label, 85, y)

    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 23px sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(val, width - 85, y)
    ctx.textAlign = 'left'
    y += 58
  }

  // Kotak Total Nominal
  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(80, 710, width - 160, 105)
  ctx.strokeStyle = '#cbd5e1'
  ctx.strokeRect(80, 710, width - 160, 105)

  ctx.fillStyle = '#475569'
  ctx.font = 'bold 22px sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('TOTAL PEMBAYARAN', 110, 770)

  ctx.fillStyle = '#065f46'
  ctx.font = 'bold 36px sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText(formattedAmount, width - 110, 774)

  // Muat QR Code verifikasi
  const verifyUrl = `${window.location.origin}/verify-payment/${encodeURIComponent(data.reference_no)}`
  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(verifyUrl)}`

  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject()
      img.src = qrApiUrl
    })
    ctx.drawImage(img, width / 2 - 90, 845, 180, 180)
  } catch {
    ctx.strokeStyle = '#94a3b8'
    ctx.strokeRect(width / 2 - 90, 845, 180, 180)
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = '#475569'
  ctx.font = '18px sans-serif'
  ctx.fillText('Pindai QR Code untuk mengecek keaslian struk secara online', width / 2, 1055)
  ctx.fillStyle = '#94a3b8'
  ctx.font = '16px monospace'
  ctx.fillText(verifyUrl, width / 2, 1085)

  // Unduh sebagai JPG
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95)
  const link = document.createElement('a')
  link.download = `Struk_${data.reference_no}_${data.student_name.replace(/[^a-zA-Z0-9]/g, '_')}.jpg`
  link.href = dataUrl
  link.click()
}
