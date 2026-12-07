import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, day, Empty, ErrorBox, FileLink, Loading, Page, q, uploadFile, useLoad, useMe } from './ui'

const COMP: any = { exercises: 'Exercices et participation', practical: 'Travaux pratiques', final_project: 'Projet de fin de niveau', defense: 'Explication / défense' }

export default function Assessments() {
  const { profile: p } = useMe()
  const { data, loading, error, reload } = useLoad(async () => {
    const [ass, subs, res, vals] = await Promise.all([
      q(supabase.from('assessments').select('*').eq('status', 'published').eq('level_id', p.current_level).order('due_at')),
      q(supabase.from('submissions').select('id,assessment_id,submitted_at').eq('member_id', p.id)),
      q(supabase.from('assessment_results').select('submission_id,score,comment,graded_at,assessment_id,assessments(title,max_score)').eq('member_id', p.id).order('graded_at', { ascending: false })),
      q(supabase.from('level_validations').select('level_id,score_pct,decided_at,notes').eq('member_id', p.id).order('decided_at')),
    ])
    return { ass, subs, res, vals }
  }, [p.id, p.current_level])
  const [open, setOpen] = useState<string | null>(null)
  if (loading || !data) return <Loading />
  return (
    <Page title="Évaluations">
      <ErrorBox msg={error} />
      <div className="card text-xs text-slate-600">Seuil de validation : 70 %. La présence ou le paiement ne suffisent pas : la validation repose sur vos compétences démontrées. Vous devez citer vos ressources et déclarer l’usage d’outils d’IA ; vous devez pouvoir expliquer votre travail.</div>
      <h2 className="font-semibold">À faire — niveau {p.current_level}</h2>
      {!data.ass.length && <Empty text="Aucune évaluation publiée pour votre niveau." />}
      {data.ass.map((a: any) => {
        const sub = data.subs.find((s: any) => s.assessment_id === a.id)
        const res = data.res.find((r: any) => r.assessment_id === a.id)
        return (<div key={a.id} className="card space-y-2">
          <div className="flex items-center justify-between"><h3 className="font-semibold">{a.title}</h3>{res ? <Badge tone="green">Corrigé</Badge> : sub ? <Badge tone="amber">Remis</Badge> : <Badge>À faire</Badge>}</div>
          <p className="text-xs text-slate-500">{COMP[a.component]}{a.due_at ? ` — avant le ${day(a.due_at)}` : ''}{a.is_retake ? ' — rattrapage' : ''}</p>
          {a.instructions && <p className="whitespace-pre-wrap text-sm">{a.instructions}</p>}
          {res && <p className="text-sm"><b>Note : {res.score}/{a.max_score}</b>{res.comment ? ` — ${res.comment}` : ''}</p>}
          {!sub && (open === a.id ? <SubmitForm a={a} meId={p.id} onDone={() => { setOpen(null); reload() }} /> : <button className="btn-primary w-full" onClick={() => setOpen(a.id)}>Commencer / remettre</button>)}
        </div>)
      })}
      <h2 className="font-semibold">Historique des résultats</h2>
      {!data.res.length ? <Empty text="Aucun résultat." /> : data.res.map((r: any) => <div key={r.submission_id} className="card text-sm"><b>{r.assessments?.title}</b> : {r.score}/{r.assessments?.max_score} — {day(r.graded_at)}{r.comment && <p className="text-slate-600">{r.comment}</p>}</div>)}
      <h2 className="font-semibold">Niveaux validés</h2>
      {!data.vals.length ? <Empty text="Aucun niveau validé pour le moment." /> : data.vals.map((v: any) => <div key={v.level_id} className="card text-sm">Niveau {v.level_id} validé le {day(v.decided_at)} — {v.score_pct} %</div>)}
    </Page>)
}

function SubmitForm({ a, meId, onDone }: any) {
  const { data: qs } = useLoad(() => q(supabase.from('assessment_questions').select('*').eq('assessment_id', a.id).order('position')))
  const [ans, setAns] = useState<any>({}); const [links, setLinks] = useState(''); const [ai, setAi] = useState(''); const [files, setFiles] = useState<File[]>([])
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function submit() {
    setErr(''); setBusy(true)
    try {
      const paths: string[] = []
      for (const f of files) paths.push(await uploadFile('submissions', meId, f))
      const { error } = await supabase.from('submissions').insert({ assessment_id: a.id, member_id: meId, answers: ans, file_paths: paths, links: links.split('\n').map(s => s.trim()).filter(Boolean), ai_tools_declared: ai.trim() || null })
      if (error) throw error
      onDone()
    } catch (e: any) { setErr(e.message || 'Envoi impossible'); setBusy(false) }
  }
  if (!qs) return <Loading />
  return (
    <div className="space-y-3 rounded-xl bg-slate-50 p-3">
      {qs.map((qq: any, i: number) => (
        <div key={qq.id} className="space-y-1"><p className="text-sm font-semibold">{i + 1}. {qq.prompt} <span className="font-normal text-slate-400">({qq.points} pt)</span></p>
          {qq.type === 'mcq' ? (qq.options ?? []).map((o: string) => <label key={o} className="flex items-center gap-2 text-sm"><input type="radio" name={qq.id} checked={ans[qq.id] === o} onChange={() => setAns({ ...ans, [qq.id]: o })} />{o}</label>)
            : <textarea className="input" rows={3} value={ans[qq.id] ?? ''} onChange={e => setAns({ ...ans, [qq.id]: e.target.value })} />}</div>))}
      <label className="block text-sm">Fichiers (code, captures, documents — 10 Mo max chacun)<input type="file" multiple className="mt-1 block w-full text-sm" onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label>
      <textarea className="input" rows={2} placeholder="Liens (GitHub, démo…) — un par ligne" value={links} onChange={e => setLinks(e.target.value)} />
      <textarea className="input" rows={2} placeholder="Ressources citées et outils d’IA utilisés (ou « aucun »)" value={ai} onChange={e => setAi(e.target.value)} />
      <ErrorBox msg={err} />
      <button className="btn-primary w-full" disabled={busy} onClick={() => confirm('Remettre ce travail ? Vous ne pourrez plus le modifier.') && submit()}>{busy ? 'Envoi…' : 'Remettre mon travail'}</button>
    </div>)
}
