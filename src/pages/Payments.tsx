import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { addDays, day, Empty, ErrorBox, fc, FileLink, Loading, Page, PayBadge, q, today, uploadFile, useLoad, useMe } from './ui'

const METHODS = ['M-Pesa', 'Airtel Money', 'Orange Money', 'Espèces', 'Autre']

export default function Payments() {
  const { profile: p, active, paidUntil, reload: reloadMe } = useMe()
  const { data, loading, error, reload } = useLoad(async () => ({
    pays: await q(supabase.from('payments').select('*').eq('member_id', p.id).order('created_at', { ascending: false })),
    fee: Number(((await q(supabase.from('app_settings').select('value').eq('key', 'weekly_fee_fc').maybeSingle())) as any)?.value ?? 5000),
  }), [p.id])
  const [weeks, setWeeks] = useState(1); const [method, setMethod] = useState(METHODS[0]); const [ref, setRef] = useState(''); const [file, setFile] = useState<File | null>(null)
  const [err, setErr] = useState(''); const [ok, setOk] = useState(''); const [busy, setBusy] = useState(false)
  if (loading || !data) return <Loading />
  const start = paidUntil && paidUntil >= today() ? addDays(paidUntil, 1) : today()
  async function declare() {
    setErr(''); setOk(''); setBusy(true)
    try {
      if (!ref.trim()) throw new Error('Indiquez la référence de la transaction (ou le reçu).')
      const proof = file ? await uploadFile('payment-proofs', p.id, file) : null
      const { error } = await supabase.from('payments').insert({ member_id: p.id, amount_fc: weeks * data!.fee, currency: 'CDF', period_start: start, period_end: addDays(start, weeks * 7 - 1), method, reference: ref.trim(), proof_path: proof })
      if (error) throw error
      setOk('Paiement déclaré. Il sera pris en compte uniquement après confirmation par l’administration.'); setRef(''); setFile(null); reload(); reloadMe()
    } catch (e: any) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page title="Paiements">
      <div className="card"><p className="text-sm">Contribution de référence : <b>{fc(data.fee)}</b> par semaine.</p>
        <p className="mt-1 text-sm">{active ? <>Abonnement actif jusqu’au <b>{day(paidUntil)}</b>.</> : 'Abonnement inactif.'}</p></div>
      <div className="card space-y-3"><h2 className="font-semibold">Déclarer un paiement</h2>
        <p className="text-xs text-slate-500">Les moyens de paiement officiels et le contact de confirmation sont communiqués par l’administration. Un paiement n’est valide qu’après confirmation ; rien n’est validé automatiquement.</p>
        <label className="block text-sm">Nombre de semaines
          <select className="input mt-1" value={weeks} onChange={e => setWeeks(Number(e.target.value))}>{[1, 2, 3, 4, 8, 12].map(n => <option key={n} value={n}>{n} semaine{n > 1 ? 's' : ''} — {fc(n * data.fee)}</option>)}</select></label>
        <p className="text-xs text-slate-500">Période couverte : du {day(start)} au {day(addDays(start, weeks * 7 - 1))}.</p>
        <select className="input" value={method} onChange={e => setMethod(e.target.value)}>{METHODS.map(m => <option key={m}>{m}</option>)}</select>
        <input className="input" placeholder="Référence de transaction / n° de reçu" value={ref} onChange={e => setRef(e.target.value)} />
        <label className="block text-sm">Preuve de paiement (capture, optionnelle)<input type="file" accept="image/*,application/pdf" className="mt-1 block w-full text-sm" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
        <ErrorBox msg={err || error} />{ok && <p className="text-sm text-green-700">{ok}</p>}
        <button className="btn-primary w-full" disabled={busy} onClick={declare}>{busy ? 'Envoi…' : 'Déclarer mon paiement'}</button></div>
      <h2 className="font-semibold">Historique</h2>
      {!data.pays.length ? <Empty text="Aucun paiement enregistré." /> : data.pays.map((x: any) => (
        <div key={x.id} className="card space-y-1 text-sm"><div className="flex items-center justify-between"><b>{fc(x.amount_fc)}</b><PayBadge s={x.status} /></div>
          <p>{day(x.period_start)} → {day(x.period_end)} — {x.method}</p><p className="text-xs text-slate-500">Réf. {x.reference ?? '—'}{x.note ? ` — ${x.note}` : ''}</p>
          {x.proof_path && <FileLink bucket="payment-proofs" path={x.proof_path} label="Voir ma preuve" />}</div>))}
    </Page>)
}
