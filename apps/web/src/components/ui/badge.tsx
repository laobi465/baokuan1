type Variant = 'default' | 'success' | 'danger' | 'warning' | 'outline'

const variants: Record<Variant, string> = {
  default: 'bg-muted text-foreground',
  success: 'bg-accent-soft text-accent-strong',
  danger: 'bg-red-50 text-destructive',
  warning: 'bg-amber-50 text-warning',
  outline: 'border border-border text-muted-foreground',
}

export function Badge({
  variant = 'default',
  className = '',
  ...p
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: Variant }) {
  return (
    <span
      className={`inline-flex items-center rounded-[4px] px-1.5 py-0.5 font-mono text-[11px] font-medium ${variants[variant]} ${className}`}
      {...p}
    />
  )
}
