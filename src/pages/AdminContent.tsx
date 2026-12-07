import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, Empty, ErrorBox, Field, Loading, Modal, notifyLevel, q, toIso, uploadFile, useLoad, useMe } from './ui'

const ST: any = { draft: 'Brouillon', scheduled: 'Programmé', published: 'Publié', archived: 'Archivé' }
const KIND: any = { lesson: 'Leçon', exercise: 'Exercice', practical: 'Travail pratique', project: 'Projet' }

export default function AdminContent() {
  const { profile: me } = useMe()
  const [lvl, setLvl] = useState('1'); const [form, setForm] = useState<any>(null); const [err, setErr] = useState('')
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('courses').select('*,course_modules(id,title,position,lessons(id,title,kind,position,video_url,pdf_path,body,requires_proof,points))').eq('level_id', Number(lvl)).order('position')), [lvl])
  const sort = (a: any[]) => [...(a ?? [])].sort((x, y) => x.position - y.position)
  const lessonIds = (c: any) => (c.course_modules ?? []).flatMap((m: any) => (m.lessons ?? []).map((l: any) => l.id))

  async function setStatus(c: any, status: string, publish_at: string | null = null) {
    const { error } = await supabase.from('courses').update({ status, publish_at }).eq('id', c.id)
    if (error) return setErr(error.message)
    if (status === 'published') await notifyLevel(c.level_id, null, 'new_course', 'Nouveau cours : ' + c.title)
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
  async function addModule(c: any) { const t = prompt('Titre du module'); if (!t || !t.trim()) return; await supabase.from('course_modules').insert({ course_id: c.id, title: t.trim(), position: (c.course_modules?.length ?? 0) + 1 }); reload() }

  return (<div className="space-y-3">
    <div className="flex gap-2"><select className="input" value={lvl} onChange={e => setLvl(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n}</option>)}</select><button className="btn-primary whitespace-nowrap !px-4" onClick={() => setForm({ type: 'course' })}>+ Cours</button></div>
    <ErrorBox msg={error || err} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucun cours pour ce niveau." /> : data.map((c: any) => (
      <div key={c.id} className="card space-y-2">
        <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{c.title}</h2><Badge tone={c.status === 'published' ? 'green' : c.status === 'archived' ? 'slate' : 'amber'}>{ST[c.status]}</Badge></div>
        <div className="flex flex-wrap gap-3 text-sm font-semibold text-ta">
          {c.status !== 'published' && c.status !== 'archived' && <button onClick={() => setStatus(c, 'published')}>Publier</button>}
          {c.status === 'draft' && <button onClick={() => schedule(c)}>Programmer</button>}
          {(c.status === 'published' || c.status === 'scheduled') && <button onClick={() => setStatus(c, 'draft')}>Dépublier</button>}
          {c.status === 'archived' ? <button onClick={() => setStatus(c, 'draft')}>Désarchiver</button> : <button onClick={() => setStatus(c, 'archived')}>Archiver</button>}
          <button onClick={() => rename('courses', c.id, c.title)}>Renommer</button>
          <button onClick={() => addModule(c)}>+ Module</button>
          <button className="text-red-600" onClick={() => remove('courses', c.id, `le cours « ${c.title} »`, lessonIds(c))}>Supprimer</button></div>
        {sort(c.course_modules).map((m: any, mi: number, ma: any[]) => (
          <div key={m.id} className="rounded-xl bg-slate-50 p-2 text-sm">
            <div className="flex items-center justify-between gap-2"><b>{m.title}</b>
              <span className="flex flex-wrap justify-end gap-2"><button onClick={() => swap('course_modules', ma, mi, -1)}>↑</button><button onClick={() => swap('course_modules', ma, mi, 1)}>↓</button>
                <button className="font-semibold text-ta" onClick={() => rename('course_modules', m.id, m.title)}>Renommer</button>
                <button className="font-semibold text-ta" onClick={() => setForm({ type: 'lesson', module: m })}>+ Activité</button>
                <button className="font-semibold text-red-600" onClick={() => remove('course_modules', m.id, `le module « ${m.title} »`, (m.lessons ?? []).map((l: any) => l.id))}>Supprimer</button></span></div>
            {sort(m.lessons).map((l: any, li: number, la: any[]) => <div key={l.id} className="mt-1 flex items-center justify-between gap-2 rounded bg-white px-2 py-1"><span>{l.title} <span className="text-xs text-slate-400">({KIND[l.kind]}){l.pdf_path ? ' 📄' : ''}{l.video_url ? ' 🔗' : ''}{l.requires_proof ? ` — ${l.points} pts` : ''}</span></span>
              <span className="flex gap-2"><button onClick={() => swap('lessons', la, li, -1)}>↑</button><button onClick={() => swap('lessons', la, li, 1)}>↓</button><button className="text-ta" onClick={() => rename('lessons', l.id, l.title)}>✎</button><button className="text-red-600" onClick={() => remove('lessons', l.id, `l’activité « ${l.title} »`, [l.id])}>🗑</button></span></div>)}
          </div>))}
      </div>))}
    {form?.type === 'course' && <CourseForm lvl={Number(lvl)} meId={me.id} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
    {form?.type === 'lesson' && <LessonForm module={form.module} meId={me.id} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
  </div>)
}

function CourseForm({ lvl, meId, onClose, onDone }: any) {
  const [t, setT] = useState(''); const [d, setD] = useState(''); const [err, setErr] = useState('')
  async function save() { const { error } = await supabase.from('courses').insert({ level_id: lvl, title: t.trim(), description: d || null, created_by: meId, status: 'draft' }); if (error) setErr(error.message); else onDone() }
  return <Modal title={`Nouveau cours — niveau ${lvl}`} onClose={onClose}><div className="space-y-3"><input className="input" placeholder="Titre" value={t} onChange={e => setT(e.target.value)} /><textarea className="input" rows={3} placeholder="Description" value={d} onChange={e => setD(e.target.value)} /><ErrorBox msg={err} /><button className="btn-primary w-full" disabled={!t.trim()} onClick={save}>Créer (brouillon)</button></div></Modal>
}

function LessonForm({ module, meId, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ title: '', kind: 'practical', body: '', link: '', proof: true, points: '10' }); const [file, setFile] = useState<File | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true); setErr('')
    try {
      const pdf = file ? await uploadFile('course-files', meId, file) : null
      const { error } = await supabase.from('lessons').insert({ module_id: module.id, title: f.title.trim(), kind: f.kind, body: f.body || null, video_url: f.link || null, pdf_path: pdf, requires_proof: f.proof, points: Number(f.points) || 10, position: (module.lessons?.length ?? 0) + 1 })
      if (error) throw error; onDone()
    } catch (e: any) { setErr(e.message); setBusy(false) }
  }
  return <Modal title={`Nouvelle activité — ${module.title}`} onClose={onClose}><div className="space-y-3">
    <input className="input" placeholder="Titre" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
    <select className="input" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value, proof: e.target.value !== 'lesson' })}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select>
    <textarea className="input" rows={5} placeholder="Consignes de l’exercice / contenu" value={f.body} onChange={e => setF({ ...f, body: e.target.value })} />
    <input className="input" type="url" placeholder="Lien (ressource, GitHub, vidéo…)" value={f.link} onChange={e => setF({ ...f, link: e.target.value })} />
    <Field label="Support PDF (10 Mo max)"><input type="file" accept="application/pdf" className="block w-full text-sm" onChange={e => setFile(e.target.files?.[0] ?? null)} /></Field>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.proof} onChange={e => setF({ ...f, proof: e.target.checked })} />Preuves obligatoires (captures / documents) et notées</label>
    {f.proof && <input className="input" type="number" min={1} placeholder="Points (note maximale)" value={f.points} onChange={e => setF({ ...f, points: e.target.value })} />}
    <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={busy || !f.title.trim()} onClick={save}>{busy ? 'Enregistrement…' : 'Ajouter'}</button></div></Modal>
}
