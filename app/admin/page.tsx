import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import QRCode from 'qrcode'
import { getStaff } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase-server'
import TablesClient from './tables-client'

async function Gate() {
  await connection()
  const staff = await getStaff()
  if (!staff || staff.role !== 'owner') redirect('/login')

  const db = supabaseAdmin()
  const { data: r } = await db
    .from('restaurants')
    .select('slug')
    .eq('id', staff.restaurantId)
    .single()
  if (!r) redirect('/login')

  const { data: tables } = await db
    .from('tables')
    .select('id, table_number, qr_token')
    .eq('restaurant_id', staff.restaurantId)
    .order('table_number')

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
  const list = await Promise.all(
    (tables ?? []).map(async (t) => {
      const url = `${base}/r/${r.slug}/t/${t.qr_token}`
      const svg = await QRCode.toString(url, {
        type: 'svg',
        margin: 1,
        errorCorrectionLevel: 'M',
      })
      return { id: t.id as string, number: t.table_number as number, url, svg }
    })
  )

  return <TablesClient restaurant={staff.restaurantName} tables={list} />
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-6 font-bold">Loading admin...</p>}>
      <Gate />
    </Suspense>
  )
}