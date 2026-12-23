import { Link } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { supabase } from '../lib/supabase'
import Dashboard from './Dashboard'
import { Stats } from './Admin'
import { fullName, Loading, q, useLoad, useMe } from './ui'

export default function Home() {
  const { isAdmin, isStaff } = useMe()
  return isAdmin ? <AdminHome /> : isStaff ? <StaffHome /> : <Dashboard />
}

const Tile = ({ l, to, n }: any) => <Link to={to} className={`card text-center ${n > 0 ? 'border-ta' : 'opacity-60'}`}><p className="text-2xl font-bold text-ta">{n}</p><p className="text-xs">{l}</p></Link>
const AgendaBtn = () => <Link to="/app/agenda" aria-label="Agenda" className="grid h-11 w-11 place-items-center rounded-full bg-ta/10 text-ta"><CalendarDays size={22} /></Link>

function AdminHome() {
  const { profile: p } = useMe()
  const { data: t, loading } = useLoad(() => q(supabase.rpc('todo_counts')))
  return (
    <div className="space-y-4 p-4">
      <div className="card flex items-center justify-between"><div><p className="text-sm text-slate-500">Espace superadministrateur</p><h1 className="text-xl font-bold text-ta-dark">{fullName(p)}</h1></div><AgendaBtn /></div>
      <h2 className="font-semibold">À traiter</h2>
      {loading || !t ? <Loading /> : <div className="grid grid-cols-2 gap-3">
        <Tile l="💳 Paiements à confirmer" to="/app/admin?tab=finance" n={t.payments} /><Tile l="📎 Travaux à corriger" to="/app/admin?tab=evals" n={t.works} />
        <Tile l="📝 Évaluations à corriger" to="/app/admin?tab=evals" n={t.exams} /><Tile l="✉️ Messages non lus" to="/app/messages?tab=prives" n={t.dm} /></div>}
      <h2 className="font-semibold">Vue d’ensemble</h2><Stats />
    </div>)
}

function StaffHome() {
  const { profile: p, posts, can, perms } = useMe()
  const { data: t, loading } = useLoad(() => q(supabase.rpc('todo_counts')))
  return (
    <div className="space-y-4 p-4">
      <div className="card flex items-center justify-between"><div><p className="text-sm text-slate-500">Espace de travail</p><h1 className="text-xl font-bold text-ta-dark">{fullName(p)}</h1><p className="text-sm font-semibold text-ta">{posts.join(' • ') || 'Poste non défini'}</p></div><AgendaBtn /></div>
      <h2 className="font-semibold">À traiter</h2>
      {loading || !t ? <Loading /> : <div className="grid grid-cols-2 gap-3">
        {can('finance') && <Tile l="💳 Paiements à confirmer" to="/app/poste?tab=finance" n={t.payments} />}
        {can('works_review') && <Tile l="📎 Travaux à corriger" to="/app/poste?tab=corrections" n={t.works} />}
        <Tile l="✉️ Messages non lus" to="/app/messages?tab=prives" n={t.dm} /></div>}
      {(can('stats_view') || can('finance')) && <><h2 className="font-semibold">Statistiques</h2><Stats /></>}
      <Link to="/app/poste" className="btn-primary w-full">Ouvrir mon espace de travail</Link>
      {!perms.length && <p className="text-sm text-slate-500">Aucune permission n’est encore attachée à votre poste. Contactez le superadministrateur.</p>}
    </div>)
}
