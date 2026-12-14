'use server'

import { getStaff } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase-server'
import { refundPayment } from '@/lib/razorpay'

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
  const s = await guard()
  if (!s) return { error: 'You are not allowed to do that.' }

  const db = supabaseAdmin()
  const { data: o } = await db
    .from('orders')
    .select('status, payment_method, razorpay_payment_id, total')
    .eq('id', id)
    .eq('restaurant_id', s.restaurantId)
    .maybeSingle()
  if (!o || o.status !== 'paid') return { error: 'This order was already updated.' }

  if (o.payment_method === 'online' && o.razorpay_payment_id) {
    const ok = await refundPayment(o.razorpay_payment_id, o.total)
    if (!ok) return { error: 'The refund failed, so the order was not rejected. Please try again.' }
  }
  return move(id, 'paid', { status: 'rejected' })
}