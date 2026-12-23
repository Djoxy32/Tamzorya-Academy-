import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Cover from './Cover'
import { MAX_VIDEO, uploadVideo } from './Media'
import { MODE } from './Courses'
import { Badge, Empty, ErrorBox, Field, Loading, Modal, notifyLevel, q, toIso, uploadFile, useLoad, useMe } from './ui'

const ST: any = { draft: 'Brouillon', scheduled: 'Programmé', published: 'Publié', archived: 'Archivé' }
const KIND: any = { lesson: 'Démonstration', exercise: 'Exercice', practical: 'Manipulation pratique', project: 'Réalisation' }

export default function AdminContent() {
  const { profile: me } = useMe()
  const [lvl, setLvl] = useState('1'); const [form, setForm] = useState<any>(null); const [err, setErr] = useState('')
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('courses').select('*,course_modules(id,title,position,explanation,video_path,lessons(id,title,kind,position,video_url,pdf_path,body,requires_proof,points))').eq('level_id', Number(lvl)).order('position')), [lvl])
  const sort = (a: any[]) => [...(a ?? [])].sort((x, y) => x.position - y.position)
  const lessonIds = (c: any) => (c.course_modules ?? []).flatMap((m: any) => (m.lessons ?? []).map((l: any) => l.id))

  async function setStatus(c: any, status: string, publish_at: string | null = null) {
    const { error } = await supabase.from('courses').update({ status, publish_at }).eq('id', c.id)
    if (error) return setErr(error.message)
    if (status === 'published') await notifyLevel(c.level_id, null, 'new_course', 'Nouvel atelier : ' + c.title)
    reload()
  }
  async function schedule(c: any) { const v = prompt('Date et heure de publication (AAAA-MM-JJ HH:MM, heure de Kinshasa)'); if (!v) return; try { await setStatus(c, 'scheduled', toIso(v.trim().replace(' ', 'T'))) } catch { setErr('Format de date invalide.') } }
  async function rename(table: string, id: string, cur: string) { const t = prompt('Nouveau titre', cur); if (!t || !t.trim()) return; const { error } = await supabase.from(table).update({ title: t.trim() }).eq('id', id); if (error) setErr(error.message); reload() }

  async function countWork(ids: string[]) {
    if (!ids.length) return 0
    const a = await supabase.from('lesson_submissions').select('id', { count: 'exact', head: true }).in('lesson_id', ids)
    const b = await supabase.from('lesson_progress').select('lesson_id', { count: 'exact', head: true }).in('lesson_id', ids)
    return (a.count ?? 0) + (b.count ?? 0)
  }
  // Suppression possible à tout moment (brouillon, publié ou archivé). Si des apprenants ont déjà travaillé, confirmation renforcée.
  async function remove(table: string, id: string, label: string, ids: string[]) {
    const n = await countWork(ids)
    if (n > 0) { if (prompt(`Attention : ${n} travail(aux) ou consultation(s) d’apprenants seront définitivement perdus. Tapez SUPPRIMER pour confirmer (ou annulez et archivez plutôt).`) !== 'SUPPRIMER') return }
    else if (!confirm(`Supprimer ${label} ? Cette action est définitive.`)) return
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) setErr(error.message); else { setErr(''); reload() }
  }
  async function swap(table: string, list: any[], i: number, d: number) {
    const a = list[i], b = list[i + d]; if (!b) return
    await supabase.from(table).update({ position: b.position }).eq('id', a.id); await supabase.from(table).update({ position: a.position }).eq('id', b.id); reload()
  }

  return (<div className="space-y-3">
    <div className="flex gap-2"><select className="input" value={lvl} onChange={e => setLvl(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n}</option>)}</select><button className="btn-primary whitespace-nowrap !px-4" onClick={() => setForm({ type: 'course' })}>+ Atelier</button></div>
    <ErrorBox msg={error || err} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucun atelier pour ce niveau." /> : data.map((c: any) => (
      <div key={c.id} className="card space-y-2">
        <div className="flex items-center justify-between gap-2"><div><h2 className="font-semibold">{c.title}</h2><p className="text-xs text-slate-500">{MODE[c.mode]}{c.duration_minutes ? ` · ${c.duration_minutes} min` : ''}</p></div><Badge tone={c.status === 'published' ? 'green' : c.status === 'archived' ? 'slate' : 'amber'}>{ST[c.status]}</Badge></div>
        <div className="flex flex-wrap gap-3 text-sm font-semibold text-ta">
          {c.status !== 'published' && c.status !== 'archived' && <button onClick={() => setStatus(c, 'published')}>Publier</button>}
          {c.status === 'draft' && <button onClick={() => schedule(c)}>Programmer</button>}
          {(c.status === 'published' || c.status === 'scheduled') && <button onClick={() => setStatus(c, 'draft')}>Dépublier</button>}
          {c.status === 'archived' ? <button onClick={() => setStatus(c, 'draft')}>Désarchiver</button> : <button onClick={() => setStatus(c, 'archived')}>Archiver</button>}
          <button onClick={() => setForm({ type: 'course', course: c })}>Modifier</button>
          <button onClick={() => setForm({ type: 'step', course: c })}>+ Étape</button>
          <button className="text-red-600" onClick={() => remove('courses', c.id, `l’atelier « ${c.title} »`, lessonIds(c))}>Supprimer</button></div>
        {sort(c.course_modules).map((m: any, mi: number, ma: any[]) => (
          <div key={m.id} className="rounded-xl bg-slate-50 p-2 text-sm">
            <div className="flex items-center justify-between gap-2"><b>{m.title}{m.video_path ? ' 🎬' : ''}</b>
              <span className="flex flex-wrap justify-end gap-2"><button onClick={() => swap('course_modules', ma, mi, -1)}>↑</button><button onClick={() => swap('course_modules', ma, mi, 1)}>↓</button>
                <button className="font-semibold text-ta" onClick={() => setForm({ type: 'step', course: c, step: m })}>Modifier</button>
                <button className="font-semibold text-ta" onClick={() => setForm({ type: 'lesson', module: m })}>+ Activité</button>
                <button className="font-semibold text-red-600" onClick={() => remove('course_modules', m.id, `l’étape « ${m.title} »`, (m.lessons ?? []).map((l: any) => l.id))}>Supprimer</button></span></div>
            {sort(m.lessons).map((l: any, li: number, la: any[]) => <div key={l.id} className="mt-1 flex items-center justify-between gap-2 rounded bg-white px-2 py-1"><span>{l.title} <span className="text-xs text-slate-400">({KIND[l.kind]}){l.pdf_path ? ' 📄' : ''}{l.video_url ? ' 🔗' : ''}{l.requires_proof ? ' · preuves' : ''}</span></span>
              <span className="flex gap-2"><button onClick={() => swap('lessons', la, li, -1)}>↑</button><button onClick={() => swap('lessons', la, li, 1)}>↓</button><button className="text-ta" onClick={() => rename('lessons', l.id, l.title)}>✎</button><button className="text-red-600" onClick={() => remove('lessons', l.id, `l’activité « ${l.title} »`, [l.id])}>🗑</button></span></div>)}
          </div>))}
      </div>))}
    {form?.type === 'course' && <CourseForm course={form.course} lvl={Number(lvl)} meId={me.id} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
    {form?.type === 'step' && <StepForm course={form.course} step={form.step} meId={me.id} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
    {form?.type === 'lesson' && <LessonForm module={form.module} meId={me.id} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
  </div>)
}

function CourseForm({ course, lvl, meId, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ title: course?.title ?? '', objective: course?.objective ?? '', materials: course?.materials ?? '', description: course?.description ?? '', duration: course?.duration_minutes ?? '', mode: course?.mode ?? 'hybrid' })
  const [cover, setCover] = useState<File | null>(null); const [video, setVideo] = useState<File | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true); setErr('')
    try {
      const row: any = { title: f.title.trim(), objective: f.objective || null, materials: f.materials || null, description: f.description || null, duration_minutes: f.duration ? Number(f.duration) : null, mode: f.mode }
      if (cover) { if (!cover.type.startsWith('image/') || cover.size > 3 * 1024 * 1024) throw new Error('Image uniquement, 3 Mo maximum.'); row.cover_path = await uploadFile('course-files', meId, cover) }
      if (video) row.video_path = await uploadVideo(meId, video)
      const { error } = course ? await supabase.from('courses').update(row).eq('id', course.id) : await supabase.from('courses').insert({ ...row, level_id: lvl, created_by: meId, status: 'draft' })
      if (error) throw error; onDone()
    } catch (e: any) { setErr(e.message); setBusy(false) }
  }
  return <Modal title={course ? 'Modifier l’atelier' : `Nouvel atelier — niveau ${lvl}`} onClose={onClose}><div className="space-y-3">
    {course?.cover_path && <Cover path={course.cover_path} className="h-24 rounded-xl" />}
    <input className="input" placeholder="Titre (ex. Gravure sur CD/DVD)" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
    <textarea className="input" rows={2} placeholder="Objectif : à la fin, l’apprenant saura…" value={f.objective} onChange={e => setF({ ...f, objective: e.target.value })} />
    <textarea className="input" rows={2} placeholder="Matériel et prérequis (ordinateur, clé USB, logiciel…)" value={f.materials} onChange={e => setF({ ...f, materials: e.target.value })} />
    <textarea className="input" rows={3} placeholder="Description" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
    <div className="grid grid-cols-2 gap-2"><input className="input" type="number" min={5} placeholder="Durée (minutes)" value={f.duration} onChange={e => setF({ ...f, duration: e.target.value })} />
      <select className="input" value={f.mode} onChange={e => setF({ ...f, mode: e.target.value })}>{Object.entries(MODE).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select></div>
    <Field label="Image de couverture (optionnelle)"><input type="file" accept="image/*" className="block w-full text-sm" onChange={e => setCover(e.target.files?.[0] ?? null)} /></Field>
    <Field label={`Vidéo de l’atelier (optionnelle, MP4, ${MAX_VIDEO / 1048576} Mo max)${course?.video_path ? ' — une vidéo existe déjà ; en choisir une autre la remplace' : ''}`}><input type="file" accept="video/*" className="block w-full text-sm" onChange={e => setVideo(e.target.files?.[0] ?? null)} /></Field>
    <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={busy || !f.title.trim()} onClick={save}>{busy ? 'Envoi en cours…' : course ? 'Enregistrer' : 'Créer (brouillon)'}</button></div></Modal>
}

function LessonForm({ module, meId, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ title: '', kind: 'practical', body: '', link: '', proof: true }); const [file, setFile] = useState<File | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true); setErr('')
    try {
      const pdf = file ? await uploadFile('course-files', meId, file) : null
      const { error } = await supabase.from('lessons').insert({ module_id: module.id, title: f.title.trim(), kind: f.kind, body: f.body || null, video_url: f.link || null, pdf_path: pdf, requires_proof: f.proof, position: (module.lessons?.length ?? 0) + 1 })
      if (error) throw error; onDone()
    } catch (e: any) { setErr(e.message); setBusy(false) }
  }
  return <Modal title={`Nouvelle activité — ${module.title}`} onClose={onClose}><div className="space-y-3">
    <input className="input" placeholder="Titre" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
    <select className="input" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value, proof: e.target.value !== 'lesson' })}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select>
    <textarea className="input" rows={5} placeholder="Consignes de l’exercice / contenu" value={f.body} onChange={e => setF({ ...f, body: e.target.value })} />
    <input className="input" type="url" placeholder="Lien (ressource, GitHub, vidéo…)" value={f.link} onChange={e => setF({ ...f, link: e.target.value })} />
    <Field label="Support PDF (10 Mo max)"><input type="file" accept="application/pdf" className="block w-full text-sm" onChange={e => setFile(e.target.files?.[0] ?? null)} /></Field>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.proof} onChange={e => setF({ ...f, proof: e.target.checked })} />Preuves obligatoires (captures, photos, documents) — validé « fait » ou « à refaire »</label>
    <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={busy || !f.title.trim()} onClick={save}>{busy ? 'Enregistrement…' : 'Ajouter'}</button></div></Modal>
}

function StepForm({ course, step, meId, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ title: step?.title ?? '', explanation: step?.explanation ?? '' })
  const [video, setVideo] = useState<File | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true); setErr('')
    try {
      const row: any = { title: f.title.trim(), explanation: f.explanation || null }
      if (video) row.video_path = await uploadVideo(meId, video)
      const { error } = step ? await supabase.from('course_modules').update(row).eq('id', step.id) : await supabase.from('course_modules').insert({ ...row, course_id: course.id, position: (course.course_modules?.length ?? 0) + 1 })
      if (error) throw error; onDone()
    } catch (e: any) { setErr(e.message); setBusy(false) }
  }
  return <Modal title={step ? 'Modifier l’étape' : `Nouvelle étape — ${course.title}`} onClose={onClose}><div className="space-y-3">
    <input className="input" placeholder="Titre de l’étape" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
    <textarea className="input" rows={7} placeholder="Explication : ce que l’apprenant doit comprendre AVANT de pratiquer (il la lit avant de commencer à travailler)" value={f.explanation} onChange={e => setF({ ...f, explanation: e.target.value })} />
    <Field label={`Vidéo de l’étape (optionnelle, MP4, ${MAX_VIDEO / 1048576} Mo max)`}><input type="file" accept="video/*" className="block w-full text-sm" onChange={e => setVideo(e.target.files?.[0] ?? null)} /></Field>
    <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={busy || !f.title.trim()} onClick={save}>{busy ? 'Envoi en cours…' : 'Enregistrer'}</button></div></Modal>
}
