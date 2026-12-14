'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { placeOrder, confirmPayment } from './actions'
import { useRouter } from 'next/navigation'
import Script from 'next/script'



type Variant = { id: string; label: string; price: number }
type Item = { id: string; name: string; menu_item_variants: Variant[] }
type Line = { id: string; name: string; label: string; price: number; qty: number; note: string }
type PayInfo = { keyId: string; razorpayOrderId: string; amount: number; publicId: string }
type RzpSuccess = {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}
type RzpCtor = new (o: object) => { open: () => void }

export default function MenuClient({
  slug,
  token,
  restaurant,
  table,
  taxPercent,
  items,
}: {
  slug: string
  token: string
  restaurant: string
  table: number
  taxPercent: number
  items: Item[]
}) {
  const [cart, setCart] = useState<Record<string, Line>>({})
  const [screen, setScreen] = useState<'menu' | 'cart'>('menu')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  const add = (item: Item, v: Variant) =>
    setCart((c) => ({
      ...c,
      [v.id]: {
        id: v.id,
        name: item.name,
        label: v.label,
        price: v.price,
        qty: (c[v.id]?.qty ?? 0) + 1,
        note: c[v.id]?.note ?? '',
      },
    }))

  const change = (id: string, d: number) => {
    const line = cart[id]
    if (!line) return
    const qty = line.qty + d
    const next = { ...cart }
    if (qty < 1) delete next[id]
    else next[id] = { ...line, qty }
    setCart(next)
    if (Object.keys(next).length === 0) setScreen('menu')
  }

  const setNote = (id: string, note: string) =>
    setCart((c) => ({ ...c, [id]: { ...c[id], note } }))

  const lines = Object.values(cart)
  const count = lines.reduce((a, l) => a + l.qty, 0)
  const subtotal = lines.reduce((a, l) => a + l.qty * l.price, 0)
  const tax = Math.round((subtotal * taxPercent) / 100)

    const openCheckout = (pay: PayInfo) => {
    const Rzp = (window as unknown as { Razorpay?: RzpCtor }).Razorpay
    if (!Rzp) {
      setError('Payment is still loading. Please try again in a moment.')
      return
    }
    new Rzp({
      key: pay.keyId,
      amount: pay.amount,
      currency: 'INR',
      order_id: pay.razorpayOrderId,
      name: restaurant,
      description: `Table ${table}`,
      theme: { color: '#6C4DFF' },
      handler: (r: RzpSuccess) => {
        startTransition(async () => {
          const c = await confirmPayment({ publicId: pay.publicId, ...r })
          if (c.error) setError(c.error)
          else router.push(`/r/${slug}/t/${token}/order/${pay.publicId}`)
        })
      },
      modal: {
        ondismiss: () =>
          setError('Payment not completed, so your order was not sent. Tap Pay online to try again.'),
      },
    }).open()
  }

  const submit = (method: 'online' | 'counter') => {
    setError('')
    startTransition(async () => {
      const res = await placeOrder({
        slug,
        token,
        method,
        lines: lines.map((l) => ({ variantId: l.id, qty: l.qty, note: l.note })),
      })
      if (!res) return
      if ('error' in res) setError(res.error)
      else openCheckout(res.pay)
    })
  }

  if (screen === 'cart') {
    return (
      <main className="mx-auto min-h-screen max-w-md p-5 pb-10">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
        <button onClick={() => setScreen('menu')} className="py-1.5 font-bold">
          ‹ Back
        </button>
        <h2 className="mb-4 mt-1 text-5xl font-black">Your order</h2>

        {lines.map((l) => (
          <div
            key={l.id}
            className="mb-4 mr-1.5 border-2 border-[#1C1147] bg-white p-4 shadow-[5px_5px_0_#1C1147]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <b className="text-xl">{l.name}</b>
                <div className="text-[#5E5688]">
                  {l.label} · ₹{l.price}
                </div>
              </div>
              <div className="flex items-center gap-3 text-xl font-extrabold">
                <button
                  aria-label="Remove one"
                  onClick={() => change(l.id, -1)}
                  className="h-11 w-11 border-2 border-[#1C1147] text-2xl"
                >
                  −
                </button>
                {l.qty}
                <button
                  aria-label="Add one"
                  onClick={() => change(l.id, 1)}
                  className="h-11 w-11 border-2 border-[#1C1147] text-2xl"
                >
                  +
                </button>
              </div>
            </div>
            <input
              value={l.note}
              onChange={(e) => setNote(l.id, e.target.value)}
              maxLength={200}
              placeholder="Special instructions (for example, no onions)"
              aria-label={`Special instructions for ${l.name}`}
              className="mt-3 w-full border-2 border-[#1C1147] bg-white p-2.5"
            />
          </div>
        ))}

        <div className="mt-6 space-y-1 border-t-2 border-[#1C1147] pt-4 text-lg">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>₹{subtotal}</span>
          </div>
          <div className="flex justify-between">
            <span>Tax ({taxPercent}%)</span>
            <span>₹{tax}</span>
          </div>
          <div className="flex justify-between text-3xl font-black">
            <span>Total</span>
            <span>₹{subtotal + tax}</span>
          </div>
        </div>
        <p className="mt-1 text-[#5E5688]">Table {table}</p>

        {error && (
          <p className="mt-4 border-2 border-[#1C1147] bg-[#FF4F5E] p-3 font-bold">{error}</p>
        )}

        <button
          onClick={() => submit('online')}
          disabled={pending}
          className="mt-5 w-full border-2 border-[#1C1147] bg-[#FF4F5E] p-5 text-left text-2xl font-extrabold shadow-[4px_4px_0_#1C1147] active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60"
        >
          {pending ? 'Placing order...' : `Pay online · ₹${subtotal + tax}`}
        </button>
        <button
          onClick={() => submit('counter')}
          disabled={pending}
          className="mt-4 w-full border-2 border-[#1C1147] bg-white p-5 text-left text-2xl font-extrabold shadow-[4px_4px_0_#1C1147] active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60"
        >
          Pay at the counter
        </button>
      </main>
    )
  }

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

      <Link
        href={`/r/${slug}/t/${token}/call`}
        className="mr-1.5 mt-5 block border-2 border-[#1C1147] bg-white p-4 text-xl font-extrabold shadow-[4px_4px_0_#1C1147]"
      >
        Call waiter
      </Link>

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
        <button
          onClick={() => setScreen('cart')}
          className="fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-md justify-between border-t-2 border-[#1C1147] bg-[#6C4DFF] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-xl font-extrabold text-white"
        >
          <span>View order · {count}</span>
          <span>₹{subtotal}</span>
        </button>
      )}
    </main>
  )
}