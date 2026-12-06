import { FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'

type Res = { holder: string; level_title: string; validated_on: string; status: string }
export default function VerifyCertificate() {
  const { code } = useParams(); const nav = useNavigate()
  const [input, setInput] = useState(code ?? ''); const [res, setRes] = useState<Res | null | undefined>(undefined)
  useEffect(() => { if (code) supabase.rpc('verify_certificate', { p_code: code }).then(({ data }) => setRes((data as Res[] | null)?.[0] ?? null)) }, [code])
  const submit = (e: FormEvent) => { e.preventDefault(); if (input.trim()) nav(`/verifier/${encodeURIComponent(input.trim())}`) }
  return (
    <div className="mx-auto max-w-md space-y-4 p-6">
      <div className="grid place-items-center"><Logo className="h-24" /></div>
      <form onSubmit={submit} className="card space-y-3">
        <h1 className="text-xl font-bold text-ta-dark">Vérifier un certificat</h1>
        <input className="input" placeholder="Identifiant unique du certificat" value={input} onChange={e => setInput(e.target.value)} />
        <button className="btn-primary w-full">Vérifier</button>
      </form>
      {res === null && <div className="card text-red-700">Aucun certificat ne correspond à cet identifiant.</div>}
      {res && <div className="card space-y-1">
        <p className={res.status === 'valid' ? 'font-semibold text-green-700' : 'font-semibold text-red-700'}>{res.status === 'valid' ? 'Certificat valide' : res.status === 'cancelled' ? 'Certificat annulé' : 'Certificat remplacé'}</p>
        <p>{res.holder}</p><p className="text-sm text-slate-600">{res.level_title} — validé le {res.validated_on}</p>
        <p className="pt-2 text-xs text-slate-500">Certificat interne de validation de compétences délivré par TAMZORYA ACADEMY. Ce document ne constitue pas un diplôme d’État ou universitaire.</p></div>}
    </div>)
}
