import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-4 py-24">
      <p className="font-mono text-6xl font-semibold text-muted-foreground/60">404</p>
      <Link href="/">
        <Button variant="outline">Back to home</Button>
      </Link>
    </div>
  )
}
