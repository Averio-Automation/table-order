'use client'

import { useState } from 'react'

type Variant = { id: string; label: string; price: number }
type Item = { id: string; name: string; menu_item_variants: Variant[] }
type Line = { name: string; label: string; price: number; qty: number }

export default function MenuClient({
  restaurant,
  table,
  items,
}: {
  restaurant: string
  table: number
  items: Item[]
}) {
  const [cart, setCart] = useState<Record<string, Line>>({})

  const add = (item: Item, v: Variant) =>
    setCart((c) => ({
      ...c,
      [v.id]: {
        name: item.name,
        label: v.label,
        price: v.price,
        qty: (c[v.id]?.qty ?? 0) + 1,
      },
    }))

  const lines = Object.values(cart)
  const count = lines.reduce((a, l) => a + l.qty, 0)
  const total = lines.reduce((a, l) => a + l.qty * l.price, 0)

  return (
    <main className="mx-auto min-h-screen max-w-md p-5 pb-28">
      <p className="text-[#5E5688]">{restaurant}</p>

      <div className="my-3 mr-1.5 border-2 border-[#1C1147] bg-[#FFD43B] p-5 shadow-[6px_6px_0_#1C1147]">
        <h1 className="text-7xl font-black leading-[0.9]">
          Table
          <br />
          {table}
        </h1>
      </div>

      <h2 className="mb-3 mt-8 text-4xl font-black">Menu</h2>

      {items.map((item) => (
        <div
          key={item.id}
          className="mb-4 mr-1.5 border-2 border-[#1C1147] bg-white p-4 shadow-[5px_5px_0_#1C1147]"
        >
          <h3 className="text-2xl font-extrabold">{item.name}</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {[...item.menu_item_variants]
              .sort((a, b) => a.price - b.price)
              .map((v) => {
                const qty = cart[v.id]?.qty ?? 0
                return (
                  <button
                    key={v.id}
                    onClick={() => add(item, v)}
                    className={`flex min-w-28 flex-1 justify-between gap-2 border-2 border-[#1C1147] px-3 py-2.5 font-bold active:translate-y-0.5 ${
                      qty ? 'bg-[#6C4DFF] text-white' : 'bg-[#FFD43B]'
                    }`}
                  >
                    <span>
                      {v.label}
                      {qty ? ` ×${qty}` : ''}
                    </span>
                    <span>₹{v.price}</span>
                  </button>
                )
              })}
          </div>
        </div>
      ))}

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 mx-auto flex max-w-md justify-between border-t-2 border-[#1C1147] bg-[#6C4DFF] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-xl font-extrabold text-white">
          <span>View order · {count}</span>
          <span>₹{total}</span>
        </div>
      )}
    </main>
  )
}