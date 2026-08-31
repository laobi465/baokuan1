import { forwardRef } from 'react'

type BtnVariant = 'default' | 'outline' | 'ghost' | 'link' | 'danger' | 'success'
type BtnSize = 'sm' | 'default' | 'lg'

const btnVariants: Record<BtnVariant, string> = {
  default: 'bg-foreground text-background hover:bg-zinc-700',
  outline: 'border border-border bg-white text-foreground hover:bg-muted',
  ghost: 'text-foreground hover:bg-muted',
  link: 'text-foreground underline underline-offset-4 hover:text-accent-strong',
  danger: 'bg-destructive text-white hover:bg-red-700',
  success: 'bg-accent text-white hover:bg-accent-strong',
}
const btnSizes: Record<BtnSize, string> = {
  sm: 'h-8 px-2.5 text-[13px]',
  default: 'h-9 px-4',
  lg: 'h-10 px-6',
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant
  size?: BtnSize
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'default', size = 'default', ...p }, ref) => (
    <button
      ref={ref}
      className={`inline-flex items-center gap-1.5 rounded-[6px] text-sm font-medium transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${btnVariants[variant]} ${btnSizes[size]} ${className}`}
      {...p}
    />
  ),
)
Button.displayName = 'Button'

type BadgeVariant = 'default' | 'success' | 'danger' | 'warning' | 'outline'
const badgeVariants: Record<BadgeVariant, string> = {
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
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={`inline-flex items-center rounded-[4px] px-1.5 py-0.5 font-mono text-[11px] font-medium ${badgeVariants[variant]} ${className}`}
      {...p}
    />
  )
}

export function Card({ className = '', ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-[6px] border border-border bg-white ${className}`} {...p} />
}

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

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className = '', ...p }, ref) => (
    <textarea
      ref={ref}
      className={`w-full rounded-[6px] border border-border bg-white px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
      {...p}
    />
  ),
)
Textarea.displayName = 'Textarea'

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

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-[6px] bg-muted ${className}`} />
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
      aria-label="loading"
    />
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-zinc-300'}`}
    >
      <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${checked ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
    </button>
  )
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-border">
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function ConfirmDialog({
  open,
  onClose,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
}: {
  open: boolean
  onClose: () => void
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
}) {
  return (
    <dialog
      open={open}
      onClose={onClose}
      className="m-auto w-[min(92vw,400px)] rounded-[6px] border border-border bg-white p-5 shadow-lg backdrop:bg-foreground/20"
    >
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={danger ? 'danger' : 'default'}
          size="sm"
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
