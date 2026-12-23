import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export const MAX_VIDEO = 20 * 1024 * 1024 // 20 Mo

export function VideoPlayer({ path }: { path: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => { supabase.storage.from('course-files').createSignedUrl(path, 3600).then(({ data }) => setUrl(data?.signedUrl ?? '')) }, [path])
  if (!url) return <div className="grid h-40 place-items-center rounded-xl bg-slate-100 text-sm text-slate-500">Chargement de la vidéo…</div>
  return <video controls playsInline preload="metadata" className="w-full rounded-xl bg-black" src={url} />
}

export async function uploadVideo(uid: string, file: File) {
  if (!file.type.startsWith('video/')) throw new Error('Choisissez un fichier vidéo (MP4 recommandé).')
  if (file.size > MAX_VIDEO) throw new Error('Vidéo trop lourde : 20 Mo maximum. Compressez-la (export MP4, résolution plus basse) puis réessayez.')
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${uid}/videos/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
  const { error } = await supabase.storage.from('course-files').upload(path, file, { contentType: file.type })
  if (error) throw error
  return path
}
