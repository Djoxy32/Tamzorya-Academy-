import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Grader from './Grader'
import { CertificateView } from './Certificates'
import { Badge, day, Empty, ErrorBox, Field, fullName, Loading, MemberPicker, Modal, notifyLevel, notifyUser, q, useLoad } from './ui'

const COMP: any = { exercises: 'Exercices et participation (20 %)', practical: 'Travaux pratiques (30 %)', final_project: 'Projet de fin de niveau (40 %)', defense: 'Explication / défense (10 %)' }
const WEIGHT: any = { exercises: 20, practical: 30, final_project: 40, defense: 10 }

export default function AdminAssess() {
  const [sec, setSec] = useState(useSearchParams()[0].get('sec') || 'evals')
  const S: [string, string][] = [['evals', 'Examens'], ['corr', 'Corrections'], ['valid', 'Validation'], ['certs', 'Certificats']]
  return (<div className="space-y-3">
    <div className="flex gap-2 overflow-x-auto">{S.map(([k, l]) => <button key={k} onClick={() => setSec(k)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs ${sec === k ? 'bg-ta-dark text-white' : 'bg-white'}`}>{l}</button>)}</div>
    {sec === 'evals' && <Exams />}{sec === 'corr' && <Grader />}{sec === 'valid' && <Validate />}{sec === 'certs' && <Certs />}</div>)
}

function Exams() {
  const [lvl, setLvl] = useState('1'); const [form, setForm] = useState<any>(null); const [err, setErr] = useState('')
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('assessments').select('*,assessment_questions(id)').eq('level_id', Number(lvl)).order('created_at', { ascending: false })), [lvl])
  async function pub(a: any, status: string) {
    const { error } = await supabase.from('assessments').update({ status }).eq('id', a.id); if (error) return setErr(error.message)
    if (status === 'published') await notifyLevel(a.level_id, null, 'new_exam', 'Nouvelle évaluation : ' + a.title)
    reload()
  }
  return (<div className="space-y-3">
    <div className="flex gap-2"><select className="input" value={lvl} onChange={e => setLvl(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n}</option>)}</select><button className="btn-primary whitespace-nowrap !px-4" onClick={() => setForm({ t: 'exam' })}>+ Examen</button></div>
    <ErrorBox msg={error || err} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucune évaluation pour ce niveau." /> : data.map((a: any) => (
      <div key={a.id} className="card space-y-1 text-sm"><div className="flex items-center justify-between"><b>{a.title}</b><Badge tone={a.status === 'published' ? 'green' : 'amber'}>{a.status === 'published' ? 'Publié' : a.status === 'archived' ? 'Archivé' : 'Brouillon'}</Badge></div>
        <p className="text-slate-500">{COMP[a.component]} — /{a.max_score}{a.is_retake ? ' — rattrapage' : ''} — {a.assessment_questions?.length ?? 0} question(s){a.due_at ? ` — avant le ${day(a.due_at)}` : ''}</p>
        <div className="flex gap-4 font-semibold text-ta"><button onClick={() => setForm({ t: 'q', a })}>+ Question</button>{a.status !== 'published' ? <button onClick={() => pub(a, 'published')}>Publier</button> : <button onClick={() => pub(a, 'draft')}>Dépublier</button>}</div></div>))}
    {form?.t === 'exam' && <ExamForm lvl={Number(lvl)} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
    {form?.t === 'q' && <QuestionForm a={form.a} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
  </div>)
}

function ExamForm({ lvl, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ title: '', component: 'practical', max: '100', due: '', instr: '', retake: false }); const [err, setErr] = useState('')
  async function save() {
    const { error } = await supabase.from('assessments').insert({ level_id: lvl, title: f.title.trim(), component: f.component, weight_pct: WEIGHT[f.component], max_score: Number(f.max), due_at: f.due ? new Date(f.due + 'T23:59:00+01:00').toISOString() : null, instructions: f.instr || null, is_retake: f.retake })
    if (error) setErr(error.message); else onDone()
  }
  return <Modal title={`Nouvelle évaluation — niveau ${lvl}`} onClose={onClose}><div className="space-y-3">
    <input className="input" placeholder="Titre" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
    <select className="input" value={f.component} onChange={e => setF({ ...f, component: e.target.value })}>{Object.entries(COMP).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select>
    <input className="input" type="number" placeholder="Note maximale" value={f.max} onChange={e => setF({ ...f, max: e.target.value })} />
    <Field label="Date limite (optionnel)"><input className="input" type="date" value={f.due} onChange={e => setF({ ...f, due: e.target.value })} /></Field>
    <textarea className="input" rows={4} placeholder="Consignes et critères (annoncés avant l’évaluation)" value={f.instr} onChange={e => setF({ ...f, instr: e.target.value })} />
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.retake} onChange={e => setF({ ...f, retake: e.target.checked })} />Évaluation de rattrapage</label>
    <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={!f.title.trim()} onClick={save}>Créer (brouillon)</button></div></Modal>
}

function QuestionForm({ a, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ type: 'mcq', prompt: '', options: '', correct: '', points: '1' }); const [err, setErr] = useState('')
  async function save() {
    const opts = f.options.split('\n').map((s: string) => s.trim()).filter(Boolean)
    if (f.type === 'mcq' && (opts.length < 2 || !opts.includes(f.correct.trim()))) return setErr('QCM : au moins 2 options, et la bonne réponse doit être recopiée exactement parmi elles.')
    const { data, error } = await supabase.from('assessment_questions').insert({ assessment_id: a.id, type: f.type, prompt: f.prompt.trim(), options: f.type === 'mcq' ? opts : null, points: Number(f.points) }).select('id').single()
    if (error) return setErr(error.message)
    if (f.type === 'mcq') { const k = await supabase.from('assessment_answer_keys').insert({ question_id: data.id, correct: f.correct.trim() }); if (k.error) return setErr(k.error.message) }
    onDone()
  }
  return <Modal title={`Question — ${a.title}`} onClose={onClose}><div className="space-y-3">
    <select className="input" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="mcq">Choix multiple</option><option value="written">Réponse écrite</option><option value="practical">Exercice pratique</option><option value="file">Dépôt de fichier</option></select>
    <textarea className="input" rows={3} placeholder="Énoncé" value={f.prompt} onChange={e => setF({ ...f, prompt: e.target.value })} />
    {f.type === 'mcq' && <><textarea className="input" rows={4} placeholder="Options, une par ligne" value={f.options} onChange={e => setF({ ...f, options: e.target.value })} /><input className="input" placeholder="Bonne réponse (recopiée exactement)" value={f.correct} onChange={e => setF({ ...f, correct: e.target.value })} /></>}
    <input className="input" type="number" placeholder="Points" value={f.points} onChange={e => setF({ ...f, points: e.target.value })} />
    <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={!f.prompt.trim()} onClick={save}>Ajouter</button></div></Modal>
}

function Validate() {
  const [m, setM] = useState<any>(null); const [sug, setSug] = useState<any>(null); const [score, setScore] = useState(''); const [ok, setOk] = useState(false); const [notes, setNotes] = useState(''); const [err, setErr] = useState(''); const [done, setDone] = useState('')
  async function pick(x: any) {
    setM(x); setErr(''); setDone('')
    const { data, error } = await supabase.rpc('level_score_suggestion', { p_member: x.id, p_level: x.current_level })
    if (error) setErr(error.message); else { setSug(data); setScore(data?.weighted_pct != null ? String(data.weighted_pct) : '') }
  }
  async function validate() {
    setErr('')
    if (!confirm(`Valider officiellement le niveau ${m.current_level} de ${fullName(m)} avec ${score} % ? Cette décision est enregistrée et donne droit au certificat.`)) return
    const { data: vid, error } = await supabase.rpc('validate_level', { p_member: m.id, p_level: m.current_level, p_score: Number(score), p_deliverables_ok: ok, p_notes: notes || null })
    if (error) return setErr(error.message)
    const c = await supabase.rpc('issue_certificate', { p_validation: vid })
    setDone(c.error ? 'Niveau validé, mais certificat non généré : ' + c.error.message : 'Niveau validé et certificat délivré.'); setM(null); setSug(null)
  }
  async function notValidated() {
    await notifyUser(m.id, 'result', `Niveau ${m.current_level} non validé`, 'Consultez vos résultats : une remédiation et une nouvelle évaluation ciblée sont prévues.'); setDone('Le membre a été informé (remédiation).'); setM(null)
  }
  return (<div className="space-y-3">{done && <p className="card text-sm text-green-700">{done}</p>}<ErrorBox msg={err} />
    {!m ? <><p className="text-sm text-slate-500">Choisissez le membre dont vous validez le niveau actuel.</p><MemberPicker onPick={pick} /></> : (
      <div className="card space-y-3 text-sm"><p><b>{fullName(m)}</b> — niveau {m.current_level}</p>
        <div className="rounded-xl bg-slate-50 p-2"><p className="font-semibold">Suggestion calculée (pondérations indicatives 20/30/40/10)</p>
          {sug?.components?.length ? sug.components.map((c: any) => <p key={c.component}>{COMP[c.component]} : {Math.round(c.avg_pct)} %</p>) : <p className="text-slate-500">Aucun résultat enregistré pour ce niveau.</p>}
          {sug?.weighted_pct != null && <p>Total pondéré : <b>{sug.weighted_pct} %</b> (composantes couvertes : {sug.weights_used} % sur 100)</p>}</div>
        <input className="input" type="number" min={0} max={100} placeholder="Score final décidé (%)" value={score} onChange={e => setScore(e.target.value)} />
        <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={ok} onChange={e => setOk(e.target.checked)} />Tous les livrables obligatoires sont remis, le membre a démontré comprendre sa contribution et aucune fraude n’est avérée.</label>
        <textarea className="input" rows={2} placeholder="Observations" value={notes} onChange={e => setNotes(e.target.value)} />
        <p className="text-xs text-slate-500">Seuil : 70 %. Une bonne note ne compense pas un livrable essentiel absent.</p>
        <div className="grid grid-cols-2 gap-2"><button className="btn-primary" disabled={!score} onClick={validate}>Valider le niveau</button><button className="btn-ghost" onClick={notValidated}>Non validé</button></div>
        <button className="w-full text-slate-500" onClick={() => { setM(null); setSug(null) }}>Annuler</button></div>)}</div>)
}

function Certs() {
  const { data, loading, error, reload } = useLoad(async () => ({
    certs: await q(supabase.from('certificates').select('*,levels(title,skills,deliverable),level_validations(decided_at),profiles(first_name,last_name)').order('issued_at', { ascending: false }).limit(100)),
    vals: await q(supabase.from('level_validations').select('id,member_id,level_id,decided_at,profiles(first_name,last_name)').order('decided_at', { ascending: false }).limit(100)),
  }))
  const [view, setView] = useState<any>(null); const [err, setErr] = useState('')
  async function issue(id: string) { const { error } = await supabase.rpc('issue_certificate', { p_validation: id }); if (error) setErr(error.message); reload() }
  async function cancel(c: any) { const r = prompt('Justification de l’annulation (obligatoire) :'); if (!r || r.trim().length < 4) return; const { error } = await supabase.from('certificates').update({ status: 'cancelled', cancel_reason: r.trim() }).eq('id', c.id); if (error) setErr(error.message); reload() }
  async function replace(c: any) { const r = prompt('Motif du remplacement (ex. correction du nom) :'); if (!r) return; const { error } = await supabase.rpc('replace_certificate', { p_old: c.id, p_reason: r.trim() }); if (error) setErr(error.message); reload() }
  if (loading || !data) return <Loading />
  const missing = data.vals.filter((v: any) => !data.certs.some((c: any) => c.validation_id === v.id && c.status === 'valid'))
  return (<div className="space-y-2"><ErrorBox msg={error || err} />
    {missing.length > 0 && <div className="card space-y-1 text-sm"><h2 className="font-semibold">Validations sans certificat</h2>{missing.map((v: any) => <div key={v.id} className="flex justify-between"><span>{fullName(v.profiles)} — niveau {v.level_id}</span><button className="font-semibold text-ta" onClick={() => issue(v.id)}>Générer</button></div>)}</div>}
    {!data.certs.length ? <Empty text="Aucun certificat délivré." /> : data.certs.map((c: any) => (
      <div key={c.id} className="card space-y-1 text-sm"><div className="flex justify-between"><b>{fullName(c.profiles)}</b><Badge tone={c.status === 'valid' ? 'green' : 'red'}>{c.status === 'valid' ? 'Valide' : c.status === 'cancelled' ? 'Annulé' : 'Remplacé'}</Badge></div>
        <p className="text-slate-500">Niveau {c.level_id} — {c.public_code} — {day(c.issued_at)}{c.cancel_reason ? ` — ${c.cancel_reason}` : ''}</p>
        <div className="flex gap-4 font-semibold text-ta"><button onClick={() => setView(c)}>Voir</button>{c.status === 'valid' && <><button onClick={() => replace(c)}>Remplacer</button><button className="text-red-600" onClick={() => cancel(c)}>Annuler</button></>}</div></div>))}
    <p className="text-xs text-slate-500">Pour corriger une erreur de nom : modifiez le profil du membre puis utilisez « Remplacer » (l’ancienne version reste tracée).</p>
    {view && <CertificateView c={view} holder={fullName(view.profiles)} onClose={() => setView(null)} />}</div>)
}
