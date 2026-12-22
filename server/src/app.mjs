import crypto from 'node:crypto'
import http from 'node:http'
import { generateSessionToken, sha256Hex, verifyPassword } from './crypto.mjs'

const SESSION_COOKIE = 'idola_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
const MAX_JSON_BYTES = 8 * 1024 * 1024

function parseCookies(header = '') {
  const out = {}
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx <= 0) continue
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim())
  }
  return out
}

async function readBodyBuffer(req, maxBytes = MAX_JSON_BYTES) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > maxBytes) {
      throw Object.assign(new Error('Payload melebihi batas ukuran.'), { statusCode: 413 })
    }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function readJson(req) {
  const buf = await readBodyBuffer(req)
  if (buf.length === 0) return {}
  try {
    return JSON.parse(buf.toString('utf8'))
  } catch {
    throw Object.assign(new Error('Format JSON tidak valid.'), { statusCode: 400 })
  }
}

function sendJson(res, statusCode, body, extraHeaders = {}) {
  const raw = JSON.stringify(body)
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  res.end(raw)
}

/**
 * Membuat instance HTTP API server Idola One.
 * Dapat dijalankan di produksi (PostgreSQL + Private FS) atau di uji integrasi lokal (Memory DB + Temp FS).
 */
export function createApiServer({ db, storage, env = 'development', secureCookie = env === 'production' || env === 'staging' }) {
  // Simple in-memory sliding-window login rate limiter (maks 20 percobaan / 10 menit per IP)
  const loginAttempts = new Map()

  function checkLoginRateLimit(ip) {
    const now = Date.now()
    const windowMs = 10 * 60 * 1000
    const recent = (loginAttempts.get(ip) ?? []).filter((t) => now - t < windowMs)
    if (recent.length >= 20) return false
    recent.push(now)
    loginAttempts.set(ip, recent)
    return true
  }

  async function resolveAuth(req) {
    const cookies = parseCookies(req.headers.cookie)
    const token = cookies[SESSION_COOKIE]
    if (!token) return null
    const tokenHash = sha256Hex(token)
    const session = await db.findSession(tokenHash)
    if (!session) return null
    const user = await db.findUserById(session.userId)
    if (!user || !user.active) return null
    return { tokenHash, user }
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost')
      const pathname = url.pathname
      const method = req.method ?? 'GET'

      // 1. Health Check Endpoints (tidak membocorkan secret/DB string)
      if (method === 'GET' && (pathname === '/health' || pathname === '/health/live')) {
        return sendJson(res, 200, { status: 'ok', service: 'idola-one-api', env })
      }
      if (method === 'GET' && pathname === '/health/ready') {
        const dbOk = await db.ping().catch(() => false)
        const storageOk = storage.isHealthy()
        const ready = dbOk && storageOk
        return sendJson(res, ready ? 200 : 503, {
          status: ready ? 'ready' : 'degraded',
          service: 'idola-one-api',
          checks: { database: dbOk ? 'ok' : 'error', storage: storageOk ? 'ok' : 'error' },
        })
      }

      // 2. Authentication
      if (method === 'POST' && pathname === '/api/auth/login') {
        const ip = req.socket.remoteAddress ?? 'unknown'
        if (!checkLoginRateLimit(ip)) {
          return sendJson(res, 429, { error: 'Terlalu banyak percobaan login. Coba lagi nanti.' })
        }
        const body = await readJson(req)
        const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
        const password = typeof body.password === 'string' ? body.password : ''
        if (!username || !password) {
          return sendJson(res, 400, { error: 'Username dan password wajib diisi.' })
        }
        const user = await db.findUserByUsername(username)
        if (!user || !verifyPassword(password, user.passwordHash)) {
          // Pesan error generik: tidak membocorkan apakah username ada atau tidak
          return sendJson(res, 401, { error: 'Username atau password salah.' })
        }
        if (!user.active) {
          return sendJson(res, 403, { error: 'Akun pengguna sedang nonaktif.' })
        }
        const rawToken = generateSessionToken()
        const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString()
        await db.createSession(sha256Hex(rawToken), user.id, expiresAt)
        const businesses = await db.listUserBusinesses(user)
        const cookieFlags = [
          `${SESSION_COOKIE}=${encodeURIComponent(rawToken)}`,
          'HttpOnly',
          'SameSite=Lax',
          'Path=/',
          `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
          ...(secureCookie ? ['Secure'] : []),
        ].join('; ')
        return sendJson(
          res,
          200,
          {
            user: { id: user.id, username: user.username, name: user.name, role: user.role, employeeId: user.employeeId ?? undefined },
            businesses,
          },
          { 'Set-Cookie': cookieFlags },
        )
      }

      if (method === 'POST' && pathname === '/api/auth/logout') {
        const auth = await resolveAuth(req)
        if (auth) await db.deleteSession(auth.tokenHash)
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` },
        )
      }

      if (method === 'GET' && pathname === '/api/auth/me') {
        const auth = await resolveAuth(req)
        if (!auth) return sendJson(res, 401, { error: 'Sesi tidak valid atau sudah berakhir.' })
        const businesses = await db.listUserBusinesses(auth.user)
        return sendJson(res, 200, {
          user: { id: auth.user.id, username: auth.user.username, name: auth.user.name, role: auth.user.role, employeeId: auth.user.employeeId ?? undefined },
          businesses,
        })
      }

      // 3. Protected Business-Scoped Routes
      const bizMatch = pathname.match(/^\/api\/businesses\/([a-zA-Z0-9_-]+)(\/.*)$/)
      if (bizMatch) {
        const auth = await resolveAuth(req)
        if (!auth) return sendJson(res, 401, { error: 'Login diperlukan.' })

        const businessId = bizMatch[1]
        const subPath = bizMatch[2]
        const allowedBiz = await db.hasBusinessAccess(auth.user.id, businessId)
        if (!allowedBiz) {
          return sendJson(res, 403, { error: 'Tidak memiliki akses ke bisnis ini.' })
        }

        // 3a. State Snapshot Sync (GET / PUT dengan Idempotency-Key)
        if (subPath === '/state' && method === 'GET') {
          const snap = await db.getSnapshot(businessId)
          if (!snap) return sendJson(res, 404, { error: 'Belum ada data tersimpan untuk bisnis ini.' })
          return sendJson(res, 200, snap)
        }

        if (subPath === '/state' && method === 'PUT') {
          const body = await readJson(req)
          if (!body || typeof body.payload !== 'object' || body.payload === null) {
            return sendJson(res, 400, { error: 'Field payload (object) wajib diisi.' })
          }
          const storageVersion = Number.isInteger(body.storageVersion) ? body.storageVersion : 2
          const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].trim() : ''
          const payloadHash = sha256Hex(JSON.stringify(body.payload))

          if (idemKey) {
            const scopeKey = `${businessId}:${auth.user.id}:put_state:${idemKey}`
            const existing = await db.getIdempotency(scopeKey)
            if (existing) {
              if (existing.payloadHash !== payloadHash) {
                return sendJson(res, 409, { error: 'Idempotency-Key dipakai ulang dengan payload berbeda.' })
              }
              return sendJson(res, existing.statusCode, existing.responseJson)
            }
            const saved = await db.saveSnapshot(businessId, storageVersion, body.payload, auth.user.name)
            await db.appendAudit({
              businessId,
              actor: auth.user.name,
              action: 'Sinkronisasi state',
              entity: 'State',
              entityId: businessId,
              detail: `Versi ${storageVersion}`,
            })
            const resp = { ok: true, updatedAt: saved.updatedAt, storageVersion: saved.storageVersion }
            await db.saveIdempotency(scopeKey, payloadHash, 200, resp)
            return sendJson(res, 200, resp)
          }

          const saved = await db.saveSnapshot(businessId, storageVersion, body.payload, auth.user.name)
          await db.appendAudit({
            businessId,
            actor: auth.user.name,
            action: 'Sinkronisasi state',
            entity: 'State',
            entityId: businessId,
            detail: `Versi ${storageVersion}`,
          })
          return sendJson(res, 200, { ok: true, updatedAt: saved.updatedAt, storageVersion: saved.storageVersion })
        }

        // 3b. Private Attachments (POST upload base64 + GET authorized download)
        if (subPath === '/attachments' && method === 'POST') {
          const body = await readJson(req)
          const kind = typeof body.kind === 'string' ? body.kind : ''
          const mimeType = typeof body.mimeType === 'string' ? body.mimeType : ''
          const dataBase64 = typeof body.dataBase64 === 'string' ? body.dataBase64 : ''
          if (!kind || !mimeType || !dataBase64) {
            return sendJson(res, 400, { error: 'Field kind, mimeType, dan dataBase64 wajib diisi.' })
          }
          const buffer = Buffer.from(dataBase64, 'base64')
          const fileId = `att-${crypto.randomBytes(8).toString('hex')}`
          const saved = storage.save({ businessId, kind, fileId, mimeType, buffer })
          if (!saved.ok) {
            return sendJson(res, 400, { error: saved.error })
          }
          const meta = await db.saveAttachment({
            id: fileId,
            businessId,
            kind,
            storageKey: saved.storageKey,
            mimeType,
            sizeBytes: saved.sizeBytes,
            sha256: saved.sha256,
            createdBy: auth.user.id,
          })
          return sendJson(res, 201, {
            id: meta.id,
            kind: meta.kind,
            mimeType: meta.mimeType,
            sizeBytes: meta.sizeBytes,
            sha256: meta.sha256,
          })
        }

        const attMatch = subPath.match(/^\/attachments\/([a-zA-Z0-9_-]+)$/)
        if (attMatch && method === 'GET') {
          const fileId = attMatch[1]
          const meta = await db.findAttachment(fileId)
          if (!meta || meta.businessId !== businessId) {
            return sendJson(res, 404, { error: 'File tidak ditemukan.' })
          }
          const bytes = storage.read(meta.storageKey)
          if (!bytes) {
            return sendJson(res, 404, { error: 'File tidak tersedia di storage.' })
          }
          res.writeHead(200, {
            'Content-Type': meta.mimeType,
            'Content-Length': String(bytes.length),
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'private, max-age=300',
          })
          res.end(bytes)
          return
        }

        // 3c. Audit Logs (OWNER-ONLY — Employee ditolak 403)
        if (subPath === '/audit' && method === 'GET') {
          if (auth.user.role !== 'owner') {
            return sendJson(res, 403, { error: 'Akses audit hanya diizinkan untuk Owner.' })
          }
          const logs = await db.listAudits(businessId, 100)
          return sendJson(res, 200, { logs })
        }
      }

      return sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' })
    } catch (err) {
      const code = typeof err?.statusCode === 'number' ? err.statusCode : 500
      const msg = code < 500 && err instanceof Error ? err.message : 'Terjadi kendala pada server.'
      return sendJson(res, code, { error: msg })
    }
  })

  return server
}
