import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Award, Bell, CalendarDays, FolderOpen, Lock, Circle, CheckCircle2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Avatar, Badge, day, fullName, Loading, Modal, q, useLoad, useMe, ErrorBox } from './ui'
import { useT } from './i18n'

export function TrackChooser({ onDone, onClose }: any) {
  const { t } = useT(); const [err, setErr] = useState('')
  async function pick(v: string) { const { error } = await supabase.rpc('change_track', { p_track: v }); if (error) setErr(error.message); else onDone() }
  return (<Modal title={t('choose_option')} onClose={onClose}><div className="space-y-3">
    {['software', 'hardware'].map(k => <button key={k} onClick={() => pick(k)} className="card block w-full text-left"><p className="font-bold text-ta-dark">{t('track_' + k)}</p><p className="text-sm text-slate-600">{t('track_' + k + '_d')}</p></button>)}
    <ErrorBox msg={err} /></div></Modal>)
}

export default function Dashboard() {
  const { profile: p, active, paidUntil, unread, reload } = useMe()
  const { t, loc } = useT(); const nav = useNavigate(); const [choose, setChoose] = useState(false)
  const { data: d, loading } = useLoad(async () => {
    const [prog, levels, port, certs] = await Promise.all([
      q(supabase.rpc('my_progress')), q(supabase.rpc('my_levels')),
      q(supabase.from('portfolio_items').select('id').eq('member_id', p.id)),
      q(supabase.from('certificates').select('id').eq('member_id', p.id).eq('status', 'valid')),
    ])
    return { prog, levels, port, certs }
  }, [p.id, p.current_level])
  if (loading || !d) return <Loading />
  const pr = d.prog
  const cta = (({ new: 'cta_new', resume: 'cta_resume', continue: 'cta_continue', ready: 'cta_ready', waiting: 'cta_waiting', empty: 'cta_empty' }) as any)[pr.state] ?? 'cta_empty'
  const go = () => nav(pr.next_id && pr.state !== 'ready' ? `/app/travail/${pr.next_id}` : `/app/parcours/${pr.level}`)
  return (
    <div className="space-y-4 p-4">
      <div className="card flex items-center gap-3">
        <Avatar path={p.photo_path} name={p.first_name} size={56} />
        <div className="min-w-0 flex-1"><p className="text-sm text-slate-500">{t('hello')}</p><h1 className="truncate text-xl font-bold text-ta-dark">{fullName(p)}</h1>
          <p className="text-sm">{t('level')} {pr.level} — {loc({ title: pr.level_title, title_en: pr.level_title_en }, 'title')}</p></div>
        <Link to="/app/agenda" aria-label={t('nav_agenda')} className="grid h-11 w-11 place-items-center rounded-full bg-ta/10 text-ta"><CalendarDays size={22} /></Link>
      </div>

      {!p.track && <button onClick={() => setChoose(true)} className="w-full rounded-2xl bg-amber-50 p-3 text-left text-sm text-amber-900">👉 <b>{t('choose_option')}</b> : Web Binaire / Forge</button>}

      <div className="card"><div className="flex items-center justify-between"><h2 className="font-semibold">Abonnement</h2>{active ? <Badge tone="green">Actif</Badge> : <Badge tone="amber">Inactif</Badge>}</div>
        {active ? <p className="mt-1 text-sm">Renouvellement avant le {day(paidUntil)}.</p>
          : <p className="mt-1 text-sm text-amber-800">{paidUntil ? `Expiré le ${day(paidUntil)}. Votre profil, portfolio, résultats et certificats sont conservés ; l’accès aux nouveaux contenus reprend après renouvellement.` : 'Aucun paiement confirmé pour le moment.'} <Link className="font-semibold underline" to="/app/paiements">{t('pay_now')}</Link></p>}
      </div>

      <div className="card space-y-3"><h2 className="font-semibold">{t('my_path')} — {t('level')} {pr.level}</h2>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-ta transition-all" style={{ width: `${pr.pct}%` }} /></div>
        <p className="text-sm text-slate-600">{pr.total ? `${pr.done}/${pr.total} ${t('works_done')}` : t('path_empty')}</p>
        {pr.state === 'ready' && <p className="rounded-lg bg-green-50 p-2 text-sm text-green-800">{t('level_ready')}</p>}
        {pr.next_id && pr.state !== 'ready' && <p className="text-sm"><span className="text-slate-500">{t('next_work')} :</span> <b>{t('work')} {String(pr.next_num).padStart(2, '0')} — {loc({ title: pr.next_title, title_en: pr.next_title_en }, 'title')}</b></p>}
        <button onClick={go} className="btn-primary w-full !py-4 text-base tracking-wide">{t(cta)}</button>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <Link to="/app/portfolio" className="card"><FolderOpen className="mx-auto text-ta" size={20} /><p className="text-2xl font-bold text-ta">{d.port.length}</p><p className="text-xs">Projets portfolio</p></Link>
        <Link to="/app/certificats" className="card"><Award className="mx-auto text-ta" size={20} /><p className="text-2xl font-bold text-ta">{d.certs.length}</p><p className="text-xs">Certificats</p></Link>
        <Link to="/app/notifications" className="card"><Bell className="mx-auto text-ta" size={20} /><p className="text-2xl font-bold text-ta">{unread}</p><p className="text-xs">Notifications</p></Link>
      </div>

      <div className="card"><div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">{t('my_path')}</h2><Link to="/app/parcours" className="text-sm font-semibold text-ta">{t('levels_btn')}</Link></div>
        <ul className="space-y-2">{d.levels.map((l: any) => {
          const Icon = l.status === 'done' ? CheckCircle2 : l.status === 'current' ? Circle : Lock
          return <li key={l.id}><Link to={l.status === 'locked' ? '/app/parcours' : `/app/parcours/${l.id}`} className={`flex items-center gap-2 text-sm ${l.status === 'current' ? 'font-semibold text-ta-dark' : l.status === 'locked' ? 'text-slate-400' : ''}`}>
            <Icon size={18} className={l.status === 'done' ? 'text-green-600' : l.status === 'current' ? 'text-ta' : 'text-slate-400'} />
            <span className="flex-1">{t('level')} {l.id} — {loc(l, 'title')}</span>{l.status === 'current' && <Badge tone="blue">En cours</Badge>}</Link></li>
        })}</ul></div>
      {choose && <TrackChooser onClose={() => setChoose(false)} onDone={() => { setChoose(false); reload() }} />}
    </div>)
}
