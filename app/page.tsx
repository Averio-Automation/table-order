import { Suspense } from 'react'
import { supabase } from '@/lib/supabase'

async function MenuList() {
  const { data, error } = await supabase
    .from('menu_items')
    .select('name, menu_item_variants(label, price)')

  if (error) {
    return (
      <div className="mt-4">
        <h2 className="text-2xl font-black text-red-600">Connection error</h2>
        <pre className="mt-2">{error.message}</pre>
      </div>
    )
  }

  if (!data || data.length === 0) {
    return <p className="mt-4">Connected, but no menu items found.</p>
  }

  return (
    <>
      {data.map((item) => (
        <div key={item.name} className="mt-4">
          <b className="text-xl">{item.name}</b>
          {item.menu_item_variants.map((v) => (
            <div key={v.label}>
              {v.label}: ₹{v.price}
            </div>
          ))}
        </div>
      ))}
    </>
  )
}

export default function Home() {
  return (
    <main className="p-6">
      <h1 className="text-4xl font-black">Menu</h1>
      <Suspense fallback={<p className="mt-4">Loading menu...</p>}>
        <MenuList />
      </Suspense>
    </main>
  )
}