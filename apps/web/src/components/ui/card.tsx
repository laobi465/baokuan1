export function Card({ className = '', ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-[6px] border border-border bg-white ${className}`} {...p} />
}
