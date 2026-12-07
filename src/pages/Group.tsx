import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, Empty, ErrorBox, dt, Loading, notifyLevel, Page, q, useLoad, useMe } from './ui'

export default function Group() {
  const { profile: p, isAdmin, isTrainer } = useMe()
  const staff = isAdmin || isTrainer
  const { data: groups, loading } = useLoad(() => q(supabase.from('groups').select('id,name,level_id,center_id').order('level_id')))
  const [gid, setGid] = useState(''); const [feed, setFeed] = useState<any[]>([])
  const [body, setBody] = useState(''); const [ann, setAnn] = useState(false); const [reply, setReply] = useState<any>(null); const [err, setErr] = useState('')

  useEffect(() => { if (groups?.length && !gid) setGid((groups.find((g: any) => g.level_id === p.current_level) ?? groups[0]).id) }, [groups])
  const load = async () => {
    if (!gid) return
    const { data, error } = await supabase.rpc('group_feed', { p_group: gid })
    if (error) setErr(error.message); else setFeed(data ?? [])
  }
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t) }, [gid])

  async function send() {
    if (!body.trim()) return
    setErr('')
    const { error } = await supabase.from('messages').insert({ group_id: gid, author_id: p.id, body: body.trim(), parent_id: reply?.id ?? null, is_announcement: ann })
    if (error) return setErr('Message non envoyé : ' + error.message)
    if (ann) { const g = groups!.find((x: any) => x.id === gid); await notifyLevel(g.level_id, g.center_id, 'announcement', 'Nouvelle annonce – ' + g.name, body.trim().slice(0, 120)) }
    setBody(''); setAnn(false); setReply(null); load()
  }
  async function pin(m: any) { await supabase.from('messages').update({ is_pinned: !m.is_pinned }).eq('id', m.id); load() }
  async function del(m: any) { if (confirm('Supprimer ce message ?')) { await supabase.from('messages').delete().eq('id', m.id); load() } }

  if (loading) return <Loading />
  if (!groups?.length) return <Page title="Groupe"><Empty text="Aucun groupe accessible. L’accès au groupe de votre niveau nécessite un abonnement actif." /></Page>
  const tops = feed.filter(m => !m.parent_id)
  const Msg = ({ m, sub }: any) => (
    <div className={`rounded-xl p-3 text-sm ${m.is_announcement ? 'bg-blue-50' : 'bg-white'} ${sub ? 'ml-5' : 'border border-slate-100'}`}>
      <div className="flex flex-wrap items-center gap-2"><b>{m.author_name}</b>{m.author_role !== 'learner' && <Badge tone="blue">{m.author_role === 'admin' ? 'Fondateur' : 'Encadreur'}</Badge>}{m.is_announcement && <Badge tone="amber">Annonce</Badge>}{m.is_pinned && <Badge>📌 Épinglé</Badge>}<span className="text-xs text-slate-400">{dt(m.created_at)}</span></div>
      <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
      <div className="mt-1 flex gap-3 text-xs text-ta">{!sub && <button onClick={() => setReply(m)}>Répondre</button>}{staff && !sub && <button onClick={() => pin(m)}>{m.is_pinned ? 'Désépingler' : 'Épingler'}</button>}{(m.author_id === p.id || isAdmin) && <button className="text-red-600" onClick={() => del(m)}>Supprimer</button>}</div>
    </div>)
  return (
    <Page title="Groupe" actions={groups.length > 1 ? <select className="input !w-auto !py-2" value={gid} onChange={e => setGid(e.target.value)}>{groups.map((g: any) => <option key={g.id} value={g.id}>{g.name}</option>)}</select> : <Badge tone="blue">{groups[0].name}</Badge>}>
      <ErrorBox msg={err} />
      <div className="card space-y-2">
        {reply && <p className="text-xs text-slate-500">Réponse à {reply.author_name} — <button className="text-ta" onClick={() => setReply(null)}>annuler</button></p>}
        <textarea className="input" rows={3} maxLength={4000} placeholder="Écrire un message…" value={body} onChange={e => setBody(e.target.value)} />
        {staff && !reply && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ann} onChange={e => setAnn(e.target.checked)} />Publier comme annonce (notifie le niveau)</label>}
        <button className="btn-primary w-full" onClick={send}>Envoyer</button>
      </div>
      {!tops.length && <Empty text="Aucun message pour le moment." />}
      {tops.map(m => <div key={m.id} className="space-y-1"><Msg m={m} />{feed.filter(r => r.parent_id === m.id).reverse().map(r => <Msg key={r.id} m={r} sub />)}</div>)}
      <p className="text-center text-xs text-slate-400">Le partage de fichiers dans le groupe n’est pas encore disponible.</p>
    </Page>)
}
