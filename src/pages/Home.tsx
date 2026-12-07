import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Dashboard from './Dashboard'
import { Stats } from './Admin'
import { fullName, Loading, q, useLoad, useMe } from './ui'

export default function Home() {
  const { isAdmin } = useMe()
  return isAdmin ? <AdminHome /> : <Dashboard />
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
