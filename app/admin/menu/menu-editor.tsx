'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createItem, updateItem, setAvailable, deleteItem } from './actions'

type Variant = { id: string; label: string; price: number }
type Item = {
  id: string
  name: string
  is_veg: boolean
  is_available: boolean
  menu_item_variants: Variant[]
}
type Row = { id?: string; label: string; price: string }

const input = 'w-full border-2 border-[#1C1147] bg-white p-2.5'

function Card({ item }: { item: Item | null }) {
  const router = useRouter()
  const [name, setName] = useState(item?.name ?? '')
  const [veg, setVeg] = useState(item?.is_veg ?? true)
  const [rows, setRows] = useState<Row[]>(
    item
      ? [...item.menu_item_variants]
          .sort((a, b) => a.price - b.price)
          .map((v) => ({ id: v.id, label: v.label, price: String(v.price) }))
      : [{ label: 'Full', price: '' }]
  )
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)
  const [pending, start] = useTransition()

  const setRow = (i: number, patch: Partial<Row>) =>
    setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)))

  const payload = () => ({
    name,
    is_veg: veg,
    variants: rows.map((r) => ({ id: r.id, label: r.label, price: Number(r.price) })),
  })

  const done = (r: { error?: string }, success: string) => {
    setOk(!r.error)
    setMsg(r.error ?? success)
    router.refresh()
  }

  const save = () =>
    start(async () => {
      if (item) {
        done(await updateItem(item.id, payload()), 'Saved.')
      } else {
        const r = await createItem(payload())
        if (!r.error) {
          setName('')
          setVeg(true)
          setRows([{ label: 'Full', price: '' }])
        }
        done(r, 'Item added.')
      }
    })

  const toggle = () =>
    item &&
    start(async () => {
      done(await setAvailable(item.id, !item.is_available), '')
    })

  const remove = () => {
    if (!item) return
    if (!confirm(`Delete "${item.name}" from the menu? This cannot be undone.`)) return
    start(async () => {
      done(await deleteItem(item.id), '')
    })
  }

  const soldOut = item && !item.is_available

  return (
    <div
      className={`mr-1.5 border-2 border-[#1C1147] p-4 shadow-[5px_5px_0_#1C1147] ${
        item ? 'bg-white' : 'bg-[#FFD43B]'
      } ${soldOut ? 'opacity-70' : ''}`}
    >
      <h3 className="mb-3 text-2xl font-extrabold">{item ? 'Edit item' : 'Add a new item'}</h3>

      <label className="block font-bold">
        Name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          placeholder="For example, Paneer tikka"
          className={`${input} mt-1`}
        />
      </label>

      <div className="mt-3 flex gap-2">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            onClick={() => setVeg(v)}
            className={`flex-1 border-2 border-[#1C1147] py-2 font-bold ${
              veg === v ? 'bg-[#6C4DFF] text-white' : 'bg-white'
            }`}
          >
            {v ? 'Veg' : 'Non-veg'}
          </button>
        ))}
      </div>

      <p className="mb-1 mt-4 font-bold">Portions and prices (₹)</p>
      {rows.map((r, i) => (
        <div key={i} className="mb-2 flex gap-2">
          <input
            value={r.label}
            onChange={(e) => setRow(i, { label: e.target.value })}
            maxLength={30}
            placeholder="Half, Full, Glass..."
            aria-label="Portion name"
            className={input}
          />
          <input
            type="number"
            min={1}
            value={r.price}
            onChange={(e) => setRow(i, { price: e.target.value })}
            placeholder="Price"
            aria-label="Price in rupees"
            className={`${input} max-w-28`}
          />
          <button
            type="button"
            aria-label="Remove portion"
            disabled={rows.length === 1}
            onClick={() => setRows((x) => x.filter((_, j) => j !== i))}
            className="w-11 shrink-0 border-2 border-[#1C1147] bg-white text-xl font-bold disabled:opacity-40"
          >
            −
          </button>
        </div>
      ))}
      {rows.length < 6 && (
        <button
          type="button"
          onClick={() => setRows((x) => [...x, { label: '', price: '' }])}
          className="font-bold underline"
        >
          + Add a portion
        </button>
      )}

      {msg && (
        <p
          className={`mt-3 border-2 border-[#1C1147] p-2.5 font-bold ${
            ok ? 'bg-[#19C99A]' : 'bg-[#FF4F5E]'
          }`}
        >
          {msg}
        </p>
      )}

      <button
        onClick={save}
        disabled={pending}
        className="mt-4 w-full border-2 border-[#1C1147] bg-[#FF4F5E] py-3.5 text-lg font-extrabold shadow-[4px_4px_0_#1C1147] disabled:opacity-60"
      >
        {pending ? 'Saving...' : item ? 'Save changes' : 'Add to menu'}
      </button>

      {item && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={toggle}
            disabled={pending}
            className={`border-2 border-[#1C1147] py-2.5 font-bold ${
              item.is_available ? 'bg-[#19C99A]' : 'bg-white'
            }`}
          >
            {item.is_available ? 'Available' : 'Sold out'}
          </button>
          <button
            onClick={remove}
            disabled={pending}
            className="border-2 border-[#1C1147] bg-white py-2.5 font-bold"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  )
}

export default function MenuEditor({
  restaurant,
  items,
}: {
  restaurant: string
  items: Item[]
}) {
  const link = 'border-2 border-[#1C1147] bg-white px-3 py-1.5 font-bold'
  return (
    <div className="min-h-screen p-5">
      <header className="mb-6">
        <p className="text-[#5E5688]">{restaurant}</p>
        <h1 className="text-5xl font-black leading-none">Menu</h1>
        <nav className="mt-4 flex flex-wrap gap-3">
          <Link href="/admin" className={link}>
            Tables and QR codes
          </Link>
        </nav>
      </header>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card item={null} />
        {items.map((it) => (
          <Card key={`${it.id}-${it.name}-${it.is_available}`} item={it} />
        ))}
      </div>
    </div>
  )
}