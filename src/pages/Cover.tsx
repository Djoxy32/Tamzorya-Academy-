import { useEffect, useState } from 'react'
import { Wrench } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function Cover({ path, className = 'h-32' }: { path?: string | null; className?: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => { if (path) supabase.storage.from('course-files').createSignedUrl(path, 3600).then(({ data }) => setUrl(data?.signedUrl ?? '')) }, [path])
  return url ? <img src={url} alt="" loading="lazy" className={`w-full object-cover ${className}`} />
    : <div className={`grid w-full place-items-center bg-gradient-to-br from-ta-dark to-ta text-white ${className}`}><Wrench size={30} /></div>
}
