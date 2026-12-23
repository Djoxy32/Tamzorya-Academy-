import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, dt, Empty, ErrorBox, Loading, q, useLoad } from './ui'
import { useT } from './i18n'

const MODE: any = { onsite: 'Présentiel', online: 'En ligne', hybrid: 'Hybride' }

export default function Ateliers() {
  const { t, loc } = useT()
  const [tab, setTab] = useState('up'); const [open, setOpen] = useState<string | null>(null); const [err, setErr] = useState('')
  const { data, loading, error, reload } = useLoad(() => q(supabase.rpc('workshops_feed')))
  if (loading || !data) return <Loading />
  const now = Date.now()
  const list = data.filter((w: any) => (tab === 'mine' ? w.my_registered : new Date(w.ends_at ?? w.starts_at).getTime() >= now - 36e5 && w.status !== 'cancelled'))
  async function join(w: any, team?: number) { setErr(''); const { error } = await supabase.rpc('join_workshop', { p_workshop: w.id, p_team: team ?? null }); if (error) setErr(error.message); else reload() }
  async function leave(w: any) { if (!confirm('Se désinscrire de cet atelier ?')) return; await supabase.rpc('leave_workshop', { p_workshop: w.id }); reload() }
  return (
    <div className="space-y-4 p-4">
      <h1 className="text-xl font-bold text-ta-dark">{t('workshops_title')}</h1>
      <p className="text-sm text-slate-500">Séances pratiques individuelles ou collectives (équipes de 2 à 4 personnes).</p>
      <div className="flex gap-2">{[['up', t('upcoming')], ['mine', t('mine')]].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-full px-3 py-2 text-sm ${tab === k ? 'bg-ta text-white' : 'bg-white'}`}>{l}</button>)}</div>
      <ErrorBox msg={error || err} />
      {!list.length && <Empty text="Aucun atelier pour le moment." />}
      {list.map((w: any) => {
        const full = w.capacity && w.participants >= w.capacity && !w.my_registered
        return (
          <div key={w.id} className="card space-y-2">
            <div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{loc(w, 'title')}</h2><Badge tone={w.kind === 'collective' ? 'blue' : 'slate'}>{w.kind === 'collective' ? 'Collectif' : 'Individuel'}</Badge></div>
            <p className="text-sm">{dt(w.starts_at)}{w.ends_at ? ` → ${dt(w.ends_at)}` : ''} · {MODE[w.mode]}{w.location ? ` · 📍 ${w.location}` : ''}</p>
            {w.trainer_name && <p className="text-xs text-slate-500">Formateur : {w.trainer_name}</p>}
            {w.level_id && <p className="text-xs text-slate-500">À partir du niveau {w.level_id}</p>}
            {w.description && <p className="text-sm text-slate-600">{w.description}</p>}
            {w.objectives && <p className="text-sm"><b>Objectifs :</b> {w.objectives}</p>}
            {w.meeting_url && w.my_registered && <a className="text-sm font-semibold text-ta underline" href={w.meeting_url} target="_blank" rel="noreferrer">Rejoindre la réunion</a>}
            <p className="text-xs text-slate-500">{w.participants}{w.capacity ? `/${w.capacity}` : ''} inscrit(s)</p>
            {w.status === 'cancelled' && <Badge tone="red">Annulé</Badge>}
            {w.status === 'published' && (w.my_registered
              ? <div className="space-y-2"><Badge tone="green">Inscrit{w.my_team ? ` · ${t('team')} ${w.my_team}` : ''}</Badge>
                  {w.kind === 'collective' && <button className="block text-sm font-semibold text-ta" onClick={() => setOpen(open === w.id ? null : w.id)}>{open === w.id ? '▲' : '👥'} {t('team')}</button>}
                  {open === w.id && <Teams w={w} onChange={reload} onSwitch={(n: number) => join(w, n)} />}
                  <button className="text-sm text-red-600" onClick={() => leave(w)}>{t('leave')}</button></div>
              : full ? <Badge tone="amber">{t('full')}</Badge>
              : w.kind === 'collective'
                ? <div className="flex gap-2"><button className="btn-primary flex-1 !py-2" onClick={() => join(w)}>{t('register')} (nouvelle équipe)</button><button className="btn-ghost !py-2" onClick={() => setOpen(open === w.id + '-j' ? null : w.id + '-j')}>Rejoindre une équipe</button></div>
                : <button className="btn-primary w-full !py-2" onClick={() => join(w)}>{t('register')}</button>)}
            {open === w.id + '-j' && <Teams w={w} onSwitch={(n: number) => join(w, n)} />}
          </div>)
      })}
    </div>)
}

function Teams({ w, onSwitch }: any) {
  const { t } = useT()
  const { data } = useLoad(() => q(supabase.rpc('workshop_teams', { p_workshop: w.id })))
  if (!data) return <Loading />
  const teams: any = {}; data.forEach((x: any) => { (teams[x.team_no ?? 0] ||= []).push(x) })
  return (<div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm">
    {Object.keys(teams).length === 0 && <p className="text-slate-500">Aucune équipe pour l’instant.</p>}
    {Object.entries(teams).map(([n, ms]: any) => (
      <div key={n}><p className="font-semibold">{t('team')} {n} <span className="font-normal text-slate-500">({ms.length}/{w.team_max})</span></p>
        <p>{ms.map((m: any) => (m.is_me ? 'Moi' : m.member_name)).join(', ')}</p>
        {ms.length < w.team_max && !ms.some((m: any) => m.is_me) && <button className="mt-1 text-xs font-semibold text-ta" onClick={() => onSwitch(Number(n))}>Rejoindre cette équipe</button>}</div>))}
  </div>)
}
