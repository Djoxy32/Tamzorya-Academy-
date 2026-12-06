import { useEffect, useState } from 'react'
import { LogOut } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import Logo from '../components/Logo'

type Profile = { first_name: string; last_name: string; current_level: number; status: string; photo_path: string | null }
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString('fr-FR') : null)

export default function Dashboard() {
  const { session, roles, signOut } = useAuth()
  const [p, setP] = useState<Profile | null>(null)
  const [paidUntil, setPaidUntil] = useState<string | null>(null)
  const [certs, setCerts] = useState(0); const [notifs, setNotifs] = useState(0)
  const [levelTitle, setLevelTitle] = useState('')
  const uid = session!.user.id

  useEffect(() => { (async () => {
    const { data: pr } = await supabase.from('profiles').select('first_name,last_name,current_level,status,photo_path').eq('id', uid).single()
    setP(pr as Profile | null)
    if (pr) { const { data: l } = await supabase.from('levels').select('title').eq('id', pr.current_level).single(); setLevelTitle(l?.title ?? '') }
    const { data: s } = await supabase.from('subscriptions').select('paid_until').eq('member_id', uid).maybeSingle(); setPaidUntil(s?.paid_until ?? null)
    const c = await supabase.from('certificates').select('id', { count: 'exact', head: true }).eq('member_id', uid).eq('status', 'valid'); setCerts(c.count ?? 0)
    const n = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('read_at', null); setNotifs(n.count ?? 0)
  })() }, [uid])

  const active = paidUntil !== null && new Date(paidUntil) >= new Date(new Date().toDateString())
  return (
    <div className="mx-auto max-w-md space-y-4 p-4">
      <header className="flex items-center justify-between"><Logo className="h-12" />
        <button onClick={signOut} className="btn-ghost !px-3 !py-2" aria-label="Se déconnecter"><LogOut size={18} /></button></header>
      <div className="card"><p className="text-sm text-slate-500">Bonjour</p>
        <h1 className="text-xl font-bold text-ta-dark">{p ? `${p.first_name} ${p.last_name}` : '…'}</h1>
        <p className="mt-1 text-sm">Niveau actuel : <b>{p?.current_level}</b> — {levelTitle}</p>
        {roles.length > 0 && <p className="mt-1 text-xs text-slate-500">Rôle : {roles.includes('admin') ? 'Administrateur' : roles.includes('trainer') ? 'Encadreur' : 'Apprenant'}</p>}</div>
      <div className="card"><h2 className="font-semibold">Abonnement</h2>
        {active ? <p className="text-green-700">Actif jusqu’au {fmt(paidUntil)}</p>
          : <p className="text-amber-700">{paidUntil ? `Expiré le ${fmt(paidUntil)}. Votre profil, portfolio, résultats et certificats restent conservés ; l’accès aux nouveaux cours est suspendu jusqu’au renouvellement.` : 'Aucun paiement confirmé pour le moment. Un paiement n’est pris en compte qu’après confirmation.'}</p>}</div>
      <div className="grid grid-cols-2 gap-3">
        <div className="card text-center"><p className="text-2xl font-bold text-ta">{certs}</p><p className="text-sm">Certificats</p></div>
        <div className="card text-center"><p className="text-2xl font-bold text-ta">{notifs}</p><p className="text-sm">Notifications non lues</p></div></div>
      <div className="card text-sm text-slate-600">Cours, groupes, calendrier, évaluations, paiements, portfolio et projets seront ajoutés aux étapes suivantes du plan (voir docs/PLAN.md).</div>
    </div>)
}
