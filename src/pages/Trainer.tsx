import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Grader from './Grader'
import { addDays, Badge, day, dt, Empty, ErrorBox, fc, fullName, Loading, Page, q, today, useLoad, useMe } from './ui'

export default function Trainer() {
  const { profile: me, isTrainer, isAdmin } = useMe()
  const [tab, setTab] = useState('apprenants')
  const { data, loading, error } = useLoad(async () => ({
    asg: await q(supabase.from('trainer_assignments').select('*,learning_centers(name)').eq('trainer_id', me.id).eq('is_active', true)),
  }), [me.id])
  if (!isTrainer && !isAdmin) return <Page title="Espace encadreur"><Empty text="Accès réservé aux encadreurs nommés par le fondateur." /></Page>
  if (loading || !data) return <Loading />
  const tabs = [['apprenants', 'Apprenants'], ['presences', 'Présences'], ['corrections', 'Corrections'], ['rapport', 'Rapport 40 %']]
  return (
    <Page title="Espace encadreur">
      <ErrorBox msg={error} />
      <div className="card text-sm">{data.asg.length ? data.asg.map((a: any) => <p key={a.id}>Niveau {a.level_id} — {a.learning_centers?.name ?? 'centre non précisé'}</p>) : 'Aucune affectation active.'}</div>
      <div className="flex gap-2 overflow-x-auto pb-1">{tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${tab === k ? 'bg-ta text-white' : 'bg-white'}`}>{l}</button>)}</div>
      {tab === 'apprenants' && <Learners meId={me.id} />}
      {tab === 'presences' && <Attendance asg={data.asg} meId={me.id} />}
      {tab === 'corrections' && <Grader />}
      {tab === 'rapport' && <Report asg={data.asg} />}
    </Page>)
}

function Learners({ meId }: any) {
  const { data, loading } = useLoad(async () => ({
    ms: await q(supabase.from('profiles').select('id,first_name,last_name,phone,email,current_level,status,center_id').neq('id', meId).order('last_name')),
    vals: await q(supabase.from('level_validations').select('member_id,level_id')),
    res: await q(supabase.from('assessment_results').select('member_id,score,assessments(max_score)')),
  }))
  if (loading || !data) return <Loading />
  if (!data.ms.length) return <Empty text="Aucun apprenant dans votre niveau et votre centre." />
  return <>{data.ms.map((m: any) => {
    const rs = data.res.filter((r: any) => r.member_id === m.id)
    const avg = rs.length ? Math.round(rs.reduce((t: number, r: any) => t + (r.score / (r.assessments?.max_score || 100)) * 100, 0) / rs.length) : null
    return <div key={m.id} className="card text-sm"><div className="flex items-center justify-between"><b>{fullName(m)}</b>{m.status !== 'active' && <Badge tone="red">{m.status}</Badge>}</div>
      <p className="text-slate-500">{m.phone} — {m.email}</p><p>Niveau {m.current_level} — niveaux validés : {data.vals.filter((v: any) => v.member_id === m.id).length} — moyenne : {avg ?? '—'}{avg != null && ' %'}</p></div>
  })}</>
}

function Attendance({ asg, meId }: any) {
  const [ev, setEv] = useState('')
  const { data: events } = useLoad(() => q(supabase.from('events').select('id,title,starts_at,level_id,center_id').lte('starts_at', new Date(Date.now() + 864e5).toISOString()).order('starts_at', { ascending: false }).limit(30)))
  const mine = (events ?? []).filter((e: any) => asg.some((a: any) => a.level_id === e.level_id && (a.center_id ?? null) === (e.center_id ?? null)))
  const cur = mine.find((e: any) => e.id === ev)
  const { data, reload } = useLoad(async () => {
    if (!cur) return null
    let qy: any = supabase.from('profiles').select('id,first_name,last_name').eq('current_level', cur.level_id).neq('id', meId)
    qy = cur.center_id ? qy.eq('center_id', cur.center_id) : qy.is('center_id', null)
    return { ms: await q(qy), att: await q(supabase.from('attendance').select('member_id,status').eq('event_id', cur.id)) }
  }, [ev])
  async function mark(member: string, status: string) { await supabase.from('attendance').upsert({ event_id: ev, member_id: member, status, marked_by: meId }); reload() }
  const L: any = { present: 'Présent', absent: 'Absent', excused: 'Excusé', late: 'En retard' }
  return (<div className="space-y-3">
    <select className="input" value={ev} onChange={e => setEv(e.target.value)}><option value="">Choisir une séance…</option>{mine.map((e: any) => <option key={e.id} value={e.id}>{e.title} — {dt(e.starts_at)}</option>)}</select>
    {!mine.length && <Empty text="Aucune séance récente pour vos niveaux. Créez-en dans l’Agenda." />}
    {data?.ms.map((m: any) => { const s = data.att.find((a: any) => a.member_id === m.id)?.status
      return <div key={m.id} className="card text-sm"><b>{fullName(m)}</b><div className="mt-2 grid grid-cols-4 gap-1">{Object.keys(L).map(k => <button key={k} onClick={() => mark(m.id, k)} className={`rounded-lg px-1 py-2 text-xs ${s === k ? 'bg-ta text-white' : 'bg-slate-100'}`}>{L[k]}</button>)}</div></div> })}
  </div>)
}

export function Report({ asg }: any) {
  const [from, setFrom] = useState(addDays(today(), -27)); const [to, setTo] = useState(today())
  const { data, loading, error } = useLoad(async () => Promise.all(asg.map(async (a: any) => {
    const r = await q(supabase.rpc('weekly_split', { p_level: a.level_id, p_center: a.center_id, p_from: from, p_to: to }))
    return { a, r: r[0] }
  })), [from, to, asg.length])
  return (<div className="space-y-3">
    <div className="grid grid-cols-2 gap-2"><input className="input" type="date" value={from} onChange={e => setFrom(e.target.value)} /><input className="input" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
    <p className="text-xs text-slate-500">Calcul sur les paiements <b>confirmés</b> dont la période couverte commence entre ces dates. Base brute provisoire (la décision brut/net reste à prendre).</p>
    <ErrorBox msg={error} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucune affectation." /> : data.map((x: any) => <div key={x.a.id} className="card text-sm"><b>Niveau {x.a.level_id} — {x.a.learning_centers?.name ?? 'centre non précisé'}</b>
      <p>Membres payants : {x.r?.members_paid ?? 0}</p><p>Collecte confirmée : {fc(x.r?.collected_fc)}</p><p>Part encadreur (40 %) : <b>{fc(x.r?.trainer_fc)}</b></p><p>Part TAMZORYA (60 %) : {fc(x.r?.academy_fc)}</p></div>)}
  </div>)
}
