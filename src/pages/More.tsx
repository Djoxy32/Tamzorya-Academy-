import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Avatar, ErrorBox, fullName, Page, uploadFile, useMe } from './ui'

export default function More() {
  const { profile: p, isAdmin, isStaff, isTrainer, unread, reload } = useMe()
  const { signOut } = useAuth(); const nav = useNavigate()
  const [f, setF] = useState({ phone: p.phone, city: p.city ?? '' }); const [msg, setMsg] = useState(''); const [err, setErr] = useState('')
  const links: [string, string][] = [['/app/evaluations', '📝 Évaluations et résultats'], ['/app/paiements', '💳 Paiements et abonnement'], ['/app/portfolio', '🗂️ Mon portfolio'], ['/app/projets', '🤝 Mes projets partenaires'], ['/app/certificats', '🎓 Mes certificats'], ['/app/notifications', `🔔 Notifications${unread ? ` (${unread})` : ''}`]]
  if (isTrainer) links.unshift(['/app/encadreur', '👨‍🏫 Espace encadreur'])
  if (isAdmin) { links.length = 0; links.push(['/app/admin', '🛠️ Gestion'], ['/app/notifications', `🔔 Notifications${unread ? ` (${unread})` : ''}`]) }
  if (isStaff) { links.length = 0; links.push(['/app/poste', '💼 Mon espace de travail'], ['/app/notifications', `🔔 Notifications${unread ? ` (${unread})` : ''}`]) }
  async function save(e: FormEvent) {
    e.preventDefault(); setErr(''); setMsg('')
    const { error } = await supabase.from('profiles').update({ phone: f.phone.trim(), city: f.city.trim() }).eq('id', p.id)
    if (error) setErr(error.message); else { setMsg('Profil mis à jour.'); reload() }
  }
  async function photo(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) return setErr('La photo doit être une image de 2 Mo maximum.')
    try { const path = await uploadFile('avatars', p.id, file); await supabase.from('profiles').update({ photo_path: path }).eq('id', p.id); reload() } catch (e: any) { setErr(e.message) }
  }
  return (
    <Page title="Plus">
      <div className="card flex items-center gap-3"><Avatar path={p.photo_path} name={p.first_name} size={64} /><div><p className="font-bold">{fullName(p)}</p><p className="text-xs text-slate-500">{p.email}</p>
        <label className="text-sm font-semibold text-ta">Changer la photo<input type="file" accept="image/*" className="hidden" onChange={e => photo(e.target.files?.[0])} /></label></div></div>
      {links.map(([to, label]) => <Link key={to} to={to} className="card block font-medium">{label}</Link>)}
      <form onSubmit={save} className="card space-y-2"><h2 className="font-semibold">Mon profil</h2>
        <input className="input" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} placeholder="Téléphone" />
        <input className="input" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} placeholder="Ville" />
        <ErrorBox msg={err} />{msg && <p className="text-sm text-green-700">{msg}</p>}
        <button className="btn-primary w-full">Enregistrer</button></form>
      <button className="btn-ghost w-full" onClick={() => { localStorage.removeItem('ta_onboarded'); nav('/bienvenue') }}>Revoir l’introduction</button>
      <Link to="/verifier" className="btn-ghost w-full">Vérifier un certificat</Link>
      <button className="btn-ghost w-full" onClick={signOut}>Se déconnecter</button>
    </Page>)
}
