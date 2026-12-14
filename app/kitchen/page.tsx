import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { getStaff } from '@/lib/auth'
import KitchenBoard from './board'

async function Gate() {
  await connection()
  const staff = await getStaff()
  if (!staff || (staff.role !== 'kitchen' && staff.role !== 'owner')) redirect('/login')
  return <KitchenBoard restaurant={staff.restaurantName} />
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-6 font-bold">Loading kitchen...</p>}>
      <Gate />
    </Suspense>
  )
}