import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAdmin } from './supabase-server'

export async function getStaff() {
  const store = await cookies()
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => store.getAll(), setAll: () => {} } }
  )
  const {
    data: { user },
  } = await sb.auth.getUser()
  if (!user) return null

  const { data } = await supabaseAdmin()
    .from('staff')
    .select('restaurant_id, role, name, is_active, restaurants(name)')
    .eq('id', user.id)
    .maybeSingle()
  if (!data || !data.is_active) return null

  const r = Array.isArray(data.restaurants) ? data.restaurants[0] : data.restaurants
  return {
    restaurantId: data.restaurant_id as string,
    role: data.role as string,
    name: data.name as string,
    restaurantName: (r?.name as string) ?? '',
  }
}