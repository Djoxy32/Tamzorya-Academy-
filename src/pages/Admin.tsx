import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AdminMembers from './AdminMembers'
import AdminTeam from './AdminTeam'
import AdminFinance from './AdminFinance'
import AdminContent from './AdminContent'
import AdminAssess from './AdminAssess'
import AdminProjects from './AdminProjects'
import AdminPostes from './AdminPostes'
import { dt, Empty, ErrorBox, fc, Loading, Page, q, useLoad, useMe } from './ui'

const TABS: [string, string][] = [['membres', 'Membres'], ['equipe', 'Encadreurs'], ['finance', 'Finance'], ['contenu', 'Ateliers'], ['evals', 'Évaluations'], ['projets', 'Projets'], ['postes', 'Postes'], ['params', 'Paramètres'], ['audit', 'Audit']]

export default function Admin() {
  const { isAdmin } = useMe()
  const [tab, setTab] = useState(useSearchParams()[0].get('tab') || 'membres')
  if (!isAdmin) return <Page title="Administration"><Empty text="Accès réservé à l’administrateur." /></Page>
  return (
    <Page title="Administration">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">{TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${tab === k ? 'bg-ta text-white' : 'bg-white'}`}>{l}</button>)}</div>
      {tab === 'membres' && <AdminMembers />}
      {tab === 'equipe' && <AdminTeam />}
      {tab === 'finance' && <AdminFinance />}
      {tab === 'contenu' && <AdminContent />}
      {tab === 'evals' && <AdminAssess />}
      {tab === 'projets' && <AdminProjects />}
      {tab === 'postes' && <AdminPostes />}
      {tab === 'params' && <Settings />}
      {tab === 'audit' && <Audit />}
    </Page>)
}

function Stat({ label, v }: any) { return <div className="card text-center"><p className="text-xl font-bold text-ta">{v}</p><p className="text-xs">{label}</p></div> }

export function Stats() {
  const { data: s, loading, error } = useLoad(() => q(supabase.rpc('admin_stats')))
  if (loading || !s) return <><ErrorBox msg={error} /><Loading /></>
  return (<div className="space-y-3">
    <div className="grid grid-cols-2 gap-3">
      <Stat label="Membres" v={s.members} /><Stat label="Actifs" v={s.active} /><Stat label="Suspendus" v={s.suspended} /><Stat label="Désactivés" v={s.deactivated} />
      <Stat label="Encadreurs" v={s.trainers} /><Stat label="Centres actifs" v={s.centers} /><Stat label="Abonnements actifs" v={s.active_subscriptions} /><Stat label="Paiements à confirmer" v={s.pending_payments} />
      <Stat label="Recettes confirmées" v={fc(s.revenue_total)} /><Stat label="Recettes 30 jours" v={fc(s.revenue_30d)} />
      <Stat label="Projets partenaires" v={s.projects_total} /><Stat label="Projets en cours" v={s.projects_active} /><Stat label="Évaluations" v={s.assessments} /><Stat label="Certificats valides" v={s.certificates} />
    </div>
    <div className="card"><h2 className="mb-2 font-semibold">Membres par niveau</h2>{Object.entries(s.by_level).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, v]: any) => (
      <div key={k} className="flex items-center gap-2 text-sm"><span className="w-16">Niveau {k}</span><div className="h-3 flex-1 overflow-hidden rounded bg-slate-100"><div className="h-full bg-ta" style={{ width: `${s.members ? (v * 100) / s.members : 0}%` }} /></div><span className="w-8 text-right">{v}</span></div>))}</div>
  </div>)
}

function Settings() {
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('app_settings').select('*').order('key')))
  const [err, setErr] = useState('')
  async function edit(k: string, cur: any) {
    const v = prompt(`Nouvelle valeur pour « ${k} » (JSON : 5000, "texte", null…)`, JSON.stringify(cur))
    if (v === null) return
    try { const { error } = await supabase.from('app_settings').update({ value: JSON.parse(v), updated_at: new Date().toISOString() }).eq('key', k); if (error) throw error; reload() } catch (e: any) { setErr('Valeur invalide : ' + e.message) }
  }
  if (loading) return <Loading />
  return (<div className="space-y-2"><ErrorBox msg={error || err} />
    <p className="text-xs text-slate-500">Les valeurs « null » sont des décisions encore à prendre (voir docs/POINTS_A_CLARIFIER.md). Modifier la part encadreur change les calculs : à faire avec précaution.</p>
    {(data ?? []).map((r: any) => <button key={r.key} className="card block w-full text-left text-sm" onClick={() => edit(r.key, r.value)}><b>{r.key}</b> = {JSON.stringify(r.value)}{r.note && <span className="block text-xs text-slate-500">{r.note}</span>}</button>)}
    <p className="text-xs text-slate-500">Logo, images, textes et contacts sont, dans cette version, modifiés dans le code (fichiers du dépôt).</p></div>)
}

function Audit() {
  const { data, loading, error } = useLoad(() => q(supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(100)))
  if (loading) return <Loading />
  return (<div className="space-y-2"><ErrorBox msg={error} />{!data?.length ? <Empty text="Aucune opération journalisée." /> :
    data.map((l: any) => <div key={l.id} className="card text-xs"><b>{l.action}</b> sur <b>{l.entity}</b> {l.entity_id ? `(${String(l.entity_id).slice(0, 8)}…)` : ''}<br />{dt(l.created_at)} — par {String(l.actor_id ?? 'système').slice(0, 8)}</div>)}</div>)
}
