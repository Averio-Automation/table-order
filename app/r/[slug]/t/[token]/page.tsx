import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { supabaseAdmin } from '@/lib/supabase-server'
import MenuClient from './menu-client'

type Params = Promise<{ slug: string; token: string }>

async function Menu({ params }: { params: Params }) {
  const { slug, token } = await params
  const db = supabaseAdmin()

  const { data: restaurant } = await db
    .from('restaurants')
    .select('id, name, tax_percent')
    .eq('slug', slug)
    .single()
  if (!restaurant) notFound()

  const { data: table } = await db
    .from('tables')
    .select('table_number')
    .eq('restaurant_id', restaurant.id)
    .eq('qr_token', token)
    .single()
  if (!table) notFound()

  const { data: items } = await db
    .from('menu_items')
    .select('id, name, menu_item_variants(id, label, price)')
    .eq('restaurant_id', restaurant.id)
    .eq('is_available', true)
    .order('sort_order')
    .order('name')

  return (
    <MenuClient
      slug={slug}
      token={token}
      restaurant={restaurant.name}
      table={table.table_number}
      taxPercent={Number(restaurant.tax_percent)}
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