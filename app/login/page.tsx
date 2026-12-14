'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseBrowser } from '@/lib/supabase-browser'

export default function Login() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email, password })
    if (error) {
      setError('Wrong email or password.')
      setBusy(false)
      return
    }
    window.location.assign('/go')
  }

  return (
    <main className="mx-auto min-h-screen max-w-sm p-5 pt-16">
      <h1 className="text-6xl font-black leading-[0.95]">Staff login</h1>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          aria-label="Email"
          className="w-full border-2 border-[#1C1147] bg-white p-4 text-lg"
        />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          aria-label="Password"
          className="w-full border-2 border-[#1C1147] bg-white p-4 text-lg"
        />
        {error && (
          <p className="border-2 border-[#1C1147] bg-[#FF4F5E] p-3 font-bold">{error}</p>
        )}
        <button
          disabled={busy}
          className="w-full border-2 border-[#1C1147] bg-[#FF4F5E] p-5 text-left text-2xl font-extrabold shadow-[4px_4px_0_#1C1147] disabled:opacity-60"
        >
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}