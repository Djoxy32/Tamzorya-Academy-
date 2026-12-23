import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, dt, Empty, ErrorBox, Field, Loading, Modal, notifyLevel, q, toIso, useLoad, useMe } from './ui'

const MODE: any = { onsite: 'Présentiel', online: 'En ligne', hybrid: 'Hybride' }
const ST: any = { draft: 'Brouillon', published: 'Publié', cancelled: 'Annulé', done: 'Terminé' }

export default function AdminWorkshops() {
  const { profile: me } = useMe()
  const [form, setForm] = useState<any>(null); const [part, setPart] = useState<any>(null); const [err, setErr] = useState('')
  const { data, loading, error, reload } = useLoad(() => q(supabase.rpc('workshops_feed')))
  async function setStatus(w: any, status: string) {
    const { error } = await supabase.from('workshops').update({ status }).eq('id', w.id); if (error) return setErr(error.message)
    if (status === 'published' && w.level_id) await notifyLevel(w.level_id, null, 'new_session', `Nouvel atelier : ${w.title}`, dt(w.starts_at))
    reload()
  }
  async function del(w: any) { if (!confirm(`Supprimer « ${w.title} » et ses inscriptions ?`)) return; const { error } = await supabase.from('workshops').delete().eq('id', w.id); if (error) setErr(error.message); reload() }
  return (<div className="space-y-3">
    <button className="btn-primary w-full" onClick={() => setForm({})}>+ Créer un atelier</button><ErrorBox msg={error || err} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucun atelier." /> : data.map((w: any) => (
      <div key={w.id} className="card space-y-1 text-sm">
        <div className="flex items-start justify-between gap-2"><b>{w.title}</b><Badge tone={w.status === 'published' ? 'green' : w.status === 'cancelled' ? 'red' : 'amber'}>{ST[w.status]}</Badge></div>
        <p className="text-slate-500">{dt(w.starts_at)} · {MODE[w.mode]} · {w.kind === 'collective' ? `collectif (équipes ≤ ${w.team_max})` : 'individuel'}{w.trainer_name ? ` · ${w.trainer_name}` : ''}</p>
        <p className="text-xs text-slate-500">{w.participants}{w.capacity ? `/${w.capacity}` : ''} participant(s){w.level_id ? ` · niveau ${w.level_id}+` : ''}</p>
        <div className="flex flex-wrap gap-4 font-semibold text-ta">
          {w.status !== 'published' && w.status !== 'done' && <button onClick={() => setStatus(w, 'published')}>Publier</button>}{w.status === 'published' && <><button onClick={() => setStatus(w, 'draft')}>Dépublier</button><button onClick={() => setStatus(w, 'done')}>Terminer</button><button onClick={() => setStatus(w, 'cancelled')}>Annuler</button></>}
          <button onClick={() => setPart(w)}>Participants</button><button onClick={() => setForm(w)}>Modifier</button><button className="text-red-600" onClick={() => del(w)}>Supprimer</button></div></div>))}
    {form && <WForm w={form} meId={me.id} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
    {part && <Part w={part} onClose={() => setPart(null)} />}
  </div>)
}

function WForm({ w, meId, onClose, onDone }: any) {
  const loc = (iso?: string) => (iso ? new Date(new Date(iso).getTime() + 36e5).toISOString().slice(0, 16) : '')
  const [f, setF] = useState<any>({ title: w.title ?? '', title_en: w.title_en ?? '', description: w.description ?? '', objectives: w.objectives ?? '', level_id: w.level_id ?? '', trainer_id: '', starts: loc(w.starts_at), ends: loc(w.ends_at),
    mode: w.mode ?? 'onsite', location: w.location ?? '', meeting_url: w.meeting_url ?? '', capacity: w.capacity ?? '', kind: w.kind ?? 'collective', team_max: w.team_max ?? 4 })
  const [err, setErr] = useState('')
  const { data: trainers } = useLoad(() => q(supabase.from('trainer_assignments').select('trainer_id,profiles!trainer_assignments_trainer_id_fkey(first_name,last_name)').eq('is_active', true)))
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  async function save() {
    const row: any = { title: f.title.trim(), title_en: f.title_en || null, description: f.description || null, objectives: f.objectives || null, level_id: f.level_id ? Number(f.level_id) : null,
      starts_at: toIso(f.starts), ends_at: f.ends ? toIso(f.ends) : null, mode: f.mode, location: f.location || null, meeting_url: f.meeting_url || null, capacity: f.capacity ? Number(f.capacity) : null, kind: f.kind, team_max: Number(f.team_max) }
    if (f.trainer_id) row.trainer_id = f.trainer_id
    const { error } = w.id ? await supabase.from('workshops').update(row).eq('id', w.id) : await supabase.from('workshops').insert({ ...row, created_by: meId, status: 'draft' })
    if (error) setErr(error.message); else onDone()
  }
  const seen = new Set<string>(); const tr = (trainers ?? []).filter((t: any) => !seen.has(t.trainer_id) && seen.add(t.trainer_id))
  return (<Modal title={w.id ? 'Modifier l’atelier' : 'Nouvel atelier'} onClose={onClose}><div className="space-y-3">
    <input className="input" placeholder="Titre" value={f.title} onChange={set('title')} /><input className="input" placeholder="Title (English, optionnel)" value={f.title_en} onChange={set('title_en')} />
    <textarea className="input" rows={3} placeholder="Description" value={f.description} onChange={set('description')} /><textarea className="input" rows={2} placeholder="Objectifs publiés" value={f.objectives} onChange={set('objectives')} />
    <Field label="Début (heure de Kinshasa)"><input className="input" type="datetime-local" value={f.starts} onChange={set('starts')} /></Field><Field label="Fin"><input className="input" type="datetime-local" value={f.ends} onChange={set('ends')} /></Field>
    <select className="input" value={f.mode} onChange={set('mode')}>{Object.entries(MODE).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select>
    <input className="input" placeholder="Lieu" value={f.location} onChange={set('location')} /><input className="input" type="url" placeholder="Lien de réunion" value={f.meeting_url} onChange={set('meeting_url')} />
    <select className="input" value={f.trainer_id} onChange={set('trainer_id')}><option value="">{w.trainer_name ? `Formateur actuel : ${w.trainer_name}` : 'Affecter un formateur…'}</option>{tr.map((t: any) => <option key={t.trainer_id} value={t.trainer_id}>{t.profiles?.first_name} {t.profiles?.last_name}</option>)}</select>
    <div className="grid grid-cols-2 gap-2"><select className="input" value={f.kind} onChange={set('kind')}><option value="collective">Collectif (équipes)</option><option value="individual">Individuel</option></select>
      <select className="input" value={f.team_max} onChange={set('team_max')}>{[2, 3, 4].map(n => <option key={n} value={n}>Équipe ≤ {n}</option>)}</select></div>
    <div className="grid grid-cols-2 gap-2"><input className="input" type="number" min={1} placeholder="Capacité" value={f.capacity} onChange={set('capacity')} />
      <select className="input" value={f.level_id} onChange={set('level_id')}><option value="">Tous niveaux</option>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n}+</option>)}</select></div>
    <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={!f.title.trim() || !f.starts} onClick={save}>Enregistrer</button></div></Modal>)
}

function Part({ w, onClose }: any) {
  const { data, loading, reload } = useLoad(() => q(supabase.rpc('workshop_teams', { p_workshop: w.id })))
  async function mark(m: any, att: string) { await supabase.from('workshop_participants').update({ att }).eq('workshop_id', w.id).eq('member_id', m.member_id); reload() }
  return (<Modal title={`Participants — ${w.title}`} onClose={onClose}><div className="space-y-2 text-sm">
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucun inscrit." /> : data.map((m: any) => (
      <div key={m.member_id} className="card flex items-center justify-between"><span>{m.member_name}{m.team_no ? ` · équipe ${m.team_no}` : ''}</span>
        <select className="input !w-auto !py-1" value={m.att} onChange={e => mark(m, e.target.value)}><option value="registered">Inscrit</option><option value="present">Présent</option><option value="absent">Absent</option></select></div>))}</div></Modal>)
}
