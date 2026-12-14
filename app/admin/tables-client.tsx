'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { addTables, regenerateToken } from './actions'

type T = { id: string; number: number; url: string; svg: string }

export default function TablesClient({
  restaurant,
  tables,
}: {
  restaurant: string
  tables: T[]
}) {
  const router = useRouter()
  const [count, setCount] = useState(1)
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()

  const add = () =>
    start(async () => {
      const r = await addTables(count)
      setMsg(r.error ?? '')
      router.refresh()
    })

  const regen = (t: T) => {
    if (!confirm(`Replace the QR code for table ${t.number}? The old printed code will stop working.`))
      return
    start(async () => {
      const r = await regenerateToken(t.id)
      setMsg(r.error ?? '')
      router.refresh()
    })
  }

  const link = 'border-2 border-[#1C1147] bg-white px-3 py-1.5 font-bold'

  return (
    <div className="min-h-screen p-5">
      <header className="mb-6 print:hidden">
        <p className="text-[#5E5688]">{restaurant}</p>
        <h1 className="text-5xl font-black leading-none">Admin</h1>
        <nav className="mt-4 flex flex-wrap gap-3">
          <Link href="/kitchen" className={link}>Kitchen</Link>
          <Link href="/counter" className={link}>Counter</Link>
          <Link href="/waiter" className={link}>Waiter</Link>
          <Link href="/admin/menu" className={link}>Menu</Link>
        </nav>
      </header>

      <section className="mb-6 print:hidden">
        <h2 className="mb-3 border-b-2 border-[#1C1147] pb-2 text-2xl font-extrabold">
          Tables and QR codes · {tables.length}
        </h2>
        {msg && <p className="mb-4 border-2 border-[#1C1147] bg-[#FF4F5E] p-3 font-bold">{msg}</p>}
        <div className="flex flex-wrap items-end gap-3">
          <label className="font-bold">
            How many tables to add
            <input
              type="number"
              min={1}
              max={50}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="mt-1 block w-32 border-2 border-[#1C1147] bg-white p-3 text-lg"
            />
          </label>
          <button
            onClick={add}
            disabled={pending}
            className="border-2 border-[#1C1147] bg-[#FF4F5E] px-5 py-3.5 text-lg font-extrabold shadow-[4px_4px_0_#1C1147] disabled:opacity-60"
          >
            Add tables
          </button>
          <button
            onClick={() => window.print()}
            disabled={tables.length === 0}
            className="border-2 border-[#1C1147] bg-[#FFD43B] px-5 py-3.5 text-lg font-extrabold shadow-[4px_4px_0_#1C1147] disabled:opacity-60"
          >
            Print all QR codes
          </button>
        </div>
      </section>

      {tables.length === 0 && (
        <p className="text-[#5E5688] print:hidden">No tables yet. Add some above.</p>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2">
        {tables.map((t) => (
          <div
            key={t.id}
            className="mr-1.5 border-2 border-[#1C1147] bg-white p-4 text-center shadow-[5px_5px_0_#1C1147] print:break-inside-avoid print:shadow-none"
          >
            <p className="font-bold">Scan to order</p>
            <p className="text-6xl font-black leading-none">Table {t.number}</p>
            <div
              className="mx-auto my-3 w-full max-w-[240px] [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: t.svg }}
            />
            <p className="break-all text-sm text-[#5E5688] print:hidden">{t.url}</p>
            <button
              onClick={() => regen(t)}
              disabled={pending}
              className="mt-3 w-full border-2 border-[#1C1147] bg-white py-2 font-bold print:hidden"
            >
              Replace QR code
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}