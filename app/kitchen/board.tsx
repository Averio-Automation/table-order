'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseBrowser } from '@/lib/supabase-browser'
import { acceptOrder, readyOrder, rejectOrder } from './actions'

type Item = {
  name_snapshot: string
  variant_snapshot: string | null
  quantity: number
  special_instructions: string | null
}
type Order = {
  id: number
  status: string
  eta_minutes: number | null
  created_at: string
  table_number: number
  items: Item[]
}
type Raw = {
  id: number
  status: string
  eta_minutes: number | null
  created_at: string
  tables: { table_number: number } | { table_number: number }[] | null
  order_items: Item[]
}

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  return m < 1 ? 'just now' : `${m} min ago`
}

export default function KitchenBoard({ restaurant }: { restaurant: string }) {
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
      o.frequency.value = 880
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
        'id, status, eta_minutes, created_at, tables(table_number), order_items(name_snapshot, variant_snapshot, quantity, special_instructions)'
      )
      .in('status', ['paid', 'accepted', 'ready'])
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
        status: o.status,
        eta_minutes: o.eta_minutes,
        created_at: o.created_at,
        table_number: t?.table_number ?? 0,
        items: o.order_items,
      }
    })

    const fresh = new Set(list.filter((o) => o.status === 'paid').map((o) => o.id))
    if (seen.current && [...fresh].some((id) => !seen.current!.has(id))) beep()
    seen.current = fresh
    setOrders(list)
  }, [sb, beep])

  useEffect(() => {
    load()
    const ch = sb
      .channel('kitchen-orders')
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

  const Card = ({ o, children }: { o: Order; children: React.ReactNode }) => (
    <div className="mb-4 mr-1.5 border-2 border-[#1C1147] bg-white p-4 shadow-[5px_5px_0_#1C1147]">
      <div className="flex items-baseline justify-between">
        <span className="text-5xl font-black leading-none">T{o.table_number}</span>
        <span className="text-[#5E5688]">
          #{o.id} · {ago(o.created_at)}
        </span>
      </div>
      <ul className="my-3 space-y-1">
        {o.items.map((it, i) => (
          <li key={i} className="text-lg font-bold">
            {it.quantity}× {it.name_snapshot}{' '}
            <span className="font-normal text-[#5E5688]">{it.variant_snapshot}</span>
            {it.special_instructions && (
              <div>
                <span className="inline-block bg-[#FFD43B] px-2 font-extrabold">
                  {it.special_instructions}
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
      {children}
    </div>
  )

  const col = (title: string, status: string, render: (o: Order) => React.ReactNode, empty: string) => {
    const list = orders.filter((o) => o.status === status)
    return (
      <section>
        <h2 className="mb-3 border-b-2 border-[#1C1147] pb-2 text-2xl font-extrabold">
          {title} · {list.length}
        </h2>
        {list.length === 0 && <p className="text-[#5E5688]">{empty}</p>}
        {list.map((o) => (
          <Card key={o.id} o={o}>
            {render(o)}
          </Card>
        ))}
      </section>
    )
  }

  return (
    <div className="min-h-screen bg-[#CFF7E8] p-5">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[#5E5688]">{restaurant}</p>
          <h1 className="text-5xl font-black leading-none">Kitchen</h1>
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
        <div className="mb-5 border-2 border-[#1C1147] bg-[#FFD43B] p-5 shadow-[5px_5px_0_#1C1147]">
          <p className="text-xl font-extrabold">Start your shift to hear new orders.</p>
          <p className="mt-1">Browsers only play sound after a tap, and this also keeps the screen awake.</p>
          <button
            onClick={start}
            className="mt-3 border-2 border-[#1C1147] bg-white px-5 py-3 text-xl font-extrabold"
          >
            Start shift
          </button>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        {col(
          'New',
          'paid',
          (o) => (
            <>
              <p className="mb-2 text-[#5E5688]">Accept with a time</p>
              <div className="grid grid-cols-4 gap-1.5">
                {[10, 15, 20, 30].map((m) => (
                  <button
                    key={m}
                    onClick={() => run(acceptOrder(o.id, m))}
                    className="border-2 border-[#1C1147] bg-white py-3 text-lg font-extrabold hover:bg-[#19C99A]"
                  >
                    {m}m
                  </button>
                ))}
              </div>
              <button
                onClick={() => run(rejectOrder(o.id))}
                className="mt-3 w-full border-2 border-[#1C1147] bg-white py-2.5 font-bold"
              >
                Out of stock
              </button>
            </>
          ),
          'Paid orders appear here instantly.'
        )}
        {col(
          'Preparing',
          'accepted',
          (o) => (
            <>
              <p className="mb-2 text-[#5E5688]">Promised {o.eta_minutes} min</p>
              <button
                onClick={() => run(readyOrder(o.id))}
                className="w-full border-2 border-[#1C1147] bg-[#19C99A] py-3 text-lg font-extrabold"
              >
                Mark ready
              </button>
            </>
          ),
          'Nothing cooking.'
        )}
        {col(
          'Ready',
          'ready',
          () => <p className="font-bold text-[#5E5688]">Waiting for a waiter</p>,
          'Nothing waiting.'
        )}
      </div>
    </div>
  )
}