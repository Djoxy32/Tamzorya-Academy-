import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, DOC_VERSIONS } from '../lib/supabase'
import Logo from '../components/Logo'

type Center = { id: string; name: string; city: string | null }
const MAX_PHOTO = 2 * 1024 * 1024

export default function Register() {
  const [f, setF] = useState({ last_name: '', middle_name: '', first_name: '', phone: '', email: '', password: '', confirm: '', city: '', center_id: '', track: '' })
  const [photo, setPhoto] = useState<File | null>(null)
  const [accept, setAccept] = useState(false)
  const [centers, setCenters] = useState<Center[]>([])
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  useEffect(() => { supabase.from('learning_centers').select('id,name,city').eq('is_active', true).then(({ data }) => setCenters(data ?? [])) }, [])

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setInfo('')
    if (f.password.length < 8) return setErr('Le mot de passe doit contenir au moins 8 caractères.')
    if (f.password !== f.confirm) return setErr('Les deux mots de passe ne sont pas identiques.')
    if (!/^\+?[0-9 ]{8,15}$/.test(f.phone.trim())) return setErr('Numéro de téléphone invalide.')
    if (!f.track) return setErr('Choisissez votre option de parcours : Web Binaire ou Forge.')
    if (!accept) return setErr('Vous devez accepter la charte et le règlement intérieur.')
    if (photo && (!photo.type.startsWith('image/') || photo.size > MAX_PHOTO)) return setErr('La photo doit être une image de 2 Mo maximum.')
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(), password: f.password,
      options: { data: { last_name: f.last_name.trim(), middle_name: f.middle_name.trim(), first_name: f.first_name.trim(), phone: f.phone.trim(), city: f.city.trim(),
        center_id: f.center_id, track: f.track, charte_version: DOC_VERSIONS.charte, reglement_version: DOC_VERSIONS.reglement } } })
    if (error) { setBusy(false); return setErr('Inscription impossible : ' + error.message) }
    // Photo : possible seulement si une session existe (sinon, à envoyer après la première connexion)
    if (data.session && photo && data.user) {
      const path = `${data.user.id}/avatar-${Date.now()}.${photo.name.split('.').pop()}`
      const up = await supabase.storage.from('avatars').upload(path, photo)
      if (!up.error) await supabase.from('profiles').update({ photo_path: path }).eq('id', data.user.id)
    }
    setBusy(false)
    if (!data.session) setInfo('Compte créé. Vérifiez votre e-mail pour confirmer votre adresse, puis connectez-vous. Vous pourrez ajouter votre photo depuis votre profil.')
  }

  return (
    <div className="mx-auto max-w-md space-y-4 p-6">
      <div className="grid place-items-center"><Logo className="h-24" /></div>
      <form onSubmit={submit} className="card space-y-3">
        <h1 className="text-xl font-bold text-ta-dark">Créer mon compte</h1>
        <input className="input" required placeholder="Nom" value={f.last_name} onChange={set('last_name')} />
        <input className="input" required placeholder="Postnom" value={f.middle_name} onChange={set('middle_name')} />
        <input className="input" required placeholder="Prénom" value={f.first_name} onChange={set('first_name')} />
        <input className="input" required type="tel" placeholder="Téléphone (ex. +243…)" value={f.phone} onChange={set('phone')} />
        <input className="input" required type="email" placeholder="Adresse e-mail" autoComplete="email" value={f.email} onChange={set('email')} />
        <input className="input" required type="password" placeholder="Mot de passe (8 caractères min.)" autoComplete="new-password" value={f.password} onChange={set('password')} />
        <input className="input" required type="password" placeholder="Confirmer le mot de passe" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} />
        <input className="input" placeholder="Ville ou localisation" value={f.city} onChange={set('city')} />
        {centers.length > 0 && (
          <select className="input" value={f.center_id} onChange={set('center_id')}>
            <option value="">Centre d’apprentissage (optionnel)</option>
            {centers.map(c => <option key={c.id} value={c.id}>{c.name}{c.city ? ` — ${c.city}` : ''}</option>)}
          </select>)}
        <div className="space-y-2"><p className="text-sm font-semibold text-slate-700">Mon option de parcours</p>
          {[['software', 'Web Binaire', 'Tout ce qui sera logiciel : web, programmation, applications, données, sécurité.'], ['hardware', 'Forge', 'Tout ce qui sera créé et matérialisé : électronique, objets, robotique — avec le logiciel qui les pilote.']].map(([k, n, d]) => (
            <label key={k} className={`block cursor-pointer rounded-xl border p-3 ${f.track === k ? 'border-ta bg-blue-50' : 'border-slate-200'}`}><input type="radio" name="track" className="mr-2" checked={f.track === k} onChange={() => setF({ ...f, track: k })} /><b>{n}</b><span className="mt-1 block text-xs text-slate-600">{d}</span></label>))}
          <p className="text-xs text-slate-500">Modifiable uniquement à la fin d’un niveau ou par l’administration.</p></div>
        <label className="block text-sm text-slate-600">Photo de profil
          <input className="mt-1 block w-full text-sm" type="file" accept="image/*" onChange={e => setPhoto(e.target.files?.[0] ?? null)} /></label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={accept} onChange={e => setAccept(e.target.checked)} />
          <span>J’ai lu et j’accepte la charte de la communauté et le règlement intérieur (version {DOC_VERSIONS.charte}).</span></label>
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        {info && <p role="status" className="text-sm text-green-700">{info}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Création…' : 'Créer mon compte'}</button>
      </form>
      <p className="text-center text-sm">Déjà membre ? <Link className="font-semibold text-ta" to="/connexion">Se connecter</Link></p>
    </div>)
}
