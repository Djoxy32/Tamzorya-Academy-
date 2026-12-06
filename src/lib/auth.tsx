import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export type Role = 'admin' | 'trainer' | 'learner'
type Ctx = { session: Session | null; roles: Role[]; loading: boolean; signOut: () => Promise<void> }
const AuthCtx = createContext<Ctx>({ session: null, roles: [], loading: true, signOut: async () => {} })
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  // Les rôles viennent de la base (RLS), jamais du navigateur. Affichage seulement : les droits réels sont dans les politiques RLS.
  useEffect(() => {
    if (!session) { setRoles([]); return }
    supabase.from('user_roles').select('role').eq('user_id', session.user.id)
      .then(({ data }) => { setRoles((data ?? []).map(r => r.role as Role)); setLoading(false) })
  }, [session])

  return <AuthCtx.Provider value={{ session, roles, loading, signOut: async () => { await supabase.auth.signOut() } }}>{children}</AuthCtx.Provider>
}
