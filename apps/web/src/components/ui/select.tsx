import { forwardRef } from 'react'

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className = '', ...p }, ref) => (
    <select
      ref={ref}
      className={`h-9 rounded-[6px] border border-border bg-white px-2 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
      {...p}
    />
  ),
)
Select.displayName = 'Select'
