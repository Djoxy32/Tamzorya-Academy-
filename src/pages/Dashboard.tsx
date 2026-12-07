import { Link } from 'react-router-dom'
import { CheckCircle2, Circle, Lock } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Avatar, Badge, day, dt, fullName, Loading, q, useLoad, useMe } from './ui'

export default function Dashboard() {
  const { profile: p, active, paidUntil, unread } = useMe()
  const { data: d, loading } = useLoad(async () => {
    const uid = p.id
    const [levels, vals, ev, ass, subs, res, prog, lessons, port, proj, certs, lsubs] = await Promise.all([
      q(supabase.from('levels').select('id,title').order('id')),
      q(supabase.from('level_validations').select('level_id,score_pct,decided_at').eq('member_id', uid)),
      q(supabase.from('events').select('title,starts_at,kind,location,meeting_url').gte('starts_at', new Date().toISOString()).order('starts_at').limit(1)),
      q(supabase.from('assessments').select('id,title,due_at').eq('status', 'published').eq('level_id', p.current_level)),
      q(supabase.from('submissions').select('assessment_id').eq('member_id', uid)),
      q(supabase.from('assessment_results').select('score,graded_at,assessments(title,max_score)').eq('member_id', uid).order('graded_at', { ascending: false }).limit(3)),
      q(supabase.from('lesson_progress').select('lesson_id,viewed_at,lessons(title)').eq('member_id', uid).order('viewed_at', { ascending: false })),
      q(supabase.from('lessons').select('id,requires_proof,course_modules(courses(level_id))')),
      q(supabase.from('portfolio_items').select('id').eq('member_id', uid)),
      q(supabase.from('project_members').select('project_id').eq('member_id', uid)),
      q(supabase.from('certificates').select('id').eq('member_id', uid).eq('status', 'valid')),
      q(supabase.from('lesson_submissions').select('lesson_id,status').eq('member_id', uid)),
    ])
    return { levels, vals, ev, ass, subs, res, prog, lessons, port, proj, certs, lsubs }
  }, [p.id, p.current_level])
  if (loading || !d) return <Loading />

  const pending = d.ass.filter((a: any) => !d.subs.some((s: any) => s.assessment_id === a.id))
  const lv = d.lessons.filter((l: any) => l.course_modules?.courses?.level_id === p.current_level)
  const seen = new Set(d.prog.map((x: any) => x.lesson_id))
  const okL = (l: any) => (l.requires_proof ? d.lsubs.some((s: any) => s.lesson_id === l.id && s.status === 'validated') : seen.has(l.id))
  const pct = lv.length ? Math.round((lv.filter(okL).length * 100) / lv.length) : 0
  const redo = d.lsubs.filter((s: any) => s.status === 'revision').length, waiting = d.lsubs.filter((s: any) => s.status === 'submitted').length
  const validated = new Set(d.vals.map((v: any) => v.level_id))
  const next = d.ev[0]

  return (
    <div className="space-y-4 p-4">
      <div className="card flex items-center gap-3">
        <Avatar path={p.photo_path} name={p.first_name} size={64} />
        <div className="min-w-0"><p className="text-sm text-slate-500">Bonjour</p><h1 className="truncate text-xl font-bold text-ta-dark">{fullName(p)}</h1>
          <p className="text-sm">Niveau {p.current_level} — {d.levels.find((l: any) => l.id === p.current_level)?.title}</p></div>
      </div>

      <div className="card"><div className="flex items-center justify-between"><h2 className="font-semibold">Abonnement</h2>{active ? <Badge tone="green">Actif</Badge> : <Badge tone="amber">Inactif</Badge>}</div>
        {active ? <p className="mt-1 text-sm">Renouvellement avant le {day(paidUntil)}.</p>
          : <p className="mt-1 text-sm text-amber-800">{paidUntil ? `Expiré le ${day(paidUntil)}. Votre profil, portfolio, résultats et certificats sont conservés ; l’accès aux nouveaux cours, groupes et activités reprend après renouvellement.` : 'Aucun paiement confirmé pour le moment.'} <Link className="font-semibold underline" to="/app/paiements">Payer / voir mes paiements</Link></p>}
      </div>

      <div className="card"><h2 className="font-semibold">Progression du niveau {p.current_level}</h2>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-ta" style={{ width: `${pct}%` }} /></div>
        <p className="mt-1 text-xs text-slate-500">{lv.length ? `${pct} % des travaux terminés` : 'Aucune leçon publiée pour ce niveau pour le moment.'} Le passage au niveau suivant dépend de la validation officielle.</p></div>

      <Link to="/app/cours" className="card block"><h2 className="font-semibold">Mes preuves de travail</h2><p className="text-sm">{redo > 0 ? <b className="text-red-700">{redo} travail(aux) à refaire. </b> : null}{waiting} en attente de correction.</p></Link>

      <div className="card"><h2 className="font-semibold">Prochaine séance</h2>
        {next ? <p className="text-sm">{next.title} — {dt(next.starts_at)}{next.location ? ` — ${next.location}` : ''}</p> : <p className="text-sm text-slate-500">Aucune séance programmée.</p>}</div>

      <div className="card"><h2 className="font-semibold">Activités à réaliser</h2>
        {pending.length ? pending.map((a: any) => <Link key={a.id} to="/app/evaluations" className="mt-1 block text-sm text-ta">• {a.title}{a.due_at ? ` (avant le ${day(a.due_at)})` : ''}</Link>) : <p className="text-sm text-slate-500">Rien à rendre pour le moment.</p>}</div>

      <div className="card"><h2 className="font-semibold">Derniers cours consultés</h2>
        {d.prog.length ? d.prog.slice(0, 3).map((x: any) => <p key={x.lesson_id} className="text-sm">• {x.lessons?.title}</p>) : <p className="text-sm text-slate-500">Aucun cours consulté.</p>}</div>

      <div className="card"><h2 className="font-semibold">Derniers résultats</h2>
        {d.res.length ? d.res.map((r: any, i: number) => <p key={i} className="text-sm">• {r.assessments?.title} : {r.score}/{r.assessments?.max_score}</p>) : <p className="text-sm text-slate-500">Aucun résultat pour le moment.</p>}</div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <Link to="/app/portfolio" className="card"><p className="text-2xl font-bold text-ta">{d.port.length}</p><p className="text-xs">Projets portfolio</p></Link>
        <Link to="/app/certificats" className="card"><p className="text-2xl font-bold text-ta">{d.certs.length}</p><p className="text-xs">Certificats</p></Link>
        <Link to="/app/notifications" className="card"><p className="text-2xl font-bold text-ta">{unread}</p><p className="text-xs">Notifications</p></Link>
      </div>
      <Link to="/app/messages" className="btn-primary w-full">Messages et groupe de mon niveau</Link>

      <div className="card"><h2 className="mb-2 font-semibold">Mon parcours</h2>
        <ul className="space-y-2">{d.levels.map((l: any) => {
          const done = validated.has(l.id), cur = l.id === p.current_level
          return <li key={l.id} className={`flex items-center gap-2 text-sm ${cur ? 'font-semibold text-ta-dark' : ''}`}>
            {done ? <CheckCircle2 className="text-green-600" size={18} /> : cur ? <Circle className="text-ta" size={18} /> : <Lock className="text-slate-400" size={18} />}
            <span>Niveau {l.id} — {l.title}</span>{done && <Badge tone="green">Validé</Badge>}{cur && !done && <Badge tone="blue">En cours</Badge>}</li>
        })}</ul>
        <p className="mt-2 text-xs text-slate-500">Les niveaux se débloquent uniquement après validation officielle.</p></div>
      {d.proj.length > 0 && <Link to="/app/projets" className="btn-ghost w-full">Mes projets partenaires ({d.proj.length})</Link>}
    </div>)
}
