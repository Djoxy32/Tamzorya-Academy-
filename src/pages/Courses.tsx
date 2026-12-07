import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, Empty, ErrorBox, FileLink, Loading, Page, q, uploadFile, useLoad, useMe } from './ui'

const KIND: any = { lesson: 'Leçon', exercise: 'Exercice', practical: 'Travail pratique', project: 'Projet' }

export default function Courses() {
  const { profile: p, active } = useMe()
  const { data, loading, error, reload } = useLoad(async () => {
    const [courses, prog, subs] = await Promise.all([
      q(supabase.from('courses').select('id,level_id,title,description,status,publish_at,position,course_modules(id,title,position,lessons(id,title,kind,body,video_url,pdf_path,position,requires_proof,points))').in('status', ['published', 'scheduled']).order('level_id').order('position')),
      q(supabase.from('lesson_progress').select('lesson_id').eq('member_id', p.id)),
      q(supabase.from('lesson_submissions').select('*').eq('member_id', p.id)),
    ])
    return { courses: courses.filter((c: any) => !c.publish_at || new Date(c.publish_at) <= new Date()), seen: new Set(prog.map((x: any) => x.lesson_id)), subs }
  }, [p.id])
  if (loading || !data) return <Loading />
  const sub = (id: string) => data.subs.find((s: any) => s.lesson_id === id)
  const done = (l: any) => (l.requires_proof ? sub(l.id)?.status === 'validated' : data.seen.has(l.id))
  return (
    <Page title="Cours et pratique">
      <ErrorBox msg={error} />
      <p className="text-xs text-slate-500">Ici, on apprend en pratiquant : pour chaque exercice ou travail pratique, vous remettez des preuves (captures d’écran, documents) qui sont corrigées et notées.</p>
      {!data.courses.length && <Empty text={active ? 'Aucun cours publié pour votre niveau pour le moment.' : 'L’accès aux nouveaux cours est suspendu tant qu’aucun abonnement actif n’est confirmé. Voir « Plus > Paiements ».'} />}
      {data.courses.map((c: any) => {
        const all = (c.course_modules ?? []).flatMap((m: any) => m.lessons ?? [])
        const nDone = all.filter(done).length
        return (<div key={c.id} className="card space-y-2">
          <div className="flex items-center justify-between"><h2 className="font-semibold">{c.title}</h2><Badge tone="blue">Niveau {c.level_id}</Badge></div>
          {c.description && <p className="text-sm text-slate-600">{c.description}</p>}
          <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-ta" style={{ width: `${all.length ? (nDone * 100) / all.length : 0}%` }} /></div>
          <p className="text-xs text-slate-500">{nDone}/{all.length} terminé(s)</p>
          {[...(c.course_modules ?? [])].sort((a: any, b: any) => a.position - b.position).map((m: any) => (
            <div key={m.id} className="rounded-xl bg-slate-50 p-3"><p className="text-sm font-semibold">{m.title}</p>
              {[...(m.lessons ?? [])].sort((a: any, b: any) => a.position - b.position).map((l: any) => <Lesson key={l.id} l={l} s={sub(l.id)} ok={done(l)} meId={p.id} onChanged={reload} />)}
            </div>))}
        </div>)
      })}
    </Page>)
}

function Lesson({ l, s, ok, meId, onChanged }: any) {
  const [note, setNote] = useState(''); const [links, setLinks] = useState(''); const [files, setFiles] = useState<File[]>([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const canSend = l.requires_proof && (!s || s.status === 'revision')
  async function markSeen() { const { error } = await supabase.from('lesson_progress').upsert({ member_id: meId, lesson_id: l.id }); if (error) setErr(error.message); else onChanged() }
  async function submit() {
    setErr('')
    const old: string[] = s?.file_paths ?? []
    if (!files.length && !old.length) return setErr('Joignez au moins une capture d’écran ou un document prouvant votre travail.')
    setBusy(true)
    try {
      const paths = [...old]
      for (const f of files) paths.push(await uploadFile('submissions', meId, f))
      const { error } = await supabase.from('lesson_submissions').upsert({ lesson_id: l.id, member_id: meId, note: note.trim() || s?.note || null, links: links.split('\n').map(x => x.trim()).filter(Boolean), file_paths: paths, status: 'submitted' }, { onConflict: 'lesson_id,member_id' })
      if (error) throw error
      setFiles([]); onChanged()
    } catch (e: any) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <details className="mt-2 rounded-lg bg-white p-2 text-sm">
      <summary className="cursor-pointer">{ok ? '✅ ' : s?.status === 'revision' ? '🔁 ' : s ? '⏳ ' : ''}{l.title} <span className="text-xs text-slate-500">({KIND[l.kind]}{l.requires_proof ? `, ${l.points} pts` : ''})</span></summary>
      <div className="mt-2 space-y-2">
        {l.body && <p className="whitespace-pre-wrap">{l.body}</p>}
        {l.video_url && <a className="block font-semibold text-ta underline" href={l.video_url} target="_blank" rel="noreferrer">🔗 Ouvrir le lien</a>}
        {l.pdf_path && <FileLink bucket="course-files" path={l.pdf_path} label="📄 Ouvrir le support PDF" />}
        {l.requires_proof ? (<>
          {s?.status === 'validated' && <p className="rounded-lg bg-green-50 p-2 text-green-800">✅ Validé : <b>{s.score}/{l.points}</b>{s.feedback ? ` — ${s.feedback}` : ''}</p>}
          {s?.status === 'submitted' && <p className="rounded-lg bg-amber-50 p-2 text-amber-800">⏳ Preuves remises, en attente de correction.</p>}
          {s?.status === 'revision' && <p className="rounded-lg bg-red-50 p-2 text-red-800">🔁 À refaire : {s.feedback}</p>}
          {canSend && <div className="space-y-2 rounded-lg bg-slate-50 p-2">
            <p className="font-semibold">{s ? 'Corriger et renvoyer' : 'Remettre mon travail'}</p>
            <textarea className="input" rows={3} placeholder="Ce que j’ai fait, difficultés, ressources utilisées…" value={note} onChange={e => setNote(e.target.value)} />
            <label className="block">Captures d’écran / documents (obligatoire — 10 Mo max chacun)<input type="file" multiple accept="image/*,application/pdf,.doc,.docx,.txt,.zip" className="mt-1 block w-full text-sm" onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label>
            <textarea className="input" rows={2} placeholder="Liens (GitHub, démo…) — un par ligne" value={links} onChange={e => setLinks(e.target.value)} />
            <ErrorBox msg={err} /><button className="btn-primary w-full !py-2" disabled={busy} onClick={submit}>{busy ? 'Envoi…' : 'Envoyer mes preuves'}</button></div>}
        </>) : !ok && <button className="btn-ghost !py-2 w-full" onClick={markSeen}>Marquer comme vu</button>}
        <ErrorBox msg={!canSend ? err : ''} />
      </div>
    </details>)
}
