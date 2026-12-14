import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { getStaff } from '@/lib/auth'
import WaiterBoard from './board'

async function Gate() {
  await connection()
  const staff = await getStaff()
  if (!staff || (staff.role !== 'waiter' && staff.role !== 'owner')) redirect('/login')
  return <WaiterBoard restaurant={staff.restaurantName} />
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-6 font-bold">Loading...</p>}>
      <Gate />
    </Suspense>
  )
}