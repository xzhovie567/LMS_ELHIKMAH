import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerSupabase } from '@/utils/supabase/server'

export async function POST(request: Request) {
  try {
    const { targetUserId, newPassword } = await request.json()

    if (!targetUserId || !newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { error: 'Kata sandi baru minimal harus 6 karakter.' },
        { status: 400 }
      )
    }

    // 1. Verifikasi bahwa pemanggil adalah Admin yang sah
    const serverSupabase = await createServerSupabase()
    const {
      data: { user },
    } = await serverSupabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Sesi login tidak valid.' }, { status: 401 })
    }

    const { data: callerProfile } = await serverSupabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    if ((callerProfile?.role || '').toLowerCase() !== 'admin') {
      return NextResponse.json({ error: 'Hanya Admin Utama yang diizinkan mereset sandi.' }, { status: 403 })
    }

    // 2. Gunakan Service Role Key untuk mengganti sandi & konfirmasi email sekaligus
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

    if (!serviceRoleKey || !supabaseUrl) {
      return NextResponse.json(
        { error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur di Environment Variables Vercel.' },
        { status: 500 }
      )
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { error: updateError } = await adminClient.auth.admin.updateUserById(targetUserId, {
      password: newPassword,
      email_confirm: true,
    })

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Terjadi kesalahan server.' }, { status: 500 })
  }
}
