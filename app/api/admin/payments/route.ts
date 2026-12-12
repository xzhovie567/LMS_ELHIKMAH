import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function GET() {
  try {
    const supabaseAdmin = getAdminClient()
    const [{ data: usersData, error: uErr }, { data: payData, error: pErr }] = await Promise.all([
      supabaseAdmin.from('profiles').select('id, full_name, email').order('full_name', { ascending: true }),
      supabaseAdmin.from('payments').select('*').order('created_at', { ascending: false }),
    ])

    if (uErr) return NextResponse.json({ error: uErr.message }, { status: 400 })
    if (pErr) return NextResponse.json({ error: pErr.message }, { status: 400 })

    return NextResponse.json({ students: usersData || [], payments: payData || [] })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Server error' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { action, payload, id } = body
    const supabaseAdmin = getAdminClient()

    if (action === 'create') {
      const { data, error } = await supabaseAdmin
        .from('payments')
        .insert(payload)
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ data })
    }

    if (action === 'delete') {
      const { error } = await supabaseAdmin.from('payments').delete().eq('id', id)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Aksi tidak dikenal' }, { status: 400 })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Server error' }, { status: 500 })
  }
}
