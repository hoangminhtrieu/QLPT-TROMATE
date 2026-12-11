import { describe, expect, it } from 'vitest'
import { parseTrustProxy } from './trustProxy.js'

describe('parseTrustProxy', () => {
  it('defaults to false so X-Forwarded-For cannot be spoofed', () => {
    expect(parseTrustProxy(undefined)).toBe(false)
    expect(parseTrustProxy('')).toBe(false)
    expect(parseTrustProxy('false')).toBe(false)
  })
  it('rejects blanket "true"', () => {
    expect(parseTrustProxy('true')).toBe(false)
  })
  it('accepts hop count and named/CIDR lists', () => {
    expect(parseTrustProxy('1')).toBe(1)
    expect(parseTrustProxy('loopback')).toBe('loopback')
    expect(parseTrustProxy('10.0.0.0/8, 127.0.0.1')).toBe('10.0.0.0/8, 127.0.0.1')
  })
})