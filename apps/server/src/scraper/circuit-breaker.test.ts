import { describe, expect, it } from 'vitest'
import { CircuitBreaker } from './circuit-breaker'

describe('CircuitBreaker', () => {
  it('opens after threshold failures', () => {
    const b = new CircuitBreaker(3, 1000)
    b.recordFailure()
    b.recordFailure()
    b.recordFailure()
    expect(b.currentState).toBe('open')
    expect(b.canAttempt()).toBe(false)
  })

  it('half-opens after cooldown', () => {
    const b = new CircuitBreaker(1, 100)
    b.recordFailure(0)
    expect(b.canAttempt(2000)).toBe(true)
    expect(b.currentState).toBe('half-open')
  })

  it('success closes and resets', () => {
    const b = new CircuitBreaker(2, 100)
    b.recordFailure()
    b.recordFailure()
    b.recordSuccess()
    expect(b.currentState).toBe('closed')
    expect(b.failureCount).toBe(0)
  })
})
