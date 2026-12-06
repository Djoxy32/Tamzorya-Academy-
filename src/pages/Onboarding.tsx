import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpenCheck, Hammer, Layers, Briefcase, Rocket, Sparkles } from 'lucide-react'
import Logo from '../components/Logo'

const slides = [
  { icon: Sparkles, title: 'Bienvenue chez TAMZORYA ACADEMY', text: 'Une communauté d’apprentissage pratique du développement et du digital. Apprendre • Pratiquer • Réussir.', img: '/images/salle-pratique.webp' },
  { icon: Hammer, title: 'Apprendre par la pratique', text: 'Chaque niveau associe notions essentielles, exercices guidés et projet concret.', img: '/images/travail-binome.webp' },
  { icon: Rocket, title: 'Réaliser des projets concrets', text: 'Vous construisez des sites, applications et solutions utiles, seul ou en équipe.', img: '/images/revue-code.webp' },
  { icon: Layers, title: 'Progresser à travers 10 niveaux', text: 'De l’initiation HTML/CSS jusqu’au projet professionnel. La validation repose sur vos compétences démontrées.', img: '/images/atelier-formateur.webp' },
  { icon: BookOpenCheck, title: 'Construire votre portfolio', text: 'Vos réalisations deviennent des preuves de compétences que vous pouvez présenter.', img: '/images/poste-code.webp' },
  { icon: Briefcase, title: 'Découvrir des opportunités', text: 'Des projets partenaires peuvent être proposés selon vos compétences et votre disponibilité. Aucune mission n’est garantie.', img: '/images/salle-pratique.webp' },
]

export default function Onboarding() {
  const [i, setI] = useState(0)
  const nav = useNavigate()
  const done = (to: string) => { localStorage.setItem('ta_onboarded', '1'); nav(to) }
  const s = slides[i]; const last = i === slides.length - 1; const Icon = s.icon
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white">
      <div className="flex items-center justify-between p-4"><Logo className="h-12" />{!last && <button className="text-sm text-slate-500" onClick={() => done('/connexion')}>Passer</button>}</div>
      <img src={s.img} alt="" className="mx-4 h-56 rounded-2xl object-cover" loading="lazy" />
      <div className="flex-1 p-6">
        <div className="mb-3 inline-grid h-12 w-12 place-items-center rounded-2xl bg-ta/10 text-ta"><Icon /></div>
        <h1 className="text-2xl font-bold text-ta-dark">{s.title}</h1>
        <p className="mt-2 text-slate-600">{s.text}</p>
      </div>
      <div className="space-y-3 p-6">
        <div className="flex justify-center gap-1.5">{slides.map((_, k) => <span key={k} className={`h-2 rounded-full transition-all ${k === i ? 'w-6 bg-ta' : 'w-2 bg-slate-300'}`} />)}</div>
        {last ? (<>
          <button className="btn-primary w-full" onClick={() => done('/inscription')}>Créer mon compte</button>
          <button className="btn-ghost w-full" onClick={() => done('/connexion')}>J’ai déjà un compte</button>
        </>) : <button className="btn-primary w-full" onClick={() => setI(i + 1)}>Suivant</button>}
      </div>
    </div>)
}
