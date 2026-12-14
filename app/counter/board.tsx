'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseBrowser } from '@/lib/supabase-browser'
import { markPaid, cancelUnpaid } from './actions'

type Item = { name_snapshot: string; variant_snapshot: string | null; quantity: number }
type Order = {
  id: number
  total: number
  created_at: string
  table_number: number
  items: Item[]
}
type Raw = {
  id: number
  total: number
  created_at: string
  tables: { table_number: number } | { table_number: number }[] | null
  order_items: Item[]
}

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  return m < 1 ? 'just now' : `${m} min ago`
}

export default function CounterBoard({ restaurant }: { restaurant: string }) {
  const router = useRouter()
  const [sb] = useState(() => supabaseBrowser())
  const [orders, setOrders] = useState<Order[]>([])
  const [started, setStarted] = useState(false)
  const [live, setLive] = useState(false)
  const [msg, setMsg] = useState('')
  const [, setTick] = useState(0)
  const audio = useRef<AudioContext | null>(null)
  const seen = useRef<Set<number> | null>(null)

  const beep = useCallback(() => {
    const ctx = audio.current
    if (!ctx) return
    ;[0, 0.25].forEach((t) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = 660
      g.gain.value = 0.3
      o.connect(g)
      g.connect(ctx.destination)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.18)
    })
  }, [])

  const load = useCallback(async () => {
    const { data, error } = await sb
      .from('orders')
      .select(
        'id, total, created_at, tables(table_number), order_items(name_snapshot, variant_snapshot, quantity)'
      )
      .eq('status', 'pending_payment')
      .eq('payment_method', 'counter')
      .order('created_at')
    if (error || !data) {
      setMsg(`Could not load orders: ${error?.message ?? 'no data'}`)
      return
    }
    setMsg('')
    const list: Order[] = (data as unknown as Raw[]).map((o) => {
      const t = Array.isArray(o.tables) ? o.tables[0] : o.tables
      return {
        id: o.id,
        total: o.total,
        created_at: o.created_at,
        table_number: t?.table_number ?? 0,
        items: o.order_items,
      }
    })
    const ids = new Set(list.map((o) => o.id))
    if (seen.current && [...ids].some((id) => !seen.current!.has(id))) beep()
    seen.current = ids
    setOrders(list)
  }, [sb, beep])

  useEffect(() => {
    load()
    const ch = sb
      .channel('counter-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => load())
      .subscribe((s) => setLive(s === 'SUBSCRIBED'))
    const poll = setInterval(load, 10000)
    const tick = setInterval(() => setTick((t) => t + 1), 30000)
    return () => {
      sb.removeChannel(ch)
      clearInterval(poll)
      clearInterval(tick)
    }
  }, [sb, load])

  const start = async () => {
    audio.current = new AudioContext()
    await audio.current.resume()
    try {
      await navigator.wakeLock?.request('screen')
    } catch {}
    setStarted(true)
    beep()
  }

  const run = async (p: Promise<{ error?: string }>) => {
    const r = await p
    setMsg(r.error ?? '')
    load()
  }

  const signOut = async () => {
    await sb.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <div className="min-h-screen bg-[#FFE3D6] p-5">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[#5E5688]">{restaurant}</p>
          <h1 className="text-5xl font-black leading-none">Counter</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="border-2 border-[#1C1147] bg-white px-3 py-1.5 font-bold">
            {live ? 'Live' : 'Reconnecting...'}
          </span>
          <button
            onClick={signOut}
            className="border-2 border-[#1C1147] bg-white px-3 py-1.5 font-bold"
          >
            Sign out
          </button>
        </div>
      </header>

      {msg && <p className="mb-4 border-2 border-[#1C1147] bg-[#FF4F5E] p-3 font-bold">{msg}</p>}

      {!started && (
        <div className="mb-5 max-w-xl border-2 border-[#1C1147] bg-[#FFD43B] p-5 shadow-[5px_5px_0_#1C1147]">
          <p className="text-xl font-extrabold">Start your shift to hear new orders.</p>
          <button
            onClick={start}
            className="mt-3 border-2 border-[#1C1147] bg-white px-5 py-3 text-xl font-extrabold"
          >
            Start shift
          </button>
        </div>
      )}

      <h2 className="mb-3 border-b-2 border-[#1C1147] pb-2 text-2xl font-extrabold">
        Waiting for payment · {orders.length}
      </h2>
      {orders.length === 0 && (
        <p className="text-[#5E5688]">Orders to pay at the counter appear here.</p>
      )}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {orders.map((o) => (
          <div
            key={o.id}
            className="mr-1.5 border-2 border-[#1C1147] bg-white p-4 shadow-[5px_5px_0_#1C1147]"
          >
            <div className="flex items-baseline justify-between">
              <span className="text-5xl font-black leading-none">T{o.table_number}</span>
              <span className="text-xl font-extrabold">Order #{o.id}</span>
            </div>
            <p className="text-[#5E5688]">{ago(o.created_at)}</p>
            <ul className="my-3 space-y-1">
              {o.items.map((it, i) => (
                <li key={i} className="font-bold">
                  {it.quantity}× {it.name_snapshot}{' '}
                  <span className="font-normal text-[#5E5688]">{it.variant_snapshot}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between border-t-2 border-[#1C1147] pt-3 text-3xl font-black">
              <span>Collect</span>
              <span>₹{o.total}</span>
            </div>
            <button
              onClick={() => run(markPaid(o.id))}
              className="mt-4 w-full border-2 border-[#1C1147] bg-[#19C99A] py-4 text-xl font-extrabold shadow-[4px_4px_0_#1C1147] active:translate-x-0.5 active:translate-y-0.5"
            >
              Payment received
            </button>
            <button
              onClick={() => run(cancelUnpaid(o.id))}
              className="mt-3 w-full border-2 border-[#1C1147] bg-white py-2.5 font-bold"
            >
              Cancel order
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}