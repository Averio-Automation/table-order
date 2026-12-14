'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabase-server'

const Input = z.object({
  slug: z.string().min(1).max(60),
  token: z.string().min(1).max(100),
  method: z.enum(['online', 'counter']),
  lines: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        qty: z.number().int().min(1).max(20),
        note: z.string().max(200),
      })
    )
    .min(1)
    .max(40),
})

export async function placeOrder(raw: unknown): Promise<{ error: string } | void> {
  const parsed = Input.safeParse(raw)
  if (!parsed.success) {
    return { error: 'Something is wrong with your order. Please try again.' }
  }
  const { slug, token, lines, method } = parsed.data
  const db = supabaseAdmin()

  const { data: restaurant } = await db
    .from('restaurants')
    .select('id, tax_percent')
    .eq('slug', slug)
    .single()
  if (!restaurant) return { error: 'Restaurant not found.' }

  const { data: table } = await db
    .from('tables')
    .select('id')
    .eq('restaurant_id', restaurant.id)
    .eq('qr_token', token)
    .single()
  if (!table) {
    return { error: 'This table link is not valid. Please scan the QR code again.' }
  }

  // Prices come from the database, never from the browser
  const ids = [...new Set(lines.map((l) => l.variantId))]
  const { data: variants } = await db
    .from('menu_item_variants')
    .select('id, label, price, menu_items!inner(name, restaurant_id, is_available)')
    .in('id', ids)
  const byId = new Map((variants ?? []).map((v) => [v.id, v]))

  let subtotal = 0
  const rows = []
  for (const l of lines) {
    const v = byId.get(l.variantId)
    const item = (v && (Array.isArray(v.menu_items) ? v.menu_items[0] : v.menu_items)) as
      | { name: string; restaurant_id: string; is_available: boolean }
      | undefined
    if (!v || !item || item.restaurant_id !== restaurant.id || !item.is_available) {
      return { error: 'An item in your cart is no longer available. Please check your cart.' }
    }
    subtotal += v.price * l.qty
    rows.push({
      name_snapshot: item.name,
      variant_snapshot: v.label,
      price_snapshot: v.price,
      quantity: l.qty,
      special_instructions: l.note.trim() || null,
    })
  }

  const tax = Math.round((subtotal * Number(restaurant.tax_percent)) / 100)

  const { data: order, error } = await db
    .from('orders')
    .insert({
      restaurant_id: restaurant.id,
      table_id: table.id,
      status: 'pending_payment',
      payment_method: method,
      subtotal,
      tax,
      total: subtotal + tax,
    })
    .select('id, public_id')
    .single()
  if (error || !order) return { error: 'Could not place your order. Please try again.' }

  const { error: itemsError } = await db
    .from('order_items')
    .insert(rows.map((r) => ({ ...r, order_id: order.id })))
  if (itemsError) {
    await db.from('orders').delete().eq('id', order.id)
    return { error: 'Could not place your order. Please try again.' }
  }

  // TEMP until Razorpay: online orders are marked paid right away.
  // Counter orders stay pending_payment until the cashier confirms.
  if (method === 'online') {
    await db
      .from('orders')
      .update({ status: 'paid', paid_at: new Date().toISOString() })
      .eq('id', order.id)
  }

  redirect(`/r/${slug}/t/${token}/order/${order.public_id}`)
}