import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseAdmin } from '@/lib/supabase-server'
import Refresher from './refresher'

type Params = Promise<{ slug: string; token: string; orderId: string }>

const STEPS = ['paid', 'accepted', 'ready', 'served']

async function Status({ params }: { params: Params }) {
  const { slug, token, orderId } = await params
  const db = supabaseAdmin()

  const { data: restaurant, error: rErr } = await db
    .from('restaurants')
    .select('id')
    .eq('slug', slug)
    .single()
  if (!restaurant) {
    console.log('STATUS PAGE: restaurant lookup failed', { slug, rErr })
    notFound()
  }

  const { data: table, error: tErr } = await db
    .from('tables')
    .select('id, table_number')
    .eq('restaurant_id', restaurant.id)
    .eq('qr_token', token)
    .single()
  if (!table) {
    console.log('STATUS PAGE: table lookup failed', { token, tErr })
    notFound()
  }

  const { data: order, error: oErr } = await db
    .from('orders')
    .select(
      'id, status, payment_method, total, eta_minutes, order_items(name_snapshot, variant_snapshot, quantity, special_instructions)'
    )
    .eq('public_id', orderId)
    .eq('table_id', table.id)
    .maybeSingle()
  if (!order) {
    console.log('STATUS PAGE: order lookup failed', { orderId, tableId: table.id, oErr })
    notFound()
  }

  const text: Record<string, [string, string]> = {
    pending_payment:
      order.payment_method === 'online'
        ? ['Confirming your payment', 'This takes a few seconds. Please do not pay again.']
        : [
            'Pay at the counter',
            `Show order #${order.id} at the counter and pay ₹${order.total}. The kitchen starts once you have paid.`,
          ],
    paid: ['Sent to the kitchen', 'Waiting for the kitchen to accept.'],
    accepted: [`Ready in ${order.eta_minutes ?? '?'} min`, 'The kitchen is cooking.'],
    ready: ['Coming to your table', 'Your waiter is bringing it.'],
    served: ['Enjoy', 'Order more any time.'],
    rejected: ['Order declined', 'The kitchen is out of an item. Your refund has started.'],
    cancelled: ['Order cancelled', 'Please ask a waiter if you need help.'],
  }
  const [headline, sub] = text[order.status] ?? ['Order received', '']
  const step = STEPS.indexOf(order.status)
  const active = !['served', 'rejected', 'cancelled'].includes(order.status)

  return (
    <main className="mx-auto min-h-screen max-w-md p-5 pb-10">
      <Refresher active={active} />
      <p className="text-[#5E5688]">
        Order #{order.id} · Table {table.table_number}
      </p>
      <h1 className="mt-3 text-6xl font-black leading-[0.95]">{headline}</h1>
      <p className="mt-2 text-lg">{sub}</p>

      <div className="my-6 flex gap-1.5">
        {STEPS.map((s, i) => (
          <i
            key={s}
            className={`block h-2.5 flex-1 ${i <= step ? 'bg-[#6C4DFF]' : 'bg-[#D9D0FF]'}`}
          />
        ))}
      </div>

      <div className="mr-1.5 border-2 border-[#1C1147] bg-white p-4 shadow-[5px_5px_0_#1C1147]">
        {order.order_items.map((it, i) => (
          <div key={i} className="border-b border-[#D9D0FF] py-2 last:border-0">
            <b>
              {it.quantity}× {it.name_snapshot}
            </b>{' '}
            <span className="text-[#5E5688]">{it.variant_snapshot}</span>
            {it.special_instructions && (
              <div className="text-[#5E5688]">{it.special_instructions}</div>
            )}
          </div>
        ))}
        <div className="mt-3 flex justify-between border-t-2 border-[#1C1147] pt-3 text-2xl font-black">
          <span>Total</span>
          <span>₹{order.total}</span>
        </div>
      </div>

      <Link
        href={`/r/${slug}/t/${token}`}
        className="mt-6 block border-2 border-[#1C1147] bg-white p-4 text-xl font-extrabold shadow-[4px_4px_0_#1C1147]"
      >
        Order more
      </Link>
    </main>
  )
}

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="p-6 font-bold">Loading your order...</p>}>
      <Status params={params} />
    </Suspense>
  )
}