import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { configured } from './lib/supabase'
import Onboarding from './pages/Onboarding'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import Dashboard from './pages/Dashboard'
import VerifyCertificate from './pages/VerifyCertificate'

const seen = () => localStorage.getItem('ta_onboarded') === '1'

export default function App() {
  const { session, loading } = useAuth()
  if (!configured) return <div className="p-6"><div className="card"><b>Configuration manquante.</b><p className="mt-2 text-sm">Renseignez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY (voir README).</p></div></div>
  if (loading) return <div className="grid min-h-screen place-items-center text-ta-dark">Chargement…</div>
  return (
    <Routes>
      <Route path="/" element={session ? <Navigate to="/app" /> : seen() ? <Navigate to="/connexion" /> : <Navigate to="/bienvenue" />} />
      <Route path="/bienvenue" element={<Onboarding />} />
      <Route path="/connexion" element={session ? <Navigate to="/app" /> : <Login />} />
      <Route path="/inscription" element={session ? <Navigate to="/app" /> : <Register />} />
      <Route path="/mot-de-passe-oublie" element={<ForgotPassword />} />
      <Route path="/verifier" element={<VerifyCertificate />} />
      <Route path="/verifier/:code" element={<VerifyCertificate />} />
      <Route path="/app" element={session ? <Dashboard /> : <Navigate to="/connexion" />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}
