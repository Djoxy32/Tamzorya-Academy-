import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Cover from './Cover'
import { VideoPlayer } from './Media'
import { Badge, Empty, ErrorBox, FileLink, Loading, q, uploadFile, useLoad, useMe } from './ui'

export const KIND: any = { lesson: 'Démonstration', exercise: 'Exercice', practical: 'Manipulation pratique', project: 'Réalisation' }
export const MODE: any = { onsite: 'Présentiel', online: 'En ligne', hybrid: 'Hybride' }
const dur = (m?: number | null) => (m ? (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`) : null)

export default function Ateliers() {
  const { profile: p, active } = useMe()
  const [open, setOpen] = useState<string | null>(null)
  const { data, loading, error, reload } = useLoad(async () => {
    const levels = await q(supabase.from('levels').select('id,title').order('id'))
    if (!active) return { locked: true, catalog: await q(supabase.rpc('atelier_catalog')), levels, courses: [] as any[], seen: new Set<string>(), subs: [] as any[], sessions: [] as any[] }
    const [courses, prog, subs, sessions] = await Promise.all([
      q(supabase.from('courses').select('id,level_id,title,description,objective,materials,duration_minutes,mode,cover_path,video_path,status,publish_at,position,course_modules(id,title,position,explanation,video_path,lessons(id,title,kind,body,video_url,pdf_path,position,requires_proof))').in('status', ['published', 'scheduled']).order('level_id', { ascending: false }).order('position')),
      q(supabase.from('lesson_progress').select('lesson_id').eq('member_id', p.id)),
      q(supabase.from('lesson_submissions').select('*').eq('member_id', p.id)),
      q(supabase.from('atelier_sessions').select('*').eq('member_id', p.id)),
    ])
    return { locked: false, catalog: [] as any[], levels, courses: courses.filter((c: any) => !c.publish_at || new Date(c.publish_at) <= new Date()), seen: new Set<string>(prog.map((x: any) => x.lesson_id)), subs, sessions }
  }, [p.id, active])
  if (loading || !data) return <Loading />

  const sub = (id: string) => data.subs.find((s: any) => s.lesson_id === id)
  const done = (l: any) => (l.requires_proof ? sub(l.id)?.status === 'validated' : data.seen.has(l.id))
  const stat = (c: any) => { const all = (c.course_modules ?? []).flatMap((m: any) => m.lessons ?? []); const n = all.filter(done).length; return { total: all.length, n, pct: all.length ? Math.round((n * 100) / all.length) : 0 } }
  const list: any[] = data.locked ? data.catalog : data.courses
  const levelIds = Array.from(new Set(list.map((c: any) => c.level_id))) as number[]

  const cur = list.find((c: any) => c.id === open)
  if (cur && data.locked) return <Locked c={cur} onBack={() => setOpen(null)} />
  if (cur) return <Detail c={cur} st={stat(cur)} session={data.sessions.find((s: any) => s.course_id === cur.id)} sub={sub} done={done} meId={p.id} onBack={() => setOpen(null)} onChanged={reload} />

  return (
    <div className="space-y-5 p-4">
      <div><h1 className="text-xl font-bold text-ta-dark">Mon chemin d’ateliers</h1><p className="text-sm text-slate-500">Ici, on apprend en faisant : chaque atelier se termine par des preuves de votre travail, vérifiées par l’équipe.</p></div>
      <ErrorBox msg={error} />
      {data.locked && list.length > 0 && <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">🔒 Vos ateliers sont verrouillés. Dès que votre paiement est confirmé, ils s’ouvrent automatiquement. <Link to="/app/paiements" className="font-semibold underline">Payer maintenant</Link></div>}
      {!list.length && <Empty text="Aucun atelier publié pour votre niveau pour le moment." />}
      {levelIds.map(lv => {
        const items = list.filter((c: any) => c.level_id === lv).sort((a: any, b: any) => a.position - b.position)
        const firstTodo = data.locked ? -1 : items.findIndex((c: any) => stat(c).pct < 100)
        return (
          <section key={lv} className="space-y-3">
            <h2 className="font-semibold text-ta-dark">Niveau {lv} — {data.levels.find((l: any) => l.id === lv)?.title}{lv === p.current_level && <Badge tone="blue"> en cours</Badge>}</h2>
            <ol className="relative space-y-4 border-l-2 border-slate-200 pl-6">
              {items.map((c: any, i: number) => {
                const s = data.locked ? { total: 0, n: 0, pct: 0 } : stat(c)
                const isDone = !data.locked && s.total > 0 && s.pct === 100, isCur = i === firstTodo
                return (
                  <li key={c.id} className="relative">
                    <span className={`absolute -left-[37px] grid h-7 w-7 place-items-center rounded-full text-sm text-white ${data.locked ? 'bg-slate-400' : isDone ? 'bg-green-600' : isCur ? 'bg-ta' : 'bg-slate-300'}`}>{data.locked ? '🔒' : isDone ? '✓' : i + 1}</span>
                    <button onClick={() => setOpen(c.id)} className="card relative block w-full overflow-hidden !p-0 text-left">
                      <div className={data.locked ? 'blur-sm' : ''}>
                        <Cover path={c.cover_path} className="h-28" />
                        <div className="space-y-2 p-4">
                          <h3 className="font-semibold">{c.title}</h3>
                          <div className="flex flex-wrap gap-1.5 text-xs"><Badge tone="blue">{MODE[c.mode]}</Badge>{dur(c.duration_minutes) && <Badge>⏱ {dur(c.duration_minutes)}</Badge>}{isDone && <Badge tone="green">Compétence acquise</Badge>}{isCur && <Badge tone="amber">À faire maintenant</Badge>}</div>
                          {!data.locked && <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-ta" style={{ width: `${s.pct}%` }} /></div>}
                        </div>
                      </div>
                      {data.locked && <div className="absolute inset-0 grid place-items-center bg-white/40 text-6xl">🔒</div>}
                    </button>
                  </li>)
              })}
            </ol>
          </section>)
      })}
    </div>)
}

function Locked({ c, onBack }: any) {
  return (
    <div className="space-y-4 p-4">
      <button onClick={onBack} className="text-sm font-semibold text-ta">‹ Retour</button>
      <div className="relative overflow-hidden rounded-2xl"><div className="blur-md"><Cover path={c.cover_path} className="h-52" /></div><div className="absolute inset-0 grid place-items-center bg-white/40 text-8xl">🔒</div></div>
      <h1 className="text-2xl font-bold text-ta-dark">{c.title}</h1>
      <div className="blur-sm select-none"><p className="text-sm">{c.description ?? 'Objectif, matériel, étapes et vidéo de l’atelier…'}</p><p className="mt-2 text-sm">Étape 1 · Étape 2 · Étape 3 · Travail pratique et preuves</p></div>
      <div className="card space-y-2 text-center"><p className="font-semibold">Atelier verrouillé</p><p className="text-sm text-slate-600">Il s’ouvre dès que votre contribution est confirmée par l’équipe.</p><Link to="/app/paiements" className="btn-primary w-full">Débloquer mes ateliers</Link></div>
    </div>)
}

function Detail({ c, st, session, sub, done, meId, onBack, onChanged }: any) {
  const [err, setErr] = useState(''); const [peek, setPeek] = useState(false)
  const phase = !session ? 'intro' : session.working_at ? 'work' : 'brief'
  const steps = [...(c.course_modules ?? [])].sort((a: any, b: any) => a.position - b.position)
  async function go(field: 'start' | 'work') {
    setErr('')
    const row: any = { member_id: meId, course_id: c.id, ...(field === 'work' ? { started_at: session?.started_at ?? new Date().toISOString(), working_at: new Date().toISOString() } : { started_at: new Date().toISOString() }) }
    const { error } = await supabase.from('atelier_sessions').upsert(row, { onConflict: 'member_id,course_id' })
    if (error) setErr(error.message); else onChanged()
  }
  const Brief = (
    <div className="space-y-4">
      {c.objective && <div className="card"><h2 className="font-semibold">🎯 Objectif</h2><p className="whitespace-pre-wrap text-sm">{c.objective}</p></div>}
      {c.materials && <div className="card"><h2 className="font-semibold">🧰 Matériel et prérequis</h2><p className="whitespace-pre-wrap text-sm">{c.materials}</p></div>}
      {c.video_path && <div className="space-y-1"><h2 className="font-semibold">🎬 Vidéo de l’atelier</h2><VideoPlayer path={c.video_path} /></div>}
      {steps.map((m: any, i: number) => (
        <div key={m.id} className="card space-y-2">
          <h2 className="flex items-center gap-2 font-semibold text-ta-dark"><span className="grid h-7 w-7 place-items-center rounded-full bg-ta text-sm text-white">{i + 1}</span>{m.title}</h2>
          {m.explanation && <p className="whitespace-pre-wrap text-sm">{m.explanation}</p>}
          {m.video_path && <VideoPlayer path={m.video_path} />}
        </div>))}
    </div>)
  return (
    <div className="pb-6">
      <div className="relative"><Cover path={c.cover_path} className="h-40" /><button onClick={onBack} className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-ta-dark shadow">‹ Ateliers</button></div>
      <div className="space-y-4 p-4">
        <div><p className="text-xs font-semibold text-ta">Niveau {c.level_id}</p><h1 className="text-2xl font-bold text-ta-dark">{c.title}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs"><Badge tone="blue">{MODE[c.mode]}</Badge>{dur(c.duration_minutes) && <Badge>⏱ {dur(c.duration_minutes)}</Badge>}{phase === 'work' && <Badge tone={st.pct === 100 ? 'green' : 'slate'}>{st.pct} %</Badge>}</div></div>
        <ErrorBox msg={err} />

        {phase === 'intro' && <>
          {c.description && <p className="whitespace-pre-wrap text-slate-700">{c.description}</p>}
          <div className="card text-sm"><p className="font-semibold">Comment ça se passe</p><ol className="mt-1 list-decimal space-y-1 pl-5 text-slate-600"><li>Vous lisez l’explication de chaque partie (et regardez la vidéo si elle existe).</li><li>Vous passez à la pratique.</li><li>Vous envoyez vos preuves (captures, photos, documents) : l’équipe les vérifie.</li></ol></div>
          <button className="btn-primary w-full !py-4 text-lg" onClick={() => go('start')}>▶ Commencer ma session</button></>}

        {phase === 'brief' && <>
          <p className="rounded-xl bg-blue-50 p-3 text-sm text-ta-dark">📖 Lisez d’abord l’explication de chaque partie. Quand vous êtes prêt, passez au travail.</p>
          {Brief}
          <button className="btn-primary w-full !py-4 text-lg" onClick={() => go('work')}>🛠 Commencer à travailler</button></>}

        {phase === 'work' && <>
          {st.total > 0 && st.pct === 100 && <div className="rounded-2xl bg-green-50 p-4 text-center text-green-800"><p className="text-3xl">🎉</p><p className="font-semibold">Atelier terminé — compétence acquise !</p></div>}
          <button className="text-sm font-semibold text-ta" onClick={() => setPeek(!peek)}>{peek ? '▲ Masquer l’explication' : '📖 Revoir l’explication'}</button>
          {peek && Brief}
          {steps.map((m: any, i: number) => (
            <div key={m.id} className="space-y-2">
              <h2 className="flex items-center gap-2 font-semibold text-ta-dark"><span className="grid h-7 w-7 place-items-center rounded-full bg-ta text-sm text-white">{i + 1}</span>{m.title}</h2>
              {[...(m.lessons ?? [])].sort((a: any, b: any) => a.position - b.position).map((l: any) => <Activity key={l.id} l={l} s={sub(l.id)} ok={done(l)} meId={meId} onChanged={onChanged} />)}
            </div>))}
          {!steps.length && <Empty text="Les étapes de cet atelier seront bientôt disponibles." />}</>}
      </div>
    </div>)
}

function Activity({ l, s, ok, meId, onChanged }: any) {
  const [note, setNote] = useState(''); const [links, setLinks] = useState(''); const [files, setFiles] = useState<File[]>([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const canSend = l.requires_proof && (!s || s.status === 'revision')
  async function markSeen() { const { error } = await supabase.from('lesson_progress').upsert({ member_id: meId, lesson_id: l.id }); if (error) setErr(error.message); else onChanged() }
  async function submit() {
    setErr('')
    const old: string[] = s?.file_paths ?? []
    if (!files.length && !old.length) return setErr('Joignez au moins une capture d’écran, une photo ou un document prouvant votre travail.')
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
  const icon = ok ? '✅' : s?.status === 'revision' ? '🔁' : s ? '⏳' : '○'
  return (
    <details className="card !p-3 text-sm" open={!ok && !s}>
      <summary className="flex cursor-pointer items-center gap-2"><span>{icon}</span><span className="flex-1 font-medium">{l.title}</span><span className="text-xs text-slate-400">{KIND[l.kind]}</span></summary>
      <div className="mt-3 space-y-2">
        {l.body && <p className="whitespace-pre-wrap">{l.body}</p>}
        <div className="flex flex-wrap gap-3">{l.video_url && <a className="font-semibold text-ta underline" href={l.video_url} target="_blank" rel="noreferrer">🔗 Ouvrir le lien</a>}{l.pdf_path && <FileLink bucket="course-files" path={l.pdf_path} label="📄 Fiche PDF" />}</div>
        {l.requires_proof ? (<>
          {s?.status === 'validated' && <p className="rounded-lg bg-green-50 p-2 text-green-800">✅ Réalisé et validé{s.feedback ? ` — ${s.feedback}` : ''}</p>}
          {s?.status === 'submitted' && <p className="rounded-lg bg-amber-50 p-2 text-amber-800">⏳ Preuves remises, en attente de vérification.</p>}
          {s?.status === 'revision' && <p className="rounded-lg bg-red-50 p-2 text-red-800">🔁 À refaire : {s.feedback}</p>}
          {canSend && <div className="space-y-2 rounded-xl bg-slate-50 p-3">
            <p className="font-semibold">{s ? 'Corriger et renvoyer' : 'Montrer mon travail'}</p>
            <textarea className="input" rows={3} placeholder="Ce que j’ai fait, difficultés rencontrées…" value={note} onChange={e => setNote(e.target.value)} />
            <label className="block">📸 Captures d’écran / photos / documents (obligatoire)<input type="file" multiple accept="image/*,application/pdf,.doc,.docx,.txt,.zip" className="mt-1 block w-full text-sm" onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label>
            <textarea className="input" rows={2} placeholder="Liens éventuels (un par ligne)" value={links} onChange={e => setLinks(e.target.value)} />
            <ErrorBox msg={err} /><button className="btn-primary w-full !py-2" disabled={busy} onClick={submit}>{busy ? 'Envoi…' : 'Envoyer mes preuves'}</button></div>}
        </>) : !ok && <button className="btn-ghost w-full !py-2" onClick={markSeen}>Marquer comme fait</button>}
        {!canSend && <ErrorBox msg={err} />}
      </div>
    </details>)
}
