'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { callWaiter, callStatus } from './actions'

type Status = 'loading' | 'none' | 'active' | 'acknowledged' | 'resolved'
const TAGS = ['Water', 'Cutlery', 'Bill', 'Something else'] as const

export default function CallClient({
  slug,
  token,
  table,
}: {
  slug: string
  token: string
  table: number
}) {
  const [status, setStatus] = useState<Status>('loading')
  const [tag, setTag] = useState('')
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const dismissed = useRef(false)

  const refresh = useCallback(async () => {
    const r = await callStatus(slug, token)
    if (r.tag) setTag(r.tag)
    setStatus(r.status === 'resolved' && dismissed.current ? 'none' : r.status)
  }, [slug, token])

  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 4000)
    return () => clearInterval(t)
  }, [refresh])

  const call = (t: (typeof TAGS)[number]) => {
    setError('')
    start(async () => {
      const r = await callWaiter({ slug, token, tag: t })
      if (r.error) {
        setError(r.error)
        return
      }
      dismissed.current = false
      await refresh()
    })
  }

  const big = 'mt-4 text-6xl font-black leading-[0.95]'

  return (
    <main className="mx-auto min-h-screen max-w-md p-5">
      <Link href={`/r/${slug}/t/${token}`} className="inline-block py-1.5 font-bold">
        ‹ Back to menu
      </Link>
      <p className="mt-2 text-[#5E5688]">Table {table}</p>

      {status === 'loading' && <p className="mt-6 font-bold">Loading...</p>}

      {status === 'none' && (
        <>
          <h1 className={big}>Call waiter</h1>
          <p className="mt-2 text-lg">What do you need?</p>
          {error && (
            <p className="mt-4 border-2 border-[#1C1147] bg-[#FF4F5E] p-3 font-bold">{error}</p>
          )}
          <div className="mt-4">
            {TAGS.map((t) => (
              <button
                key={t}
                onClick={() => call(t)}
                disabled={pending}
                className="mb-4 mr-1.5 block w-[calc(100%-6px)] border-2 border-[#1C1147] bg-white p-5 text-left text-2xl font-extrabold shadow-[4px_4px_0_#1C1147] active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60"
              >
                {t}
              </button>
            ))}
          </div>
        </>
      )}

      {status === 'active' && (
        <>
          <h1 className={big}>Waiter notified for table {table}</h1>
          <p className="mt-3 text-lg">Asked for: {tag}. Someone will be with you shortly.</p>
        </>
      )}

      {status === 'acknowledged' && (
        <>
          <h1 className={big}>Waiter is on the way</h1>
          <p className="mt-3 text-lg">Asked for: {tag}.</p>
        </>
      )}

      {status === 'resolved' && (
        <>
          <h1 className={big}>All done</h1>
          <p className="mt-3 text-lg">Need anything else?</p>
          <button
            onClick={() => {
              dismissed.current = true
              setStatus('none')
            }}
            className="mt-5 w-full border-2 border-[#1C1147] bg-[#FFD43B] p-5 text-left text-2xl font-extrabold shadow-[4px_4px_0_#1C1147]"
          >
            Call again
          </button>
        </>
      )}
    </main>
  )
}