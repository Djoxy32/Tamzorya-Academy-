import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Cover from './Cover'
import { MAX_VIDEO, uploadVideo } from './Media'
import { Badge, Empty, ErrorBox, Field, Loading, Modal, notifyLevel, q, toIso, uploadFile, useLoad, useMe } from './ui'

const ST: any = { draft: 'Brouillon', scheduled: 'Programmé', published: 'Publié', archived: 'Archivé' }
const TR: any = { all: 'Tous', software: 'Web Binaire', hardware: 'Forge' }
const EXAMPLES = ['Architecture informatique', 'Création d’une clé USB bootable', 'Installation d’un système d’exploitation', 'Configuration d’un environnement informatique', 'Maîtrise du terminal Windows et Linux', 'Installation et configuration de Python', 'Création d’un premier programme Python', 'Automatisation informatique', 'Création d’une base de données SQLite', 'Premier laboratoire de cybersécurité']

export default function AdminWorks() {
  const { profile: me } = useMe()
  const [tr, setTr] = useState('software'); const [lvl, setLvl] = useState('1'); const [form, setForm] = useState<any>(null); const [err, setErr] = useState('')
  const { data: tls, reload: reloadTl } = useLoad(() => q(supabase.from('track_levels').select('*').eq('track', tr)), [tr])
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('courses').select('*').eq('level_id', Number(lvl)).eq('track', tr).order('position').order('created_at')), [lvl, tr])
  const tl = (tls ?? []).find((x: any) => x.level_id === Number(lvl))
  const nextNum = (data ?? []).reduce((m: number, c: any) => Math.max(m, c.position), 0) + 1
  async function rename() {
    const t = prompt(`Titre du niveau ${lvl} (${tr === 'software' ? 'Web Binaire' : tr === 'hardware' ? 'Forge' : 'commun'})`, tl?.title ?? ''); if (!t || !t.trim() || tr === 'all') return
    const s = prompt('Description courte du niveau (facultatif)', tl?.summary ?? '')
    const { error } = await supabase.from('track_levels').upsert({ track: tr, level_id: Number(lvl), title: t.trim(), title_en: tl?.title_en ?? null, summary: s ?? tl?.summary ?? null }, { onConflict: 'track,level_id' })
    if (error) setErr(error.message); else reloadTl()
  }
  async function setStatus(c: any, status: string, publish_at: string | null = null) {
    const { error } = await supabase.from('courses').update({ status, publish_at }).eq('id', c.id); if (error) return setErr(error.message)
    if (status === 'published') await notifyLevel(c.level_id, null, 'new_course', `Nouveau travail : ${c.title}`, undefined, undefined, c.track === 'all' ? null : c.track)
    reload()
  }
  async function schedule(c: any) { const v = prompt('Date et heure de publication (AAAA-MM-JJ HH:MM, heure de Kinshasa)'); if (!v) return; try { await setStatus(c, 'scheduled', toIso(v.trim().replace(' ', 'T'))) } catch { setErr('Format de date invalide.') } }
  async function del(c: any) {
    const n = await supabase.from('work_submissions').select('id', { count: 'exact', head: true }).eq('course_id', c.id)
    if ((n.count ?? 0) > 0) { if (prompt(`${n.count} soumission(s) de membres seront perdues. Tapez SUPPRIMER pour confirmer (ou archivez plutôt).`) !== 'SUPPRIMER') return }
    else if (!confirm(`Supprimer « ${c.title} » ? Définitif.`)) return
    const { error } = await supabase.from('courses').delete().eq('id', c.id); if (error) setErr(error.message); else reload()
  }
  async function move(i: number, d: number) {
    const a = data![i], b = data![i + d]; if (!b) return
    let pa = a.position, pb = b.position; if (pa === pb) pb = pa + d
    await supabase.from('courses').update({ position: pb }).eq('id', a.id); await supabase.from('courses').update({ position: pa }).eq('id', b.id); reload()
  }
  async function seed() {
    if (!confirm('Créer les 10 travaux d’exemple du niveau 1 (titres seulement, en brouillon) ?')) return
    const { error } = await supabase.from('courses').insert(EXAMPLES.map((t, i) => ({ level_id: 1, title: t, position: i + 1, status: 'draft', kind: 'travail', track: tr, created_by: me.id })))
    if (error) setErr(error.message); else reload()
  }
  return (<div className="space-y-3">
    <div className="grid grid-cols-3 gap-2">{[['software', 'Web Binaire'], ['hardware', 'Forge'], ['all', 'Communs']].map(([k, l]) => <button key={k} onClick={() => setTr(k)} className={`rounded-full px-3 py-2 text-sm ${tr === k ? 'bg-ta-dark text-white' : 'bg-white'}`}>{l}</button>)}</div>
    <div className="flex gap-2"><select className="input" value={lvl} onChange={e => setLvl(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n}{(tls ?? []).find((x: any) => x.level_id === n) ? ` — ${(tls ?? []).find((x: any) => x.level_id === n).title}` : ''}</option>)}</select><button className="btn-primary whitespace-nowrap !px-4" onClick={() => setForm({ position: nextNum })}>+ Travail</button></div>
    {tr !== 'all' && <div className="card flex items-center justify-between text-sm"><div><b>Niveau {lvl} — {tl?.title ?? 'sans titre'}</b>{tl?.summary && <p className="text-xs text-slate-500">{tl.summary}</p>}</div><button className="font-semibold text-ta" onClick={rename}>Renommer</button></div>}
    <ErrorBox msg={error || err} />
    {loading ? <Loading /> : !data?.length ? <div className="space-y-2"><Empty text="Aucun travail pour ce niveau et cette option." />{lvl === '1' && tr !== 'all' && <button className="btn-ghost w-full" onClick={seed}>Importer la liste d’exemple du niveau 1 (titres seulement)</button>}</div>
      : data.map((c: any, i: number) => (
        <div key={c.id} className="card space-y-2">
          <div className="flex items-start justify-between gap-2"><div><p className="text-xs text-slate-500">{c.kind === 'projet_final' ? 'Projet final' : `Travail ${String(c.position).padStart(2, '0')}`}</p><h2 className="font-semibold">{c.title}</h2></div><Badge tone={c.status === 'published' ? 'green' : c.status === 'archived' ? 'slate' : 'amber'}>{ST[c.status]}</Badge></div>
          <div className="flex flex-wrap gap-3 text-sm font-semibold text-ta">
            {c.status !== 'published' && c.status !== 'archived' && <button onClick={() => setStatus(c, 'published')}>Publier</button>}
            {c.status === 'draft' && <button onClick={() => schedule(c)}>Programmer</button>}
            {(c.status === 'published' || c.status === 'scheduled') && <button onClick={() => setStatus(c, 'draft')}>Dépublier</button>}
            {c.status === 'archived' ? <button onClick={() => setStatus(c, 'draft')}>Désarchiver</button> : <button onClick={() => setStatus(c, 'archived')}>Archiver</button>}
            <button onClick={() => setForm(c)}>Modifier</button><button onClick={() => move(i, -1)}>↑</button><button onClick={() => move(i, 1)}>↓</button>
            <button className="text-red-600" onClick={() => del(c)}>Supprimer</button></div>
        </div>))}
    {form && <WorkForm c={{ track: tr, ...form }} lvl={Number(lvl)} meId={me.id} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
  </div>)
}

function WorkForm({ c, lvl, meId, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ position: c.position ?? 1, kind: c.kind ?? 'travail', track: c.track ?? 'all',
    title: c.title ?? '', title_en: c.title_en ?? '', objective: c.objective ?? '', objective_en: c.objective_en ?? '', materials: c.materials ?? '', materials_en: c.materials_en ?? '',
    instructions: c.instructions ?? '', instructions_en: c.instructions_en ?? '', mission: c.mission ?? '', mission_en: c.mission_en ?? '', proof_requested: c.proof_requested ?? '', proof_requested_en: c.proof_requested_en ?? '' })
  const [en, setEn] = useState(false); const [cover, setCover] = useState<File | null>(null); const [v1, setV1] = useState<File | null>(null); const [v2, setV2] = useState<File | null>(null)
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  async function save() {
    setBusy(true); setErr('')
    try {
      const row: any = { ...f, position: Number(f.position) || 1 }
      for (const k of Object.keys(row)) if (row[k] === '') row[k] = null
      row.title = f.title.trim()
      if (cover) { if (!cover.type.startsWith('image/') || cover.size > 3 * 1048576) throw new Error('Image uniquement, 3 Mo maximum.'); row.cover_path = await uploadFile('course-files', meId, cover) }
      if (v1) row.video_path = await uploadVideo(meId, v1)
      if (v2) row.demo_video_path = await uploadVideo(meId, v2)
      const { error } = c.id ? await supabase.from('courses').update(row).eq('id', c.id) : await supabase.from('courses').insert({ ...row, level_id: lvl, created_by: meId, status: 'draft' })
      if (error) throw error; onDone()
    } catch (e: any) { setErr(e.message); setBusy(false) }
  }
  const T = (k: string, label: string, rows = 3) => (<>
    <Field label={label}><textarea className="input" rows={rows} value={f[k]} onChange={set(k)} /></Field>
    {en && <Field label={`${label} (English)`}><textarea className="input" rows={rows} value={f[k + '_en']} onChange={set(k + '_en')} /></Field>}</>)
  return (
    <Modal title={c.id ? 'Modifier le travail' : `Nouveau travail — niveau ${lvl}`} onClose={onClose}><div className="space-y-3">
      <div className="grid grid-cols-3 gap-2"><Field label="N°"><input className="input" type="number" min={1} value={f.position} onChange={set('position')} /></Field>
        <Field label="Type"><select className="input" value={f.kind} onChange={set('kind')}><option value="travail">Travail</option><option value="projet_final">Projet final</option></select></Field>
        <Field label="Option"><select className="input" value={f.track} onChange={set('track')}><option value="all">Tous</option><option value="software">Web Binaire</option><option value="hardware">Forge</option></select></Field></div>
      <Field label="Titre"><input className="input" value={f.title} onChange={set('title')} /></Field>
      {en && <Field label="Title (English)"><input className="input" value={f.title_en} onChange={set('title_en')} /></Field>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={en} onChange={e => setEn(e.target.checked)} />Saisir aussi la version anglaise</label>
      {T('objective', 'Objectif de la réalisation', 2)}
      <Field label={`Vidéo de présentation (MP4, ${MAX_VIDEO / 1048576} Mo max)${c.video_path ? ' — en choisir une autre la remplace' : ''}`}><input type="file" accept="video/*" className="block w-full text-sm" onChange={e => setV1(e.target.files?.[0] ?? null)} /></Field>
      <Field label={`Vidéo de démonstration (MP4, ${MAX_VIDEO / 1048576} Mo max)${c.demo_video_path ? ' — en choisir une autre la remplace' : ''}`}><input type="file" accept="video/*" className="block w-full text-sm" onChange={e => setV2(e.target.files?.[0] ?? null)} /></Field>
      {T('materials', 'Logiciels et matériels nécessaires', 2)}{T('instructions', 'Instructions pratiques', 5)}{T('mission', 'Mission à réaliser', 3)}{T('proof_requested', 'Preuve demandée', 2)}
      {c.cover_path && <Cover path={c.cover_path} className="h-20 rounded-xl" />}
      <Field label="Image de couverture (optionnelle)"><input type="file" accept="image/*" className="block w-full text-sm" onChange={e => setCover(e.target.files?.[0] ?? null)} /></Field>
      <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={busy || !f.title.trim()} onClick={save}>{busy ? 'Envoi en cours…' : 'Enregistrer'}</button></div></Modal>)
}
