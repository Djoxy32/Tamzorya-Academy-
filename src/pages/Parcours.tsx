import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bot, Brain, Camera, CircuitBoard, Code2, Cpu, Lock, Network, Rocket, ShieldCheck, AppWindow } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Badge, Empty, ErrorBox, Loading, q, useLoad, useMe } from './ui'
import { useT } from './i18n'

const ICONS: any[] = [Cpu, Code2, AppWindow, CircuitBoard, Camera, ShieldCheck, Network, Bot, Brain, Rocket]

export default function Parcours() {
  const { level } = useParams()
  return level ? <LevelPage level={Number(level)} /> : <LevelsMap />
}

function LevelsMap() {
  const { t, loc } = useT(); const nav = useNavigate()
  const { data, loading, error } = useLoad(() => q(supabase.rpc('my_levels')))
  if (loading || !data) return <Loading />
  return (
    <div className="space-y-3 p-4">
      <h1 className="text-xl font-bold text-ta-dark">{t('levels_title')}</h1><ErrorBox msg={error} />
      {data.map((l: any) => {
        const Icon = ICONS[l.id - 1] ?? Cpu, locked = l.status === 'locked', pct = l.works_total ? Math.round((l.works_done * 100) / l.works_total) : 0
        return (
          <button key={l.id} disabled={locked} onClick={() => nav(`/app/parcours/${l.id}`)}
            className={`card flex w-full items-center gap-3 text-left ${l.status === 'current' ? 'ring-2 ring-ta' : ''} ${locked ? 'opacity-60' : ''}`}>
            <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${l.status === 'done' ? 'bg-green-100 text-green-700' : locked ? 'bg-slate-100 text-slate-400' : 'bg-ta/10 text-ta'}`}>{locked ? <Lock /> : <Icon size={26} />}</div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-ta">{t('level')} {l.id}</p>
                {l.status === 'done' ? <Badge tone="green">{t('lv_done')}</Badge> : l.ready ? <Badge tone="amber">{t('lv_ready')}</Badge> : l.status === 'current' ? <Badge tone="blue">{t('lv_current')}</Badge> : <Badge>{t('lv_locked')}</Badge>}</div>
              <p className="font-semibold leading-tight">{loc(l, 'title')}</p>
              {l.summary && <p className="text-xs text-slate-500">{l.summary}</p>}
              <p className="text-xs text-slate-500">{l.works_total} {t('works_count')}</p>
              {!locked && l.works_total > 0 && <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-ta" style={{ width: `${pct}%` }} /></div>}
            </div></button>)
      })}
    </div>)
}

const ST: any = { available: ['st_available', 'blue'], in_progress: ['st_progress', 'amber'], pending: ['st_pending', 'amber'], done: ['st_done', 'green'], locked: ['st_locked', 'slate'] }

function LevelPage({ level }: { level: number }) {
  const { t, loc } = useT(); const { profile: p, active } = useMe()
  const { data, loading, error } = useLoad(async () => ({ works: await q(supabase.rpc('my_works', { p_level: level })), levels: await q(supabase.rpc('my_levels')) }), [level])
  const [fresh, setFresh] = useState<string[]>([])
  useEffect(() => {
    if (!data) return
    const done = data.works.filter((w: any) => w.status === 'done').map((w: any) => w.id)
    const seen: string[] = JSON.parse(localStorage.getItem('ta_done_' + p.id) || '[]')
    const news = done.filter((id: string) => !seen.includes(id)); setFresh(news)
    if (news.length) { localStorage.setItem('ta_done_' + p.id, JSON.stringify([...seen, ...news])); setTimeout(() => setFresh([]), 6000) }
  }, [data])
  if (loading || !data) return <Loading />
  const lv = data.levels.find((l: any) => l.id === level)
  if (!lv || lv.status === 'locked') return <div className="space-y-3 p-4"><Link to="/app/parcours" className="text-sm font-semibold text-ta">‹ {t('back')}</Link><Empty text={t('lv_locked') + ' — ' + t('locked_seq')} /></div>
  const works = data.works as any[]; const done = works.filter(w => w.status === 'done').length
  return (
    <div className="space-y-4 p-4">
      <Link to="/app/parcours" className="text-sm font-semibold text-ta">‹ {t('levels_title')}</Link>
      <div><p className="text-xs font-semibold text-ta">{t('level')} {level}</p><h1 className="text-xl font-bold text-ta-dark">{loc(lv, 'title')}</h1>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-ta transition-all" style={{ width: `${works.length ? (done * 100) / works.length : 0}%` }} /></div>
        <p className="mt-1 text-xs text-slate-500">{done}/{works.length} {t('works_done')}</p></div>
      <ErrorBox msg={error} />
      {fresh.length > 0 && <div className="animate-bounce rounded-2xl bg-green-50 p-4 text-center font-semibold text-green-800">🎉 {t('next_unlocked')}</div>}
      {lv.ready && <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{t('level_ready')}</p>}
      {!active && <Link to="/app/paiements" className="block rounded-xl bg-amber-50 p-3 text-sm text-amber-900">🔒 {t('locked_pay')} <u>{t('pay_now')}</u></Link>}
      {!works.length && <Empty text={t('path_empty')} />}
      <ol className="space-y-3">{works.map(w => {
        const locked = w.status === 'locked'
        const Body = (<div className={`card flex items-center gap-3 ${locked ? 'opacity-60' : ''}`}>
          <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold ${w.status === 'done' ? 'bg-green-600 text-white' : locked ? 'bg-slate-200 text-slate-500' : 'bg-ta text-white'}`}>{locked ? <Lock size={18} /> : w.status === 'done' ? '✓' : String(w.num).padStart(2, '0')}</div>
          <div className="min-w-0 flex-1"><p className="text-xs text-slate-500">{w.kind === 'projet_final' ? t('final_project') : `${t('work')} ${String(w.num).padStart(2, '0')}`}</p><p className="font-semibold leading-tight">{loc(w, 'title')}</p></div>
          <Badge tone={ST[w.status][1]}>{t(ST[w.status][0])}</Badge></div>)
        return <li key={w.id}>{locked ? Body : <Link to={`/app/travail/${w.id}`}>{Body}</Link>}</li>
      })}</ol>
    </div>)
}
