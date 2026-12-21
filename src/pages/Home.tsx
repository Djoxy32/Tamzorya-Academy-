import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Dashboard from './Dashboard'
import { Stats } from './Admin'
import { fullName, Loading, q, useLoad, useMe } from './ui'

export default function Home() {
  const { isAdmin, isStaff } = useMe()
  return isAdmin ? <AdminHome /> : isStaff ? <StaffHome /> : <Dashboard />
}

function AdminHome() {
  const { profile: p } = useMe()
  const { data: t, loading } = useLoad(() => q(supabase.rpc('todo_counts')))
  const tiles: [string, string, number][] = t ? [
    ['💳 Paiements à confirmer', '/app/admin?tab=finance', t.payments], ['📎 Preuves à corriger', '/app/admin?tab=evals&sec=corr', t.lessons],
    ['📝 Évaluations à corriger', '/app/admin?tab=evals&sec=corr', t.exams], ['✉️ Messages privés non lus', '/app/messages?tab=prives', t.dm]] : []
  return (
    <div className="space-y-4 p-4">
      <div className="card"><p className="text-sm text-slate-500">Espace fondateur</p><h1 className="text-xl font-bold text-ta-dark">{fullName(p)}</h1></div>
      <h2 className="font-semibold">À traiter</h2>
      {loading ? <Loading /> : <div className="grid grid-cols-2 gap-3">{tiles.map(([l, to, n]) => <Link key={l} to={to} className={`card text-center ${n > 0 ? 'border-ta' : 'opacity-60'}`}><p className="text-2xl font-bold text-ta">{n}</p><p className="text-xs">{l}</p></Link>)}</div>}
      <h2 className="font-semibold">Vue d’ensemble</h2>
      <Stats />
    </div>)
}

function StaffHome() {
  const { profile: p, posts, can, perms } = useMe()
  const { data: t, loading } = useLoad(() => q(supabase.rpc('todo_counts')))
  const tiles: [string, string, number][] = t ? [
    ...(can('finance') ? [['💳 Paiements à confirmer', '/app/poste?tab=finance', t.payments] as [string, string, number]] : []),
    ['✉️ Messages privés non lus', '/app/messages?tab=prives', t.dm]] : []
  return (
    <div className="space-y-4 p-4">
      <div className="card"><p className="text-sm text-slate-500">Espace de travail</p><h1 className="text-xl font-bold text-ta-dark">{fullName(p)}</h1><p className="text-sm font-semibold text-ta">{posts.join(' • ') || 'Poste non défini'}</p></div>
      <h2 className="font-semibold">À traiter</h2>
      {loading ? <Loading /> : <div className="grid grid-cols-2 gap-3">{tiles.map(([l, to, n]) => <Link key={l} to={to} className={`card text-center ${n > 0 ? 'border-ta' : 'opacity-60'}`}><p className="text-2xl font-bold text-ta">{n}</p><p className="text-xs">{l}</p></Link>)}</div>}
      <Link to="/app/poste" className="btn-primary w-full">Ouvrir mon espace de travail</Link>
      {!perms.length && <p className="text-sm text-slate-500">Aucune permission n’est encore attachée à votre poste. Contactez le fondateur.</p>}
    </div>)
}
