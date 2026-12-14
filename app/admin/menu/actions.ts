'use server'

import { z } from 'zod'
import { getStaff } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase-server'

type Result = { error?: string }
const NO = 'You are not allowed to do that.'

const Variant = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1).max(30),
  price: z.number().int().min(1).max(100000),
})
const ItemInput = z.object({
  name: z.string().trim().min(1).max(80),
  is_veg: z.boolean(),
  variants: z.array(Variant).min(1).max(6),
})
const Id = z.string().uuid()

async function owner() {
  const s = await getStaff()
  return s && s.role === 'owner' ? s : null
}

export async function createItem(raw: unknown): Promise<Result> {
  const s = await owner()
  if (!s) return { error: NO }
  const p = ItemInput.safeParse(raw)
  if (!p.success) return { error: 'Check the name and make sure every portion has a name and a price.' }

  const db = supabaseAdmin()
  const { data: item, error } = await db
    .from('menu_items')
    .insert({ restaurant_id: s.restaurantId, name: p.data.name, is_veg: p.data.is_veg })
    .select('id')
    .single()
  if (error || !item) return { error: 'Could not add the item.' }

  const { error: vErr } = await db
    .from('menu_item_variants')
    .insert(p.data.variants.map((v) => ({ item_id: item.id, label: v.label, price: v.price })))
  if (vErr) {
    await db.from('menu_items').delete().eq('id', item.id)
    return { error: 'Could not add the item.' }
  }
  return {}
}

export async function updateItem(id: string, raw: unknown): Promise<Result> {
  const s = await owner()
  if (!s) return { error: NO }
  if (!Id.safeParse(id).success) return { error: 'Item not found.' }
  const p = ItemInput.safeParse(raw)
  if (!p.success) return { error: 'Check the name and make sure every portion has a name and a price.' }

  const db = supabaseAdmin()
  const { data: found } = await db
    .from('menu_items')
    .update({ name: p.data.name, is_veg: p.data.is_veg })
    .eq('id', id)
    .eq('restaurant_id', s.restaurantId)
    .select('id')
  if (!found || found.length === 0) return { error: 'Item not found.' }

  const { data: existing } = await db.from('menu_item_variants').select('id').eq('item_id', id)
  const existingIds = new Set((existing ?? []).map((e) => e.id as string))
  const keep = new Set(p.data.variants.map((v) => v.id).filter((x): x is string => !!x))
  const remove = [...existingIds].filter((x) => !keep.has(x))
  if (remove.length) await db.from('menu_item_variants').delete().in('id', remove)

  for (const v of p.data.variants) {
    if (v.id && existingIds.has(v.id)) {
      await db
        .from('menu_item_variants')
        .update({ label: v.label, price: v.price })
        .eq('id', v.id)
        .eq('item_id', id)
    } else {
      await db.from('menu_item_variants').insert({ item_id: id, label: v.label, price: v.price })
    }
  }
  return {}
}

export async function setAvailable(id: string, available: boolean): Promise<Result> {
  const s = await owner()
  if (!s) return { error: NO }
  if (!Id.safeParse(id).success) return { error: 'Item not found.' }
  const { data } = await supabaseAdmin()
    .from('menu_items')
    .update({ is_available: !!available })
    .eq('id', id)
    .eq('restaurant_id', s.restaurantId)
    .select('id')
  if (!data || data.length === 0) return { error: 'Item not found.' }
  return {}
}

export async function deleteItem(id: string): Promise<Result> {
  const s = await owner()
  if (!s) return { error: NO }
  if (!Id.safeParse(id).success) return { error: 'Item not found.' }
  const { error } = await supabaseAdmin()
    .from('menu_items')
    .delete()
    .eq('id', id)
    .eq('restaurant_id', s.restaurantId)
  if (error) return { error: 'Could not delete the item.' }
  return {}
}