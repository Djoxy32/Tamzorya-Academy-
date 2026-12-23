import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, day, Empty, ErrorBox, fc, fullName, Loading, Modal, PayBadge, q, useLoad, useMe } from './ui'

const PAGE = 20
export default function AdminMembers() {
  const [t, setT] = useState(''); const [lvl, setLvl] = useState(''); const [st, setSt] = useState(''); const [n, setN] = useState(PAGE); const [sel, setSel] = useState<any>(null)
  const { data, loading, error, reload } = useLoad(async () => {
    let qy: any = supabase.from('profiles').select('*,learning_centers(name)', { count: 'exact' }).eq('account_type', 'member').order('created_at', { ascending: false }).range(0, n - 1)
    const s = t.trim().replace(/[,%()*]/g, ' ')
    if (s) qy = qy.or(`last_name.ilike.%${s}%,first_name.ilike.%${s}%,middle_name.ilike.%${s}%,phone.ilike.%${s}%,email.ilike.%${s}%`)
    if (lvl) qy = qy.eq('current_level', Number(lvl)); if (st) qy = qy.eq('status', st)
    const r = await qy; if (r.error) throw r.error; return r
  }, [t, lvl, st, n])
  return (<div className="space-y-3">
    <input className="input" placeholder="Rechercher (nom, téléphone, e-mail)" value={t} onChange={e => { setT(e.target.value); setN(PAGE) }} />
    <div className="grid grid-cols-2 gap-2">
      <select className="input" value={lvl} onChange={e => { setLvl(e.target.value); setN(PAGE) }}><option value="">Tous niveaux</option>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => <option key={i} value={i}>Niveau {i}</option>)}</select>
      <select className="input" value={st} onChange={e => { setSt(e.target.value); setN(PAGE) }}><option value="">Tous statuts</option><option value="active">Actifs</option><option value="suspended">Suspendus</option><option value="deactivated">Désactivés</option></select></div>
    <ErrorBox msg={error} />
    {loading && !data ? <Loading /> : !data?.data?.length ? <Empty text="Aucun membre trouvé." /> : <>
      <p className="text-xs text-slate-500">{data.count} membre(s)</p>
      {data.data.map((m: any) => <button key={m.id} className="card block w-full text-left text-sm" onClick={() => setSel(m)}><div className="flex items-center justify-between"><b>{m.first_name} {m.middle_name} {m.last_name}</b>{m.status !== 'active' && <Badge tone="red">{m.status}</Badge>}</div><p className="text-slate-500">Niveau {m.current_level} — {m.learning_centers?.name ?? 'sans centre'} — {m.phone}</p></button>)}
      {data.count! > n && <button className="btn-ghost w-full" onClick={() => setN(n + PAGE)}>Voir plus</button>}</>}
    {sel && <Detail m={sel} onClose={() => setSel(null)} onChanged={() => { setSel(null); reload() }} />}
  </div>)
}

function Detail({ m, onClose, onChanged }: any) {
  const { isAdmin, can } = useMe()
  const soft = (p: any) => Promise.resolve(p).then((r: any) => r.data ?? (r.error ? [] : r.data)).catch(() => [])
  const { data } = useLoad(async () => ({
    pays: can('finance') ? await soft(supabase.from('payments').select('*').eq('member_id', m.id).order('created_at', { ascending: false }).limit(10)) : [],
    res: isAdmin ? await q(supabase.from('assessment_results').select('score,graded_at,assessments(title,max_score)').eq('member_id', m.id).order('graded_at', { ascending: false }).limit(10)) : [],
    vals: isAdmin ? await q(supabase.from('level_validations').select('level_id,score_pct,decided_at').eq('member_id', m.id)) : [],
    sub: can('finance') ? await q(supabase.from('subscriptions').select('paid_until').eq('member_id', m.id).maybeSingle()) : null,
  }))
  const [err, setErr] = useState('')
  async function upd(patch: any, msg: string) {
    if (!confirm(msg)) return
    const { error } = await supabase.from('profiles').update(patch).eq('id', m.id)
    if (error) setErr(error.message); else onChanged()
  }
  return (
    <Modal title={fullName(m)} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p>{m.email}<br />{m.phone} — {m.city ?? 'ville non précisée'}</p>
        <p>Option : <b>{m.track === 'software' ? 'Web Binaire' : m.track === 'hardware' ? 'Forge' : '—'}</b></p>
        {can('members_manage') && <label className="block">Option de parcours (décision de l’administration)<select className="input mt-1" value={m.track ?? ''} onChange={e => e.target.value && upd({ track: e.target.value }, 'Changer l’option de parcours de ce membre ?')}><option value="">—</option><option value="software">Web Binaire</option><option value="hardware">Forge</option></select></label>}
        <p>Niveau actuel : <b>{m.current_level}</b> — Statut : <b>{m.status}</b> — Abonnement jusqu’au : <b>{data?.sub?.paid_until ? day(data.sub.paid_until) : '—'}</b></p>
        <ErrorBox msg={err} />
        {can('members_manage') && <div className="grid grid-cols-2 gap-2">
          {m.status !== 'active' && <button className="btn-primary !py-2" onClick={() => upd({ status: 'active' }, 'Réactiver ce compte ?')}>Réactiver</button>}
          {m.status === 'active' && <button className="btn-ghost !py-2" onClick={() => upd({ status: 'suspended' }, 'Suspendre ce compte ?')}>Suspendre</button>}
          {m.status !== 'deactivated' && <button className="btn-ghost !py-2 text-red-700" onClick={() => upd({ status: 'deactivated' }, 'Désactiver ce compte ? Les réalisations restent conservées.')}>Désactiver</button>}
        </div>}
        {isAdmin && <label className="block">Changer le niveau (correction exceptionnelle)
          <select className="input mt-1" value={m.current_level} onChange={e => upd({ current_level: Number(e.target.value) }, `Placer ce membre au niveau ${e.target.value} ? Utilisez la validation officielle pour une progression normale.`)}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => <option key={i} value={i}>Niveau {i}</option>)}</select></label>}
        <h3 className="font-semibold">Niveaux validés</h3>{data?.vals.length ? data.vals.map((v: any) => <p key={v.level_id}>Niveau {v.level_id} — {v.score_pct} % — {day(v.decided_at)}</p>) : <p className="text-slate-500">Aucun.</p>}
        <h3 className="font-semibold">Derniers résultats</h3>{data?.res.length ? data.res.map((r: any, i: number) => <p key={i}>{r.assessments?.title} : {r.score}/{r.assessments?.max_score}</p>) : <p className="text-slate-500">Aucun.</p>}
        <h3 className="font-semibold">Derniers paiements</h3>{data?.pays.length ? data.pays.map((p: any) => <p key={p.id}>{fc(p.amount_fc)} — {day(p.period_start)} <PayBadge s={p.status} /></p>) : <p className="text-slate-500">Aucun.</p>}
      </div>
    </Modal>)
}
