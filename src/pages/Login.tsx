import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'

export default function Login() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setErr('E-mail ou mot de passe incorrect, ou compte non confirmé.')
    setBusy(false)
  }
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6">
      <div className="grid place-items-center"><Logo className="h-32" /></div>
      <form onSubmit={submit} className="card space-y-3">
        <h1 className="text-xl font-bold text-ta-dark">Connexion</h1>
        <input className="input" type="email" required placeholder="Adresse e-mail" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
        <input className="input" type="password" required placeholder="Mot de passe" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
        <Link to="/mot-de-passe-oublie" className="block text-center text-sm text-ta">Mot de passe oublié ?</Link>
      </form>
      <p className="text-center text-sm">Pas encore membre ? <Link className="font-semibold text-ta" to="/inscription">Créer mon compte</Link></p>
    </div>)
}
