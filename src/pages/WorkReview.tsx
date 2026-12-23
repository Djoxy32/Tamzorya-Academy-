import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, day, Empty, ErrorBox, FileLink, fullName, Loading, q, useLoad } from './ui'

export default function WorkReview() {
  const [st, setSt] = useState('pending')
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('work_submissions').select('*,courses(title,position,level_id),profiles(first_name,last_name)').eq('status', st).order('submitted_at', { ascending: true }).limit(60)), [st])
  const T: [string, string][] = [['pending', 'À corriger'], ['validated', 'Validés'], ['rejected', 'À refaire']]
  return (<div className="space-y-3">
    <div className="flex gap-2">{T.map(([k, l]) => <button key={k} onClick={() => setSt(k)} className={`flex-1 rounded-full px-2 py-1.5 text-xs ${st === k ? 'bg-ta text-white' : 'bg-white'}`}>{l}</button>)}</div>
    <ErrorBox msg={error} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucune soumission dans cette liste." /> : data.map((s: any) => <Card key={s.id} s={s} onDone={reload} />)}
  </div>)
}

function Card({ s, onDone }: any) {
  const [fb, setFb] = useState(s.feedback ?? ''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function go(status: 'validated' | 'rejected') {
    setErr('')
    if (status === 'rejected' && fb.trim().length < 3) return setErr('Expliquez ce qui est à refaire.')
    setBusy(true); const { error } = await supabase.rpc('review_work', { p_id: s.id, p_status: status, p_feedback: fb }); setBusy(false)
    if (error) setErr(error.message); else onDone()
  }
  return (
    <div className="card space-y-2 text-sm">
      <div className="flex items-center justify-between"><b>{fullName(s.profiles)}</b><Badge tone={s.status === 'validated' ? 'green' : s.status === 'rejected' ? 'red' : 'amber'}>v{s.version}</Badge></div>
      <p className="text-slate-500">Niveau {s.courses?.level_id} · Travail {String(s.courses?.position ?? '').padStart(2, '0')} — {s.courses?.title} · {day(s.submitted_at)}</p>
      {s.note && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-2">{s.note}</p>}
      <div className="flex flex-wrap gap-3">{(s.file_paths ?? []).map((f: string, i: number) => <FileLink key={f} bucket="submissions" path={f} label={`📎 Preuve ${i + 1}`} />)}</div>
      {(s.links ?? []).map((l: string) => <a key={l} className="block break-all text-ta underline" href={l} target="_blank" rel="noreferrer">{l}</a>)}
      {s.status === 'pending' ? <>
        <textarea className="input" rows={2} placeholder="Commentaire (obligatoire pour un refus)" value={fb} onChange={e => setFb(e.target.value)} /><ErrorBox msg={err} />
        <div className="grid grid-cols-2 gap-2"><button className="btn-primary !py-2" disabled={busy} onClick={() => go('validated')}>✅ Valider</button><button className="btn-ghost !py-2" disabled={busy} onClick={() => go('rejected')}>🔁 Refuser</button></div></>
        : s.feedback && <p className="text-xs">Commentaire : {s.feedback}</p>}
    </div>)
}
