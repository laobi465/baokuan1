import { CIRCUIT_COOLDOWN_MIN, CIRCUIT_FAILURE_THRESHOLD } from '@trendpick/shared'

export type CircuitState = 'closed' | 'open' | 'half-open'

export class CircuitBreaker {
  private failures = 0
  private openedAt: number | null = null
  private state: CircuitState = 'closed'

  constructor(
    private readonly threshold: number = CIRCUIT_FAILURE_THRESHOLD,
    private readonly cooldownMs: number = CIRCUIT_COOLDOWN_MIN * 60 * 1000,
  ) {}

  get currentState(): CircuitState {
    return this.state
  }

  get failureCount(): number {
    return this.failures
  }

  canAttempt(now = Date.now()): boolean {
    if (this.state === 'closed') return true
    if (this.state === 'open') {
      if (now - (this.openedAt ?? 0) >= this.cooldownMs) {
        this.state = 'half-open'
        return true
      }
      return false
    }
    return true // half-open 放行试探
  }

  recordSuccess() {
    this.failures = 0
    this.state = 'closed'
    this.openedAt = null
  }

  recordFailure(now = Date.now()): CircuitState {
    this.failures++
    if (this.state === 'half-open' || this.failures >= this.threshold) {
      this.state = 'open'
      this.openedAt = now
    }
    return this.state
  }
}
