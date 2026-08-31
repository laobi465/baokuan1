import { forwardRef } from 'react'

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className = '', type = 'text', ...p }, ref) => (
    <input
      ref={ref}
      type={type}
      className={`h-9 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
      {...p}
    />
  ),
)
Input.displayName = 'Input'
