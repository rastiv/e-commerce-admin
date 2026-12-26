import { describe, expect, it } from 'vitest'
import {
  PBKDF2_ITERATIONS,
  UNKNOWN_USER_HASH,
  hashPassword,
  verifyPassword,
} from '../src/auth/password'
import { hashWithIterations } from './helpers'

const storedFormat =
  /^pbkdf2_sha256\$100000\$[A-Za-z0-9+/]{22}==\$[A-Za-z0-9+/]{43}=$/

describe('hashPassword', () => {
  it('stores the algorithm, the iterations, a salt and the hash', async () => {
    expect(PBKDF2_ITERATIONS).toBe(100_000)
    expect(await hashPassword('secret')).toMatch(storedFormat)
  })

  it('uses a new salt each time', async () => {
    expect(await hashPassword('secret')).not.toBe(await hashPassword('secret'))
  })
})

describe('verifyPassword', () => {
  it('accepts the right password', async () => {
    const stored = await hashPassword('secret')
    expect(await verifyPassword('secret', stored)).toEqual({
      valid: true,
      needsRehash: false,
    })
  })

  it('rejects a wrong password, including one that differs only in case', async () => {
    const stored = await hashPassword('secret')
    for (const attempt of ['Secret', 'secret ', '', 'secrets']) {
      expect((await verifyPassword(attempt, stored)).valid).toBe(false)
    }
  })

  it.each([
    '',
    'secret',
    'bcrypt$10$abc$def',
    'pbkdf2_sha256$abc$AAAA$AAAA',
    'pbkdf2_sha256$0$AAAA$AAAA',
    // Above the most that deployed Workers allow
    'pbkdf2_sha256$100001$AAAA$AAAA',
    'pbkdf2_sha256$100000$not-base64!$AAAA',
    'pbkdf2_sha256$100000$$AAAA',
    'pbkdf2_sha256$100000$AAAA$AAAA$AAAA',
  ])('rejects a stored value it cannot read: %j', async (stored) => {
    expect(await verifyPassword('secret', stored)).toEqual({
      valid: false,
      needsRehash: false,
    })
  })

  it('asks for a new hash when the stored one uses other settings', async () => {
    const stored = await hashWithIterations('secret', 1000)
    expect(await verifyPassword('secret', stored)).toEqual({
      valid: true,
      needsRehash: true,
    })
    expect(await verifyPassword('wrong', stored)).toEqual({
      valid: false,
      needsRehash: false,
    })
  })

  // Made with node:crypto, as scripts/seed.ts makes the demo users' hashes
  it('accepts a hash made in Node by the seed script', async () => {
    const madeInNode =
      'pbkdf2_sha256$100000$qa11wTBEBoTYvy1vXM1Mqg==$fYnGKDvBkyKE+vKvNnKfEwa/+0w7DpzleWOm6agNfAM='
    expect(await verifyPassword('Seed@Check-1', madeInNode)).toEqual({
      valid: true,
      needsRehash: false,
    })
    expect((await verifyPassword('Seed@Check-2', madeInNode)).valid).toBe(false)
  })

  it('has a well-formed hash for unknown users, so the check does the full work', async () => {
    expect(UNKNOWN_USER_HASH).toMatch(storedFormat)
    expect((await verifyPassword('secret', UNKNOWN_USER_HASH)).valid).toBe(
      false,
    )
  })
})
