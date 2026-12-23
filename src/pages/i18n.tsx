import { createContext, useContext, useState, ReactNode } from 'react'
import { supabase } from '../lib/supabase'

const D: Record<string, Record<string, string>> = {
  fr: {
    nav_home: 'Accueil', nav_workshops: 'Ateliers', nav_messages: 'Messages', nav_agenda: 'Agenda', nav_more: 'Plus', nav_profile: 'Profil', nav_board: 'Tableau', nav_manage: 'Gestion', nav_post: 'Mon poste',
    hello: 'Bonjour', level: 'Niveau', my_path: 'Mon parcours', works_done: 'travaux terminés', next_work: 'Prochain travail',
    cta_new: 'COMMENCER MON PARCOURS', cta_resume: 'REPRENDRE MON PARCOURS', cta_continue: 'CONTINUER MA PROGRESSION', cta_ready: 'VOIR MON NIVEAU', cta_waiting: 'VOIR MON TRAVAIL', cta_empty: 'VOIR MON PARCOURS',
    path_empty: 'Les travaux de votre niveau sont en préparation.', level_ready: 'Tous vos travaux sont validés : le niveau est en attente de validation par l’équipe.',
    quick_works: 'Mes travaux', quick_workshops: 'Mes ateliers', quick_portfolio: 'Mon portfolio', quick_messages: 'Mes messages',
    activity: 'Mon activité', next_session: 'Prochaine séance', pending_subs: 'Soumissions en attente', last_result: 'Dernier résultat', last_activity: 'Dernière activité',
    levels_card: 'DÉCOUVRIR MES 10 NIVEAUX', levels_btn: 'VOIR MON PARCOURS', sub_inactive: 'Abonnement inactif', renew: 'Renouveler',
    levels_title: 'Mes 10 niveaux', works_count: 'travaux', st_available: 'Disponible', st_progress: 'En cours', st_pending: 'En attente de correction', st_done: 'Terminé', st_locked: 'Verrouillé',
    lv_done: 'Validé', lv_current: 'Niveau actuel', lv_locked: 'Verrouillé', lv_ready: 'Prêt pour validation', work: 'Travail', final_project: 'Projet final',
    objective: 'Objectif', video_intro: 'Vidéo de présentation', video_demo: 'Vidéo de démonstration', materials: 'Logiciels et matériels nécessaires', instructions: 'Instructions pratiques',
    mission: 'Mission à réaliser', proof: 'Preuve demandée', start_work: 'Commencer ce travail', submit_proof: 'Soumettre ma réalisation', submit: 'Soumettre', resubmit: 'Soumettre une nouvelle version',
    status: 'Statut', validated_msg: 'Travail validé', rejected_msg: 'À refaire', pending_msg: 'En attente de correction par l’équipe', next_unlocked: 'Travail suivant débloqué !', go_next: 'Aller au travail suivant',
    add_portfolio: 'Ajouter à mon portfolio', locked_pay: 'Contenu verrouillé : votre abonnement est inactif.', locked_seq: 'Ce travail se débloque après la validation du travail précédent.', pay_now: 'Voir les formules',
    history: 'Historique des soumissions', version: 'Version', back: 'Retour',
    more_profile: 'Mon profil', more_path: 'Mon parcours', more_portfolio: 'Mon portfolio', more_certs: 'Mes certificats', more_sub: 'Mon abonnement', more_settings: 'Paramètres', more_lang: 'Langue', more_logout: 'Se déconnecter',
    workshops_title: 'Ateliers', upcoming: 'À venir', mine: 'Mes inscriptions', register: 'S’inscrire', leave: 'Se désinscrire', team: 'Équipe', full: 'Complet',
    nav_offers: 'Offres', nav_menu: 'Menu', track_software: 'Web Binaire', track_hardware: 'Forge', track_software_d: 'Tout ce qui sera logiciel : web, programmation, applications, données, sécurité.', track_hardware_d: 'Tout ce qui sera créé et matérialisé : électronique, objets, robotique — avec le logiciel qui les pilote.', my_option: 'Mon option', choose_option: 'Choisissez votre option de parcours', offers_title: 'Offres', apply: 'Postuler', applied: 'Candidature envoyée', not_eligible: 'Conditions non remplies', plans: 'Formules d’abonnement', weekly: 'Hebdomadaire', monthly: 'Mensuelle', days: 'jours', pay_declare: 'Déclarer mon paiement', receipt: 'Reçu',
  },
  en: {
    nav_home: 'Home', nav_workshops: 'Workshops', nav_messages: 'Messages', nav_agenda: 'Agenda', nav_more: 'More', nav_profile: 'Profile', nav_board: 'Dashboard', nav_manage: 'Manage', nav_post: 'My role',
    hello: 'Hello', level: 'Level', my_path: 'My path', works_done: 'works completed', next_work: 'Next work',
    cta_new: 'START MY JOURNEY', cta_resume: 'RESUME MY JOURNEY', cta_continue: 'CONTINUE MY PROGRESS', cta_ready: 'VIEW MY LEVEL', cta_waiting: 'VIEW MY WORK', cta_empty: 'VIEW MY PATH',
    path_empty: 'The works for your level are being prepared.', level_ready: 'All your works are validated: the level is awaiting validation by the team.',
    quick_works: 'My works', quick_workshops: 'My workshops', quick_portfolio: 'My portfolio', quick_messages: 'My messages',
    activity: 'My activity', next_session: 'Next session', pending_subs: 'Pending submissions', last_result: 'Latest result', last_activity: 'Last activity',
    levels_card: 'DISCOVER MY 10 LEVELS', levels_btn: 'VIEW MY PATH', sub_inactive: 'Subscription inactive', renew: 'Renew',
    levels_title: 'My 10 levels', works_count: 'works', st_available: 'Available', st_progress: 'In progress', st_pending: 'Awaiting review', st_done: 'Completed', st_locked: 'Locked',
    lv_done: 'Validated', lv_current: 'Current level', lv_locked: 'Locked', lv_ready: 'Ready for validation', work: 'Work', final_project: 'Final project',
    objective: 'Objective', video_intro: 'Introduction video', video_demo: 'Demonstration video', materials: 'Required software and hardware', instructions: 'Practical instructions',
    mission: 'Mission', proof: 'Required proof', start_work: 'Start this work', submit_proof: 'Submit my work', submit: 'Submit', resubmit: 'Submit a new version',
    status: 'Status', validated_msg: 'Work validated', rejected_msg: 'To redo', pending_msg: 'Awaiting review by the team', next_unlocked: 'Next work unlocked!', go_next: 'Go to the next work',
    add_portfolio: 'Add to my portfolio', locked_pay: 'Content locked: your subscription is inactive.', locked_seq: 'This work unlocks after the previous one is validated.', pay_now: 'See the plans',
    history: 'Submission history', version: 'Version', back: 'Back',
    more_profile: 'My profile', more_path: 'My path', more_portfolio: 'My portfolio', more_certs: 'My certificates', more_sub: 'My subscription', more_settings: 'Settings', more_lang: 'Language', more_logout: 'Log out',
    workshops_title: 'Workshops', upcoming: 'Upcoming', mine: 'My registrations', register: 'Register', leave: 'Leave', team: 'Team', full: 'Full',
    nav_offers: 'Offers', nav_menu: 'Menu', track_software: 'Binary Web', track_hardware: 'Forge', track_software_d: 'Everything software: web, programming, applications, data, security.', track_hardware_d: 'Everything built and made physical: electronics, objects, robotics — with the software that drives them.', my_option: 'My option', choose_option: 'Choose your path option', offers_title: 'Offers', apply: 'Apply', applied: 'Application sent', not_eligible: 'Requirements not met', plans: 'Subscription plans', weekly: 'Weekly', monthly: 'Monthly', days: 'days', pay_declare: 'Declare my payment', receipt: 'Receipt',
  },
}
type Ctx = { lang: 'fr' | 'en'; t: (k: string) => string; setLang: (l: 'fr' | 'en') => void; loc: (o: any, f: string) => string }
const C = createContext<Ctx>({ lang: 'fr', t: k => k, setLang: () => {}, loc: (o, f) => o?.[f] ?? '' })
export const useT = () => useContext(C)

export function LangProvider({ initial, uid, children }: { initial?: string; uid: string; children: ReactNode }) {
  const [lang, set] = useState<'fr' | 'en'>((initial === 'en' ? 'en' : 'fr'))
  const setLang = (l: 'fr' | 'en') => { set(l); supabase.from('profiles').update({ lang: l }).eq('id', uid).then(() => {}) }
  const t = (k: string) => D[lang][k] ?? D.fr[k] ?? k
  const loc = (o: any, f: string) => (lang === 'en' && o?.[f + '_en'] ? o[f + '_en'] : o?.[f] ?? '')
  return <C.Provider value={{ lang, t, setLang, loc }}>{children}</C.Provider>
}
