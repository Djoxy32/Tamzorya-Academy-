import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'
import { Badge, day, Empty, ErrorBox, Field, FileLink, Loading, Modal, Page, q, uploadFile, useLoad, useMe } from './ui'

const csv = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean)

export default function Portfolio() {
  const { profile: p } = useMe()
  const { data, loading, error, reload } = useLoad(() => q(supabase.from('portfolio_items').select('*').eq('member_id', p.id).order('created_at', { ascending: false })), [p.id])
  const [edit, setEdit] = useState<any>(null)
  if (loading) return <Loading />
  const hasPublic = (data ?? []).some((i: any) => i.visibility === 'public')
  async function del(id: string) { if (confirm('Supprimer ce projet du portfolio ?')) { await supabase.from('portfolio_items').delete().eq('id', id); reload() } }
  return (
    <Page title="Mon portfolio" actions={<button className="btn-primary !px-4 !py-2" onClick={() => setEdit({})}>+ Projet</button>}>
      <ErrorBox msg={error} />
      {hasPublic && <div className="card text-sm">Lien public : <span className="break-all font-semibold text-ta">{location.origin}/portfolio/{p.id}</span></div>}
      {!data?.length ? <Empty text="Votre portfolio est vide. Ajoutez vos réalisations réelles et décrivez honnêtement votre rôle." /> : data.map((i: any) => (
        <div key={i.id} className="card space-y-1">
          <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{i.title}</h2><div className="flex gap-1">{i.validated_by && <Badge tone="green">Validé</Badge>}<Badge tone={i.visibility === 'public' ? 'blue' : 'slate'}>{i.visibility === 'public' ? 'Public' : 'Privé'}</Badge></div></div>
          {i.description && <p className="text-sm">{i.description}</p>}
          {i.personal_role && <p className="text-sm"><b>Mon rôle :</b> {i.personal_role}</p>}
          <p className="text-xs text-slate-500">{(i.technologies ?? []).join(' • ')}{i.level_id ? ` — Niveau ${i.level_id}` : ''}{i.realized_on ? ` — ${day(i.realized_on)}` : ''}</p>
          {(i.skills ?? []).length > 0 && <p className="text-xs text-slate-500">Compétences : {i.skills.join(', ')}</p>}
          <div className="flex flex-wrap gap-3 text-sm">{i.demo_url && <a className="font-semibold text-ta underline" href={i.demo_url} target="_blank" rel="noreferrer">Démo</a>}{i.github_url && <a className="font-semibold text-ta underline" href={i.github_url} target="_blank" rel="noreferrer">GitHub</a>}{(i.image_paths ?? []).map((x: string, k: number) => <FileLink key={x} bucket="portfolio" path={x} label={`Image ${k + 1}`} />)}</div>
          <div className="flex gap-4 pt-1 text-sm"><button className="text-ta" onClick={() => setEdit(i)}>Modifier</button><button className="text-red-600" onClick={() => del(i.id)}>Supprimer</button></div>
        </div>))}
      {edit && <ItemForm item={edit} meId={p.id} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload() }} />}
    </Page>)
}

function ItemForm({ item, meId, onClose, onDone }: any) {
  const [f, setF] = useState<any>({ title: item.title ?? '', description: item.description ?? '', tech: (item.technologies ?? []).join(', '), demo: item.demo_url ?? '', github: item.github_url ?? '', level: item.level_id ?? '', date: item.realized_on ?? '', skills: (item.skills ?? []).join(', '), role: item.personal_role ?? '', vis: item.visibility ?? 'private' })
  const [files, setFiles] = useState<File[]>([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  async function save() {
    setErr(''); setBusy(true)
    try {
      const imgs = [...(item.image_paths ?? [])]
      for (const x of files) { if (!x.type.startsWith('image/') || x.size > 3 * 1024 * 1024) throw new Error('Images uniquement, 3 Mo maximum.'); imgs.push(await uploadFile('portfolio', meId, x)) }
      const row = { member_id: meId, title: f.title.trim(), description: f.description || null, technologies: csv(f.tech), demo_url: f.demo || null, github_url: f.github || null, level_id: f.level ? Number(f.level) : null, realized_on: f.date || null, skills: csv(f.skills), personal_role: f.role || null, visibility: f.vis, image_paths: imgs }
      const { error } = item.id ? await supabase.from('portfolio_items').update(row).eq('id', item.id) : await supabase.from('portfolio_items').insert(row)
      if (error) throw error
      onDone()
    } catch (e: any) { setErr(e.message); setBusy(false) }
  }
  return (
    <Modal title={item.id ? 'Modifier le projet' : 'Nouveau projet'} onClose={onClose}>
      <div className="space-y-3">
        <input className="input" placeholder="Nom du projet" value={f.title} onChange={set('title')} />
        <textarea className="input" rows={3} placeholder="Description" value={f.description} onChange={set('description')} />
        <input className="input" placeholder="Technologies (séparées par des virgules)" value={f.tech} onChange={set('tech')} />
        <input className="input" type="url" placeholder="Lien de démonstration" value={f.demo} onChange={set('demo')} />
        <input className="input" type="url" placeholder="Lien GitHub" value={f.github} onChange={set('github')} />
        <select className="input" value={f.level} onChange={set('level')}><option value="">Niveau de réalisation</option>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Niveau {n}</option>)}</select>
        <Field label="Date"><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        <input className="input" placeholder="Compétences mobilisées (virgules)" value={f.skills} onChange={set('skills')} />
        <textarea className="input" rows={2} placeholder="Mon rôle personnel dans le projet (soyez honnête)" value={f.role} onChange={set('role')} />
        <select className="input" value={f.vis} onChange={set('vis')}><option value="private">Privé</option><option value="public">Public</option></select>
        <Field label="Images / captures"><input type="file" accept="image/*" multiple className="block w-full text-sm" onChange={e => setFiles(Array.from(e.target.files ?? []))} /></Field>
        <p className="text-xs text-slate-500">Un projet réalisé pour un partenaire ne doit être publié qu’avec son autorisation écrite.</p>
        <ErrorBox msg={err} />
        <button className="btn-primary w-full" disabled={busy || !f.title.trim()} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </Modal>)
}

export function PublicPortfolio() {
  const { id } = useParams()
  const { data, loading } = useLoad(() => q(supabase.rpc('public_portfolio', { p_member: id })), [id])
  if (loading) return <Loading />
  return (
    <div className="mx-auto max-w-md space-y-3 p-4">
      <div className="grid place-items-center"><Logo className="h-20" /></div>
      {!data?.length ? <Empty text="Aucun projet public." /> : <>
        <h1 className="text-xl font-bold text-ta-dark">Portfolio de {data[0].owner_name}</h1>
        {data.map((i: any) => <div key={i.id} className="card space-y-1"><div className="flex justify-between"><h2 className="font-semibold">{i.title}</h2>{i.validated && <Badge tone="green">Validé par TAMZORYA</Badge>}</div>
          <p className="text-sm">{i.description}</p>{i.personal_role && <p className="text-sm"><b>Rôle :</b> {i.personal_role}</p>}
          <p className="text-xs text-slate-500">{(i.technologies ?? []).join(' • ')}</p>
          <div className="flex gap-3 text-sm">{i.demo_url && <a className="font-semibold text-ta underline" href={i.demo_url}>Démo</a>}{i.github_url && <a className="font-semibold text-ta underline" href={i.github_url}>GitHub</a>}</div></div>)}</>}
      <p className="text-center text-xs text-slate-400">TAMZORYA ACADEMY — certificats et validations internes, sans valeur de diplôme d’État ou universitaire.</p>
    </div>)
}
