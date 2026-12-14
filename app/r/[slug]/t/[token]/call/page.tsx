import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { supabaseAdmin } from '@/lib/supabase-server'
import CallClient from './call-client'

type Params = Promise<{ slug: string; token: string }>

async function Inner({ params }: { params: Params }) {
  const { slug, token } = await params
  const db = supabaseAdmin()
  const { data: r } = await db.from('restaurants').select('id').eq('slug', slug).single()
  if (!r) notFound()
  const { data: t } = await db
    .from('tables')
    .select('table_number')
    .eq('restaurant_id', r.id)
    .eq('qr_token', token)
    .single()
  if (!t) notFound()
  return <CallClient slug={slug} token={token} table={t.table_number} />
}

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="p-6 font-bold">Loading...</p>}>
      <Inner params={params} />
    </Suspense>
  )
}