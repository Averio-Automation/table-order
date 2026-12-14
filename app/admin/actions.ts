'use server'

import { randomBytes } from 'crypto'
import { getStaff } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase-server'

type Result = { error?: string }

async function owner() {
  const s = await getStaff()
  return s && s.role === 'owner' ? s : null
}

export async function addTables(count: number): Promise<Result> {
  const s = await owner()
  if (!s) return { error: 'You are not allowed to do that.' }
  const n = Math.floor(Number(count))
  if (!(n >= 1 && n <= 50)) return { error: 'Choose between 1 and 50 tables.' }

  const db = supabaseAdmin()
  const { data: last } = await db
    .from('tables')
    .select('table_number')
    .eq('restaurant_id', s.restaurantId)
    .order('table_number', { ascending: false })
    .limit(1)
  const start = (last?.[0]?.table_number ?? 0) + 1

  const rows = Array.from({ length: n }, (_, i) => ({
    restaurant_id: s.restaurantId,
    table_number: start + i,
    qr_token: randomBytes(12).toString('hex'),
  }))
  const { error } = await db.from('tables').insert(rows)
  if (error) return { error: 'Could not add tables. Please try again.' }
  return {}
}

export async function regenerateToken(tableId: string): Promise<Result> {
  const s = await owner()
  if (!s) return { error: 'You are not allowed to do that.' }
  const { data } = await supabaseAdmin()
    .from('tables')
    .update({ qr_token: randomBytes(12).toString('hex') })
    .eq('id', tableId)
    .eq('restaurant_id', s.restaurantId)
    .select('id')
  if (!data || data.length === 0) return { error: 'Table not found.' }
  return {}
}