import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { supabase } from '../lib/supabase'
import Cover from './Cover'
import { VideoPlayer } from './Media'
import { Badge, day, Empty, ErrorBox, FileLink, Loading, q, useLoad, useMe } from './ui'
import { useT } from './i18n'

const Sec = ({ title, children }: any) => <div className="card space-y-1"><h2 className="font-semibold">{title}</h2><div className="whitespace-pre-wrap text-sm">{children}</div></div>

export default function Travail() {
  const { id } = useParams(); const nav = useNavigate()
  const { profile: p, active } = useMe(); const { t, loc } = useT()
  const { data, loading, error, reload } = useLoad(async () => {
    const works = await q(supabase.rpc('my_works'))
    const meta = works.find((w: any) => w.id === id)
    if (!meta) return { meta: null }
    if (!active || meta.status === 'locked') return { meta, works }
    const course = await q(supabase.from('courses').select('*').eq('id', id).maybeSingle())
    const subs = await q(supabase.from('work_submissions').select('*').eq('course_id', id).eq('member_id', p.id).order('version', { ascending: false }))
    const st = await q(supabase.from('work_starts').select('started_at').eq('course_id', id).eq('member_id', p.id).maybeSingle())
    return { meta, works, course, subs, started: !!st }
  }, [id, active])
  const [files, setFiles] = useState<File[]>([]); const [links, setLinks] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  if (loading) return <Loading />
  if (!data?.meta) return <div className="space-y-3 p-4"><Link to="/app/parcours" className="text-sm font-semibold text-ta">‹ {t('back')}</Link><Empty text="Travail introuvable." /></div>
  const { meta } = data as any
  if (!active || meta.status === 'locked' || !(data as any).course) return (
    <div className="space-y-4 p-4"><Link to={`/app/parcours/${meta.level_id}`} className="text-sm font-semibold text-ta">‹ {t('back')}</Link>
      <div className="relative overflow-hidden rounded-2xl"><div className="blur-md"><Cover path={meta.cover_path} className="h-44" /></div><div className="absolute inset-0 grid place-items-center bg-white/40"><Lock size={72} className="text-ta-dark" /></div></div>
      <h1 className="text-2xl font-bold text-ta-dark">{t('work')} {String(meta.num).padStart(2, '0')} — {loc(meta, 'title')}</h1>
      <div className="card space-y-2 text-center"><p className="font-semibold">{!active ? t('locked_pay') : t('locked_seq')}</p>{!active && <Link to="/app/paiements" className="btn-primary w-full">{t('pay_now')}</Link>}</div></div>)
  const { course: c, subs, started, works } = data as any
  const last = subs[0]; const state = last?.status === 'validated' ? 'done' : last?.status === 'pending' ? 'pending' : last?.status === 'rejected' ? 'redo' : 'open'
  const next = works.filter((w: any) => w.level_id === c.level_id && w.num > c.position && w.status !== 'locked' && w.status !== 'done')[0] ?? works.find((w: any) => w.level_id === c.level_id && w.num > c.position)
  async function start() { const { error } = await supabase.rpc('start_work', { p_course: c.id }); if (error) setErr(error.message); else reload() }
  async function submit() {
    setErr('')
    if (!files.length && !links.trim()) return setErr('Joignez au moins une preuve : capture, photo, vidéo, fichier ou lien.')
    setBusy(true)
    try {
      const paths: string[] = []
      for (const f of files) {
        const max = f.type.startsWith('video/') ? 20 : 10
        if (f.size > max * 1048576) throw new Error(`« ${f.name} » dépasse ${max} Mo.`)
        const ext = (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
        const path = `${p.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
        const up = await supabase.storage.from('submissions').upload(path, f, { contentType: f.type || undefined }); if (up.error) throw up.error
        paths.push(path)
      }
      const { error } = await supabase.rpc('submit_work', { p_course: c.id, p_note: note, p_links: links.split('\n').map(x => x.trim()).filter(Boolean), p_files: paths })
      if (error) throw error
      setFiles([]); setLinks(''); setNote(''); reload()
    } catch (e: any) { setErr(e.message) }
    setBusy(false)
  }
  async function toPortfolio() {
    const { error } = await supabase.from('portfolio_items').insert({ member_id: p.id, title: loc(c, 'title'), description: loc(c, 'objective') || null, level_id: c.level_id, realized_on: new Date().toISOString().slice(0, 10), visibility: 'private', personal_role: 'Réalisé personnellement' })
    if (error) setErr(error.message); else nav('/app/portfolio')
  }
  const showWork = started || state !== 'open'
  return (
    <div className="pb-6">
      <div className="relative"><Cover path={c.cover_path} className="h-36" /><Link to={`/app/parcours/${c.level_id}`} className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-ta-dark shadow">‹ {t('level')} {c.level_id}</Link></div>
      <div className="space-y-4 p-4">
        <div><p className="text-xs font-semibold text-ta">{c.kind === 'projet_final' ? t('final_project') : `${t('work')} ${String(c.position).padStart(2, '0')}`}</p><h1 className="text-2xl font-bold text-ta-dark">{loc(c, 'title')}</h1>
          <div className="mt-2 flex items-center gap-2 text-sm"><span className="text-slate-500">{t('status')} :</span>
            {state === 'done' ? <Badge tone="green">{t('st_done')}</Badge> : state === 'pending' ? <Badge tone="amber">{t('st_pending')}</Badge> : state === 'redo' ? <Badge tone="red">{t('rejected_msg')}</Badge> : started ? <Badge tone="amber">{t('st_progress')}</Badge> : <Badge tone="blue">{t('st_available')}</Badge>}</div></div>
        <ErrorBox msg={error || err} />

        {loc(c, 'objective') && <Sec title={`🎯 ${t('objective')}`}>{loc(c, 'objective')}</Sec>}
        {c.video_path && <div className="space-y-1"><h2 className="font-semibold">🎬 {t('video_intro')}</h2><VideoPlayer path={c.video_path} /></div>}
        {c.demo_video_path && <div className="space-y-1"><h2 className="font-semibold">🛠 {t('video_demo')}</h2><VideoPlayer path={c.demo_video_path} /></div>}
        {loc(c, 'materials') && <Sec title={`🧰 ${t('materials')}`}>{loc(c, 'materials')}</Sec>}

        {!showWork ? <button className="btn-primary w-full !py-4 text-base" onClick={start}>▶ {t('start_work')}</button> : <>
          {loc(c, 'instructions') && <Sec title={`📋 ${t('instructions')}`}>{loc(c, 'instructions')}</Sec>}
          {loc(c, 'mission') && <Sec title={`🚀 ${t('mission')}`}>{loc(c, 'mission')}</Sec>}
          {loc(c, 'proof_requested') && <Sec title={`📸 ${t('proof')}`}>{loc(c, 'proof_requested')}</Sec>}

          {state === 'done' && <div className="space-y-2 rounded-2xl bg-green-50 p-4 text-green-800"><p className="font-semibold">✅ {t('validated_msg')}</p>{last.feedback && <p className="text-sm">{last.feedback}</p>}
            <div className="grid gap-2"><button className="btn-ghost !py-2" onClick={toPortfolio}>{t('add_portfolio')}</button>{next && next.status !== 'locked' && <Link to={`/app/travail/${next.id}`} className="btn-primary !py-2">{t('go_next')} →</Link>}</div></div>}
          {state === 'pending' && <p className="rounded-2xl bg-amber-50 p-4 text-amber-800">⏳ {t('pending_msg')}</p>}
          {state === 'redo' && <p className="rounded-2xl bg-red-50 p-4 text-red-800">🔁 <b>{t('rejected_msg')}</b> — {last.feedback}</p>}

          {(state === 'open' || state === 'redo') && <div className="card space-y-3"><h2 className="font-semibold">{state === 'redo' ? t('resubmit') : t('submit_proof')}</h2>
            <textarea className="input" rows={3} placeholder="Ce que j’ai fait, difficultés rencontrées…" value={note} onChange={e => setNote(e.target.value)} />
            <label className="block text-sm">📎 Images, captures, vidéos (20 Mo max), fichiers (10 Mo max)<input type="file" multiple accept="image/*,video/*,application/pdf,.doc,.docx,.txt,.zip,.ino,.py" className="mt-1 block w-full text-sm" onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label>
            <textarea className="input" rows={2} placeholder="Liens vers votre projet (GitHub, démo…) — un par ligne" value={links} onChange={e => setLinks(e.target.value)} />
            <button className="btn-primary w-full !py-3" disabled={busy} onClick={submit}>{busy ? 'Envoi…' : t('submit')}</button></div>}

          {subs.length > 0 && <div className="card space-y-2 text-sm"><h2 className="font-semibold">{t('history')}</h2>{subs.map((s: any) => (
            <div key={s.id} className="rounded-lg bg-slate-50 p-2"><div className="flex justify-between"><b>{t('version')} {s.version}</b><span className="text-xs text-slate-500">{day(s.submitted_at)}</span></div>
              <Badge tone={s.status === 'validated' ? 'green' : s.status === 'rejected' ? 'red' : 'amber'}>{s.status === 'validated' ? t('st_done') : s.status === 'rejected' ? t('rejected_msg') : t('st_pending')}</Badge>
              {s.feedback && <p className="mt-1">{s.feedback}</p>}<div className="mt-1 flex flex-wrap gap-3">{(s.file_paths ?? []).map((f: string, i: number) => <FileLink key={f} bucket="submissions" path={f} label={`📎 ${i + 1}`} />)}</div></div>))}</div>}
        </>}
      </div>
    </div>)
}
