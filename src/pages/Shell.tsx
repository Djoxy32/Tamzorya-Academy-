import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Briefcase, Home, LayoutDashboard, Menu, MessageSquare, Tag, Wrench } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { LangProvider, useT } from './i18n'
import { Loading, MeCtx, today } from './ui'

const learnerNav = [
  { to: '/app', label: 'nav_home', icon: Home, end: true }, { to: '/app/ateliers', label: 'nav_workshops', icon: Wrench },
  { to: '/app/messages', label: 'nav_messages', icon: MessageSquare, msg: true }, { to: '/app/offres', label: 'nav_offers', icon: Tag },
  { to: '/app/plus', label: 'nav_menu', icon: Menu },
]
const staffNav = [
  { to: '/app', label: 'nav_home', icon: Home, end: true }, { to: '/app/messages', label: 'nav_messages', icon: MessageSquare, msg: true },
  { to: '/app/poste', label: 'nav_post', icon: Briefcase }, { to: '/app/offres', label: 'nav_offers', icon: Tag },
  { to: '/app/plus', label: 'nav_menu', icon: Menu },
]
const founderNav = [
  { to: '/app', label: 'nav_board', icon: Home, end: true }, { to: '/app/messages', label: 'nav_messages', icon: MessageSquare, msg: true },
  { to: '/app/admin', label: 'nav_manage', icon: LayoutDashboard }, { to: '/app/offres', label: 'nav_offers', icon: Tag },
  { to: '/app/plus', label: 'nav_menu', icon: Menu },
]

function Nav({ nav, unreadMsgs, unread }: any) {
  const { t } = useT()
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-md grid-cols-5">
        {nav.map((i: any) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `relative flex flex-col items-center py-2 text-xs ${isActive ? 'font-semibold text-ta' : 'text-slate-500'}`}>
            <i.icon size={22} />{t(i.label)}
            {i.msg && unreadMsgs > 0 && <span className="absolute right-4 top-0.5 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-bold text-white">{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>}
            {(i.to === '/app/plus') && unread > 0 && <span className="absolute right-5 top-1 h-2.5 w-2.5 rounded-full bg-red-500" />}
          </NavLink>))}
      </div>
    </nav>)
}

export default function Shell() {
  const { session, roles, signOut } = useAuth()
  const uid = session!.user.id
  const [profile, setProfile] = useState<any>(null)
  const [paidUntil, setPaidUntil] = useState<string | null>(null)
  const [unread, setUnread] = useState(0)
  const [unreadMsgs, setUnreadMsgs] = useState(0)
  const [perms, setPerms] = useState<string[]>([]); const [posts, setPosts] = useState<string[]>([])
  const reload = useCallback(async () => {
    const { data: p } = await supabase.from('profiles').select('*').eq('id', uid).single(); setProfile(p)
    const pm = await supabase.rpc('my_permissions'); setPerms((pm.data as string[]) ?? [])
    const ps = await supabase.from('staff_assignments').select('staff_positions(name)').eq('user_id', uid).eq('is_active', true); setPosts((ps.data ?? []).map((x: any) => x.staff_positions?.name).filter(Boolean))
    const { data: s } = await supabase.from('subscriptions').select('paid_until').eq('member_id', uid).maybeSingle(); setPaidUntil(s?.paid_until ?? null)
  }, [uid])
  const refreshBadges = useCallback(async () => {
    const n = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('read_at', null); setUnread(n.count ?? 0)
    const m = await supabase.rpc('unread_total'); if (typeof m.data === 'number') setUnreadMsgs(m.data)
  }, [uid])
  useEffect(() => { reload(); refreshBadges(); const t = setInterval(() => { refreshBadges(); reload() }, 25000); return () => clearInterval(t) }, [reload, refreshBadges])
  useEffect(() => {
    const ch = supabase.channel('badges-' + uid).on('postgres_changes', { event: '*', schema: 'public', table: 'direct_messages' }, () => { refreshBadges() }).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => { refreshBadges() }).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => { refreshBadges() }).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [uid, refreshBadges])
  useEffect(() => {
    const ch = supabase.channel('sub-' + uid).on('postgres_changes', { event: '*', schema: 'public', table: 'subscriptions', filter: `member_id=eq.${uid}` }, () => { reload() }).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [uid, reload])
  if (!profile) return <Loading />
  const isAdmin = roles.includes('admin')
  const active = !!paidUntil && paidUntil >= today()
  const me = { profile, roles, paidUntil, active, unread, unreadMsgs, reload: async () => { await reload(); await refreshBadges() }, refreshBadges, isAdmin, isStaff: profile.account_type === 'staff', posts, perms, can: (p: string) => isAdmin || perms.includes(p), isTrainer: roles.includes('trainer') }
  const nav = isAdmin ? founderNav : profile.account_type === 'staff' ? staffNav : learnerNav
  return (
    <LangProvider initial={profile.lang} uid={uid}>
    <MeCtx.Provider value={me}>
      <div className="mx-auto min-h-screen max-w-md pb-24">
        {profile.status !== 'active' && <div className="bg-red-50 p-3 text-center text-sm text-red-700">Votre compte est {profile.status === 'suspended' ? 'suspendu' : 'désactivé'}. Contactez l’administration. <button className="underline" onClick={signOut}>Se déconnecter</button></div>}
        <Outlet />
      </div>
      <Nav nav={nav} unreadMsgs={unreadMsgs} unread={unread} />
    </MeCtx.Provider>
    </LangProvider>)
}
