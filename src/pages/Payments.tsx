import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'
import { addDays, day, Empty, ErrorBox, fc, FileLink, Loading, Page, PayBadge, q, today, uploadFile, useLoad, useMe } from './ui'
import { useT } from './i18n'

const METHODS = ['M-Pesa', 'Airtel Money', 'Orange Money', 'Espèces', 'Autre']

export function ReceiptView({ r, holder, status, onClose }: any) {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white p-4">
      <style>{`@media print{body *{visibility:hidden}#rcpt,#rcpt *{visibility:visible}#rcpt{position:absolute;left:0;top:0;width:100%}.noprint{display:none!important}}`}</style>
      <div className="noprint mb-3 flex gap-2"><button className="btn-primary flex-1" onClick={() => window.print()}>Imprimer / enregistrer en PDF</button><button className="btn-ghost" onClick={onClose}>Fermer</button></div>
      <div id="rcpt" className="mx-auto max-w-md space-y-3 rounded-2xl border p-6">
        <div className="grid place-items-center"><Logo className="h-24" /></div>
        <h1 className="text-center text-xl font-bold text-ta-dark">REÇU DE PAIEMENT</h1>
        <table className="w-full text-sm"><tbody>
          {[['N° de transaction', r.number], ['Membre', holder], ['Formule', r.plan_name], ['Montant', `${new Intl.NumberFormat('fr-FR').format(r.amount_paid)} ${r.currency}`], ['Équivalent (CDF)', fc(r.amount_fc)], ['Devise', r.currency], ['Date de paiement', day(r.paid_on)], ['Date d’expiration', day(r.valid_until)], ['Statut', status === 'confirmed' || !status ? 'Confirmé' : status === 'refunded' ? 'Remboursé' : status]].map(([k, v]) => <tr key={k} className="border-b"><td className="py-1.5 text-slate-500">{k}</td><td className="py-1.5 text-right font-semibold">{v}</td></tr>)}
        </tbody></table>
        <p className="pt-2 text-center text-xs text-slate-500">TAMZORYA ACADEMY — Apprendre en construisant. Progresser en réalisant.</p>
      </div>
    </div>)
}

export default function Payments() {
  const { profile: p, active, paidUntil, reload: reloadMe } = useMe(); const { t, lang } = useT()
  const { data, loading, error, reload } = useLoad(async () => ({
    pays: await q(supabase.from('payments').select('*,receipts(*)').eq('member_id', p.id).order('created_at', { ascending: false })),
    plans: await q(supabase.from('subscription_plans').select('*').eq('is_active', true).order('position')),
    accounts: ((await q(supabase.from('app_settings').select('value').eq('key', 'payment_accounts').maybeSingle())) as any)?.value ?? [],
  }), [p.id])
  const [planId, setPlanId] = useState(''); const [cur, setCur] = useState('CDF'); const [method, setMethod] = useState(METHODS[0]); const [ref, setRef] = useState(''); const [to, setTo] = useState('')
  const [file, setFile] = useState<File | null>(null); const [err, setErr] = useState(''); const [ok, setOk] = useState(''); const [busy, setBusy] = useState(false); const [rc, setRc] = useState<any>(null)
  if (loading || !data) return <Loading />
  const plan = data.plans.find((x: any) => x.id === (planId || data.plans[0]?.id))
  const start = paidUntil && paidUntil >= today() ? addDays(paidUntil, 1) : today()
  const cash = method === 'Espèces'
  const acc = (data.accounts as any[]).find(a => a.method === method)
  async function declare() {
    setErr(''); setOk(''); setBusy(true)
    try {
      if (!plan) throw new Error('Choisissez une formule.')
      if (!cash && !ref.trim()) throw new Error('Indiquez la référence de la transaction (code reçu par SMS).')
      const proof = file ? await uploadFile('payment-proofs', p.id, file) : null
      const { error } = await supabase.from('payments').insert({ member_id: p.id, plan_id: plan.id, currency: cur, amount_fc: plan.price_cdf, period_start: start, period_end: addDays(start, plan.days - 1), method, reference: ref.trim() || null, note: cash ? `Espèces remises à : ${to.trim() || 'non précisé'}` : null, proof_path: proof })
      if (error) throw error
      setOk('Paiement déclaré. Il sera pris en compte uniquement après confirmation par l’équipe.'); setRef(''); setTo(''); setFile(null); reload(); reloadMe()
    } catch (e: any) { setErr(e.message) }
    setBusy(false)
  }
  const label = (x: any) => (x.status === 'confirmed' && x.period_end < today() ? 'expired' : x.status)
  return (
    <Page title={t('more_sub')}>
      <div className="card"><p className="text-sm">{active ? <>Abonnement actif jusqu’au <b>{day(paidUntil)}</b>.</> : 'Abonnement inactif.'}</p></div>
      <h2 className="font-semibold">{t('plans')}</h2>
      <div className="grid gap-3">{data.plans.map((x: any) => (
        <button key={x.id} onClick={() => { setPlanId(x.id); if (cur === 'USD' && !x.price_usd) setCur('CDF') }} className={`card text-left ${plan?.id === x.id ? 'ring-2 ring-ta' : ''}`}>
          <div className="flex items-center justify-between"><b>{lang === 'en' ? x.name_en : x.name_fr}</b><span className="text-xs text-slate-500">{x.days} {t('days')}</span></div>
          <p className="text-xl font-bold text-ta-dark">{fc(x.price_cdf)}{x.price_usd ? <span className="ml-2 text-base font-semibold text-slate-600">ou {x.price_usd} USD</span> : null}</p></button>))}</div>
      <div className="card space-y-3"><h2 className="font-semibold">{t('pay_declare')}</h2>
        <div className="rounded-xl bg-blue-50 p-3 text-sm"><p className="mb-1 font-semibold text-ta-dark">Où envoyer votre paiement</p>
          {(data.accounts as any[]).map(a => <p key={a.method} className="flex justify-between"><span>{a.method}</span><b className="select-all">{a.number}</b></p>)}
          <p className="flex justify-between"><span>Espèces</span><span className="text-slate-600">remises à l’équipe (caisse / secrétariat)</span></p></div>
        {plan && <p className="text-sm">Montant à payer : <b>{cur === 'USD' && plan.price_usd ? `${plan.price_usd} USD` : fc(plan.price_cdf)}</b> · période du {day(start)} au {day(addDays(start, plan.days - 1))}</p>}
        {plan?.price_usd && <div className="grid grid-cols-2 gap-2">{['CDF', 'USD'].map(c => <button key={c} onClick={() => setCur(c)} className={cur === c ? 'btn-primary !py-2' : 'btn-ghost !py-2'}>{c}</button>)}</div>}
        <select className="input" value={method} onChange={e => setMethod(e.target.value)}>{METHODS.map(m => <option key={m}>{m}</option>)}</select>
        {acc && <p className="text-xs text-slate-500">Envoyez au <b>{acc.number}</b> ({acc.method}), puis saisissez le code de la transaction.</p>}
        {cash ? <><input className="input" placeholder="Remis à (nom de la personne qui a reçu l’argent)" value={to} onChange={e => setTo(e.target.value)} /><input className="input" placeholder="N° de reçu (facultatif)" value={ref} onChange={e => setRef(e.target.value)} /></>
          : <input className="input" placeholder="Code / référence de la transaction (reçu par SMS)" value={ref} onChange={e => setRef(e.target.value)} />}
        <label className="block text-sm">{cash ? 'Photo du reçu (facultatif)' : 'Capture du message de confirmation (recommandée)'}<input type="file" accept="image/*,application/pdf" className="mt-1 block w-full text-sm" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
        <ErrorBox msg={err || error} />{ok && <p className="text-sm text-green-700">{ok}</p>}
        <button className="btn-primary w-full" disabled={busy || !plan} onClick={declare}>{busy ? 'Envoi…' : t('pay_declare')}</button>
        <p className="text-xs text-slate-500">Un abonnement n’est activé qu’après confirmation du paiement. Les tarifs sont fixés par l’administration.</p></div>
      <h2 className="font-semibold">Historique</h2>
      {!data.pays.length ? <Empty text="Aucun paiement enregistré." /> : data.pays.map((x: any) => (
        <div key={x.id} className="card space-y-1 text-sm"><div className="flex items-center justify-between"><b>{x.amount_paid ? `${new Intl.NumberFormat('fr-FR').format(x.amount_paid)} ${x.currency}` : fc(x.amount_fc)}</b>
          {label(x) === 'expired' ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">Expiré</span> : <PayBadge s={x.status} />}</div>
          <p>{day(x.period_start)} → {day(x.period_end)} — {x.method}</p><p className="text-xs text-slate-500">{x.reference ? `Réf. ${x.reference}` : 'Sans référence'}{x.status === 'failed' && x.note ? ` — ${x.note}` : ''}</p>
          {x.proof_path && <FileLink bucket="payment-proofs" path={x.proof_path} label="Voir ma preuve" />}
          {x.receipts && <button className="font-semibold text-ta" onClick={() => setRc(x)}>🧾 {t('receipt')} {x.receipts.number}</button>}</div>))}
      {rc && <ReceiptView r={rc.receipts} holder={`${p.first_name} ${p.last_name}`} status={rc.status} onClose={() => setRc(null)} />}
    </Page>)
}
