import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AdminMembers from './AdminMembers'
import AdminTeam from './AdminTeam'
import AdminFinance from './AdminFinance'
import AdminWorks from './AdminWorks'
import AdminOffers from './AdminOffers'
import AdminWorkshops from './AdminWorkshops'
import AdminAssess from './AdminAssess'
import AdminProjects from './AdminProjects'
import AdminPostes from './AdminPostes'
import { dt, Empty, ErrorBox, fc, Loading, Page, q, useLoad, useMe } from './ui'

const TABS: [string, string][] = [['membres', 'Membres'], ['equipe', 'Formateurs'], ['finance', 'Finance'], ['contenu', 'Travaux'], ['ateliers', 'Ateliers'], ['offres', 'Offres'], ['evals', 'Corrections'], ['projets', 'Projets'], ['postes', 'Personnel'], ['params', 'Paramètres'], ['audit', 'Audit']]

export default function Admin() {
  const { isAdmin } = useMe()
  const [tab, setTab] = useState(useSearchParams()[0].get('tab') || 'membres')
  if (!isAdmin) return <Page title="Administration"><Empty text="Accès réservé au superadministrateur." /></Page>
  return (
    <Page title="Administration">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">{TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${tab === k ? 'bg-ta text-white' : 'bg-white'}`}>{l}</button>)}</div>
      {tab === 'membres' && <AdminMembers />}
      {tab === 'equipe' && <AdminTeam />}
      {tab === 'finance' && <AdminFinance />}
      {tab === 'contenu' && <AdminWorks />}
      {tab === 'ateliers' && <AdminWorkshops />}
      {tab === 'offres' && <AdminOffers />}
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
    {s.members !== undefined && <><h2 className="font-semibold">Membres</h2><div className="grid grid-cols-2 gap-3">
      <Stat label="Membres" v={s.members} /><Stat label="Comptes actifs" v={s.active} /><Stat label="Comptes inactifs" v={s.inactive} /><Stat label="Abonnements en cours" v={s.subscribed} />
      <Stat label="Abonnements expirés" v={s.expired} /><Stat label="Inscriptions (7 jours)" v={s.signups_7d} /><Stat label="Travaux à corriger" v={s.works_pending} /><Stat label="Certificats valides" v={s.certificates} /></div>
      <div className="card"><h2 className="mb-2 font-semibold">Membres par niveau</h2>{Object.entries(s.by_level).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, v]: any) => (
        <div key={k} className="flex items-center gap-2 text-sm"><span className="w-16">Niveau {k}</span><div className="h-3 flex-1 overflow-hidden rounded bg-slate-100"><div className="h-full bg-ta" style={{ width: `${s.members ? (v * 100) / s.members : 0}%` }} /></div><span className="w-8 text-right">{v}</span></div>))}</div></>}
    {s.revenue_total !== undefined && <><h2 className="font-semibold">Finances (données réelles)</h2><div className="grid grid-cols-2 gap-3">
      <Stat label="Encaissé (confirmé)" v={fc(s.revenue_total)} /><Stat label="Déclaré, non confirmé" v={fc(s.declared_amount)} /><Stat label="Encaissé — 7 jours" v={fc(s.revenue_week)} /><Stat label="Encaissé — 30 jours" v={fc(s.revenue_month)} /><Stat label="Paiements à confirmer" v={s.pending_payments} /></div>
      <div className="card text-sm"><h2 className="mb-1 font-semibold">Répartition des formules (confirmées)</h2>{s.by_plan.length ? s.by_plan.map((x: any, i: number) => <p key={i} className="flex justify-between"><span>{x.plan}</span><b>{x.count} · {fc(x.amount)}</b></p>) : <p className="text-slate-500">Aucun paiement confirmé.</p>}</div></>}
  </div>)
}

function Plans() {
  const { data, loading, reload } = useLoad(() => q(supabase.from('subscription_plans').select('*').order('position')))
  async function edit(p: any) {
    const cdf = prompt(`Prix en FC — ${p.name_fr}`, String(p.price_cdf)); if (cdf === null) return
    const usd = prompt('Prix en USD (laisser vide si aucun)', p.price_usd ?? ''); if (usd === null) return
    const days = prompt('Durée en jours', String(p.days)); if (days === null) return
    const { error } = await supabase.from('subscription_plans').update({ price_cdf: Number(cdf), price_usd: usd.trim() ? Number(usd) : null, days: Number(days) }).eq('id', p.id); if (error) alert(error.message); reload()
  }
  async function toggle(p: any) { await supabase.from('subscription_plans').update({ is_active: !p.is_active }).eq('id', p.id); reload() }
  if (loading) return <Loading />
  return (<div className="space-y-2"><h2 className="font-semibold">Formules d’abonnement</h2><p className="text-xs text-slate-500">Aucune conversion automatique : chaque prix est fixé par vous.</p>
    {(data ?? []).map((p: any) => <div key={p.id} className="card flex items-center justify-between text-sm"><div><b>{p.name_fr}</b> · {p.days} jours<br />{fc(p.price_cdf)}{p.price_usd ? ` · ${p.price_usd} USD` : ''}{!p.is_active && ' · désactivée'}</div><div className="space-x-3 font-semibold text-ta"><button onClick={() => edit(p)}>Modifier</button><button onClick={() => toggle(p)}>{p.is_active ? 'Désactiver' : 'Activer'}</button></div></div>)}</div>)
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
  return (<div className="space-y-3"><Plans /><ErrorBox msg={error || err} />
    <h2 className="font-semibold">Réglages</h2><p className="text-xs text-slate-500">Les valeurs « null » sont des décisions encore à prendre (voir docs/POINTS_A_CLARIFIER.md). Modifier la part encadreur change les calculs : à faire avec précaution.</p>
    {(data ?? []).map((r: any) => <button key={r.key} className="card block w-full text-left text-sm" onClick={() => edit(r.key, r.value)}><b>{r.key}</b> = {JSON.stringify(r.value)}{r.note && <span className="block text-xs text-slate-500">{r.note}</span>}</button>)}
    <p className="text-xs text-slate-500">Logo, images, textes et contacts sont, dans cette version, modifiés dans le code (fichiers du dépôt).</p></div>)
}

function Audit() {
  const { data, loading, error } = useLoad(() => q(supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(100)))
  if (loading) return <Loading />
  return (<div className="space-y-2"><ErrorBox msg={error} />{!data?.length ? <Empty text="Aucune opération journalisée." /> :
    data.map((l: any) => <div key={l.id} className="card text-xs"><b>{l.action}</b> sur <b>{l.entity}</b> {l.entity_id ? `(${String(l.entity_id).slice(0, 8)}…)` : ''}<br />{dt(l.created_at)} — par {String(l.actor_id ?? 'système').slice(0, 8)}</div>)}</div>)
}
