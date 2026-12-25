import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { day, Empty, ErrorBox, Loading, q, today, useLoad } from './ui'

export const money = (n: any, cur: string) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(n || 0))} ${cur}`
export const payLabel = (o: any) => {
  if (o.pay_mode === 'hourly' && o.rate) { const est = o.est_hours ? ` · ≈ ${money(o.rate * o.est_hours, o.rate_currency)} pour ${o.est_hours} h` : ''; return `${money(o.rate, o.rate_currency)} / heure${est}` }
  if (o.pay_mode === 'unpaid') return 'Non rémunéré'
  if (o.pay_mode === 'negotiable') return 'À négocier'
  return o.remuneration || ''
}

// Feuille d'heures : le membre saisit, le personnel autorisé approuve et marque « payé ».
export default function Timesheet({ appId, staff }: { appId: string; staff?: boolean }) {
  const { data, loading, error, reload } = useLoad(async () => ({
    rows: await q(supabase.from('offer_timesheets').select('*').eq('application_id', appId).order('work_date', { ascending: false }).order('start_time', { ascending: false })),
    sum: await q(supabase.rpc('timesheet_summary', { p_app: appId })),
  }), [appId])
  const [f, setF] = useState({ date: today(), start: '08:00', end: '12:00', brk: '0', note: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  if (loading || !data) return <Loading />
  const { rows, sum } = data
  async function add() {
    setErr(''); setBusy(true)
    const { error } = await supabase.rpc('log_hours', { p_app: appId, p_date: f.date, p_start: f.start, p_end: f.end, p_break: Number(f.brk) || 0, p_note: f.note })
    setBusy(false); if (error) setErr(error.message); else { setF({ ...f, note: '' }); reload() }
  }
  const act = async (fn: string, args: any) => { const { error } = await supabase.rpc(fn, args); if (error) setErr(error.message); reload() }
  const h = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
  const ST: any = { submitted: ['En attente', 'text-amber-700'], approved: ['Approuvée', 'text-green-700'], rejected: ['Refusée', 'text-red-700'] }
  return (
    <div className="space-y-3 text-sm">
      <ErrorBox msg={error || err} />
      <div className="rounded-xl bg-blue-50 p-3">
        <p className="font-semibold text-ta-dark">Calcul des heures</p>
        <p>Heures facturables = (fin − début − pause), arrondies à {sum.round_minutes} min.<br />Montant = heures approuvées × {money(sum.rate, sum.currency)} / h{sum.max_hours ? `, plafonné à ${sum.max_hours} h` : ''}.</p>
        <div className="mt-2 grid grid-cols-2 gap-1">
          <span>Heures approuvées : <b>{sum.approved_hours} h</b></span><span>En attente : <b>{sum.pending_hours} h</b></span>
          <span>Montant : <b>{money(sum.amount, sum.currency)}</b></span><span>Payé : <b>{money(sum.paid_amount, sum.currency)}</b></span>
          <span className="col-span-2">Reste à payer : <b>{money(sum.due_amount, sum.currency)}</b></span></div></div>
      {!staff && <div className="space-y-2 rounded-xl bg-slate-50 p-3">
        <p className="font-semibold">Ajouter des heures travaillées</p>
        <input className="input" type="date" max={today()} value={f.date} onChange={e => setF({ ...f, date: e.target.value })} />
        <div className="grid grid-cols-3 gap-2"><label className="text-xs">Début<input className="input" type="time" value={f.start} onChange={e => setF({ ...f, start: e.target.value })} /></label>
          <label className="text-xs">Fin<input className="input" type="time" value={f.end} onChange={e => setF({ ...f, end: e.target.value })} /></label>
          <label className="text-xs">Pause (min)<input className="input" type="number" min={0} value={f.brk} onChange={e => setF({ ...f, brk: e.target.value })} /></label></div>
        <input className="input" placeholder="Ce qui a été fait" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} />
        <button className="btn-primary w-full !py-2" disabled={busy} onClick={add}>{busy ? 'Envoi…' : 'Enregistrer ces heures'}</button></div>}
      {!rows.length ? <Empty text="Aucune heure saisie." /> : rows.map((r: any) => (
        <div key={r.id} className="card !p-3"><div className="flex justify-between"><b>{day(r.work_date)} · {r.start_time.slice(0, 5)}–{r.end_time.slice(0, 5)}</b><span className={`font-semibold ${ST[r.status][1]}`}>{ST[r.status][0]}{r.paid ? ' · payée' : ''}</span></div>
          <p className="text-slate-500">Durée {h(r.minutes)} (pause {r.break_minutes} min) → facturable <b>{h(r.billable_minutes)}</b>{r.note ? ` · ${r.note}` : ''}</p>
          <div className="mt-1 flex gap-4 font-semibold text-ta">
            {staff && r.status === 'submitted' && <><button onClick={() => act('review_hours', { p_id: r.id, p_status: 'approved' })}>Approuver</button><button className="text-red-600" onClick={() => act('review_hours', { p_id: r.id, p_status: 'rejected' })}>Refuser</button></>}
            {staff && r.status === 'approved' && <button onClick={() => act('mark_hours_paid', { p_id: r.id, p_paid: !r.paid })}>{r.paid ? 'Annuler « payée »' : 'Marquer payée'}</button>}
            {!staff && r.status === 'submitted' && <button className="text-red-600" onClick={() => act('delete_hours', { p_id: r.id })}>Supprimer</button>}</div></div>))}
    </div>)
}
