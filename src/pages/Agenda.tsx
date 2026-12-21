import { FormEvent, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, dt, Empty, ErrorBox, Field, Loading, Modal, notifyLevel, Page, q, toIso, useLoad, useMe } from './ui'

const KINDS: any = { course: 'Cours', online: 'Séance en ligne', onsite: 'Séance en présentiel', exam: 'Examen', deadline: 'Date limite', presentation: 'Présentation de projet', meeting: 'Réunion', event: 'Événement' }

export default function Agenda() {
  const { profile: p, isAdmin, isTrainer, can } = useMe()
  const [past, setPast] = useState(false); const [open, setOpen] = useState(false)
  const { data, loading, error, reload } = useLoad(() => {
    const now = new Date().toISOString()
    let qy: any = supabase.from('events').select('*,learning_centers(name)').order('starts_at', { ascending: !past })
    qy = past ? qy.lt('starts_at', now) : qy.gte('starts_at', now)
    return q(qy.limit(100))
  }, [past])
  return (
    <Page title="Agenda" actions={(isAdmin || isTrainer || can('agenda')) && <button className="btn-primary !px-4 !py-2" onClick={() => setOpen(true)}>+ Événement</button>}>
      <div className="flex gap-2"><button className={past ? 'btn-ghost flex-1' : 'btn-primary flex-1'} onClick={() => setPast(false)}>À venir</button><button className={past ? 'btn-primary flex-1' : 'btn-ghost flex-1'} onClick={() => setPast(true)}>Passés</button></div>
      <ErrorBox msg={error} />
      {loading ? <Loading /> : !data?.length ? <Empty text="Aucun événement." /> : data.map((e: any) => (
        <div key={e.id} className="card space-y-1">
          <div className="flex items-center justify-between"><h2 className="font-semibold">{e.title}</h2><Badge tone="blue">{KINDS[e.kind]}</Badge></div>
          <p className="text-sm">{dt(e.starts_at)}{e.ends_at ? ` → ${dt(e.ends_at)}` : ''}</p>
          <p className="text-xs text-slate-500">{e.level_id ? `Niveau ${e.level_id}` : 'Tous niveaux'}{e.learning_centers?.name ? ` — ${e.learning_centers.name}` : ''}</p>
          {e.location && <p className="text-sm">📍 {e.location}</p>}
          {e.meeting_url && <a className="text-sm font-semibold text-ta underline" href={e.meeting_url} target="_blank" rel="noreferrer">Rejoindre la réunion</a>}
          {e.description && <p className="text-sm text-slate-600">{e.description}</p>}
        </div>))}
      {open && <EventForm onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload() }} meId={p.id} isAdmin={isAdmin || can('agenda')} />}
    </Page>)
}

function EventForm({ onClose, onDone, meId, isAdmin }: any) {
  const [f, setF] = useState<any>({ title: '', kind: 'course', starts: '', ends: '', location: '', url: '', level: '1', center: '', desc: '' })
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const { data: centers } = useLoad(() => q(supabase.from('learning_centers').select('id,name').eq('is_active', true)))
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true)
    const level = f.level ? Number(f.level) : null
    const { error } = await supabase.from('events').insert({ title: f.title.trim(), kind: f.kind, starts_at: toIso(f.starts), ends_at: f.ends ? toIso(f.ends) : null, location: f.location || null, meeting_url: f.url || null, level_id: level, center_id: f.center || null, description: f.desc || null, responsible_id: meId, created_by: meId })
    if (error) { setBusy(false); return setErr(error.message.includes('row-level') ? 'Vous ne pouvez créer des événements que pour votre niveau et votre centre.' : error.message) }
    if (level) await notifyLevel(level, f.center || null, 'new_session', 'Nouvel événement : ' + f.title.trim(), f.starts.replace('T', ' '))
    setBusy(false); onDone()
  }
  return (
    <Modal title="Nouvel événement" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <input className="input" required placeholder="Titre" value={f.title} onChange={set('title')} />
        <select className="input" value={f.kind} onChange={set('kind')}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select>
        <Field label="Début (heure de Kinshasa)"><input className="input" required type="datetime-local" value={f.starts} onChange={set('starts')} /></Field>
        <Field label="Fin (optionnel)"><input className="input" type="datetime-local" value={f.ends} onChange={set('ends')} /></Field>
        <input className="input" placeholder="Lieu (présentiel)" value={f.location} onChange={set('location')} />
        <input className="input" type="url" placeholder="Lien de réunion (en ligne)" value={f.url} onChange={set('url')} />
        <select className="input" value={f.level} onChange={set('level')}>{isAdmin && <option value="">Tous les niveaux</option>}{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n}</option>)}</select>
        <select className="input" value={f.center} onChange={set('center')}><option value="">Centre : tous / non précisé</option>{(centers ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <textarea className="input" rows={2} placeholder="Description" value={f.desc} onChange={set('desc')} />
        <ErrorBox msg={err} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Enregistrement…' : 'Créer'}</button>
      </form>
    </Modal>)
}
