// Modul keamanan defensif, logging terstruktur dengan redaksi rahasia,
// validasi environment, isolasi multi-bisnis/outlet, validasi upload file,
// idempotency guard, dan kebijakan retry untuk Idola One (Development 5).

import type { Role } from './access'

/* -------------------------------------------------------------------------- */
/* 1. Structured Logging & Sensitive Information Masking                      */
/* -------------------------------------------------------------------------- */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export type LogCategory =
  | 'application'
  | 'authentication'
  | 'authorization'
  | 'financial'
  | 'attendance'
  | 'inventory'
  | 'printer'
  | 'background_job'
  | 'backup'
  | 'storage'
  | 'integration'
  | 'error'

export interface StructuredLogEntry {
  timestamp: string
  level: LogLevel
  service: string
  environment: string
  category: LogCategory
  operation: string
  status: 'ok' | 'denied' | 'error' | 'skipped'
  requestId?: string
  correlationId?: string
  durationMs?: number
  errorCode?: string
  businessRef?: string
  meta?: Record<string, unknown>
}

const SENSITIVE_KEY_RE =
  /(pass(word|wd)?|secret|token|auth(orization)?|cookie|api[-_]?key|private[-_]?key|database[-_]?url|conn(ection)?[-_]?str|credential|photo(in|out)?|selfie|attachment)/i

const SENSITIVE_VALUE_RE =
  /(postgres(ql)?:\/\/[^\s]+|bearer\s+[a-z0-9._-]+|data:image\/[a-z+]+;base64,[a-z0-9+/=]+|-----BEGIN [A-Z ]+PRIVATE KEY-----)/gi

export function redactSensitiveString(input: string): string {
  return input.replace(SENSITIVE_VALUE_RE, '[REDACTED]')
}

export function redactSensitive<T>(value: T, depth = 0): T {
  if (depth > 6 || value === null || value === undefined) return value
  if (typeof value === 'string') return redactSensitiveString(value) as T
  if (Array.isArray(value)) return value.map((item) => redactSensitive(item, depth + 1)) as T
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]'
      } else {
        out[k] = redactSensitive(v, depth + 1)
      }
    }
    return out as T
  }
  return value
}

export function createStructuredLog(
  entry: Omit<StructuredLogEntry, 'timestamp' | 'service'> & { service?: string; timestamp?: string },
): StructuredLogEntry {
  return {
    timestamp: entry.timestamp ?? new Date().toISOString(),
    service: entry.service ?? 'idola-one',
    level: entry.level,
    environment: entry.environment,
    category: entry.category,
    operation: entry.operation,
    status: entry.status,
    requestId: entry.requestId,
    correlationId: entry.correlationId,
    durationMs: entry.durationMs,
    errorCode: entry.errorCode,
    businessRef: entry.businessRef,
    meta: entry.meta ? redactSensitive(entry.meta) : undefined,
  }
}

/** Mengubah error internal menjadi pesan aman bagi pengguna tanpa stack trace, path, atau connection string. */
export function safeUserError(err: unknown, fallback = 'Terjadi kendala pada sistem. Silakan coba lagi.'): string {
  if (typeof err === 'string' && err.trim()) {
    const cleaned = redactSensitiveString(err)
    if (cleaned.includes('[REDACTED]') || /\/(var|opt|srv|etc|home|data)\//i.test(cleaned) || /at\s+\w+\s+\(/i.test(cleaned)) {
      return fallback
    }
    return cleaned
  }
  if (err instanceof Error) {
    const msg = err.message ?? ''
    if (
      !msg ||
      SENSITIVE_VALUE_RE.test(msg) ||
      /ECONNREFUSED|ENOTFOUND|SQL|syntax error|relation "|stack|\/(var|opt|srv|etc|home|data)\//i.test(msg)
    ) {
      return fallback
    }
    return redactSensitiveString(msg)
  }
  return fallback
}

/* -------------------------------------------------------------------------- */
/* 2. Environment Separation & Fail-Closed Startup Validation                 */
/* -------------------------------------------------------------------------- */

export type AppEnvironment = 'development' | 'test' | 'staging' | 'production'

export interface EnvValidationResult {
  ok: boolean
  env: AppEnvironment
  errors: string[]
  warnings: string[]
}

const VALID_ENVS = new Set<AppEnvironment>(['development', 'test', 'staging', 'production'])

/**
 * Validasi konfigurasi environment saat startup tanpa mencetak nilai rahasia.
 * - Environment `test` wajib menolak target database yang terindikasi production.
 * - Variable `VITE_*` tidak boleh mengandung kata kunci secret/password/private key.
 */
export function validateAppEnv(vars: Record<string, string | undefined>): EnvValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  const rawEnv = (vars.APPLICATION_ENV ?? vars.NODE_ENV ?? 'development').toLowerCase()
  const env: AppEnvironment = VALID_ENVS.has(rawEnv as AppEnvironment) ? (rawEnv as AppEnvironment) : 'development'

  if (!VALID_ENVS.has(rawEnv as AppEnvironment)) {
    errors.push(`APPLICATION_ENV tidak valid: "${rawEnv}". Gunakan development, test, staging, atau production.`)
  }

  // Pastikan tidak ada secret yang bocor ke variabel publik frontend (VITE_*)
  for (const key of Object.keys(vars)) {
    if (key.startsWith('VITE_') && /(secret|password|private_key|database_url|service_role)/i.test(key)) {
      errors.push(`Variabel publik "${key}" tidak boleh memuat rahasia (hapus awalan VITE_).`)
    }
  }

  const dbUrl = vars.DATABASE_URL?.trim() ?? ''
  if (env === 'test' && dbUrl && /(prod|production|idola-one\.my\.id|43\.173\.26\.122)/i.test(dbUrl)) {
    errors.push('DATABASE_URL pada environment test terindikasi mengarah ke target production — diblokir demi keamanan.')
  }

  if (env === 'production' || env === 'staging') {
    const required = ['DATABASE_URL', 'AUTH_SECRET', 'SESSION_SECRET', 'STORAGE_PATH', 'BACKUP_PATH', 'ALLOWED_ORIGINS']
    for (const key of required) {
      const val = vars[key]?.trim() ?? ''
      if (!val) {
        errors.push(`Variabel wajib ${key} belum diisi untuk environment ${env}.`)
      } else if (/^(changeme|example|placeholder|dev-secret|test-secret)/i.test(val)) {
        errors.push(`Variabel ${key} masih memakai nilai placeholder yang tidak aman untuk ${env}.`)
      }
    }
    if (vars.AUTH_SECRET && vars.AUTH_SECRET.length < 32) {
      errors.push('AUTH_SECRET minimal 32 karakter untuk staging/production.')
    }
    if (vars.SESSION_SECRET && vars.SESSION_SECRET.length < 32) {
      errors.push('SESSION_SECRET minimal 32 karakter untuk staging/production.')
    }
  } else if (!dbUrl) {
    warnings.push('DATABASE_URL belum diatur; berjalan pada mode pratinjau lokal / fixture terisolasi.')
  }

  return { ok: errors.length === 0, env, errors, warnings }
}

/* -------------------------------------------------------------------------- */
/* 3. Multi-Business, Multi-Outlet & Attachment Authorization Guard           */
/* -------------------------------------------------------------------------- */

export interface AuthPrincipal {
  userId: string
  role: Role
  active: boolean
  sessionExpiresAt: number
  /** Bisnis yang boleh diakses (untuk owner: bisnis miliknya; untuk staff: bisnis penugasannya). */
  allowedBusinessIds: string[]
  /** Outlet yang boleh diakses. Owner dengan array kosong berarti seluruh outlet di bisnis miliknya. */
  allowedOutletIds: string[]
}

export type ProtectedAction =
  | 'read'
  | 'create'
  | 'update'
  | 'delete'
  | 'cancel_order'
  | 'approve'
  | 'adjust_stock'
  | 'correct_attendance'
  | 'view_finance_report'
  | 'manage_settings'
  | 'read_attachment'
  | 'export_data'

export interface ResourceScope {
  businessId: string
  outletId?: string
  action: ProtectedAction
}

export interface AuthzDecision {
  allowed: boolean
  code:
    | 'ALLOW'
    | 'UNAUTHENTICATED'
    | 'SESSION_EXPIRED'
    | 'ACCOUNT_DISABLED'
    | 'FORBIDDEN_ROLE'
    | 'FORBIDDEN_BUSINESS'
    | 'FORBIDDEN_OUTLET'
  reason: string
}

const OWNER_ONLY_ACTIONS = new Set<ProtectedAction>([
  'delete',
  'approve',
  'adjust_stock',
  'correct_attendance',
  'view_finance_report',
  'manage_settings',
  'export_data',
])

export function assertAuthorizedScope(
  principal: AuthPrincipal | null | undefined,
  scope: ResourceScope,
  nowMs = Date.now(),
): AuthzDecision {
  if (!principal || !principal.userId) {
    return { allowed: false, code: 'UNAUTHENTICATED', reason: 'Sesi login diperlukan.' }
  }
  if (!principal.active) {
    return { allowed: false, code: 'ACCOUNT_DISABLED', reason: 'Akun pengguna sedang nonaktif.' }
  }
  if (!Number.isFinite(principal.sessionExpiresAt) || principal.sessionExpiresAt <= nowMs) {
    return { allowed: false, code: 'SESSION_EXPIRED', reason: 'Sesi telah kedaluwarsa. Silakan login kembali.' }
  }
  if (!principal.allowedBusinessIds.includes(scope.businessId)) {
    return { allowed: false, code: 'FORBIDDEN_BUSINESS', reason: 'Tidak memiliki akses ke bisnis ini.' }
  }
  if (principal.role !== 'owner' && OWNER_ONLY_ACTIONS.has(scope.action)) {
    return { allowed: false, code: 'FORBIDDEN_ROLE', reason: 'Aksi ini hanya diizinkan untuk Owner.' }
  }
  if (scope.outletId) {
    const restrictedOutlets = principal.allowedOutletIds.length > 0
    if ((principal.role !== 'owner' || restrictedOutlets) && !principal.allowedOutletIds.includes(scope.outletId)) {
      return { allowed: false, code: 'FORBIDDEN_OUTLET', reason: 'Tidak memiliki akses ke outlet ini.' }
    }
  }
  return { allowed: true, code: 'ALLOW', reason: 'Diizinkan.' }
}

/* -------------------------------------------------------------------------- */
/* 4. Self-Hosted Storage & Upload Security Validation                        */
/* -------------------------------------------------------------------------- */

export type UploadKind = 'attendance_selfie' | 'receipt_proof' | 'logo' | 'document'

export interface UploadCandidate {
  originalName: string
  mimeType: string
  sizeBytes: number
  /** Minimal 4 byte pertama file untuk verifikasi magic bytes (mencegah ekstensi palsu). */
  magicBytes: Uint8Array
}

export interface UploadValidationResult {
  ok: boolean
  error?: string
  safeStorageKey?: string
}

const UPLOAD_RULES: Record<UploadKind, { maxBytes: number; mimes: string[] }> = {
  attendance_selfie: { maxBytes: 150 * 1024, mimes: ['image/jpeg', 'image/webp', 'image/png'] },
  receipt_proof: { maxBytes: 5 * 1024 * 1024, mimes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] },
  logo: { maxBytes: 1 * 1024 * 1024, mimes: ['image/png', 'image/jpeg', 'image/webp'] },
  document: { maxBytes: 5 * 1024 * 1024, mimes: ['application/pdf', 'image/jpeg', 'image/png'] },
}

function matchesMagicBytes(mime: string, bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false
  if (mime === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (mime === 'image/png') return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  if (mime === 'image/webp') return bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
  if (mime === 'application/pdf') return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46
  return false
}

const EXT_FOR_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
}

export function validateUploadFile(
  kind: UploadKind,
  businessId: string,
  fileId: string,
  candidate: UploadCandidate,
): UploadValidationResult {
  const rule = UPLOAD_RULES[kind]
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(businessId) || !/^[a-zA-Z0-9_-]{1,64}$/.test(fileId)) {
    return { ok: false, error: 'Identifier bisnis atau file tidak valid.' }
  }
  if (!rule.mimes.includes(candidate.mimeType)) {
    return { ok: false, error: `Tipe file "${candidate.mimeType}" tidak diizinkan untuk ${kind}.` }
  }
  if (!Number.isFinite(candidate.sizeBytes) || candidate.sizeBytes <= 0) {
    return { ok: false, error: 'Ukuran file tidak valid atau kosong.' }
  }
  if (candidate.sizeBytes > rule.maxBytes) {
    return { ok: false, error: `Ukuran file melebihi batas maksimal (${Math.round(rule.maxBytes / 1024)} KB).` }
  }
  if (!matchesMagicBytes(candidate.mimeType, candidate.magicBytes)) {
    return { ok: false, error: 'Isi file tidak cocok dengan tipe MIME yang diklaim.' }
  }
  const ext = EXT_FOR_MIME[candidate.mimeType]
  // Nama file asli pengguna tidak pernah dipakai sebagai path untuk mencegah path traversal.
  return { ok: true, safeStorageKey: `${businessId}/${kind}/${fileId}.${ext}` }
}

/* -------------------------------------------------------------------------- */
/* 5. Idempotency Guard & Retry Policy                                        */
/* -------------------------------------------------------------------------- */

export type IdempotencyOutcome<T> =
  | { status: 'executed'; result: T }
  | { status: 'replayed'; result: T }
  | { status: 'conflict'; error: string }

/** Penjaga idempotency terikat pada (businessId, actorId, operation, key) + fingerprint payload. */
export class IdempotencyRegistry {
  private readonly store = new Map<string, { fingerprint: string; result: unknown }>()

  run<T>(
    scope: { businessId: string; actorId: string; operation: string; key: string },
    payloadFingerprint: string,
    execute: () => T,
  ): IdempotencyOutcome<T> {
    const composite = `${scope.businessId}:${scope.actorId}:${scope.operation}:${scope.key}`
    const existing = this.store.get(composite)
    if (existing) {
      if (existing.fingerprint !== payloadFingerprint) {
        return { status: 'conflict', error: 'Idempotency key dipakai ulang dengan payload berbeda.' }
      }
      return { status: 'replayed', result: existing.result as T }
    }
    const result = execute()
    this.store.set(composite, { fingerprint: payloadFingerprint, result })
    return { status: 'executed', result }
  }
}

export type OperationClass = 'read_only' | 'idempotent_mutation' | 'financial_non_idempotent' | 'physical_print'

export interface RetryPolicy {
  allowAutoRetry: boolean
  maxAttempts: number
  baseDelayMs: number
  requireStatusCheckBeforeRetry: boolean
}

export function classifyRetryPolicy(op: OperationClass): RetryPolicy {
  switch (op) {
    case 'read_only':
      return { allowAutoRetry: true, maxAttempts: 3, baseDelayMs: 300, requireStatusCheckBeforeRetry: false }
    case 'idempotent_mutation':
      return { allowAutoRetry: true, maxAttempts: 2, baseDelayMs: 500, requireStatusCheckBeforeRetry: false }
    case 'financial_non_idempotent':
      return { allowAutoRetry: false, maxAttempts: 1, baseDelayMs: 0, requireStatusCheckBeforeRetry: true }
    case 'physical_print':
      return { allowAutoRetry: false, maxAttempts: 1, baseDelayMs: 0, requireStatusCheckBeforeRetry: true }
  }
}
