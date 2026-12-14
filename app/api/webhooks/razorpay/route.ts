import { supabaseAdmin } from '@/lib/supabase-server'
import { verifyWebhookSignature } from '@/lib/razorpay'

export async function POST(req: Request) {
  const raw = await req.text()
  const signature = req.headers.get('x-razorpay-signature') ?? ''
  if (!verifyWebhookSignature(raw, signature)) {
    return new Response('Invalid signature', { status: 400 })
  }

  let event: {
    event?: string
    payload?: {
      payment?: { entity?: { id?: string; order_id?: string; amount?: number } }
      order?: { entity?: { id?: string } }
    }
  }
  try {
    event = JSON.parse(raw)
  } catch {
    return new Response('Bad body', { status: 400 })
  }

  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const pay = event.payload?.payment?.entity
    const razorpayOrderId = pay?.order_id ?? event.payload?.order?.entity?.id
    if (razorpayOrderId && pay?.id) {
      const db = supabaseAdmin()
      const { data: order } = await db
        .from('orders')
        .select('id, status, total')
        .eq('razorpay_order_id', razorpayOrderId)
        .maybeSingle()

      // only accept a payment that matches the order amount
      if (order && order.status === 'pending_payment' && pay.amount === order.total * 100) {
        await db
          .from('orders')
          .update({
            status: 'paid',
            paid_at: new Date().toISOString(),
            razorpay_payment_id: pay.id,
          })
          .eq('id', order.id)
          .eq('status', 'pending_payment')
      }
    }
  }

  return Response.json({ ok: true })
}