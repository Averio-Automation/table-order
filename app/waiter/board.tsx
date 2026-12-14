'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseBrowser } from '@/lib/supabase-browser'
import { ackCall, resolveCall, serveOrder } from './actions'

type T = { table_number: number }
type Call = { id: number; tag: string; status: string; created_at: string; table_number: number }
type Item = { name_snapshot: string; variant_snapshot: string | null; quantity: number }
type Ready = { id: number; table_number: number; items: Item[] }
type RawCall = {
  id: number
  tag: string
  status: string
  created_at: string
  tables: T | T[] | null
}
type RawOrder = { id: number; tables: T | T[] | null; order_items: Item[] }

const num = (t: T | T[] | null) => (Array.isArray(t) ? t[0] : t)?.table_number ?? 0
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  return m < 1 ? 'just now' : `${m} min ago`
}

export default function WaiterBoard({ restaurant }: { restaurant: string }) {
  const router = useRouter()
  const [sb] = useState(() => supabaseBrowser())
  const [calls, setCalls] = useState<Call[]>([])
  const [ready, setReady] = useState<Ready[]>([])
  const [started, setStarted] = useState(false)
  const [live, setLive] = useState(false)
  const [msg, setMsg] = useState('')
  const [, setTick] = useState(0)
  const audio = useRef<AudioContext | null>(null)
  const callsRef = useRef<Call[]>([])
  const seenCalls = useRef<Set<number> | null>(null)
  const seenReady = useRef<Set<number> | null>(null)

  const beep = useCallback(() => {
    const ctx = audio.current
    if (!ctx) return
    ;[0, 0.22, 0.44].forEach((t) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = 784
      g.gain.value = 0.35
      o.connect(g)
      g.connect(ctx.destination)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.15)
    })
  }, [])

  const load = useCallback(async () => {
    const [c, o] = await Promise.all([
      sb
        .from('waiter_calls')
        .select('id, tag, status, created_at, tables(table_number)')
        .in('status', ['active', 'acknowledged'])
        .order('created_at'),
      sb
        .from('orders')
        .select('id, tables(table_number), order_items(name_snapshot, variant_snapshot, quantity)')
        .eq('status', 'ready')
        .order('created_at'),
    ])
    if (c.error || o.error) {
      setMsg(`Could not load: ${c.error?.message ?? o.error?.message}`)
      return
    }
    setMsg('')
    const callList: Call[] = (c.data as unknown as RawCall[]).map((x) => ({
      id: x.id,
      tag: x.tag,
      status: x.status,
      created_at: x.created_at,
      table_number: num(x.tables),
    }))
    const readyList: Ready[] = (o.data as unknown as RawOrder[]).map((x) => ({
      id: x.id,
      table_number: num(x.tables),
      items: x.order_items,
    }))

    const activeIds = new Set(callList.filter((x) => x.status === 'active').map((x) => x.id))
    const readyIds = new Set(readyList.map((x) => x.id))
    const newCall = seenCalls.current && [...activeIds].some((id) => !seenCalls.current!.has(id))
    const newReady = seenReady.current && [...readyIds].some((id) => !seenReady.current!.has(id))
    if (newCall || newReady) beep()
    seenCalls.current = activeIds
    seenReady.current = readyIds

    callsRef.current = callList
    setCalls(callList)
    setReady(readyList)
  }, [sb, beep])

  useEffect(() => {
    load()
    const ch = sb
      .channel('waiter-board')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'waiter_calls' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => load())
      .subscribe((s) => setLive(s === 'SUBSCRIBED'))
    const poll = setInterval(load, 10000)
    const tick = setInterval(() => setTick((t) => t + 1), 30000)
    // keep ringing until someone acknowledges
    const repeat = setInterval(() => {
      if (callsRef.current.some((x) => x.status === 'active')) beep()
    }, 8000)
    return () => {
      sb.removeChannel(ch)
      clearInterval(poll)
      clearInterval(tick)
      clearInterval(repeat)
    }
  }, [sb, load, beep])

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

  const card = 'mb-4 mr-1.5 border-2 border-[#1C1147] bg-white p-4 shadow-[5px_5px_0_#1C1147]'

  return (
    <div className="min-h-screen bg-[#D6E8FF] p-5">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[#5E5688]">{restaurant}</p>
          <h1 className="text-5xl font-black leading-none">Waiter</h1>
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
          <p className="text-xl font-extrabold">Start your shift to hear alerts.</p>
          <p className="mt-1">New calls ring until someone taps Acknowledge.</p>
          <button
            onClick={start}
            className="mt-3 border-2 border-[#1C1147] bg-white px-5 py-3 text-xl font-extrabold"
          >
            Start shift
          </button>
        </div>
      )}

      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="mb-3 border-b-2 border-[#1C1147] pb-2 text-2xl font-extrabold">
            Table calls · {calls.length}
          </h2>
          {calls.length === 0 && <p className="text-[#5E5688]">No one needs you right now.</p>}
          {calls.map((c) => (
            <div key={c.id} className={card}>
              <div className="flex items-baseline justify-between">
                <span className="text-5xl font-black leading-none">T{c.table_number}</span>
                <span className="text-[#5E5688]">{ago(c.created_at)}</span>
              </div>
              <p className="mt-2 text-xl font-bold">
                {c.tag}{' '}
                <span className="font-normal text-[#5E5688]">
                  {c.status === 'acknowledged' ? 'On it' : 'Waiting'}
                </span>
              </p>
              {c.status === 'active' ? (
                <button
                  onClick={() => run(ackCall(c.id))}
                  className="mt-3 w-full border-2 border-[#1C1147] bg-[#FFD43B] py-3 text-lg font-extrabold"
                >
                  Acknowledge
                </button>
              ) : (
                <button
                  onClick={() => run(resolveCall(c.id))}
                  className="mt-3 w-full border-2 border-[#1C1147] bg-[#19C99A] py-3 text-lg font-extrabold"
                >
                  Resolved
                </button>
              )}
            </div>
          ))}
        </section>

        <section>
          <h2 className="mb-3 border-b-2 border-[#1C1147] pb-2 text-2xl font-extrabold">
            Ready to serve · {ready.length}
          </h2>
          {ready.length === 0 && <p className="text-[#5E5688]">Ready orders appear here.</p>}
          {ready.map((o) => (
            <div key={o.id} className={card}>
              <div className="flex items-baseline justify-between">
                <span className="text-5xl font-black leading-none">T{o.table_number}</span>
                <span className="text-[#5E5688]">#{o.id}</span>
              </div>
              <ul className="my-3 space-y-1">
                {o.items.map((it, i) => (
                  <li key={i} className="font-bold">
                    {it.quantity}× {it.name_snapshot}{' '}
                    <span className="font-normal text-[#5E5688]">{it.variant_snapshot}</span>
                  </li>
                ))}
              </ul>
              <button
                onClick={() => run(serveOrder(o.id))}
                className="w-full border-2 border-[#1C1147] bg-[#FF4F5E] py-3 text-lg font-extrabold"
              >
                Mark served
              </button>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}