import 'server-only'
import { createHmac, timingSafeEqual } from 'crypto'

const API = 'https://api.razorpay.com/v1'

function auth() {
  const id = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  const secret = process.env.RAZORPAY_KEY_SECRET
  if (!id || !secret) throw new Error('Razorpay keys are missing')
  return 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64')
}

export async function createRazorpayOrder(amountRupees: number, receipt: string) {
  const res = await fetch(`${API}/orders`, {
    method: 'POST',
    cache: 'no-store',
    headers: { Authorization: auth(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: Math.round(amountRupees * 100),
      currency: 'INR',
      receipt,
    }),
  })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Razorpay ${res.status}: ${body}`)
  }
  return (await res.json()) as { id: string; amount: number }
}

export async function refundPayment(paymentId: string, amountRupees: number) {
  const res = await fetch(`${API}/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    cache: 'no-store',
    headers: { Authorization: auth(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: Math.round(amountRupees * 100) }),
  })
  return res.ok
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const expected = createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(`${orderId}|${paymentId}`)
    .digest('hex')
  return same(expected, signature)
}

export function verifyWebhookSignature(rawBody: string, signature: string) {
  const expected = createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(rawBody)
    .digest('hex')
  return same(expected, signature)
}