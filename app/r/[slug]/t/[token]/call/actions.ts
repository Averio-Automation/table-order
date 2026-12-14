'use server'

import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabase-server'

const Input = z.object({
  slug: z.string().min(1).max(60),
  token: z.string().min(1).max(100),
  tag: z.enum(['Water', 'Cutlery', 'Bill', 'Something else']),
})

async function findTable(slug: string, token: string) {
  const db = supabaseAdmin()
  const { data: r } = await db.from('restaurants').select('id').eq('slug', slug).single()
  if (!r) return null
  const { data: t } = await db
    .from('tables')
    .select('id, table_number')
    .eq('restaurant_id', r.id)
    .eq('qr_token', token)
    .single()
  return t ? { db, restaurantId: r.id as string, tableId: t.id as string } : null
}

export async function callWaiter(raw: unknown): Promise<{ error?: string }> {
  const p = Input.safeParse(raw)
  if (!p.success) return { error: 'Please choose an option.' }
  const f = await findTable(p.data.slug, p.data.token)
  if (!f) return { error: 'This table link is not valid. Please scan the QR code again.' }

  const { data: open } = await f.db
    .from('waiter_calls')
    .select('id')
    .eq('table_id', f.tableId)
    .in('status', ['active', 'acknowledged'])
    .limit(1)
  if (open && open.length > 0) return {} // already called, nothing more to do

  const { error } = await f.db.from('waiter_calls').insert({
    restaurant_id: f.restaurantId,
    table_id: f.tableId,
    tag: p.data.tag,
  })
  if (error) return { error: 'Could not call the waiter. Please try again.' }
  return {}
}

export async function callStatus(
  slug: string,
  token: string
): Promise<{ status: 'none' | 'active' | 'acknowledged' | 'resolved'; tag?: string }> {
  const f = await findTable(slug, token)
  if (!f) return { status: 'none' }
  const { data } = await f.db
    .from('waiter_calls')
    .select('status, tag')
    .eq('table_id', f.tableId)
    .order('id', { ascending: false })
    .limit(1)
  const c = data?.[0]
  if (!c) return { status: 'none' }
  return { status: c.status as 'active' | 'acknowledged' | 'resolved', tag: c.tag }
}