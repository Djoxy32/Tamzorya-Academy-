import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { PSTATUS } from './MyProjects'
import { Badge, day, Empty, ErrorBox, fc, FileLink, fullName, Loading, MemberPicker, Modal, notifyUser, PayBadge, q, today, uploadFile, useLoad, useMe } from './ui'

export default function AdminProjects() {
  const [form, setForm] = useState(false); const [sel, setSel] = useState<any>(null)
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('projects').select('*,project_partners(org_name),project_finance(budget_fc)').order('created_at', { ascending: false })))
  return (<div className="space-y-3">
    <button className="btn-primary w-full" onClick={() => setForm(true)}>+ Nouvelle demande de projet</button><ErrorBox msg={error} />
    {loading ? <Loading /> : !data?.length ? <Empty text="Aucune demande de projet." /> : data.map((p: any) => (
      <button key={p.id} className="card block w-full text-left text-sm" onClick={() => setSel(p)}><div className="flex items-center justify-between"><b>{p.title}</b><Badge tone="blue">{PSTATUS[p.status]}</Badge></div><p className="text-slate-500">{p.project_partners?.org_name ?? 'partenaire non renseigné'}{p.project_finance?.budget_fc != null ? ` — budget ${fc(p.project_finance.budget_fc)}` : ''}</p></button>))}
    {form && <NewProject onClose={() => setForm(false)} onDone={() => { setForm(false); reload() }} />}
    {sel && <Detail p={sel} onClose={() => { setSel(null); reload() }} />}
  </div>)
}

function NewProject({ onClose, onDone }: any) {
  const { profile: me } = useMe()
  const [f, setF] = useState<any>({ org: '', kind: 'Entreprise', contact: '', phone: '', email: '', title: '', desc: '', deliv: '', out: '', due: '' }); const [err, setErr] = useState('')
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  async function save() {
    const pa = await supabase.from('project_partners').insert({ org_name: f.org.trim(), kind: f.kind, contact_name: f.contact || null, phone: f.phone || null, email: f.email || null }).select('id').single()
    if (pa.error) return setErr(pa.error.message)
    const pr = await supabase.from('projects').insert({ partner_id: pa.data.id, title: f.title.trim(), description: f.desc || null, deliverables: f.deliv || null, out_of_scope: f.out || null, due_date: f.due || null, created_by: me.id }).select('id').single()
    if (pr.error) return setErr(pr.error.message)
    onDone()
  }
  return <Modal title="Demande de projet" onClose={onClose}><div className="space-y-3">
    <input className="input" placeholder="Organisation / partenaire" value={f.org} onChange={set('org')} />
    <select className="input" value={f.kind} onChange={set('kind')}>{['Entreprise', 'Association', 'Organisation', 'Entrepreneur', 'Autre partenaire'].map(k => <option key={k}>{k}</option>)}</select>
    <input className="input" placeholder="Personne de contact" value={f.contact} onChange={set('contact')} /><input className="input" placeholder="Téléphone" value={f.phone} onChange={set('phone')} /><input className="input" placeholder="E-mail" value={f.email} onChange={set('email')} />
    <input className="input" placeholder="Titre du projet" value={f.title} onChange={set('title')} /><textarea className="input" rows={3} placeholder="Problème à résoudre / besoin" value={f.desc} onChange={set('desc')} />
    <textarea className="input" rows={2} placeholder="Livrables attendus" value={f.deliv} onChange={set('deliv')} /><textarea className="input" rows={2} placeholder="Hors périmètre" value={f.out} onChange={set('out')} />
    <input className="input" type="date" value={f.due} onChange={set('due')} /><ErrorBox msg={err} />
    <button className="btn-primary w-full" disabled={!f.org.trim() || !f.title.trim()} onClick={save}>Enregistrer la demande</button></div></Modal>
}

function Detail({ p, onClose }: any) {
  const { data, loading, reload } = useLoad(async () => ({
    pr: await q(supabase.from('projects').select('*').eq('id', p.id).single()),
    fin: await q(supabase.from('project_finance').select('*').eq('project_id', p.id).maybeSingle()),
    mem: await q(supabase.from('project_members').select('*,profiles(first_name,last_name)').eq('project_id', p.id)),
    tasks: await q(supabase.from('project_tasks').select('*,profiles(first_name,last_name)').eq('project_id', p.id)),
    dels: await q(supabase.from('project_deliverables').select('*').eq('project_id', p.id)),
    pays: await q(supabase.from('project_payments').select('*,profiles(first_name,last_name)').eq('project_id', p.id)),
  }))
  const [err, setErr] = useState(''); const [pick, setPick] = useState<string | null>(null); const [m, setM] = useState<any>(null); const [aux, setAux] = useState<any>({})
  const run = async (pr: any) => { const { error } = await pr; if (error) setErr(error.message); else reload() }
  if (loading || !data) return <Modal title={p.title} onClose={onClose}><Loading /></Modal>
  const { pr, fin, mem, tasks, dels, pays } = data
  const agreed = mem.reduce((t: number, x: any) => t + Number(x.agreed_pay_fc ?? 0), 0)
  const paid = pays.filter((x: any) => x.status === 'confirmed').reduce((t: number, x: any) => t + Number(x.amount_fc), 0)
  async function setStatus(s: string) { await run(supabase.from('projects').update({ status: s }).eq('id', p.id)) }
  async function addMember() {
    const pay = aux.pay ? Number(aux.pay) : null
    await run(supabase.from('project_members').insert({ project_id: p.id, member_id: m.id, role: aux.role || null, agreed_pay_fc: pay, pay_method: aux.method || null }))
    await notifyUser(m.id, 'project_opportunity', 'Nouvelle opportunité de projet', pr.title); setPick(null); setM(null); setAux({})
  }
  async function agreement(f?: File) { if (!f) return; try { const path = await uploadFile('project-docs', p.id, f); await run(supabase.from('projects').update({ agreement_path: path }).eq('id', p.id)) } catch (e: any) { setErr(e.message) } }
  async function delivFile(f?: File) { const t = prompt('Titre du livrable'); if (!t) return; let path = null; try { if (f) path = await uploadFile('project-docs', p.id, f) } catch (e: any) { return setErr(e.message) } await run(supabase.from('project_deliverables').insert({ project_id: p.id, title: t, file_path: path })) }
  return (
    <Modal title={pr.title} onClose={onClose}>
      <div className="space-y-3 text-sm"><ErrorBox msg={err} />
        <select className="input" value={pr.status} onChange={e => setStatus(e.target.value)}>{Object.entries(PSTATUS).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select>
        <p className="whitespace-pre-wrap">{pr.description}</p>{pr.deliverables && <p><b>Livrables :</b> {pr.deliverables}</p>}{pr.out_of_scope && <p><b>Hors périmètre :</b> {pr.out_of_scope}</p>}
        <p><b>Accord distinct :</b> {pr.agreement_path ? <FileLink bucket="project-docs" path={pr.agreement_path} /> : 'non téléversé'} <label className="ml-2 font-semibold text-ta">Téléverser<input type="file" className="hidden" onChange={e => agreement(e.target.files?.[0])} /></label></p>
        <label className="flex items-center gap-2"><input type="checkbox" checked={pr.portfolio_authorized} onChange={e => run(supabase.from('projects').update({ portfolio_authorized: e.target.checked }).eq('id', p.id))} />Publication au portfolio autorisée par le partenaire</label>
        <div><p className="font-semibold">Budget (FC) — confidentiel</p><div className="flex gap-2"><input className="input" type="number" defaultValue={fin?.budget_fc ?? ''} id="bud" /><button className="btn-ghost" onClick={() => run(supabase.from('project_finance').upsert({ project_id: p.id, budget_fc: Number((document.getElementById('bud') as HTMLInputElement).value) }))}>OK</button></div>
          <p className="text-xs text-slate-500">Rémunérations convenues : {fc(agreed)} — payé (confirmé) : {fc(paid)}{fin?.budget_fc != null && ` — reste du budget non alloué : ${fc(Number(fin.budget_fc) - agreed)}`}. Indépendant du partage 40/60.</p></div>

        <h3 className="font-semibold">Équipe</h3>{mem.map((x: any) => <p key={x.member_id}>{fullName(x.profiles)} — {x.role ?? '—'} — {x.agreed_pay_fc != null ? fc(x.agreed_pay_fc) : 'pay. à convenir'} <button className="text-red-600" onClick={() => confirm('Retirer ?') && run(supabase.from('project_members').delete().eq('project_id', p.id).eq('member_id', x.member_id))}>✕</button></p>)}
        {pick === 'member' ? (m ? <div className="space-y-2 rounded-xl bg-slate-50 p-2"><b>{fullName(m)}</b><input className="input" placeholder="Rôle" onChange={e => setAux({ ...aux, role: e.target.value })} /><input className="input" type="number" placeholder="Rémunération convenue (FC)" onChange={e => setAux({ ...aux, pay: e.target.value })} /><input className="input" placeholder="Mode de paiement" onChange={e => setAux({ ...aux, method: e.target.value })} /><button className="btn-primary w-full" onClick={addMember}>Ajouter et notifier</button></div> : <MemberPicker onPick={setM} />) : <button className="font-semibold text-ta" onClick={() => setPick('member')}>+ Ajouter un membre</button>}

        <h3 className="font-semibold">Tâches et jalons</h3>{tasks.map((t: any) => <p key={t.id}>{t.title} — {fullName(t.profiles) || 'non assignée'} — {t.status}{t.due_date ? ` — ${day(t.due_date)}` : ''}</p>)}
        <div className="space-y-1 rounded-xl bg-slate-50 p-2"><input className="input" placeholder="Nouvelle tâche" value={aux.task ?? ''} onChange={e => setAux({ ...aux, task: e.target.value })} />
          <select className="input" value={aux.assignee ?? ''} onChange={e => setAux({ ...aux, assignee: e.target.value })}><option value="">Assigner à…</option>{mem.map((x: any) => <option key={x.member_id} value={x.member_id}>{fullName(x.profiles)}</option>)}</select>
          <input className="input" type="date" value={aux.due ?? ''} onChange={e => setAux({ ...aux, due: e.target.value })} />
          <button className="btn-ghost w-full" disabled={!aux.task} onClick={async () => { await run(supabase.from('project_tasks').insert({ project_id: p.id, title: aux.task, assignee_id: aux.assignee || null, due_date: aux.due || null })); setAux({}) }}>Ajouter la tâche</button></div>

        <h3 className="font-semibold">Livrables</h3>{dels.map((d: any) => <p key={d.id}>{d.title} {d.file_path && <FileLink bucket="project-docs" path={d.file_path} label="📎" />} {d.accepted ? <Badge tone="green">Accepté</Badge> : <button className="font-semibold text-ta" onClick={() => run(supabase.from('project_deliverables').update({ accepted: true, accepted_at: new Date().toISOString() }).eq('id', d.id))}>Valider</button>}</p>)}
        <label className="font-semibold text-ta">+ Livrable<input type="file" className="hidden" onChange={e => delivFile(e.target.files?.[0])} /></label>

        <h3 className="font-semibold">Paiements des contributeurs</h3>{pays.map((x: any) => <p key={x.id}>{fullName(x.profiles)} — {fc(x.amount_fc)} <PayBadge s={x.status} />{x.status === 'pending' && <button className="ml-2 font-semibold text-ta" onClick={() => confirm('Confirmer ce paiement ?') && run(supabase.from('project_payments').update({ status: 'confirmed', paid_at: today() }).eq('id', x.id))}>Confirmer</button>}</p>)}
        <div className="space-y-1 rounded-xl bg-slate-50 p-2"><select className="input" value={aux.payee ?? ''} onChange={e => setAux({ ...aux, payee: e.target.value })}><option value="">Bénéficiaire…</option>{mem.map((x: any) => <option key={x.member_id} value={x.member_id}>{fullName(x.profiles)}</option>)}</select>
          <input className="input" type="number" placeholder="Montant (FC)" value={aux.amt ?? ''} onChange={e => setAux({ ...aux, amt: e.target.value })} />
          <button className="btn-ghost w-full" disabled={!aux.payee || !Number(aux.amt)} onClick={async () => { await run(supabase.from('project_payments').insert({ project_id: p.id, payee_id: aux.payee, amount_fc: Number(aux.amt) })); setAux({}) }}>Enregistrer un paiement dû</button></div>
        <p className="text-xs text-slate-500">Rappel : accord écrit (tâches, livrables, délais, budget, confidentialité, droits) avant tout démarrage.</p>
      </div>
    </Modal>)
}
