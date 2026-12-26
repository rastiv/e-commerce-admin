import { fromBase64, toBase64 } from '../lib/encoding'

// Passwords are hashed with PBKDF2-SHA256 from Web Crypto, which the Workers
// runtime provides without a dependency. Deployed Workers allow at most
// 100,000 iterations (the local runtime does not enforce this), below the
// 600,000 that OWASP recommends for PBKDF2-SHA256.
// Memory-hard hashes such as Argon2id would need WebAssembly and more CPU
// time than the free plan's 10 ms. See "Risk: password hashing" in
// CLAUDE.md.
//
// A stored hash names its algorithm and iteration count, such as
// `pbkdf2_sha256$100000$<salt>$<hash>` in base64. verifyPassword() reports
// when a hash uses other settings, so a stronger hash can replace it at the
// user's next login.
const ALGORITHM = 'pbkdf2_sha256'
export const PBKDF2_ITERATIONS = 100_000
const MAX_ITERATIONS = 100_000
const SALT_BYTES = 16
const HASH_BYTES = 32

const encoder = new TextEncoder()

const derive = async (
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
) => {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    HASH_BYTES * 8,
  )
  return new Uint8Array(bits)
}

export const hashPassword = async (password: string) => {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derive(password, salt, PBKDF2_ITERATIONS)
  return [ALGORITHM, PBKDF2_ITERATIONS, toBase64(salt), toBase64(hash)].join(
    '$',
  )
}

const parse = (stored: string) => {
  const parts = stored.split('$')
  if (parts.length !== 4) return null
  const [algorithm, iterationsText, saltText, hashText] = parts
  if (algorithm !== ALGORITHM) return null

  const iterations = Number(iterationsText)
  if (
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_ITERATIONS
  ) {
    return null
  }

  try {
    const salt = fromBase64(saltText)
    const hash = fromBase64(hashText)
    return salt.length > 0 && hash.length > 0
      ? { iterations, salt, hash }
      : null
  } catch {
    return null
  }
}

export type PasswordCheck = {
  valid: boolean
  // The password is right, but the hash uses older settings
  needsRehash: boolean
}

export const verifyPassword = async (
  password: string,
  stored: string,
): Promise<PasswordCheck> => {
  const parsed = parse(stored)
  if (!parsed) return { valid: false, needsRehash: false }

  const actual = await derive(password, parsed.salt, parsed.iterations)
  // Compares in constant time, so the time taken tells nothing about how
  // much of the hash matched
  const valid =
    actual.length === parsed.hash.length &&
    crypto.subtle.timingSafeEqual(actual, parsed.hash)

  return {
    valid,
    needsRehash: valid && parsed.iterations !== PBKDF2_ITERATIONS,
  }
}

// A hash of a random password that nobody knows. Login checks it when no
// account has the email, so an unknown email takes as long as a wrong
// password, and the response time does not tell which emails exist.
export const UNKNOWN_USER_HASH =
  'pbkdf2_sha256$100000$TUKocS5Zr+FR/fCEFIfJlA==$TVzxKvv0MHas7LMaesY7C/arF6L9EZ5TjoBY0oXWIDk='
