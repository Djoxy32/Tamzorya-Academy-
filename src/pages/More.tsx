import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { TrackChooser } from './Dashboard'
import { Avatar, ErrorBox, fullName, Page, uploadFile, useMe } from './ui'
import { useT } from './i18n'

export default function More() {
  const { profile: p, isAdmin, isStaff, isTrainer, unread, reload } = useMe()
  const { t, lang, setLang } = useT(); const { signOut } = useAuth(); const nav = useNavigate()
  const [f, setF] = useState({ phone: p.phone, city: p.city ?? '' }); const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [edit, setEdit] = useState(false); const [chg, setChg] = useState(false)
  const learner = !isAdmin && !isStaff
  const links: [string, string][] = []
  if (isAdmin) links.push(['/app/admin', '🛠️ Gestion'])
  if (isStaff) links.push(['/app/poste', '💼 Mon espace de travail'])
  if (isTrainer) links.push(['/app/encadreur', '👨‍🏫 Espace formateur'])
  if (learner) links.push(['/app/parcours', `🧭 ${t('more_path')}`], ['/app/portfolio', `🗂️ ${t('more_portfolio')}`], ['/app/certificats', `🎓 ${t('more_certs')}`], ['/app/paiements', `💳 ${t('more_sub')}`], ['/app/projets', '🤝 Mes projets partenaires'], ['/app/evaluations', '📝 Évaluations'])
  links.push(['/app/agenda', `📅 ${t('nav_agenda')}`], ['/app/notifications', `🔔 Notifications${unread ? ` (${unread})` : ''} — ${t('more_settings')}`], ['/verifier', '✅ Vérifier un certificat'])
  async function save(e: FormEvent) { e.preventDefault(); setErr(''); setMsg(''); const { error } = await supabase.from('profiles').update({ phone: f.phone.trim(), city: f.city.trim() }).eq('id', p.id); if (error) setErr(error.message); else { setMsg('Profil mis à jour.'); reload() } }
  async function photo(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) return setErr('La photo doit être une image de 2 Mo maximum.')
    try { const path = await uploadFile('avatars', p.id, file); await supabase.from('profiles').update({ photo_path: path }).eq('id', p.id); reload() } catch (e: any) { setErr(e.message) }
  }
  return (
    <Page title={t('nav_menu')}>
      <div className="card flex items-center gap-3"><Avatar path={p.photo_path} name={p.first_name} size={64} /><div><p className="font-bold">{fullName(p)}</p><p className="text-xs text-slate-500">{p.email}</p>
        <label className="text-sm font-semibold text-ta">Changer la photo<input type="file" accept="image/*" className="hidden" onChange={e => photo(e.target.files?.[0])} /></label></div></div>
      {learner && <div className="card"><p className="text-xs text-slate-500">{t('my_option')}</p><p className="font-semibold">{p.track ? t('track_' + p.track) : '—'}</p>
        {p.track ? <p className="text-xs text-slate-500">🔒 Option verrouillée. Seule l’administration peut la modifier.</p> : <button className="text-sm font-semibold text-ta" onClick={() => setChg(true)}>{t('choose_option')}</button>}</div>}
      {links.map(([to, label]) => <Link key={to} to={to} className="card block font-medium">{label}</Link>)}
      <div className="card"><p className="mb-2 font-semibold">🌐 {t('more_lang')}</p><div className="grid grid-cols-2 gap-2">{(['fr', 'en'] as const).map(l => <button key={l} onClick={() => setLang(l)} className={lang === l ? 'btn-primary !py-2' : 'btn-ghost !py-2'}>{l === 'fr' ? 'Français' : 'English'}</button>)}</div></div>
      <button className="card block w-full text-left font-medium" onClick={() => setEdit(!edit)}>👤 {t('more_profile')}</button>
      {edit && <form onSubmit={save} className="card space-y-2"><input className="input" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} placeholder="Téléphone" /><input className="input" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} placeholder="Ville" /><ErrorBox msg={err} />{msg && <p className="text-sm text-green-700">{msg}</p>}<button className="btn-primary w-full">Enregistrer</button></form>}
      <button className="btn-ghost w-full" onClick={() => { localStorage.removeItem('ta_onboarded'); nav('/bienvenue') }}>Revoir l’introduction</button>
      <button className="btn-ghost w-full" onClick={signOut}>🚪 {t('more_logout')}</button>
      {chg && <TrackChooser onClose={() => setChg(false)} onDone={() => { setChg(false); reload() }} />}
    </Page>)
}
