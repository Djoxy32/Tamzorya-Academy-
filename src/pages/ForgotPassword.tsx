import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'

export default function ForgotPassword() {
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/connexion` })
    setSent(true) // même message dans tous les cas : ne révèle pas si l’e-mail existe
  }
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6">
      <div className="grid place-items-center"><Logo className="h-28" /></div>
      <form onSubmit={submit} className="card space-y-3">
        <h1 className="text-xl font-bold text-ta-dark">Mot de passe oublié</h1>
        {sent ? <p className="text-sm">Si cette adresse correspond à un compte, un lien de réinitialisation vient d’être envoyé.</p> : <>
          <input className="input" type="email" required placeholder="Adresse e-mail" value={email} onChange={e => setEmail(e.target.value)} />
          <button className="btn-primary w-full">Envoyer le lien</button></>}
        <Link to="/connexion" className="block text-center text-sm text-ta">Retour à la connexion</Link>
      </form>
    </div>)
}
