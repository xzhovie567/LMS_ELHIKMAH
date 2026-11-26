# LMS El Hikmah - Portal Pembelajaran Sekolah

Portal Learning Management System (LMS) ringan, bebas iklan, kompatibel dengan layar sentuh kelas (IFP / Smartboard) dan dapat dipasang langsung sebagai aplikasi di HP siswa (PWA).

## Cara Deploy ke Vercel (Gratis)
1. Upload seluruh isi folder `LMS_ELHIKMAH` ini ke repositori GitHub Anda.
2. Buka [vercel.com](https://vercel.com), login dengan GitHub, dan pilih **Add New Project**.
3. Pilih repositori Anda, lalu pada bagian **Environment Variables**, masukkan:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://fkufqwqamirixobzrinb.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `sb_publishable_5NJZI5eOclFyZDkkjmF2zw_QKOGMUSU`
4. Klik **Deploy**.

## Mengubah Akun Menjadi Guru / Admin
Secara default, pengguna yang mendaftar baru akan memiliki peran `student`. Untuk menjadikan akun guru sebagai `instructor` atau `admin`:
1. Buka dashboard **Supabase** -> **Table Editor** -> pilih tabel `profiles`.
2. Cari nama guru tersebut, ubah kolom `role` dari `student` menjadi `instructor` (atau `admin`), lalu simpan.
