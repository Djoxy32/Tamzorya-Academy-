import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useMe } from './ui'
import { Badge, Empty, ErrorBox, fullName, Loading, MemberPicker, q, useLoad } from './ui'

export default function AdminTeam() {
  const { profile: me } = useMe()
  const { data, loading, error, reload } = useLoad(async () => ({
    centers: await q(supabase.from('learning_centers').select('*').order('name')),
    asg: await q(supabase.from('trainer_assignments').select('*,profiles!trainer_assignments_trainer_id_fkey(first_name,last_name,phone),learning_centers(name)').order('level_id')),
  }))
  const [name, setName] = useState(''); const [city, setCity] = useState(''); const [err, setErr] = useState('')
  const [cand, setCand] = useState<any>(null); const [lvl, setLvl] = useState('1'); const [center, setCenter] = useState('')

  async function addCenter() {
    const { error } = await supabase.from('learning_centers').insert({ name: name.trim(), city: city.trim() || null })
    if (error) setErr(error.message); else { setName(''); setCity(''); reload() }
  }
  async function toggleCenter(c: any) { await supabase.from('learning_centers').update({ is_active: !c.is_active }).eq('id', c.id); reload() }
  async function nominate() {
    setErr('')
    if (!confirm(`Nommer ${fullName(cand)} encadreur du niveau ${lvl} ?`)) return
    const r1 = await supabase.from('user_roles').upsert({ user_id: cand.id, role: 'trainer', granted_by: me.id }, { onConflict: 'user_id,role' })
    if (r1.error) return setErr(r1.error.message)
    const r2 = await supabase.from('trainer_assignments').insert({ trainer_id: cand.id, level_id: Number(lvl), center_id: center || null, assigned_by: me.id })
    if (r2.error) return setErr(r2.error.message.includes('one_trainer') ? 'Un encadreur responsable existe déjà pour ce niveau dans ce centre.' : r2.error.message)
    setCand(null); reload()
  }
  async function stop(a: any) {
    if (!confirm('Retirer cette affectation ?')) return
    await supabase.from('trainer_assignments').update({ is_active: false }).eq('id', a.id)
    const others = (data!.asg as any[]).filter(x => x.trainer_id === a.trainer_id && x.is_active && x.id !== a.id)
    if (!others.length) await supabase.from('user_roles').delete().eq('user_id', a.trainer_id).eq('role', 'trainer')
    reload()
  }
  if (loading || !data) return <Loading />
  return (<div className="space-y-4"><ErrorBox msg={error || err} />
    <div className="card space-y-2"><h2 className="font-semibold">Nommer un encadreur</h2>
      <p className="text-xs text-slate-500">Seuls les membres ayant validé le niveau 7 sont éligibles (Charte art. 10). La validation rend éligible mais ne donne pas automatiquement le rôle : c’est vous qui choisissez.</p>
      {cand ? <div className="space-y-2"><p className="text-sm"><b>{fullName(cand)}</b> — niveau actuel {cand.current_level}</p>
        <select className="input" value={lvl} onChange={e => setLvl(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n}</option>)}</select>
        <select className="input" value={center} onChange={e => setCenter(e.target.value)}><option value="">Centre : non précisé</option>{data.centers.filter((c: any) => c.is_active).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <div className="grid grid-cols-2 gap-2"><button className="btn-primary" onClick={nominate}>Nommer</button><button className="btn-ghost" onClick={() => setCand(null)}>Annuler</button></div></div>
        : <MemberPicker onPick={setCand} filter={(qy: any) => qy.gte('current_level', 8)} placeholder="Chercher un membre éligible (niveau 7 validé)…" />}
    </div>
    <h2 className="font-semibold">Encadreurs en place</h2>
    {!data.asg.length ? <Empty text="Aucun encadreur nommé." /> : data.asg.map((a: any) => <div key={a.id} className="card flex items-center justify-between text-sm"><div><b>{fullName(a.profiles)}</b><p className="text-slate-500">Niveau {a.level_id} — {a.learning_centers?.name ?? 'centre non précisé'}</p></div>{a.is_active ? <button className="text-red-600" onClick={() => stop(a)}>Retirer</button> : <Badge>Retiré</Badge>}</div>)}
    <h2 className="font-semibold">Centres d’apprentissage</h2>
    <div className="card space-y-2"><input className="input" placeholder="Nom du centre" value={name} onChange={e => setName(e.target.value)} /><input className="input" placeholder="Ville" value={city} onChange={e => setCity(e.target.value)} /><button className="btn-primary w-full" disabled={!name.trim()} onClick={addCenter}>Ajouter le centre</button></div>
    {data.centers.map((c: any) => <div key={c.id} className="card flex items-center justify-between text-sm"><span><b>{c.name}</b> {c.city && `— ${c.city}`}</span><button className="font-semibold text-ta" onClick={() => toggleCenter(c)}>{c.is_active ? 'Désactiver' : 'Réactiver'}</button></div>)}
  </div>)
}
