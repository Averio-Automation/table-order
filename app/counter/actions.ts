'use server'

import { getStaff } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase-server'

type Result = { error?: string }

async function guard() {
  const s = await getStaff()
  return s && (s.role === 'counter' || s.role === 'owner') ? s : null
}

async function move(id: number, patch: Record<string, unknown>): Promise<Result> {
  const s = await guard()
  if (!s) return { error: 'You are not allowed to do that.' }
  const { data } = await supabaseAdmin()
    .from('orders')
    .update(patch)
    .eq('id', id)
    .eq('restaurant_id', s.restaurantId)
    .eq('status', 'pending_payment')
    .eq('payment_method', 'counter')
    .select('id')
  if (!data || data.length === 0) return { error: 'This order was already updated.' }
  return {}
}

export async function markPaid(id: number): Promise<Result> {
  return move(id, { status: 'paid', paid_at: new Date().toISOString() })
}

export async function cancelUnpaid(id: number): Promise<Result> {
  return move(id, { status: 'cancelled' })
}