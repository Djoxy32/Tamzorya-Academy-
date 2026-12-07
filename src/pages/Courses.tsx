import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, Empty, ErrorBox, FileLink, Loading, Page, q, useLoad, useMe } from './ui'

export default function Courses() {
  const { profile: p, active } = useMe()
  const { data, loading, error } = useLoad(async () => {
    const [courses, prog] = await Promise.all([
      q(supabase.from('courses').select('id,level_id,title,description,status,publish_at,position,course_modules(id,title,position,lessons(id,title,kind,body,video_url,pdf_path,position))').in('status', ['published', 'scheduled']).order('level_id').order('position')),
      q(supabase.from('lesson_progress').select('lesson_id').eq('member_id', p.id)),
    ])
    return { courses: courses.filter((c: any) => !c.publish_at || new Date(c.publish_at) <= new Date()), seen: new Set(prog.map((x: any) => x.lesson_id)) }
  }, [p.id])
  const [seen, setSeen] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState('')
  if (loading || !data) return <Loading />
  const isSeen = (id: string) => seen.has(id) || data.seen.has(id)
  async function mark(id: string) {
    const { error } = await supabase.from('lesson_progress').upsert({ member_id: p.id, lesson_id: id })
    if (error) return setMsg(error.message)
    setSeen(new Set([...seen, id]))
  }
  const kinds: any = { lesson: 'Leçon', exercise: 'Exercice', practical: 'Travail pratique', project: 'Projet' }
  return (
    <Page title="Cours">
      <ErrorBox msg={error || msg} />
      {!data.courses.length && <Empty text={active ? 'Aucun cours publié pour votre niveau pour le moment.' : 'L’accès aux nouveaux cours est suspendu tant qu’aucun abonnement actif n’est confirmé. Voir « Plus > Paiements ».'} />}
      {data.courses.map((c: any) => (
        <div key={c.id} className="card space-y-2">
          <div className="flex items-center justify-between"><h2 className="font-semibold">{c.title}</h2><Badge tone="blue">Niveau {c.level_id}</Badge></div>
          {c.description && <p className="text-sm text-slate-600">{c.description}</p>}
          {[...(c.course_modules ?? [])].sort((a: any, b: any) => a.position - b.position).map((m: any) => (
            <div key={m.id} className="rounded-xl bg-slate-50 p-3">
              <p className="text-sm font-semibold">{m.title}</p>
              {[...(m.lessons ?? [])].sort((a: any, b: any) => a.position - b.position).map((l: any) => (
                <details key={l.id} className="mt-2 rounded-lg bg-white p-2 text-sm">
                  <summary className="cursor-pointer">{isSeen(l.id) ? '✅ ' : ''}{l.title} <span className="text-xs text-slate-500">({kinds[l.kind]})</span></summary>
                  <div className="mt-2 space-y-2">
                    {l.body && <p className="whitespace-pre-wrap">{l.body}</p>}
                    {l.video_url && <a className="block font-semibold text-ta underline" href={l.video_url} target="_blank" rel="noreferrer">▶ Voir la vidéo</a>}
                    {l.pdf_path && <FileLink bucket="course-files" path={l.pdf_path} label="📄 Ouvrir le support PDF" />}
                    {!isSeen(l.id) && <button className="btn-ghost !py-2 w-full" onClick={() => mark(l.id)}>Marquer comme vu</button>}
                  </div>
                </details>))}
            </div>))}
        </div>))}
    </Page>)
}
