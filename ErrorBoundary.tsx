import { Component, ReactNode } from 'react'

export default class ErrorBoundary extends Component<{ children: ReactNode }, { err: any }> {
  state = { err: null as any }
  static getDerivedStateFromError(err: any) { return { err } }
  async reset() {
    try { (await navigator.serviceWorker?.getRegistrations())?.forEach(r => r.unregister()); (await caches.keys()).forEach(k => caches.delete(k)) } catch {}
    location.href = '/'
  }
  render() {
    if (!this.state.err) return this.props.children
    const e = this.state.err
    return (
      <div className="mx-auto max-w-md space-y-3 p-6">
        <div className="card space-y-2">
          <h1 className="text-lg font-bold text-red-700">Une erreur est survenue</h1>
          <p className="break-words text-sm">{String(e?.message ?? e)}</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap text-xs text-slate-500">{String(e?.stack ?? '').split('\n').slice(0, 6).join('\n')}</pre>
          <button className="btn-primary w-full" onClick={() => this.reset()}>Vider le cache et recharger</button>
        </div>
        <p className="text-center text-xs text-slate-500">Envoyez une capture de cet écran au développeur.</p>
      </div>)
  }
}
