import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { getStaff } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase-server'
import MenuEditor from './menu-editor'

async function Gate() {
  await connection()
  const staff = await getStaff()
  if (!staff || staff.role !== 'owner') redirect('/login')

  const { data } = await supabaseAdmin()
    .from('menu_items')
    .select('id, name, is_veg, is_available, menu_item_variants(id, label, price)')
    .eq('restaurant_id', staff.restaurantId)
    .order('name')

  return <MenuEditor restaurant={staff.restaurantName} items={data ?? []} />
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-6 font-bold">Loading menu...</p>}>
      <Gate />
    </Suspense>
  )
}