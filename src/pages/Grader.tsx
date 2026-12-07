import { useState } from 'react'
import { supabase } from '../lib/supabase'
import LessonReview from './LessonReview'
import { Badge, day, Empty, ErrorBox, FileLink, fullName, Loading, notifyUser, q, useLoad, useMe } from './ui'

function ExamGrader() {
  const { profile: me, isAdmin } = useMe()
  const [done, setDone] = useState(false)
  const { data, loading, error, reload } = useLoad(async () => {
    const subs = await q(supabase.from('submissions').select('*,assessments(title,component,max_score,level_id),profiles(first_name,last_name)').order('submitted_at', { ascending: false }).limit(60))
    const ids = subs.map((s: any) => s.id); const aids = Array.from(new Set(subs.map((s: any) => s.assessment_id)))
    const [res, qs, keys] = await Promise.all([
      ids.length ? q(supabase.from('assessment_results').select('*').in('submission_id', ids)) : [],
      aids.length ? q(supabase.from('assessment_questions').select('*').in('assessment_id', aids)) : [],
      isAdmin && aids.length ? q(supabase.from('assessment_answer_keys').select('*')) : [],
    ])
    return { subs, res, qs, keys }
  }, [])
  if (loading || !data) return <Loading />
  const list = data.subs.filter((s: any) => done === data.res.some((r: any) => r.submission_id === s.id))
  return (
    <div className="space-y-3">
      <div className="flex gap-2"><button className={!done ? 'btn-primary flex-1' : 'btn-ghost flex-1'} onClick={() => setDone(false)}>À corriger</button><button className={done ? 'btn-primary flex-1' : 'btn-ghost flex-1'} onClick={() => setDone(true)}>Corrigées</button></div>
      <ErrorBox msg={error} />
      {!list.length && <Empty text={done ? 'Aucune correction enregistrée.' : 'Aucun travail à corriger.'} />}
      {list.map((s: any) => <Card key={s.id} s={s} res={data.res.find((r: any) => r.submission_id === s.id)} qs={data.qs.filter((x: any) => x.assessment_id === s.assessment_id).sort((a: any, b: any) => a.position - b.position)} keys={data.keys} meId={me.id} onSaved={reload} />)}
    </div>)
}

function Card({ s, res, qs, keys, meId, onSaved }: any) {
  const max = Number(s.assessments?.max_score ?? 100)
  const [score, setScore] = useState<string>(res ? String(res.score) : ''); const [comment, setComment] = useState(res?.comment ?? ''); const [err, setErr] = useState('')
  const auto = qs.filter((x: any) => x.type === 'mcq').reduce((t: number, x: any) => { const k = keys.find((y: any) => y.question_id === x.id); return k && JSON.stringify(k.correct) === JSON.stringify(s.answers?.[x.id]) ? t + Number(x.points) : t }, 0)
  const hasKeys = qs.some((x: any) => x.type === 'mcq') && keys.length > 0
  async function save() {
    setErr('')
    const n = Number(score)
    if (score === '' || isNaN(n) || n < 0 || n > max) return setErr(`La note doit être comprise entre 0 et ${max}.`)
    const { error } = await supabase.from('assessment_results').upsert({ submission_id: s.id, member_id: s.member_id, assessment_id: s.assessment_id, score: n, comment: comment || null, graded_by: meId, graded_at: new Date().toISOString() }, { onConflict: 'submission_id' })
    if (error) return setErr(error.message)
    await notifyUser(s.member_id, 'result', 'Résultat disponible', s.assessments?.title)
    onSaved()
  }
  return (
    <div className="card space-y-2 text-sm">
      <div className="flex items-center justify-between"><b>{fullName(s.profiles)}</b>{res ? <Badge tone="green">Corrigé</Badge> : <Badge tone="amber">À corriger</Badge>}</div>
      <p className="text-slate-500">{s.assessments?.title} — niveau {s.assessments?.level_id} — remis le {day(s.submitted_at)}</p>
      {qs.map((x: any, i: number) => <div key={x.id} className="rounded-lg bg-slate-50 p-2"><p className="font-medium">{i + 1}. {x.prompt} <span className="text-slate-400">({x.points} pt)</span></p><p className="whitespace-pre-wrap">{String(s.answers?.[x.id] ?? '—')}</p></div>)}
      {(s.file_paths ?? []).map((f: string, i: number) => <div key={f}><FileLink bucket="submissions" path={f} label={`Fichier ${i + 1}`} /></div>)}
      {(s.links ?? []).map((l: string) => <a key={l} className="block break-all text-ta underline" href={l} target="_blank" rel="noreferrer">{l}</a>)}
      <p className="text-xs text-slate-500">Ressources / IA déclarées : {s.ai_tools_declared ?? 'non renseigné'}</p>
      {hasKeys && <p className="text-xs text-blue-700">QCM : {auto} point(s) automatiquement calculé(s) — le reste est à corriger à la main.</p>}
      <div className="flex gap-2"><input className="input" type="number" min={0} max={max} step="0.5" placeholder={`Note /${max}`} value={score} onChange={e => setScore(e.target.value)} /></div>
      <textarea className="input" rows={2} placeholder="Commentaire de l’évaluateur" value={comment} onChange={e => setComment(e.target.value)} />
      <ErrorBox msg={err} />
      <button className="btn-primary w-full" onClick={save}>{res ? 'Mettre à jour la note' : 'Enregistrer la note'}</button>
    </div>)
}

export default function Grader() {
  const [k, setK] = useState('preuves')
  return (<div className="space-y-3">
    <div className="flex gap-2"><button className={k === 'preuves' ? 'btn-primary flex-1 !py-2' : 'btn-ghost flex-1 !py-2'} onClick={() => setK('preuves')}>Preuves (cours)</button><button className={k === 'exams' ? 'btn-primary flex-1 !py-2' : 'btn-ghost flex-1 !py-2'} onClick={() => setK('exams')}>Évaluations</button></div>
    {k === 'preuves' ? <LessonReview /> : <ExamGrader />}
  </div>)
}
