import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, day, Empty, ErrorBox, FileLink, fullName, Loading, q, useLoad } from './ui'

export default function LessonReview() {
  const [st, setSt] = useState('submitted')
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('lesson_submissions').select('*,lessons(title,kind,points,course_modules(title,courses(title,level_id))),profiles(first_name,last_name)').eq('status', st).order('submitted_at', { ascending: true }).limit(50)), [st])
  const T: [string, string][] = [['submitted', 'À corriger'], ['validated', 'Validés'], ['revision', 'À refaire']]
  return (<div className="space-y-3">
    <div className="flex gap-2">{T.map(([k, l]) => <button key={k} onClick={() => setSt(k)} className={`flex-1 rounded-full px-2 py-1.5 text-xs ${st === k ? 'bg-ta text-white' : 'bg-white'}`}>{l}</button>)}</div>
    <ErrorBox msg={error} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucune preuve dans cette liste." /> : data.map((s: any) => <Card key={s.id} s={s} onDone={reload} />)}
  </div>)
}

function Card({ s, onDone }: any) {
  const pts = Number(s.lessons?.points ?? 10)
  const [score, setScore] = useState(s.score != null ? String(s.score) : ''); const [fb, setFb] = useState(s.feedback ?? ''); const [err, setErr] = useState('')
  async function grade(status: 'validated' | 'revision') {
    setErr('')
    if (status === 'validated' && (score === '' || Number(score) < 0 || Number(score) > pts)) return setErr(`Note entre 0 et ${pts}.`)
    if (status === 'revision' && fb.trim().length < 3) return setErr('Expliquez ce qui est à refaire.')
    const { error } = await supabase.from('lesson_submissions').update({ status, score: status === 'validated' ? Number(score) : null, feedback: fb.trim() || null }).eq('id', s.id)
    if (error) setErr(error.message); else onDone()
  }
  return (
    <div className="card space-y-2 text-sm">
      <div className="flex items-center justify-between"><b>{fullName(s.profiles)}</b><Badge tone={s.status === 'validated' ? 'green' : s.status === 'revision' ? 'red' : 'amber'}>{s.status === 'validated' ? `Validé ${s.score}/${pts}` : s.status === 'revision' ? 'À refaire' : 'Remis'}</Badge></div>
      <p className="text-slate-500">Niveau {s.lessons?.course_modules?.courses?.level_id} — {s.lessons?.course_modules?.courses?.title} › {s.lessons?.title} — remis le {day(s.submitted_at)}</p>
      {s.note && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-2">{s.note}</p>}
      <div className="flex flex-wrap gap-3">{(s.file_paths ?? []).map((f: string, i: number) => <FileLink key={f} bucket="submissions" path={f} label={`📎 Preuve ${i + 1}`} />)}</div>
      {(s.links ?? []).map((l: string) => <a key={l} className="block break-all text-ta underline" href={l} target="_blank" rel="noreferrer">{l}</a>)}
      <input className="input" type="number" step="0.5" min={0} max={pts} placeholder={`Note /${pts}`} value={score} onChange={e => setScore(e.target.value)} />
      <textarea className="input" rows={2} placeholder="Commentaire (obligatoire si « à refaire »)" value={fb} onChange={e => setFb(e.target.value)} />
      <ErrorBox msg={err} />
      <div className="grid grid-cols-2 gap-2"><button className="btn-primary !py-2" onClick={() => grade('validated')}>Valider</button><button className="btn-ghost !py-2" onClick={() => grade('revision')}>À refaire</button></div>
    </div>)
}
