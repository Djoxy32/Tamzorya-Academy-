import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { configured } from './lib/supabase'
import Onboarding from './pages/Onboarding'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import VerifyCertificate from './pages/VerifyCertificate'
import Shell from './pages/Shell'
import Home from './pages/Home'
const Messages = lazy(() => import('./pages/Messages'))
import Agenda from './pages/Agenda'
import More from './pages/More'
const Assessments = lazy(() => import('./pages/Assessments'))
import Payments from './pages/Payments'
import Portfolio, { PublicPortfolio } from './pages/Portfolio'
const MyProjects = lazy(() => import('./pages/MyProjects'))
const Certificates = lazy(() => import('./pages/Certificates'))
import Notifications from './pages/Notifications'
const Trainer = lazy(() => import('./pages/Trainer'))
const Admin = lazy(() => import('./pages/Admin'))
import Parcours from './pages/Parcours'
import Travail from './pages/Travail'
import Ateliers from './pages/Ateliers'
import Offers from './pages/Offers'
const Poste = lazy(() => import('./pages/Poste'))
import ErrorBoundary from './pages/ErrorBoundary'

const seen = () => localStorage.getItem('ta_onboarded') === '1'

export default function App() {
  const { session, loading } = useAuth()
  if (!configured) return <div className="p-6"><div className="card"><b>Configuration manquante.</b><p className="mt-2 text-sm">Renseignez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.</p></div></div>
  if (loading) return <div className="grid min-h-screen place-items-center text-ta-dark">Chargement…</div>
  return (
    <ErrorBoundary>
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-ta-dark">Chargement…</div>}>
    <Routes>
      <Route path="/" element={session ? <Navigate to="/app" /> : seen() ? <Navigate to="/connexion" /> : <Navigate to="/bienvenue" />} />
      <Route path="/bienvenue" element={<Onboarding />} />
      <Route path="/connexion" element={session ? <Navigate to="/app" /> : <Login />} />
      <Route path="/inscription" element={session ? <Navigate to="/app" /> : <Register />} />
      <Route path="/mot-de-passe-oublie" element={<ForgotPassword />} />
      <Route path="/verifier" element={<VerifyCertificate />} />
      <Route path="/verifier/:code" element={<VerifyCertificate />} />
      <Route path="/portfolio/:id" element={<PublicPortfolio />} />
      <Route path="/app" element={session ? <Shell /> : <Navigate to="/connexion" />}>
        <Route index element={<Home />} />
        <Route path="cours" element={<Navigate to="/app/parcours" />} />
        <Route path="groupe" element={<Navigate to="/app/messages" />} />
        <Route path="messages" element={<Messages />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="plus" element={<More />} />
        <Route path="evaluations" element={<Assessments />} />
        <Route path="paiements" element={<Payments />} />
        <Route path="portfolio" element={<Portfolio />} />
        <Route path="projets" element={<MyProjects />} />
        <Route path="certificats" element={<Certificates />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="encadreur" element={<Trainer />} />
        <Route path="admin" element={<Admin />} />
        <Route path="parcours" element={<Parcours />} />
        <Route path="parcours/:level" element={<Parcours />} />
        <Route path="travail/:id" element={<Travail />} />
        <Route path="ateliers" element={<Ateliers />} />
        <Route path="offres" element={<Offers />} />
        <Route path="poste" element={<Poste />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
    </Suspense>
    </ErrorBoundary>
  )
}
