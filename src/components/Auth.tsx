import type { Session } from '@supabase/supabase-js'
import { useState } from 'react'
import { supabase } from '../lib/supabase'

export function Auth({ session }: { session: Session | null }) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const client = supabase

  if (!client) return <span className="badge">Demo mode</span>

  if (session) {
    return (
      <div className="auth">
        <span className="muted small">{session.user.email}</span>
        <button type="button" className="ghost dark" onClick={() => client.auth.signOut()}>
          Sign out
        </button>
      </div>
    )
  }

  if (!open)
    return (
      <button type="button" className="dark" onClick={() => setOpen(true)}>
        Sign in for live schedules
      </button>
    )

  return (
    <form
      className="auth"
      onSubmit={async (e) => {
        e.preventDefault()
        setMsg('Sending…')
        const { error } = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.href } })
        setMsg(error ? error.message : 'Check your email for a sign-in link.')
      }}
    >
      <input id="email" type="email" required autoComplete="email" placeholder="you@example.com" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button type="submit" className="dark">
        Send link
      </button>
      {msg && (
        <span className="small" role="status">
          {msg}
        </span>
      )}
    </form>
  )
}
