import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { supabaseAdmin } from '@/lib/supabase-server'
import MenuClient from './menu-client'

type Params = Promise<{ slug: string; token: string }>

async function Menu({ params }: { params: Params }) {
  const { slug, token } = await params
  const db = supabaseAdmin()

  const { data: restaurant, error: rErr } = await db
    .from('restaurants')
    .select('id, name')
    .eq('slug', slug)
    .single()
  if (!restaurant) {
    console.log('RESTAURANT LOOKUP FAILED:', { slug, rErr })
    notFound()
  }

  const { data: table, error: tErr } = await db
    .from('tables')
    .select('table_number')
    .eq('restaurant_id', restaurant.id)
    .eq('qr_token', token)
    .single()
  if (!table) {
    console.log('TABLE LOOKUP FAILED:', { token, tErr })
    notFound()
  }

  const { data: items } = await db
    .from('menu_items')
    .select('id, name, menu_item_variants(id, label, price)')
    .eq('restaurant_id', restaurant.id)
    .eq('is_available', true)
    .order('sort_order')

  return (
    <MenuClient
      restaurant={restaurant.name}
      table={table.table_number}
      items={items ?? []}
    />
  )
}

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="p-6 font-bold">Loading menu...</p>}>
      <Menu params={params} />
    </Suspense>
  )
}