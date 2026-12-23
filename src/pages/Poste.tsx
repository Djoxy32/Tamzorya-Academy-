import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdminOffers from './AdminOffers'
import AdminPostes from './AdminPostes'
import AdminWorkshops from './AdminWorkshops'
import AdminWorks from './AdminWorks'
import Grader from './Grader'
import AdminFinance from './AdminFinance'
import AdminMembers from './AdminMembers'
import AdminProjects from './AdminProjects'
import { Empty, Page, useMe } from './ui'

// Espace de travail 100 % dédié au poste : seuls les modules autorisés par les permissions du poste apparaissent.
export default function Poste() {
  const { can, posts, isAdmin } = useMe()
  const mods = [
    { k: 'finance', l: 'Finance', ok: can('finance'), C: AdminFinance },
    { k: 'membres', l: 'Membres', ok: can('members_view') || can('members_manage'), C: AdminMembers },
    { k: 'corrections', l: 'Corrections', ok: can('works_review') || isAdmin, C: Grader },
    { k: 'travaux', l: 'Travaux', ok: can('content'), C: AdminWorks },
    { k: 'ateliers', l: 'Ateliers', ok: can('workshops'), C: AdminWorkshops },
    { k: 'offres', l: 'Offres', ok: can('offers'), C: AdminOffers },
    { k: 'projets', l: 'Projets', ok: can('projects'), C: AdminProjects },
    { k: 'personnel', l: 'Personnel', ok: can('staff_manage'), C: () => <AdminPostes limited /> },
  ].filter(m => m.ok)
  const [sp] = useSearchParams()
  const [tab, setTab] = useState(sp.get('tab') || mods[0]?.k)
  const cur = mods.find(m => m.k === tab) ?? mods[0]
  return (
    <Page title={isAdmin ? 'Espaces de travail' : posts[0] || 'Mon poste'}>
      {!cur ? <Empty text="Aucun module n’est rattaché à votre poste. Pour l’agenda et les annonces, utilisez l’onglet Agenda et Messages. Contactez le fondateur pour ajuster vos permissions." /> : <>
        {mods.length > 1 && <div className="-mx-4 flex gap-2 overflow-x-auto px-4">{mods.map(m => <button key={m.k} onClick={() => setTab(m.k)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${cur.k === m.k ? 'bg-ta text-white' : 'bg-white'}`}>{m.l}</button>)}</div>}
        <cur.C />
      </>}
    </Page>)
}
