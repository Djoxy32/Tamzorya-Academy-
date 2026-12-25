import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import { supabase } from '../lib/supabase'

export const MeCtx = createContext<any>(null)
export const useMe = () => useContext(MeCtx)

export const fc = (n: any) => new Intl.NumberFormat('fr-FR').format(Number(n || 0)) + ' FC'
export const dt = (d?: string | null) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Kinshasa' }) : '')
export const day = (d?: string | null) => (d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('fr-FR', { timeZone: 'Africa/Kinshasa' }) : '')
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kinshasa' })
export const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const toIso = (local: string) => new Date(local + ':00+01:00').toISOString() // Africa/Kinshasa = UTC+1
export const q = async (p: any) => { const { data, error } = await p; if (error) throw error; return data }

export function useLoad<T = any>(fn: () => Promise<T>, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    setLoading(true)
    try { setData(await fn()); setError('') } catch (e: any) { setError(e.message || 'Erreur') }
    setLoading(false)
  }, deps)
  useEffect(() => { reload() }, [reload])
  return { data, loading, error, reload }
}

export const Page = ({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) => (
  <div className="space-y-4 p-4"><div className="flex items-center justify-between gap-2"><h1 className="text-xl font-bold text-ta-dark">{title}</h1>{actions}</div>{children}</div>)
export const Empty = ({ text }: { text: string }) => <div className="card text-center text-sm text-slate-500">{text}</div>
export const Loading = () => <p className="p-6 text-center text-sm text-slate-500">Chargement…</p>
export const ErrorBox = ({ msg }: { msg?: string }) => (msg ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{msg}</p> : null)
export const Field = ({ label, children }: any) => <label className="block text-sm text-slate-600">{label}<div className="mt-1">{children}</div></label>

const tones: any = { slate: 'bg-slate-100 text-slate-700', green: 'bg-green-100 text-green-800', amber: 'bg-amber-100 text-amber-800', red: 'bg-red-100 text-red-800', blue: 'bg-blue-100 text-blue-800' }
export const Badge = ({ children, tone = 'slate' }: any) => <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>
export const PAY: any = { pending: ['En attente', 'amber'], confirmed: ['Confirmé', 'green'], failed: ['Refusé', 'red'], cancelled: ['Annulé', 'slate'], refunded: ['Remboursé', 'blue'] }
export const PayBadge = ({ s }: any) => <Badge tone={PAY[s]?.[1]}>{PAY[s]?.[0] ?? s}</Badge>
export const fullName = (p: any) => (p ? `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() : '')

export const Modal = ({ title, onClose, children }: any) => (
  <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
    <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
      <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold text-ta-dark">{title}</h2><button className="text-2xl leading-none text-slate-400" onClick={onClose} aria-label="Fermer">×</button></div>
      {children}
    </div></div>)

export function Avatar({ path, name, size = 56 }: any) {
  const [url, setUrl] = useState('')
  useEffect(() => { if (path) supabase.storage.from('avatars').createSignedUrl(path, 3600).then(({ data }) => setUrl(data?.signedUrl ?? '')) }, [path])
  const st = { width: size, height: size }
  return url ? <img src={url} alt="" style={st} className="rounded-full object-cover" />
    : <div style={st} className="grid place-items-center rounded-full bg-ta/10 font-bold text-ta">{(name || '?').slice(0, 1).toUpperCase()}</div>
}

export async function openSigned(bucket: string, path: string) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 300)
  if (error || !data) return alert('Fichier inaccessible.')
  window.open(data.signedUrl, '_blank')
}
export const FileLink = ({ bucket, path, label = 'Ouvrir le fichier' }: any) => <button type="button" className="text-sm font-semibold text-ta underline" onClick={() => openSigned(bucket, path)}>{label}</button>
export async function uploadFile(bucket: string, uid: string, file: File) {
  if (file.size > 10 * 1024 * 1024) throw new Error('Fichier trop lourd (10 Mo maximum).')
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, file)
  if (error) throw error
  return path
}

export const notifyLevel = (level: number, center: string | null, type: string, title: string, body?: string, link?: string, track?: string | null) =>
  supabase.rpc('notify_level', { p_level: level, p_center: center, p_type: type, p_title: title, p_body: body ?? null, p_link: link ?? null, p_track: track ?? null })
export const notifyUser = (user: string, type: string, title: string, body?: string, link?: string) =>
  supabase.rpc('notify_user', { p_user: user, p_type: type, p_title: title, p_body: body ?? null, p_link: link ?? null })

export function MemberPicker({ onPick, filter, placeholder = 'Rechercher un membre (nom, téléphone, e-mail)…' }: any) {
  const [t, setT] = useState(''); const [rows, setRows] = useState<any[]>([])
  useEffect(() => {
    const h = setTimeout(async () => {
      const s = t.trim().replace(/[,%()*]/g, ' ')
      if (s.length < 2) return setRows([])
      let qy: any = supabase.from('profiles').select('id,first_name,middle_name,last_name,phone,email,current_level,center_id,status')
        .or(`last_name.ilike.%${s}%,first_name.ilike.%${s}%,middle_name.ilike.%${s}%,phone.ilike.%${s}%,email.ilike.%${s}%`).eq('account_type', 'member').limit(8)
      if (filter) qy = filter(qy)
      const { data } = await qy; setRows(data ?? [])
    }, 300)
    return () => clearTimeout(h)
  }, [t])
  return (<div className="space-y-2">
    <input className="input" placeholder={placeholder} value={t} onChange={e => setT(e.target.value)} />
    {rows.map(r => <button type="button" key={r.id} className="card block w-full text-left text-sm" onClick={() => { onPick(r); setT(''); setRows([]) }}>
      <b>{r.first_name} {r.middle_name} {r.last_name}</b> <span className="text-slate-500">— niveau {r.current_level} — {r.phone}</span></button>)}
  </div>)
}

export function downloadCsv(name: string, rows: any[][]) {
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(esc).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click()
}
