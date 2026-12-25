import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Badge, dt, Empty, ErrorBox, FileLink, Loading, MemberPicker, Modal, notifyLevel, q, useLoad, useMe } from './ui'

const ROLE: any = { admin: ['Fondateur', 'blue'], staff: ['Équipe', 'amber'], trainer: ['Encadreur', 'green'] }
const RoleBadge = ({ r }: any) => (ROLE[r] ? <Badge tone={ROLE[r][1]}>{ROLE[r][0]}</Badge> : null)

export default function Messages() {
  const { can, refreshBadges } = useMe()
  const [sp] = useSearchParams()
  const [tab, setTab] = useState(sp.get('tab') === 'prives' ? 'prives' : 'groupes')
  const [open, setOpen] = useState<any>(null)
  const close = () => { setOpen(null); refreshBadges() }
  if (open?.type === 'group') return <GroupChat g={open.g} onBack={close} />
  if (open?.type === 'dm') return <DmChat other={open.other} onBack={close} />
  const tabs = [['groupes', 'Groupes'], ['prives', 'Privés'], ...(can('announcements') ? [['diffusion', 'Diffusion']] : [])]
  return (
    <div className="space-y-3 p-4">
      <h1 className="text-xl font-bold text-ta-dark">Messages</h1>
      <div className="flex gap-2">{tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-full px-3 py-2 text-sm ${tab === k ? 'bg-ta text-white' : 'bg-white'}`}>{l}</button>)}</div>
      {tab === 'groupes' && <GroupList onOpen={(g: any) => setOpen({ type: 'group', g })} />}
      {tab === 'prives' && <Inbox onOpen={(o: any) => setOpen({ type: 'dm', other: o })} />}
      {tab === 'diffusion' && <Broadcast />}
    </div>)
}

function GroupList({ onOpen }: any) {
  const { data, loading, error } = useLoad(() => q(supabase.rpc('my_groups')))
  if (loading) return <Loading />
  const ok = (data ?? []).filter((g: any) => g.can_access), locked = (data ?? []).filter((g: any) => !g.can_access)
  return (<div className="space-y-2"><ErrorBox msg={error} />
    {!ok.length && <Empty text="Aucun groupe accessible pour le moment. Votre groupe de niveau s’ouvre avec un abonnement actif." />}
    {ok.map((g: any) => (
      <button key={g.id} onClick={() => onOpen(g)} className="card flex w-full items-center justify-between text-left">
        <div className="min-w-0"><p className="font-semibold">{g.name}</p><p className="truncate text-sm text-slate-500">{g.last_body ?? 'Aucun message'}</p></div>
        <div className="ml-2 text-right">{g.unread > 0 && <span className="rounded-full bg-ta px-2 py-0.5 text-xs font-bold text-white">{g.unread}</span>}{g.last_at && <p className="text-xs text-slate-400">{dt(g.last_at)}</p>}</div></button>))}
    {locked.length > 0 && <p className="pt-2 text-xs font-semibold uppercase text-slate-400">Groupes verrouillés</p>}
    {locked.map((g: any) => <div key={g.id} className="card flex items-center justify-between bg-slate-50 opacity-60"><span>🔒 {g.name}</span><span className="text-xs">Réservé aux membres du niveau {g.level_id}</span></div>)}
  </div>)
}

function useLive(table: string, filter: string | undefined, load: () => void, key: string) {
  useEffect(() => {
    load()
    const ch = supabase.channel(key).on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, () => load()).subscribe()
    const t = setInterval(load, 20000)
    return () => { supabase.removeChannel(ch); clearInterval(t) }
  }, [key])
}

function GroupChat({ g, onBack }: any) {
  const { profile: p, isAdmin, isTrainer, refreshBadges } = useMe()
  const staff = isAdmin || isTrainer
  const [feed, setFeed] = useState<any[]>([]); const [body, setBody] = useState(''); const [ann, setAnn] = useState(false); const [reply, setReply] = useState<any>(null)
  const [file, setFile] = useState<File | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const load = async () => {
    const { data, error } = await supabase.rpc('group_feed', { p_group: g.id })
    if (error) return setErr(error.message)
    setFeed(data ?? []); supabase.rpc('mark_group_read', { p_group: g.id }).then(() => refreshBadges())
  }
  useLive('messages', `group_id=eq.${g.id}`, load, 'grp-' + g.id)
  async function send() {
    if (!body.trim() && !file) return
    setErr(''); setBusy(true)
    try {
      let path: string | null = null
      if (file) {
        if (file.size > 5 * 1024 * 1024) throw new Error('Fichier trop lourd (5 Mo maximum).')
        const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
        path = `${g.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
        const up = await supabase.storage.from('chat-files').upload(path, file); if (up.error) throw up.error
      }
      const { error } = await supabase.from('messages').insert({ group_id: g.id, author_id: p.id, body: body.trim() || '📎 Pièce jointe', parent_id: reply?.id ?? null, is_announcement: ann, file_path: path })
      if (error) throw error
      if (ann) await notifyLevel(g.level_id, g.center_id, 'announcement', 'Nouvelle annonce – ' + g.name, body.trim().slice(0, 120))
      setBody(''); setAnn(false); setReply(null); setFile(null); load()
    } catch (e: any) { setErr('Message non envoyé : ' + e.message) }
    setBusy(false)
  }
  async function pin(m: any) { await supabase.from('messages').update({ is_pinned: !m.is_pinned }).eq('id', m.id); load() }
  async function del(m: any) { if (confirm('Supprimer ce message ?')) { await supabase.from('messages').delete().eq('id', m.id); load() } }
  const tops = feed.filter(m => !m.parent_id)
  const Msg = ({ m, sub }: any) => {
    const mine = m.author_id === p.id
    return (<div className={`rounded-2xl p-3 text-sm ${m.is_announcement ? 'bg-amber-50' : mine ? 'bg-blue-50' : 'bg-white'} ${sub ? 'ml-6' : 'border border-slate-100'}`}>
      <div className="flex flex-wrap items-center gap-2"><b>{mine ? 'Moi' : m.author_name}</b><RoleBadge r={m.author_role} />{m.is_announcement && <Badge tone="amber">Annonce</Badge>}{m.is_pinned && <Badge>📌</Badge>}<span className="text-xs text-slate-400">{dt(m.created_at)}</span></div>
      <p className="mt-1 whitespace-pre-wrap">{m.body}</p>{m.file_path && <FileLink bucket="chat-files" path={m.file_path} label="📎 Ouvrir la pièce jointe" />}
      <div className="mt-1 flex gap-3 text-xs text-ta">{!sub && <button onClick={() => setReply(m)}>Répondre</button>}{staff && !sub && <button onClick={() => pin(m)}>{m.is_pinned ? 'Désépingler' : 'Épingler'}</button>}{(mine || isAdmin) && <button className="text-red-600" onClick={() => del(m)}>Supprimer</button>}</div></div>)
  }
  return (
    <div className="flex min-h-[calc(100vh-5rem)] flex-col">
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white p-3"><button className="text-2xl text-ta" onClick={onBack}>‹</button><div><p className="font-bold text-ta-dark">{g.name}</p><p className="text-xs text-slate-500">Niveau {g.level_id}</p></div></div>
      <div className="flex-1 space-y-2 p-3">
        <ErrorBox msg={err} />
        {!tops.length && <Empty text="Aucun message. Lancez la discussion !" />}
        {tops.map(m => <div key={m.id} className="space-y-1"><Msg m={m} />{feed.filter(r => r.parent_id === m.id).reverse().map(r => <Msg key={r.id} m={r} sub />)}</div>)}
      </div>
      <div className="sticky bottom-16 space-y-2 border-t bg-white p-3">
        {reply && <p className="text-xs text-slate-500">Réponse à {reply.author_name} — <button className="text-ta" onClick={() => setReply(null)}>annuler</button></p>}
        {file && <p className="text-xs">📎 {file.name} — <button className="text-red-600" onClick={() => setFile(null)}>retirer</button></p>}
        <div className="flex items-end gap-2">
          <label className="cursor-pointer text-2xl">📎<input type="file" accept="image/*,application/pdf" className="hidden" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
          <input className="input min-w-0 flex-1 !py-2" maxLength={4000} placeholder="Écrire un message…" enterKeyHint="send" value={body} onChange={e => setBody(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
          <button className="btn-primary !px-4" disabled={busy} onClick={send}>Envoyer</button></div>
        {staff && !reply && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={ann} onChange={e => setAnn(e.target.checked)} />Publier comme annonce (notifie le niveau)</label>}
      </div>
    </div>)
}

function Inbox({ onOpen }: any) {
  const { isAdmin, isStaff } = useMe()
  const { data, loading, error } = useLoad(async () => ({ inbox: await q(supabase.rpc('dm_inbox')), contacts: await q(supabase.rpc('my_contacts')) }))
  const [pick, setPick] = useState(false)
  if (loading || !data) return <Loading />
  const start = (id: string, name: string, role: string) => { setPick(false); onOpen({ id, name, role }) }
  return (<div className="space-y-2"><ErrorBox msg={error} />
    <button className="btn-primary w-full" onClick={() => setPick(true)}>+ Nouveau message privé</button>
    {!data.inbox.length && <Empty text="Aucune conversation privée." />}
    {data.inbox.map((c: any) => (
      <button key={c.other_id} onClick={() => onOpen({ id: c.other_id, name: c.other_name, role: c.other_role })} className="card flex w-full items-center justify-between text-left">
        <div className="min-w-0"><p className="flex items-center gap-2 font-semibold">{c.other_name}<RoleBadge r={c.other_role} /></p><p className="truncate text-sm text-slate-500">{c.last_body}</p></div>
        {c.unread > 0 && <span className="rounded-full bg-ta px-2 py-0.5 text-xs font-bold text-white">{c.unread}</span>}</button>))}
    {pick && <Modal title="Nouveau message" onClose={() => setPick(false)}><div className="space-y-2">
      {data.contacts.map((c: any) => <button key={c.id} className="card flex w-full items-center justify-between text-left" onClick={() => start(c.id, c.name, c.role)}><span>{c.name}</span><RoleBadge r={c.role} /></button>)}
      {(isAdmin || isStaff) && <><p className="pt-2 text-xs text-slate-500">Ou chercher n’importe quel membre :</p><MemberPicker onPick={(m: any) => start(m.id, `${m.first_name} ${m.last_name}`, 'learner')} /></>}
      {!data.contacts.length && !isAdmin && !isStaff && <Empty text="Aucun contact disponible." />}
      {!isAdmin && !isStaff && <p className="text-xs text-slate-500">Vous pouvez écrire au fondateur, à l’équipe (secrétariat, caisse…) et à votre encadreur. Entre apprenants, utilisez le groupe de votre niveau.</p>}
    </div></Modal>}
  </div>)
}

function DmChat({ other, onBack }: any) {
  const { profile: p, refreshBadges } = useMe()
  const [msgs, setMsgs] = useState<any[]>([]); const [body, setBody] = useState(''); const [err, setErr] = useState(''); const end = useRef<HTMLDivElement>(null)
  const load = async () => {
    const { data, error } = await supabase.from('direct_messages').select('*').or(`and(sender_id.eq.${p.id},recipient_id.eq.${other.id}),and(sender_id.eq.${other.id},recipient_id.eq.${p.id})`).order('created_at', { ascending: true }).limit(200)
    if (error) return setErr(error.message)
    setMsgs(data ?? []); supabase.rpc('mark_dm_read', { p_other: other.id }).then(() => refreshBadges()); setTimeout(() => end.current?.scrollIntoView(), 50)
  }
  useLive('direct_messages', undefined, load, 'dm-' + other.id)
  async function send() {
    if (!body.trim()) return
    const { error } = await supabase.rpc('send_dm', { p_to: other.id, p_body: body })
    if (error) return setErr(error.message)
    setBody(''); setErr(''); load()
  }
  return (
    <div className="flex min-h-[calc(100vh-5rem)] flex-col">
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white p-3"><button className="text-2xl text-ta" onClick={onBack}>‹</button><p className="font-bold text-ta-dark">{other.name}</p><RoleBadge r={other.role} /></div>
      <div className="flex-1 space-y-2 p-3"><ErrorBox msg={err} />
        {!msgs.length && <Empty text="Aucun message. Écrivez le premier." />}
        {msgs.map(m => <div key={m.id} className={`flex ${m.sender_id === p.id ? 'justify-end' : ''}`}><div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.sender_id === p.id ? 'bg-ta text-white' : 'bg-white'}`}><p className="whitespace-pre-wrap">{m.body}</p><p className={`text-[10px] ${m.sender_id === p.id ? 'text-blue-100' : 'text-slate-400'}`}>{dt(m.created_at)}</p></div></div>)}
        <div ref={end} /></div>
      <div className="sticky bottom-16 flex items-end gap-2 border-t bg-white p-3"><input className="input min-w-0 flex-1 !py-2" maxLength={4000} placeholder="Votre message…" enterKeyHint="send" value={body} onChange={e => setBody(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} /><button className="btn-primary !px-4" onClick={send}>Envoyer</button></div>
    </div>)
}

function Broadcast() {
  const [scope, setScope] = useState('all'); const [level, setLevel] = useState('1'); const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [res, setRes] = useState(''); const [err, setErr] = useState(''); const [trk, setTrk] = useState('')
  async function send() {
    setErr(''); setRes('')
    if (!confirm('Envoyer cette annonce ?')) return
    const { data, error } = await supabase.rpc('broadcast', { p_scope: scope, p_level: scope === 'level' ? Number(level) : null, p_title: title.trim(), p_body: body.trim(), p_track: trk || null })
    if (error) return setErr(error.message)
    setRes(`Annonce envoyée à ${data} personne(s).`); setTitle(''); setBody('')
  }
  return (<div className="card space-y-3"><h2 className="font-semibold">Annonce du fondateur</h2>
    <select className="input" value={scope} onChange={e => setScope(e.target.value)}><option value="all">Tous les apprenants</option><option value="level">Un niveau</option><option value="trainers">Les encadreurs</option></select>
    {scope !== 'trainers' && <select className="input" value={trk} onChange={e => setTrk(e.target.value)}><option value="">Web Binaire et Forge</option><option value="software">Web Binaire seulement</option><option value="hardware">Forge seulement</option></select>}
    {scope === 'level' && <select className="input" value={level} onChange={e => setLevel(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n}</option>)}</select>}
    <input className="input" placeholder="Titre" value={title} onChange={e => setTitle(e.target.value)} /><textarea className="input" rows={4} placeholder="Message" value={body} onChange={e => setBody(e.target.value)} />
    <ErrorBox msg={err} />{res && <p className="text-sm text-green-700">{res}</p>}
    <button className="btn-primary w-full" disabled={!title.trim() || !body.trim()} onClick={send}>Envoyer</button>
    <p className="text-xs text-slate-500">L’annonce arrive en notification et s’affiche aussi, épinglée en annonce, dans les groupes concernés.</p></div>)
}
