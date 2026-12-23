import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Report } from './Trainer'
import { ReceiptView } from './Payments'
import { addDays, day, downloadCsv, Empty, ErrorBox, fc, FileLink, fullName, Loading, MemberPicker, notifyUser, PayBadge, q, today, useLoad, useMe } from './ui'

const METHODS = ['M-Pesa', 'Airtel Money', 'Orange Money', 'Espèces', 'Autre']

export default function AdminFinance() {
  const [sec, setSec] = useState('confirmer')
  const S: [string, string][] = [['confirmer', 'À confirmer'], ['saisie', 'Saisir'], ['echeances', 'Échéances'], ['repartition', 'Répartitions'], ['depenses', 'Dépenses'], ['rapport', 'Rapport']]
  return (<div className="space-y-3">
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4">{S.map(([k, l]) => <button key={k} onClick={() => setSec(k)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs ${sec === k ? 'bg-ta-dark text-white' : 'bg-white'}`}>{l}</button>)}</div>
    {sec === 'confirmer' && <Confirm />}{sec === 'saisie' && <Record />}{sec === 'echeances' && <Due />}{sec === 'repartition' && <Split />}{sec === 'depenses' && <Expenses />}{sec === 'rapport' && <ReportTab />}
  </div>)
}

function Confirm() {
  const [st, setSt] = useState('pending')
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('payments').select('*,profiles(first_name,last_name,phone),receipts(*)').eq('status', st).order('created_at', { ascending: false }).limit(50)), [st])
  const [err, setErr] = useState(''); const [rc, setRc] = useState<any>(null)
  async function set(p: any, status: string) {
    const label: any = { confirmed: 'CONFIRMER ce paiement (vérifié et reçu)', failed: 'REFUSER ce paiement', cancelled: 'ANNULER ce paiement', refunded: 'marquer ce paiement comme REMBOURSÉ' }
    if (!confirm(`Voulez-vous ${label[status]} — ${fc(p.amount_fc)} ?`)) return
    let note = p.note
    if (status === 'refunded' || status === 'cancelled' || status === 'failed') { note = prompt('Motif (obligatoire) :') ?? ''; if (!note.trim()) return }
    const { error } = await supabase.from('payments').update({ status, note }).eq('id', p.id)
    if (error) return setErr(error.message)
    if (status === 'confirmed') await notifyUser(p.member_id, 'payment_confirmed', 'Paiement confirmé', `${fc(p.amount_fc)} — jusqu’au ${day(p.period_end)}`)
    reload()
  }
  return (<div className="space-y-2">
    <select className="input" value={st} onChange={e => setSt(e.target.value)}><option value="pending">En attente</option><option value="confirmed">Confirmés (remboursement possible)</option><option value="failed">Refusés</option><option value="cancelled">Annulés</option><option value="refunded">Remboursés</option></select>
    <ErrorBox msg={error || err} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucun paiement." /> : data.map((p: any) => (
      <div key={p.id} className="card space-y-1 text-sm"><div className="flex items-center justify-between"><b>{fullName(p.profiles)}</b><PayBadge s={p.status} /></div>
        <p>{fc(p.amount_fc)} — {p.method} — réf. {p.reference ?? '—'}</p><p className="text-slate-500">{day(p.period_start)} → {day(p.period_end)} — {p.profiles?.phone}</p>{p.note && <p className="text-xs">Note : {p.note}</p>}
        {p.proof_path && <FileLink bucket="payment-proofs" path={p.proof_path} label="Voir la preuve" />}
        <div className="flex flex-wrap gap-2 pt-1">
          {p.status === 'pending' && <><button className="btn-primary !px-3 !py-2" onClick={() => set(p, 'confirmed')}>Confirmer</button><button className="btn-ghost !px-3 !py-2" onClick={() => set(p, 'failed')}>Refuser</button><button className="btn-ghost !px-3 !py-2" onClick={() => set(p, 'cancelled')}>Annuler</button></>}
          {p.status === 'confirmed' && <button className="btn-ghost !px-3 !py-2" onClick={() => set(p, 'refunded')}>Rembourser</button>}{p.receipts && <button className="btn-ghost !px-3 !py-2" onClick={() => setRc(p)}>🧾 Reçu</button>}
        </div></div>))}
    {rc && <ReceiptView r={rc.receipts} holder={fullName(rc.profiles)} status={rc.status} onClose={() => setRc(null)} />}
    <p className="text-xs text-slate-500">Règles de remboursement : non définies dans la politique financière (point à clarifier) — chaque remboursement est tracé avec son motif.</p>
  </div>)
}

function Record() {
  const [m, setM] = useState<any>(null); const [planId, setPlanId] = useState(''); const [cur, setCur] = useState('CDF'); const [method, setMethod] = useState(METHODS[0]); const [ref, setRef] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState('')
  const { data: plans } = useLoad(() => q(supabase.from('subscription_plans').select('*').eq('is_active', true).order('position')))
  const plan = (plans ?? []).find((x: any) => x.id === (planId || plans?.[0]?.id))
  async function save() {
    setErr(''); setOk('')
    const cash = method === 'Espèces'
    if (!plan) return setErr('Aucune formule disponible.')
    if (!cash && !ref.trim()) return setErr('La référence de la transaction Mobile Money est obligatoire (traçabilité).')
    if (!confirm(`Enregistrer un paiement CONFIRMÉ (${plan.name_fr}) pour ${fullName(m)} ?`)) return
    const { error } = await supabase.from('payments').insert({ member_id: m.id, plan_id: plan.id, currency: cur, amount_fc: plan.price_cdf, period_start: today(), period_end: today(), method, reference: ref.trim() || (cash ? 'ESP-' + today() : null), note: cash ? 'Espèces reçues en main propre' : null, status: 'confirmed' })
    if (error) return setErr(error.message)
    await notifyUser(m.id, 'payment_confirmed', 'Paiement confirmé', plan.name_fr)
    setOk('Paiement enregistré, confirmé, reçu généré.'); setM(null); setRef('')
  }
  return (<div className="card space-y-3"><h2 className="font-semibold">Enregistrer un paiement reçu</h2>
    {m ? <><p className="text-sm"><b>{fullName(m)}</b> — {m.phone}</p>
      <select className="input" value={plan?.id ?? ''} onChange={e => { setPlanId(e.target.value); setCur('CDF') }}>{(plans ?? []).map((x: any) => <option key={x.id} value={x.id}>{x.name_fr} — {fc(x.price_cdf)}{x.price_usd ? ` / ${x.price_usd} USD` : ''}</option>)}</select>
      {plan?.price_usd && <div className="grid grid-cols-2 gap-2">{['CDF', 'USD'].map(c => <button key={c} onClick={() => setCur(c)} className={cur === c ? 'btn-primary !py-2' : 'btn-ghost !py-2'}>Payé en {c}</button>)}</div>}
      <select className="input" value={method} onChange={e => setMethod(e.target.value)}>{METHODS.map(x => <option key={x}>{x}</option>)}</select>
      <input className="input" placeholder={method === 'Espèces' ? 'N° de reçu (facultatif pour les espèces)' : 'Référence de la transaction (obligatoire)'} value={ref} onChange={e => setRef(e.target.value)} />
      <ErrorBox msg={err} /><div className="grid grid-cols-2 gap-2"><button className="btn-primary" onClick={save}>Enregistrer</button><button className="btn-ghost" onClick={() => setM(null)}>Annuler</button></div></>
      : <MemberPicker onPick={setM} />}
    {ok && <p className="text-sm text-green-700">{ok}</p>}
    <p className="text-xs text-slate-500">Montant et période sont calculés côté serveur selon la formule. Aucune intégration Mobile Money automatique : validation manuelle.</p></div>)
}

function Due() {
  const { data, loading } = useLoad(async () => ({
    ms: await q(supabase.from('profiles').select('id,first_name,last_name,phone,current_level').eq('status', 'active').eq('account_type', 'member').order('last_name').limit(500)),
    subs: await q(supabase.from('subscriptions').select('member_id,paid_until')),
  }))
  const [msg, setMsg] = useState('')
  if (loading || !data) return <Loading />
  const lim = addDays(today(), 3)
  const rows = data.ms.map((m: any) => ({ m, until: data.subs.find((s: any) => s.member_id === m.id)?.paid_until ?? null })).filter((r: any) => !r.until || r.until <= lim).sort((a: any, b: any) => String(a.until ?? '').localeCompare(String(b.until ?? '')))
  async function remind(r: any) { await notifyUser(r.m.id, 'payment_reminder', 'Rappel de paiement', r.until && r.until >= today() ? `Votre abonnement expire le ${day(r.until)}.` : 'Votre abonnement a expiré. Renouvelez pour retrouver l’accès aux nouveaux cours.'); setMsg('Rappel envoyé à ' + fullName(r.m)) }
  return (<div className="space-y-2">{msg && <p className="text-sm text-green-700">{msg}</p>}{!rows.length ? <Empty text="Aucune échéance proche." /> : rows.map((r: any) => (
    <div key={r.m.id} className="card flex items-center justify-between text-sm"><div><b>{fullName(r.m)}</b><p className="text-slate-500">{r.until ? (r.until >= today() ? `Expire le ${day(r.until)}` : `Expiré le ${day(r.until)}`) : 'Jamais payé'}</p></div><button className="font-semibold text-ta" onClick={() => remind(r)}>Rappeler</button></div>))}</div>)
}

function Split() {
  const { data } = useLoad(() => q(supabase.from('trainer_assignments').select('*,learning_centers(name),profiles!trainer_assignments_trainer_id_fkey(first_name,last_name)').eq('is_active', true)))
  if (!data) return <Loading />
  return (<div className="space-y-2">{data.map((a: any) => <p key={a.id} className="text-xs text-slate-500">Niveau {a.level_id} — {a.learning_centers?.name ?? 'centre non précisé'} : {fullName(a.profiles)}</p>)}<Report asg={data} /></div>)
}

function Expenses() {
  const { profile: me } = useMe()
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('expenses').select('*').order('spent_on', { ascending: false }).limit(100)))
  const [f, setF] = useState({ label: '', amount: '', date: today(), who: '' }); const [err, setErr] = useState('')
  async function add() {
    const { error } = await supabase.from('expenses').insert({ label: f.label.trim(), amount_fc: Number(f.amount), spent_on: f.date, beneficiary: f.who || null, approved_by: me.id })
    if (error) setErr(error.message); else { setF({ ...f, label: '', amount: '', who: '' }); reload() }
  }
  return (<div className="space-y-2"><ErrorBox msg={error || err} />
    <div className="card space-y-2"><input className="input" placeholder="Objet de la dépense" value={f.label} onChange={e => setF({ ...f, label: e.target.value })} /><input className="input" type="number" placeholder="Montant (FC)" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /><input className="input" type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /><input className="input" placeholder="Bénéficiaire" value={f.who} onChange={e => setF({ ...f, who: e.target.value })} /><button className="btn-primary w-full" disabled={!f.label.trim() || !Number(f.amount)} onClick={add}>Enregistrer la dépense</button>
      <p className="text-xs text-slate-500">Conservez la pièce justificative hors application pour l’instant (téléversement de pièces non disponible).</p></div>
    {loading ? <Loading /> : (data ?? []).map((e: any) => <div key={e.id} className="card flex justify-between text-sm"><span>{e.label}<br /><span className="text-slate-500">{day(e.spent_on)} — {e.beneficiary ?? '—'}</span></span><b>{fc(e.amount_fc)}</b></div>)}</div>)
}

function ReportTab() {
  const [from, setFrom] = useState(addDays(today(), -29)); const [to, setTo] = useState(today())
  const { data, loading, error } = useLoad(() => q(supabase.rpc('finance_summary', { p_from: from, p_to: to })), [from, to])
  async function csv() {
    const rows = await q(supabase.from('payments').select('created_at,status,amount_fc,currency,period_start,period_end,method,reference,verified_at,member_id,level_id,center_id,note').gte('period_start', from).lte('period_start', to).order('period_start'))
    downloadCsv(`paiements_${from}_${to}.csv`, [['Créé le', 'Statut', 'Montant', 'Devise', 'Début', 'Fin', 'Moyen', 'Référence', 'Vérifié le', 'Membre', 'Niveau', 'Centre', 'Note'], ...rows.map((r: any) => [r.created_at, r.status, r.amount_fc, r.currency, r.period_start, r.period_end, r.method, r.reference, r.verified_at, r.member_id, r.level_id, r.center_id, r.note])])
  }
  const conf = Number(data?.confirmed ?? 0), exp = Number(data?.expenses ?? 0), tp = Number(data?.trainer_share_pct ?? 40)
  return (<div className="space-y-2">
    <div className="grid grid-cols-2 gap-2"><input className="input" type="date" value={from} onChange={e => setFrom(e.target.value)} /><input className="input" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
    <ErrorBox msg={error} />
    {loading || !data ? <Loading /> : <div className="card space-y-1 text-sm">
      <p>Recettes confirmées : <b>{fc(conf)}</b></p><p>Remboursées : {fc(data.refunded)}</p><p>En attente (non comptées) : {fc(data.pending)}</p>
      <p>Parts encadreurs ({tp} %, base brute provisoire) : {fc(conf * tp / 100)}</p><p>Part TAMZORYA ({100 - tp} %) : {fc(conf * (100 - tp) / 100)}</p><p>Dépenses : {fc(exp)}</p>
      <p className="border-t pt-1">Solde indicatif TAMZORYA : <b>{fc(conf * (100 - tp) / 100 - exp)}</b></p>
      <p className="text-xs text-slate-500">Indicatif : la part de 60 % n’est pas un bénéfice net. La base brute/nette reste à décider.</p></div>}
    <button className="btn-ghost w-full" onClick={csv}>Exporter les paiements (CSV)</button>
  </div>)
}
