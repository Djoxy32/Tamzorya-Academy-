import { supabase } from '../lib/supabase'
import { dt, Empty, ErrorBox, Loading, Page, q, useLoad, useMe } from './ui'

const TYPES: any = { new_course: 'Nouvel atelier', new_session: 'Nouvelle séance', payment_reminder: 'Rappel de paiement', subscription_expiring: 'Abonnement expirant', new_exam: 'Nouvel examen', result: 'Résultat disponible', level_validated: 'Niveau validé', announcement: 'Nouvelle annonce', project_opportunity: 'Nouvelle opportunité de projet', certificate: 'Certificat disponible' }

export default function Notifications() {
  const { profile: p, reload: reloadMe } = useMe()
  const { data, loading, error, reload } = useLoad(async () => ({
    list: await q(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100)),
    prefs: await q(supabase.from('notification_prefs').select('type,in_app').eq('user_id', p.id)),
  }), [p.id])
  async function read(id?: string) {
    let qy = supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', p.id).is('read_at', null)
    if (id) qy = qy.eq('id', id)
    await qy; reload(); reloadMe()
  }
  async function toggle(type: string, on: boolean) { await supabase.from('notification_prefs').upsert({ user_id: p.id, type, in_app: on }); reload() }
  if (loading || !data) return <Loading />
  const on = (t: string) => data.prefs.find((x: any) => x.type === t)?.in_app !== false
  return (
    <Page title="Notifications" actions={<button className="text-sm font-semibold text-ta" onClick={() => read()}>Tout marquer comme lu</button>}>
      <ErrorBox msg={error} />
      {!data.list.length ? <Empty text="Aucune notification." /> : data.list.map((n: any) => (
        <button key={n.id} onClick={() => !n.read_at && read(n.id)} className={`card block w-full text-left ${n.read_at ? 'opacity-70' : 'border-ta/40'}`}>
          <p className="font-semibold">{!n.read_at && '🔵 '}{n.title}</p>{n.body && <p className="text-sm text-slate-600">{n.body}</p>}<p className="text-xs text-slate-400">{dt(n.created_at)}</p></button>))}
      <div className="card"><h2 className="mb-2 font-semibold">Paramètres</h2>
        {Object.entries(TYPES).map(([k, v]) => <label key={k} className="flex items-center justify-between py-1 text-sm">{v as string}<input type="checkbox" checked={on(k)} onChange={e => toggle(k, e.target.checked)} /></label>)}</div>
    </Page>)
}
