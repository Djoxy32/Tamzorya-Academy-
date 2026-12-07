import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { BookOpen, CalendarDays, Home, LayoutDashboard, Menu, MessageSquare } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Loading, MeCtx, today } from './ui'

const learnerNav = [
  { to: '/app', label: 'Accueil', icon: Home, end: true }, { to: '/app/cours', label: 'Cours', icon: BookOpen },
  { to: '/app/messages', label: 'Messages', icon: MessageSquare, msg: true }, { to: '/app/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/app/plus', label: 'Plus', icon: Menu },
]
const founderNav = [
  { to: '/app', label: 'Tableau', icon: Home, end: true }, { to: '/app/messages', label: 'Messages', icon: MessageSquare, msg: true },
  { to: '/app/admin', label: 'Gestion', icon: LayoutDashboard }, { to: '/app/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/app/plus', label: 'Profil', icon: Menu },
]

export default function Shell() {
  const { session, roles, signOut } = useAuth()
  const uid = session!.user.id
  const [profile, setProfile] = useState<any>(null)
  const [paidUntil, setPaidUntil] = useState<string | null>(null)
  const [unread, setUnread] = useState(0)
  const [unreadMsgs, setUnreadMsgs] = useState(0)
  const reload = useCallback(async () => {
    const { data: p } = await supabase.from('profiles').select('*').eq('id', uid).single(); setProfile(p)
    const { data: s } = await supabase.from('subscriptions').select('paid_until').eq('member_id', uid).maybeSingle(); setPaidUntil(s?.paid_until ?? null)
  }, [uid])
  const refreshBadges = useCallback(async () => {
    const n = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('read_at', null); setUnread(n.count ?? 0)
    const m = await supabase.rpc('unread_total'); if (typeof m.data === 'number') setUnreadMsgs(m.data)
  }, [uid])
  useEffect(() => { reload(); refreshBadges(); const t = setInterval(refreshBadges, 25000); return () => clearInterval(t) }, [reload, refreshBadges])
  if (!profile) return <Loading />
  const isAdmin = roles.includes('admin')
  const active = !!paidUntil && paidUntil >= today()
  const me = { profile, roles, paidUntil, active, unread, unreadMsgs, reload: async () => { await reload(); await refreshBadges() }, refreshBadges, isAdmin, isTrainer: roles.includes('trainer') }
  const nav = isAdmin ? founderNav : learnerNav
  return (
    <MeCtx.Provider value={me}>
      <div className="mx-auto min-h-screen max-w-md pb-24">
        {profile.status !== 'active' && <div className="bg-red-50 p-3 text-center text-sm text-red-700">Votre compte est {profile.status === 'suspended' ? 'suspendu' : 'désactivé'}. Contactez l’administration. <button className="underline" onClick={signOut}>Se déconnecter</button></div>}
        <Outlet />
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {nav.map(i => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `relative flex flex-col items-center py-2 text-xs ${isActive ? 'font-semibold text-ta' : 'text-slate-500'}`}>
              <i.icon size={22} />{i.label}
              {i.msg && unreadMsgs > 0 && <span className="absolute right-4 top-0.5 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-bold text-white">{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>}
              {i.to === '/app/plus' && unread > 0 && <span className="absolute right-5 top-1 h-2.5 w-2.5 rounded-full bg-red-500" />}
            </NavLink>))}
        </div>
      </nav>
    </MeCtx.Provider>)
}
