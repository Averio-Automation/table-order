'use server'

import { getStaff } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase-server'

type Result = { error?: string }

async function guard() {
  const s = await getStaff()
  return s && (s.role === 'waiter' || s.role === 'owner') ? s : null
}

async function moveCall(id: number, from: string[], status: string): Promise<Result> {
  const s = await guard()
  if (!s) return { error: 'You are not allowed to do that.' }
  const { data } = await supabaseAdmin()
    .from('waiter_calls')
    .update({ status })
    .eq('id', id)
    .eq('restaurant_id', s.restaurantId)
    .in('status', from)
    .select('id')
  if (!data || data.length === 0) return { error: 'Someone already updated this call.' }
  return {}
}

export async function ackCall(id: number): Promise<Result> {
  return moveCall(id, ['active'], 'acknowledged')
}

export async function resolveCall(id: number): Promise<Result> {
  return moveCall(id, ['active', 'acknowledged'], 'resolved')
}

export async function serveOrder(id: number): Promise<Result> {
  const s = await guard()
  if (!s) return { error: 'You are not allowed to do that.' }
  const { data } = await supabaseAdmin()
    .from('orders')
    .update({ status: 'served' })
    .eq('id', id)
    .eq('restaurant_id', s.restaurantId)
    .eq('status', 'ready')
    .select('id')
  if (!data || data.length === 0) return { error: 'This order was already served.' }
  return {}
}