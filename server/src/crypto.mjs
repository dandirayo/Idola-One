import crypto from 'node:crypto'

/** Hash password memakai Node built-in scrypt (memory-hard, salt acak 16-byte, 0 native C++ build). */
export function hashPassword(plain) {
  if (typeof plain !== 'string' || plain.length < 4) {
    throw new Error('Password minimal 4 karakter.')
  }
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(plain, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')
  return `scrypt$${salt}$${derived}`
}

/** Verifikasi password constant-time agar tahan timing attack. */
export function verifyPassword(plain, storedHash) {
  if (typeof plain !== 'string' || typeof storedHash !== 'string') return false
  const parts = storedHash.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, expectedHex] = parts
  const derived = crypto.scryptSync(plain, salt, 64, { N: 16384, r: 8, p: 1 })
  const expected = Buffer.from(expectedHex, 'hex')
  if (derived.length !== expected.length) return false
  return crypto.timingSafeEqual(derived, expected)
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url')
}

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex')
}
