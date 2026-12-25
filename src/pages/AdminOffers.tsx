import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { OKIND } from './Offers'
import Timesheet, { payLabel } from './Timesheet'
import { Badge, day, Empty, ErrorBox, Field, FileLink, fullName, Loading, Modal, q, useLoad, useMe } from './ui'

const ST: any = { draft: 'Brouillon', published: 'Publiée', closed: 'Clôturée' }
const AS: any = { submitted: 'Reçue', shortlisted: 'Présélectionnée', accepted: 'Acceptée', rejected: 'Refusée' }

export default function AdminOffers() {
  const { profile: me } = useMe()
  const [form, setForm] = useState<any>(null); const [apps, setApps] = useState<any>(null); const [err, setErr] = useState('')
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('offers').select('*,offer_applications(count)').order('created_at', { ascending: false })))
  async function setStatus(o: any, status: string) {
    const { error } = await supabase.from('offers').update({ status }).eq('id', o.id); if (error) return setErr(error.message)
    if (status === 'published') { const r = await supabase.rpc('notify_offer', { p_offer: o.id }); if (!r.error) alert(`${r.data} membre(s) éligible(s) notifié(s).`) }
    reload()
  }
  async function del(o: any) { if (!confirm(`Supprimer « ${o.title} » et ses candidatures ?`)) return; const { error } = await supabase.from('offers').delete().eq('id', o.id); if (error) setErr(error.message); reload() }
  return (<div className="space-y-3">
    <button className="btn-primary w-full" onClick={() => setForm({})}>+ Créer une offre</button><ErrorBox msg={error || err} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucune offre créée." /> : data.map((o: any) => (
      <div key={o.id} className="card space-y-1 text-sm">
        <div className="flex items-start justify-between gap-2"><div><b>{o.title}</b><p className="text-slate-500">{OKIND[o.kind]} · {o.organization}{payLabel(o) ? ` · ${payLabel(o).split(' · ')[0]}` : ''}</p></div><Badge tone={o.status === 'published' ? 'green' : o.status === 'closed' ? 'slate' : 'amber'}>{ST[o.status]}</Badge></div>
        <p className="text-xs text-slate-500">{o.min_level ? `Niveau ${o.min_level}+ · ` : ''}{o.track !== 'all' ? (o.track === 'software' ? 'Web Binaire · ' : 'Forge · ') : ''}{o.deadline ? `jusqu’au ${day(o.deadline)} · ` : ''}{o.offer_applications?.[0]?.count ?? 0} candidature(s)</p>
        <div className="flex flex-wrap gap-4 font-semibold text-ta">
          {o.status !== 'published' && <button onClick={() => setStatus(o, 'published')}>Publier</button>}{o.status === 'published' && <><button onClick={() => setStatus(o, 'closed')}>Clôturer</button><button onClick={() => setStatus(o, 'draft')}>Dépublier</button></>}
          <button onClick={() => setApps(o)}>Candidatures</button><button onClick={() => setForm(o)}>Modifier</button><button className="text-red-600" onClick={() => del(o)}>Supprimer</button></div></div>))}
    {form && <OfferForm o={form} meId={me.id} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
    {apps && <Apps o={apps} onClose={() => { setApps(null); reload() }} />}
  </div>)
}

function OfferForm({ o, meId, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ kind: o.kind ?? 'stage', title: o.title ?? '', title_en: o.title_en ?? '', organization: o.organization ?? 'TAMZORYA ACADEMY', org_type: o.org_type ?? 'tamzorya', description: o.description ?? '', description_en: o.description_en ?? '',
    location: o.location ?? '', remuneration: o.remuneration ?? '', conditions: o.conditions ?? '', conditions_en: o.conditions_en ?? '', min_level: o.min_level ?? '', track: o.track ?? 'all', positions: o.positions ?? '', deadline: o.deadline ?? '', pay_mode: o.pay_mode ?? 'fixed', rate: o.rate ?? '', rate_currency: o.rate_currency ?? 'CDF', est_hours: o.est_hours ?? '', max_hours: o.max_hours ?? '', round_minutes: o.round_minutes ?? 15 })
  const [en, setEn] = useState(false); const [err, setErr] = useState('')
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  async function save() {
    const row: any = { ...f, min_level: f.min_level ? Number(f.min_level) : null, positions: f.positions ? Number(f.positions) : null, deadline: f.deadline || null, rate: f.pay_mode === 'hourly' && f.rate ? Number(f.rate) : null, est_hours: f.est_hours ? Number(f.est_hours) : null, max_hours: f.max_hours ? Number(f.max_hours) : null, round_minutes: Number(f.round_minutes) }
    for (const k of ['title_en', 'description', 'description_en', 'location', 'remuneration', 'conditions', 'conditions_en']) if (row[k] === '') row[k] = null
    const { error } = o.id ? await supabase.from('offers').update(row).eq('id', o.id) : await supabase.from('offers').insert({ ...row, created_by: meId, status: 'draft' })
    if (error) setErr(error.message); else onDone()
  }
  return (<Modal title={o.id ? 'Modifier l’offre' : 'Nouvelle offre'} onClose={onClose}><div className="space-y-3">
    <select className="input" value={f.kind} onChange={set('kind')}>{Object.entries(OKIND).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select>
    <input className="input" placeholder="Titre de l’offre" value={f.title} onChange={set('title')} />
    <div className="grid grid-cols-2 gap-2"><input className="input" placeholder="Organisation" value={f.organization} onChange={set('organization')} />
      <select className="input" value={f.org_type} onChange={set('org_type')}><option value="tamzorya">TAMZORYA</option><option value="partner">Partenaire</option><option value="external">Entité non partenaire</option></select></div>
    <textarea className="input" rows={4} placeholder="Description" value={f.description} onChange={set('description')} />
    <input className="input" placeholder="Lieu" value={f.location} onChange={set('location')} />
    <div className="rounded-xl bg-slate-50 p-3 space-y-2"><p className="text-sm font-semibold">Rémunération</p>
      <select className="input" value={f.pay_mode} onChange={set('pay_mode')}><option value="fixed">Montant fixe / avantages (texte)</option><option value="hourly">À l’heure</option><option value="unpaid">Non rémunéré</option><option value="negotiable">À négocier</option></select>
      {f.pay_mode === 'fixed' && <input className="input" placeholder="Ex. 150 USD forfait, transport pris en charge…" value={f.remuneration} onChange={set('remuneration')} />}
      {f.pay_mode === 'hourly' && <><div className="grid grid-cols-2 gap-2"><input className="input" type="number" min={0} step="0.01" placeholder="Tarif par heure" value={f.rate} onChange={set('rate')} /><select className="input" value={f.rate_currency} onChange={set('rate_currency')}><option>CDF</option><option>USD</option></select></div>
        <div className="grid grid-cols-2 gap-2"><input className="input" type="number" min={0} placeholder="Heures estimées" value={f.est_hours} onChange={set('est_hours')} /><input className="input" type="number" min={0} placeholder="Plafond d’heures (optionnel)" value={f.max_hours} onChange={set('max_hours')} /></div>
        <label className="block text-xs text-slate-600">Arrondi des heures<select className="input mt-1" value={f.round_minutes} onChange={set('round_minutes')}>{[1, 5, 10, 15, 30, 60].map(n => <option key={n} value={n}>{n} minute(s)</option>)}</select></label>
        <p className="text-xs text-slate-500">Heures facturables = (fin − début − pause) arrondies ; montant = heures approuvées × tarif.</p></>}</div>
    <div className="rounded-xl bg-slate-50 p-3 space-y-2"><p className="text-sm font-semibold">Conditions pour postuler</p>
      <select className="input" value={f.min_level} onChange={set('min_level')}><option value="">Aucun niveau minimum</option>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n} atteint</option>)}</select>
      <select className="input" value={f.track} onChange={set('track')}><option value="all">Toutes les options</option><option value="software">Web Binaire uniquement</option><option value="hardware">Forge uniquement</option></select>
      <textarea className="input" rows={3} placeholder="Autres conditions (affichées au candidat)" value={f.conditions} onChange={set('conditions')} /></div>
    <div className="grid grid-cols-2 gap-2"><input className="input" type="number" min={1} placeholder="Nombre de places" value={f.positions} onChange={set('positions')} /><Field label="Date limite"><input className="input" type="date" value={f.deadline} onChange={set('deadline')} /></Field></div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={en} onChange={e => setEn(e.target.checked)} />Version anglaise</label>
    {en && <><input className="input" placeholder="Title (English)" value={f.title_en} onChange={set('title_en')} /><textarea className="input" rows={3} placeholder="Description (English)" value={f.description_en} onChange={set('description_en')} /><textarea className="input" rows={2} placeholder="Conditions (English)" value={f.conditions_en} onChange={set('conditions_en')} /></>}
    <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={!f.title.trim() || !f.organization.trim()} onClick={save}>Enregistrer (brouillon)</button></div></Modal>)
}

function Apps({ o, onClose }: any) {
  const [hrs, setHrs] = useState<string | null>(null)
  const { data, loading, reload } = useLoad(() => q(supabase.from('offer_applications').select('*,profiles(first_name,last_name,phone,email,current_level,track)').eq('offer_id', o.id).order('created_at')))
  async function set(a: any, status: string) { await supabase.from('offer_applications').update({ status }).eq('id', a.id); reload() }
  async function note(a: any) { const n = prompt('Note interne', a.staff_note ?? ''); if (n === null) return; await supabase.from('offer_applications').update({ staff_note: n }).eq('id', a.id); reload() }
  return (<Modal title={`Candidatures — ${o.title}`} onClose={onClose}><div className="space-y-2 text-sm">
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucune candidature." /> : data.map((a: any) => (
      <div key={a.id} className="card space-y-1"><div className="flex justify-between"><b>{fullName(a.profiles)}</b><Badge tone={a.status === 'accepted' ? 'green' : a.status === 'rejected' ? 'red' : 'amber'}>{AS[a.status]}</Badge></div>
        <p className="text-slate-500">Niveau {a.profiles?.current_level} · {a.profiles?.track === 'software' ? 'Web Binaire' : a.profiles?.track === 'hardware' ? 'Forge' : '—'} · {a.profiles?.phone}</p>
        {a.message && <p className="whitespace-pre-wrap rounded bg-slate-50 p-2">{a.message}</p>}
        <div className="flex flex-wrap gap-3">{(a.file_paths ?? []).map((p: string, i: number) => <FileLink key={p} bucket="submissions" path={p} label={`📎 ${i + 1}`} />)}</div>
        {(a.links ?? []).map((l: string) => <a key={l} className="block break-all text-ta underline" href={l} target="_blank" rel="noreferrer">{l}</a>)}
        {a.staff_note && <p className="text-xs">Note : {a.staff_note}</p>}
        <div className="flex flex-wrap gap-3 font-semibold text-ta"><button onClick={() => set(a, 'shortlisted')}>Présélectionner</button><button onClick={() => set(a, 'accepted')}>Accepter</button><button className="text-red-600" onClick={() => set(a, 'rejected')}>Refuser</button><button onClick={() => note(a)}>Note</button>{a.status === 'accepted' && o.pay_mode === 'hourly' && <button onClick={() => setHrs(hrs === a.id ? null : a.id)}>Heures</button>}</div>{hrs === a.id && <Timesheet appId={a.id} staff />}</div>))}
  </div></Modal>)
}
