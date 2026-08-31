'use client'

import { useId } from 'react'

export interface SegmentedOption {
  value: string
  label: string
}

export function Segmented({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  options: SegmentedOption[]
  value: string
  onChange: (v: string) => void
  ariaLabel?: string
  className?: string
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={`inline-flex rounded-[6px] border border-border bg-white p-0.5 ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-[4px] px-3 py-1 text-sm font-medium transition-colors ${value === o.value ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'}`}
        >
          <label htmlFor={id} className="sr-only">
            {o.label}
          </label>
          {o.label}
        </button>
      ))}
    </div>
  )
}
