export default function Logo({ className = 'h-24' }: { className?: string }) {
  return <img src="/images/logo.png" alt="TAMZORYA ACADEMY" className={`${className} w-auto object-contain`} />
}
