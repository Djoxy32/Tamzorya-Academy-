import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Badge, Empty, ErrorBox, Field, fullName, Loading, MemberPicker, Modal, q, useLoad, useMe } from './ui'

const PERMS: [string, string][] = [
  ['finance', 'Finance : paiements, reçus, échéances, répartitions, dépenses, rapports'],
  ['members_view', 'Voir la liste et les fiches des membres'],
  ['members_manage', 'Suspendre / réactiver des comptes, gérer l’option de parcours'],
  ['works_review', 'Corriger et valider les travaux soumis'],
  ['content', 'Gérer les niveaux et les travaux (créer, modifier, publier)'],
  ['workshops', 'Gérer les ateliers (séances, formateurs, participants)'],
  ['agenda', 'Créer et modifier les événements de l’agenda'],
  ['announcements', 'Envoyer des annonces et notifications (diffusion)'],
  ['offers', 'Gérer les offres (stages, emplois, prestations) et candidatures'],
  ['projects', 'Gérer les projets partenaires'],
  ['stats_view', 'Voir les statistiques générales'],
  ['staff_manage', 'Affecter le personnel aux postes (sans modifier les permissions)'],
]
const PRESETS: any[] = [
  { name: 'Administrateur', description: 'Gestion des membres, des niveaux et travaux, des activités et des contenus.', permissions: ['members_view', 'members_manage', 'content', 'works_review', 'workshops', 'agenda', 'announcements', 'offers', 'stats_view'] },
  { name: 'Secrétaire', description: 'Inscriptions, suivi administratif, dossiers et communication administrative.', permissions: ['members_view', 'members_manage', 'agenda', 'announcements'] },
  { name: 'Caissier', description: 'Paiements, preuves, confirmations, reçus et suivi des abonnements.', permissions: ['finance', 'members_view'] },
  { name: 'Coordinateur pédagogique', description: 'Supervision des niveaux, des formateurs et de la progression.', permissions: ['works_review', 'workshops', 'members_view', 'stats_view', 'agenda'] },
  { name: 'Responsable de communication', description: 'Annonces, actualités, notifications et offres.', permissions: ['announcements', 'agenda', 'offers'] },
  { name: 'Responsable des ressources humaines', description: 'Collaborateurs, affectations et suivi administratif du personnel.', permissions: ['staff_manage', 'members_view'] },
]

export default function AdminPostes({ limited }: { limited?: boolean }) {
  const { profile: me } = useMe()
  const [form, setForm] = useState<any>(null); const [assign, setAssign] = useState<any>(null); const [err, setErr] = useState('')
  const { data, loading, error, reload } = useLoad(async () => ({
    pos: await q(supabase.from('staff_positions').select('*').order('name')),
    asg: await q(supabase.from('staff_assignments').select('*,profiles(first_name,last_name,phone)')),
  }))
  async function suspend(a: any) { const { error } = await supabase.from('staff_assignments').update({ is_active: !a.is_active }).eq('id', a.id); if (error) setErr(error.message); reload() }
  async function unassign(a: any) { if (!confirm(`Retirer ${fullName(a.profiles)} de ce poste ? Son compte redeviendra un compte apprenant.`)) return; const { error } = await supabase.from('staff_assignments').delete().eq('id', a.id); if (error) setErr(error.message); reload() }
  async function del(p: any) { if (!confirm(`Supprimer le poste « ${p.name} » ?`)) return; const { error } = await supabase.from('staff_positions').delete().eq('id', p.id); if (error) setErr(error.message.includes('foreign') ? 'Retirez d’abord les personnes affectées à ce poste.' : error.message); reload() }
  async function toggle(p: any) { await supabase.from('staff_positions').update({ is_active: !p.is_active }).eq('id', p.id); reload() }
  if (loading || !data) return <Loading />
  return (<div className="space-y-3"><ErrorBox msg={error || err} />
    {!limited && <button className="btn-primary w-full" onClick={() => setForm({})}>+ Créer un poste</button>}
    <p className="text-xs text-slate-500">Chaque titulaire a un espace de travail dédié, limité aux permissions de son poste. Son compte passe en « équipe » : il ne voit plus l’espace apprenant et n’est plus compté parmi les apprenants.</p>
    {!data.pos.length && <Empty text="Aucun poste. Créez-en un (secrétaire, caissier…) à partir d’un modèle ou de zéro." />}
    {data.pos.map((p: any) => (
      <div key={p.id} className="card space-y-2 text-sm">
        <div className="flex items-center justify-between"><b>{p.name}</b>{!p.is_active && <Badge tone="red">Désactivé</Badge>}</div>
        {p.description && <p className="text-slate-500">{p.description}</p>}
        <div className="flex flex-wrap gap-1">{p.permissions.map((k: string) => <Badge key={k} tone="blue">{PERMS.find(x => x[0] === k)?.[1].split(':')[0].split(' (')[0] ?? k}</Badge>)}{!p.permissions.length && <span className="text-xs text-slate-400">Aucune permission</span>}</div>
        <div>{data.asg.filter((a: any) => a.position_id === p.id).map((a: any) => <p key={a.id} className="flex justify-between">👤 {fullName(a.profiles)}{!a.is_active && ' (suspendu)'} <span className="space-x-3"><button className="text-ta" onClick={() => suspend(a)}>{a.is_active ? 'Suspendre' : 'Réactiver'}</button><button className="text-red-600" onClick={() => unassign(a)}>Retirer</button></span></p>)}</div>
        <div className="flex flex-wrap gap-4 font-semibold text-ta"><button onClick={() => setAssign(p)}>+ Affecter</button>{!limited && <><button onClick={() => setForm(p)}>Modifier</button><button onClick={() => toggle(p)}>{p.is_active ? 'Désactiver' : 'Réactiver'}</button><button className="text-red-600" onClick={() => del(p)}>Supprimer</button></>}</div>
      </div>))}
    {form && <PositionForm p={form} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
    {assign && <Modal title={`Affecter au poste « ${assign.name} »`} onClose={() => setAssign(null)}><div className="space-y-3">
      <p className="text-xs text-slate-500">La personne doit déjà avoir un compte. Son compte basculera vers l’espace du poste.</p>
      <MemberPicker onPick={async (m: any) => {
        if (!confirm(`Affecter ${fullName(m)} au poste « ${assign.name} » ? Elle perdra l’accès à l’espace apprenant.`)) return
        const { error } = await supabase.from('staff_assignments').insert({ user_id: m.id, position_id: assign.id, assigned_by: me.id })
        if (error) setErr(error.message.includes('duplicate') ? 'Déjà affecté à ce poste.' : error.message); setAssign(null); reload() }} />
    </div></Modal>}
  </div>)
}

function PositionForm({ p, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ name: p.name ?? '', description: p.description ?? '', permissions: p.permissions ?? [] }); const [err, setErr] = useState('')
  const tog = (k: string) => setF({ ...f, permissions: f.permissions.includes(k) ? f.permissions.filter((x: string) => x !== k) : [...f.permissions, k] })
  async function save() {
    const row = { name: f.name.trim(), description: f.description || null, permissions: f.permissions }
    const { error } = p.id ? await supabase.from('staff_positions').update(row).eq('id', p.id) : await supabase.from('staff_positions').insert(row)
    if (error) setErr(error.message.includes('unique') ? 'Un poste porte déjà ce nom.' : error.message); else onDone()
  }
  return <Modal title={p.id ? 'Modifier le poste' : 'Nouveau poste'} onClose={onClose}><div className="space-y-3">
    {!p.id && <div className="flex flex-wrap gap-2">{PRESETS.map(x => <button key={x.name} className="rounded-full bg-slate-100 px-3 py-1 text-xs" onClick={() => setF({ ...x })}>{x.name}</button>)}</div>}
    <input className="input" placeholder="Nom du poste (ex. Secrétaire)" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
    <textarea className="input" rows={2} placeholder="Rôle et responsabilités" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
    <Field label="Permissions (ce que le poste peut faire)"><div className="space-y-2">{PERMS.map(([k, l]) => <label key={k} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.permissions.includes(k)} onChange={() => tog(k)} />{l}</label>)}</div></Field>
    <ErrorBox msg={err} /><button className="btn-primary w-full" disabled={!f.name.trim()} onClick={save}>Enregistrer</button></div></Modal>
}
