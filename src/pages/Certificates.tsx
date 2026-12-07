import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'
import { Badge, day, Empty, ErrorBox, fullName, Loading, Page, q, useLoad, useMe } from './ui'

export const MENTION = 'Certificat interne de validation de compétences délivré par TAMZORYA ACADEMY. Ce document ne constitue pas un diplôme d’État ou universitaire.'

export function CertificateView({ c, holder, onClose }: any) {
  const link = `${location.origin}/verifier/${c.public_code}`
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white p-4">
      <style>{`@media print{body *{visibility:hidden}#cert,#cert *{visibility:visible}#cert{position:absolute;left:0;top:0;width:100%}.noprint{display:none!important}}`}</style>
      <div className="noprint mb-3 flex gap-2"><button className="btn-primary flex-1" onClick={() => window.print()}>Imprimer / enregistrer en PDF</button><button className="btn-ghost" onClick={onClose}>Fermer</button></div>
      <div id="cert" className="mx-auto max-w-2xl space-y-3 rounded-2xl border-4 border-double border-ta-dark p-6 text-center">
        <div className="grid place-items-center"><Logo className="h-28" /></div>
        <h1 className="text-2xl font-bold tracking-wide text-ta-dark">CERTIFICAT INTERNE DE VALIDATION</h1>
        {c.status !== 'valid' && <p className="font-bold text-red-700">{c.status === 'cancelled' ? 'CERTIFICAT ANNULÉ' : 'CERTIFICAT REMPLACÉ'}</p>}
        <p>Il est attesté que</p><p className="text-2xl font-bold">{holder}</p>
        <p>a satisfait aux exigences pédagogiques et à l’évaluation pratique du</p>
        <p className="text-lg font-semibold text-ta">Niveau {c.level_id} — {c.levels?.title}</p>
        {c.levels?.skills?.length > 0 && <p className="text-sm"><b>Compétences évaluées :</b> {c.levels.skills.join(' ; ')}</p>}
        {c.levels?.deliverable && <p className="text-sm"><b>Projet ou livrable validé :</b> {c.levels.deliverable}</p>}
        <p className="text-sm">Date de validation : {day(c.level_validations?.decided_at)} — Délivré le {day(c.issued_at)}</p>
        <p className="text-sm">Identifiant : <b>{c.public_code}</b><br />Vérification : <span className="break-all">{link}</span></p>
        <div className="pt-6 text-sm"><p>Pour TAMZORYA ACADEMY</p><p className="font-semibold">Djoxy Ntambwe — Fondateur</p><p className="mt-6">Signature : ______________________</p></div>
        <p className="pt-3 text-xs text-slate-600">{MENTION}</p>
      </div>
    </div>)
}

export default function Certificates() {
  const { profile: p } = useMe()
  const { data, loading, error } = useLoad(() => q(supabase.from('certificates').select('*,levels(title,skills,deliverable),level_validations(decided_at)').eq('member_id', p.id).order('issued_at', { ascending: false })), [p.id])
  const [view, setView] = useState<any>(null)
  if (loading) return <Loading />
  return (
    <Page title="Mes certificats">
      <ErrorBox msg={error} />
      <p className="text-xs text-slate-500">Les certificats sont gratuits. Ce sont des attestations internes, pas des diplômes d’État ou universitaires : présentez-les honnêtement.</p>
      {!data?.length ? <Empty text="Aucun certificat. Un certificat est délivré après validation officielle d’un niveau." /> : data.map((c: any) => (
        <div key={c.id} className="card flex items-center justify-between"><div><p className="font-semibold">Niveau {c.level_id} — {c.levels?.title}</p><p className="text-xs text-slate-500">{c.public_code} — {day(c.issued_at)}</p></div>
          <div className="flex flex-col items-end gap-1">{c.status !== 'valid' && <Badge tone="red">{c.status === 'cancelled' ? 'Annulé' : 'Remplacé'}</Badge>}<button className="text-sm font-semibold text-ta" onClick={() => setView(c)}>Voir</button></div></div>))}
      {view && <CertificateView c={view} holder={fullName(p)} onClose={() => setView(null)} />}
    </Page>)
}
