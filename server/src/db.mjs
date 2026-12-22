/**
 * Database adapter dengan 2 mode:
 * 1. PostgreSQL 16 Pool (`pg`) untuk staging & production di VPS.
 * 2. In-Memory Adapter (`createMemoryDb`) untuk automated integration testing lokal terisolasi.
 */

export function createMemoryDb({ businesses = [], users = [], memberships = [] } = {}) {
  const bizMap = new Map(businesses.map((b) => [b.id, { ...b }]))
  const userByUsername = new Map(users.map((u) => [u.username, { ...u }]))
  const userById = new Map(users.map((u) => [u.id, { ...u }]))
  const memberSet = new Set(memberships.filter((m) => m.active !== false).map((m) => `${m.userId}:${m.businessId}`))
  const sessions = new Map()
  const snapshots = new Map()
  const idempotency = new Map()
  const attachments = new Map()
  const audits = []

  return {
    async ping() {
      return true
    },
    async findUserByUsername(username) {
      return userByUsername.get(username) ?? null
    },
    async findUserById(userId) {
      return userById.get(userId) ?? null
    },
    async listUserBusinesses(user) {
      const active = [...bizMap.values()].filter((b) => b.active)
      if (user.role === 'owner') {
        // Owner hanya melihat bisnis tempat ia terdaftar aktif
        return active.filter((b) => memberSet.has(`${user.id}:${b.id}`))
      }
      return active.filter((b) => memberSet.has(`${user.id}:${b.id}`))
    },
    async hasBusinessAccess(userId, businessId) {
      return memberSet.has(`${userId}:${businessId}`) && Boolean(bizMap.get(businessId)?.active)
    },
    async createSession(tokenHash, userId, expiresAtIso) {
      sessions.set(tokenHash, { tokenHash, userId, expiresAt: expiresAtIso })
    },
    async findSession(tokenHash) {
      const s = sessions.get(tokenHash)
      if (!s) return null
      if (Date.parse(s.expiresAt) <= Date.now()) {
        sessions.delete(tokenHash)
        return null
      }
      return s
    },
    async deleteSession(tokenHash) {
      sessions.delete(tokenHash)
    },
    async getSnapshot(businessId) {
      return snapshots.get(businessId) ?? null
    },
    async saveSnapshot(businessId, storageVersion, payload, actor) {
      const row = { businessId, storageVersion, payload, updatedBy: actor, updatedAt: new Date().toISOString() }
      snapshots.set(businessId, row)
      return row
    },
    async getIdempotency(scopeKey) {
      return idempotency.get(scopeKey) ?? null
    },
    async saveIdempotency(scopeKey, payloadHash, statusCode, responseJson) {
      idempotency.set(scopeKey, { scopeKey, payloadHash, statusCode, responseJson })
    },
    async saveAttachment(meta) {
      attachments.set(meta.id, { ...meta, createdAt: new Date().toISOString() })
      return attachments.get(meta.id)
    },
    async findAttachment(id) {
      return attachments.get(id) ?? null
    },
    async appendAudit(entry) {
      const row = { id: audits.length + 1, ...entry, createdAt: new Date().toISOString() }
      audits.unshift(row)
      return row
    },
    async listAudits(businessId, limit = 100) {
      return audits.filter((a) => a.businessId === businessId).slice(0, limit)
    },
    async close() {},
  }
}

/** Adapter PostgreSQL 16 resmi (menggunakan driver `pg`). */
export async function createPostgresDb(connectionString) {
  const { default: pg } = await import('pg')
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  })

  return {
    async ping() {
      const res = await pool.query('SELECT 1 AS ok')
      return res.rows[0]?.ok === 1
    },
    async findUserByUsername(username) {
      const res = await pool.query(
        'SELECT id, username, password_hash AS "passwordHash", name, role, employee_id AS "employeeId", active FROM users WHERE username = $1',
        [username],
      )
      return res.rows[0] ?? null
    },
    async findUserById(userId) {
      const res = await pool.query(
        'SELECT id, username, password_hash AS "passwordHash", name, role, employee_id AS "employeeId", active FROM users WHERE id = $1',
        [userId],
      )
      return res.rows[0] ?? null
    },
    async listUserBusinesses(user) {
      const res = await pool.query(
        `SELECT b.id, b.name, b.kind, b.active
         FROM businesses b
         JOIN user_business_memberships m ON m.business_id = b.id
         WHERE m.user_id = $1 AND m.active = TRUE AND b.active = TRUE
         ORDER BY b.name ASC`,
        [user.id],
      )
      return res.rows
    },
    async hasBusinessAccess(userId, businessId) {
      const res = await pool.query(
        `SELECT 1 FROM user_business_memberships m
         JOIN businesses b ON b.id = m.business_id
         WHERE m.user_id = $1 AND m.business_id = $2 AND m.active = TRUE AND b.active = TRUE`,
        [userId, businessId],
      )
      return res.rowCount > 0
    },
    async createSession(tokenHash, userId, expiresAtIso) {
      await pool.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [tokenHash, userId, expiresAtIso])
    },
    async findSession(tokenHash) {
      const res = await pool.query(
        'SELECT token_hash AS "tokenHash", user_id AS "userId", expires_at AS "expiresAt" FROM sessions WHERE token_hash = $1 AND expires_at > NOW()',
        [tokenHash],
      )
      return res.rows[0] ?? null
    },
    async deleteSession(tokenHash) {
      await pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash])
    },
    async getSnapshot(businessId) {
      const res = await pool.query(
        'SELECT business_id AS "businessId", storage_version AS "storageVersion", payload, updated_by AS "updatedBy", updated_at AS "updatedAt" FROM state_snapshots WHERE business_id = $1',
        [businessId],
      )
      return res.rows[0] ?? null
    },
    async saveSnapshot(businessId, storageVersion, payload, actor) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query('SELECT business_id FROM state_snapshots WHERE business_id = $1 FOR UPDATE', [businessId])
        const res = await client.query(
          `INSERT INTO state_snapshots (business_id, storage_version, payload, updated_by, updated_at)
           VALUES ($1, $2, $3::jsonb, $4, NOW())
           ON CONFLICT (business_id) DO UPDATE
           SET storage_version = EXCLUDED.storage_version,
               payload = EXCLUDED.payload,
               updated_by = EXCLUDED.updated_by,
               updated_at = NOW()
           RETURNING business_id AS "businessId", storage_version AS "storageVersion", payload, updated_by AS "updatedBy", updated_at AS "updatedAt"`,
          [businessId, storageVersion, JSON.stringify(payload), actor],
        )
        await client.query('COMMIT')
        return res.rows[0]
      } catch (err) {
        await client.query('ROLLBACK')
        throw err
      } finally {
        client.release()
      }
    },
    async getIdempotency(scopeKey) {
      const res = await pool.query(
        'SELECT scope_key AS "scopeKey", payload_hash AS "payloadHash", status_code AS "statusCode", response_json AS "responseJson" FROM idempotency_keys WHERE scope_key = $1',
        [scopeKey],
      )
      return res.rows[0] ?? null
    },
    async saveIdempotency(scopeKey, payloadHash, statusCode, responseJson) {
      await pool.query(
        `INSERT INTO idempotency_keys (scope_key, payload_hash, status_code, response_json)
         VALUES ($1, $2, $3, $4::jsonb)
         ON CONFLICT (scope_key) DO NOTHING`,
        [scopeKey, payloadHash, statusCode, JSON.stringify(responseJson)],
      )
    },
    async saveAttachment(meta) {
      const res = await pool.query(
        `INSERT INTO attachments (id, business_id, kind, storage_key, mime_type, size_bytes, sha256, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, business_id AS "businessId", kind, storage_key AS "storageKey", mime_type AS "mimeType", size_bytes AS "sizeBytes", sha256, created_by AS "createdBy", created_at AS "createdAt"`,
        [meta.id, meta.businessId, meta.kind, meta.storageKey, meta.mimeType, meta.sizeBytes, meta.sha256, meta.createdBy],
      )
      return res.rows[0]
    },
    async findAttachment(id) {
      const res = await pool.query(
        'SELECT id, business_id AS "businessId", kind, storage_key AS "storageKey", mime_type AS "mimeType", size_bytes AS "sizeBytes", sha256, created_by AS "createdBy", created_at AS "createdAt" FROM attachments WHERE id = $1',
        [id],
      )
      return res.rows[0] ?? null
    },
    async appendAudit(entry) {
      const res = await pool.query(
        `INSERT INTO audit_logs (business_id, actor, action, entity, entity_id, detail)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, business_id AS "businessId", actor, action, entity, entity_id AS "entityId", detail, created_at AS "createdAt"`,
        [entry.businessId, entry.actor, entry.action, entry.entity, entry.entityId, entry.detail ?? ''],
      )
      return res.rows[0]
    },
    async listAudits(businessId, limit = 100) {
      const res = await pool.query(
        `SELECT id, business_id AS "businessId", actor, action, entity, entity_id AS "entityId", detail, created_at AS "createdAt"
         FROM audit_logs WHERE business_id = $1 ORDER BY created_at DESC LIMIT $2`,
        [businessId, limit],
      )
      return res.rows
    },
    async close() {
      await pool.end()
    },
  }
}
