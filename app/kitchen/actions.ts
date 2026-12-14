'use server'

import { getStaff } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase-server'

type Result = { error?: string }

async function guard() {
  const s = await getStaff()
  return s && (s.role === 'kitchen' || s.role === 'owner') ? s : null
}

async function move(
  id: number,
  from: string,
  patch: Record<string, unknown>
): Promise<Result> {
  const s = await guard()
  if (!s) return { error: 'You are not allowed to do that.' }
  const { data } = await supabaseAdmin()
    .from('orders')
    .update(patch)
    .eq('id', id)
    .eq('restaurant_id', s.restaurantId)
    .eq('status', from)
    .select('id')
  if (!data || data.length === 0) return { error: 'This order was already updated.' }
  return {}
}

export async function acceptOrder(id: number, minutes: number): Promise<Result> {
  if (![10, 15, 20, 30].includes(minutes)) return { error: 'Invalid time.' }
  return move(id, 'paid', { status: 'accepted', eta_minutes: minutes })
}

export async function readyOrder(id: number): Promise<Result> {
  return move(id, 'accepted', { status: 'ready' })
}

export async function rejectOrder(id: number): Promise<Result> {
  // Refunds are added together with Razorpay
  return move(id, 'paid', { status: 'rejected' })
}