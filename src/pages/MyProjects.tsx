import { supabase } from '../lib/supabase'
import { Badge, day, Empty, ErrorBox, fc, Loading, Page, PayBadge, q, useLoad, useMe } from './ui'

export const PSTATUS: any = { received: 'Demande reçue', analysis: 'Analyse', scoped: 'Budget et périmètre définis', team_selected: 'Équipe constituée', in_progress: 'En cours', validation: 'En validation', delivered: 'Livré', closed: 'Clôturé', refused: 'Refusé' }

export default function MyProjects() {
  const { profile: p } = useMe()
  const { data, loading, error, reload } = useLoad(async () => {
    const [projects, mine, tasks, dels, pays] = await Promise.all([
      q(supabase.from('projects').select('id,title,description,status,due_date,deliverables,portfolio_authorized')),
      q(supabase.from('project_members').select('*').eq('member_id', p.id)),
      q(supabase.from('project_tasks').select('*').eq('assignee_id', p.id)),
      q(supabase.from('project_deliverables').select('*')),
      q(supabase.from('project_payments').select('*').eq('payee_id', p.id)),
    ])
    const teams: any = {}
    for (const pr of projects) teams[pr.id] = await q(supabase.rpc('project_team', { p_project: pr.id }))
    return { projects, mine, tasks, dels, pays, teams }
  }, [p.id])
  if (loading || !data) return <Loading />
  async function setTask(id: string, status: string) { await supabase.from('project_tasks').update({ status }).eq('id', id); reload() }
  return (
    <Page title="Mes projets">
      <ErrorBox msg={error} />
      {!data.projects.length ? <Empty text="Vous n’êtes affecté à aucun projet partenaire. La participation n’est jamais garantie : elle dépend des compétences démontrées et de la disponibilité." /> : data.projects.map((pr: any) => {
        const m = data.mine.find((x: any) => x.project_id === pr.id)
        return (<div key={pr.id} className="card space-y-2">
          <div className="flex items-center justify-between"><h2 className="font-semibold">{pr.title}</h2><Badge tone="blue">{PSTATUS[pr.status]}</Badge></div>
          {pr.description && <p className="text-sm">{pr.description}</p>}
          {pr.due_date && <p className="text-xs text-slate-500">Échéance : {day(pr.due_date)}</p>}
          {m && <p className="text-sm">Mon rôle : <b>{m.role ?? '—'}</b> — Rémunération convenue : <b>{m.agreed_pay_fc != null ? fc(m.agreed_pay_fc) : 'à confirmer par accord écrit'}</b></p>}
          <p className="text-xs text-slate-500">Équipe : {(data.teams[pr.id] ?? []).map((t: any) => `${t.member_name} (${t.role ?? '—'})`).join(', ') || '—'}</p>
          <div><p className="text-sm font-semibold">Mes tâches</p>{data.tasks.filter((t: any) => t.project_id === pr.id).map((t: any) => (
            <div key={t.id} className="mt-1 flex items-center justify-between gap-2 text-sm"><span>{t.title}{t.due_date ? ` (${day(t.due_date)})` : ''}</span>
              <select className="input !w-auto !py-1" value={t.status} onChange={e => setTask(t.id, e.target.value)}><option value="todo">À faire</option><option value="doing">En cours</option><option value="done">Terminé</option></select></div>))}</div>
          {data.dels.filter((x: any) => x.project_id === pr.id).map((x: any) => <p key={x.id} className="text-sm">📦 {x.title} {x.accepted ? <Badge tone="green">Accepté</Badge> : <Badge>En attente</Badge>}</p>)}
          {data.pays.filter((x: any) => x.project_id === pr.id).map((x: any) => <p key={x.id} className="text-sm">💰 {fc(x.amount_fc)} <PayBadge s={x.status} /></p>)}
          <p className="text-xs text-slate-500">Publication dans le portfolio : {pr.portfolio_authorized ? 'autorisée' : 'non autorisée'}.</p>
        </div>)
      })}
    </Page>)
}
