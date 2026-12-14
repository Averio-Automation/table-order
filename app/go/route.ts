import { redirect } from 'next/navigation'
import { getStaff } from '@/lib/auth'

export async function GET() {
  const s = await getStaff()
  if (!s) redirect('/login')
  const home: Record<string, string> = { counter: '/counter', waiter: '/waiter' }
  redirect(home[s.role] ?? '/kitchen')
}