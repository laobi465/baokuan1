import { forwardRef } from 'react'

type Variant = 'default' | 'outline' | 'ghost' | 'link'
type Size = 'sm' | 'default' | 'lg'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

const variants: Record<Variant, string> = {
  default: 'bg-foreground text-background hover:bg-zinc-700',
  outline: 'border border-border bg-white text-foreground hover:bg-muted',
  ghost: 'text-foreground hover:bg-muted',
  link: 'text-foreground underline underline-offset-4 hover:text-accent-strong',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-2.5',
  default: 'h-9 px-4',
  lg: 'h-10 px-6',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'default', size = 'default', ...p }, ref) => (
    <button
      ref={ref}
      className={`inline-flex items-center gap-1.5 rounded-[6px] text-sm font-medium transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${variants[variant]} ${sizes[size]} ${className}`}
      {...p}
    />
  ),
)
Button.displayName = 'Button'
