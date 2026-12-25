import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, day, Empty, ErrorBox, Loading, Modal, q, uploadFile, useLoad, useMe } from './ui'
import { useT } from './i18n'
import Timesheet, { payLabel } from './Timesheet'

export const OKIND: any = { stage: 'Stage', emploi: 'Emploi', prestation: 'Prestation', partenaire: 'Offre partenaire', autre: 'Autre' }
const ORG: any = { tamzorya: 'TAMZORYA ACADEMY', partner: 'Partenaire', external: 'Entité externe' }
const AS: any = { submitted: ['Candidature envoyée', 'amber'], shortlisted: ['Présélectionné(e)', 'blue'], accepted: ['Acceptée', 'green'], rejected: ['Non retenue', 'red'] }

export default function Offers() {
  const { t, loc } = useT(); const { profile: p } = useMe()
  const [kind, setKind] = useState(''); const [sel, setSel] = useState<any>(null)
  const { data, loading, error, reload } = useLoad(() => q(supabase.rpc('offers_feed')))
  if (loading || !data) return <Loading />
  const list = data.filter((o: any) => o.status === 'published' && (!kind || o.kind === kind))
  return (
    <div className="space-y-4 p-4">
      <div><h1 className="text-xl font-bold text-ta-dark">{t('offers_title')}</h1><p className="text-sm text-slate-500">Stages, emplois, prestations et offres de nos partenaires. Visibles et accessibles même sans abonnement actif.</p></div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4"><button onClick={() => setKind('')} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${!kind ? 'bg-ta text-white' : 'bg-white'}`}>Toutes</button>{Object.entries(OKIND).map(([k, v]) => <button key={k} onClick={() => setKind(k)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${kind === k ? 'bg-ta text-white' : 'bg-white'}`}>{v as string}</button>)}</div>
      <ErrorBox msg={error} />
      {!list.length && <Empty text="Aucune offre publiée pour le moment." />}
      {list.map((o: any) => (
        <button key={o.id} onClick={() => setSel(o)} className="card block w-full space-y-1 text-left">
          <div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{loc(o, 'title')}</h2><Badge tone="blue">{OKIND[o.kind]}</Badge></div>
          <p className="text-sm text-slate-600">{o.organization} <span className="text-xs text-slate-400">· {ORG[o.org_type]}</span></p>
          <div className="flex flex-wrap gap-2 text-xs text-slate-500">{o.location && <span>📍 {o.location}</span>}{payLabel(o) && <span>💰 {payLabel(o).split(' · ')[0]}</span>}{o.deadline && <span>⏳ {day(o.deadline)}</span>}{o.min_level && <span>Niveau {o.min_level}+</span>}</div>
          <div>{o.my_status ? <Badge tone={AS[o.my_status][1]}>{AS[o.my_status][0]}</Badge> : o.eligible ? <Badge tone="green">Vous pouvez postuler</Badge> : <Badge tone="slate">{o.reason === 'closed' ? 'Clôturée' : o.reason === 'level' ? `Niveau ${o.min_level} requis` : 'Autre option de parcours'}</Badge>}</div>
        </button>))}
      {sel && <Detail o={sel} meId={p.id} onClose={() => setSel(null)} onDone={() => { setSel(null); reload() }} />}
    </div>)
}

function Detail({ o, meId, onClose, onDone }: any) {
  const { t, loc } = useT()
  const [msg, setMsg] = useState(''); const [links, setLinks] = useState(''); const [files, setFiles] = useState<File[]>([]); const [ok, setOk] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function apply() {
    setErr(''); setBusy(true)
    try {
      const paths: string[] = []; for (const f of files) paths.push(await uploadFile('submissions', meId, f))
      const { error } = await supabase.rpc('apply_offer', { p_offer: o.id, p_message: msg, p_links: links.split('\n').map(x => x.trim()).filter(Boolean), p_files: paths })
      if (error) throw error; onDone()
    } catch (e: any) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Modal title={loc(o, 'title')} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p><b>{OKIND[o.kind]}</b> · {o.organization} <span className="text-slate-400">({ORG[o.org_type]})</span></p>
        {o.location && <p>📍 {o.location}</p>}{payLabel(o) && <p>💰 {payLabel(o)}</p>}{o.positions && <p>Places : {o.positions}</p>}{o.deadline && <p>⏳ Date limite : {day(o.deadline)}</p>}
        {loc(o, 'description') && <p className="whitespace-pre-wrap">{loc(o, 'description')}</p>}
        <div className="rounded-xl bg-slate-50 p-3"><p className="font-semibold">Conditions pour postuler</p>
          <ul className="list-disc pl-5">{o.min_level && <li>Avoir atteint le niveau {o.min_level}</li>}{o.track !== 'all' && <li>Option de parcours : {t('track_' + o.track)}</li>}{!o.min_level && o.track === 'all' && !loc(o, 'conditions') && <li>Aucune condition particulière</li>}</ul>
          {loc(o, 'conditions') && <p className="mt-1 whitespace-pre-wrap">{loc(o, 'conditions')}</p>}</div>
        {o.my_status ? <div className="space-y-3"><p className="rounded-xl bg-green-50 p-3 text-green-800">✅ {AS[o.my_status][0]}</p>{o.my_status === 'accepted' && o.pay_mode === 'hourly' && o.my_app && <><h3 className="font-semibold">Mes heures</h3><Timesheet appId={o.my_app} /></>}</div>
          : !o.eligible ? <p className="rounded-xl bg-amber-50 p-3 text-amber-900">{t('not_eligible')} : {o.reason === 'closed' ? 'offre clôturée.' : o.reason === 'level' ? `niveau ${o.min_level} requis.` : 'cette offre concerne une autre option de parcours.'}</p>
          : <div className="space-y-2">
              <textarea className="input" rows={4} placeholder="Votre message de candidature (motivation, expérience…)" value={msg} onChange={e => setMsg(e.target.value)} />
              <label className="block">CV ou documents (optionnel)<input type="file" multiple className="mt-1 block w-full text-sm" onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label>
              <textarea className="input" rows={2} placeholder="Liens (portfolio, GitHub…) — un par ligne" value={links} onChange={e => setLinks(e.target.value)} />
              <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={ok} onChange={e => setOk(e.target.checked)} />Je confirme remplir les conditions ci-dessus.</label>
              <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={!ok || busy} onClick={apply}>{busy ? 'Envoi…' : t('apply')}</button></div>}
      </div>
    </Modal>)
}
