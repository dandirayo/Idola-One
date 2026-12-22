import { describe, expect, it } from 'vitest'
import {
  assertAuthorizedScope,
  classifyRetryPolicy,
  createStructuredLog,
  IdempotencyRegistry,
  redactSensitive,
  safeUserError,
  validateAppEnv,
  validateUploadFile,
  type AuthPrincipal,
} from '@/lib/security'
import { accessibleBusinesses, canOpen } from '@/lib/access'
import { backupJson, createBackupWithManifest, reconcileStates, restoreBackup, verifyBackupIntegrity } from './backup'
import { hydrateState } from './persist'
import { addPayment, createOrder, getState, setOrderStatus } from './store'
import { encodeDocumentEscPos } from '@/lib/escpos'

const NOW = Date.parse('2026-12-22T12:00:00Z')
const FUTURE = NOW + 60 * 60 * 1000
const PAST = NOW - 60 * 1000

const ownerA: AuthPrincipal = {
  userId: 'usr-owner-a',
  role: 'owner',
  active: true,
  sessionExpiresAt: FUTURE,
  allowedBusinessIds: ['biz-A'],
  allowedOutletIds: [],
}

const ownerB: AuthPrincipal = {
  userId: 'usr-owner-b',
  role: 'owner',
  active: true,
  sessionExpiresAt: FUTURE,
  allowedBusinessIds: ['biz-B'],
  allowedOutletIds: [],
}

const staffA1: AuthPrincipal = {
  userId: 'usr-staff-a1',
  role: 'employee',
  active: true,
  sessionExpiresAt: FUTURE,
  allowedBusinessIds: ['biz-A'],
  allowedOutletIds: ['out-A1'],
}

const staffA2: AuthPrincipal = {
  userId: 'usr-staff-a2',
  role: 'employee',
  active: true,
  sessionExpiresAt: FUTURE,
  allowedBusinessIds: ['biz-A'],
  allowedOutletIds: ['out-A2'],
}

const staffB1: AuthPrincipal = {
  userId: 'usr-staff-b1',
  role: 'employee',
  active: true,
  sessionExpiresAt: FUTURE,
  allowedBusinessIds: ['biz-B'],
  allowedOutletIds: ['out-B1'],
}

describe('Development 5 — Security Functional Test Matrix (Section 56)', () => {
  it('1 & 2. Menolak pengguna belum login dan sesi kedaluwarsa', () => {
    const unauth = assertAuthorizedScope(null, { businessId: 'biz-A', action: 'read' }, NOW)
    expect(unauth.allowed).toBe(false)
    expect(unauth.code).toBe('UNAUTHENTICATED')

    const expired = assertAuthorizedScope(
      { ...staffA1, sessionExpiresAt: PAST },
      { businessId: 'biz-A', outletId: 'out-A1', action: 'read' },
      NOW,
    )
    expect(expired.allowed).toBe(false)
    expect(expired.code).toBe('SESSION_EXPIRED')
  })

  it('3 & 14. Menolak staff membuka fungsi owner & melakukan approval tanpa izin', () => {
    expect(canOpen('/cashbook', 'employee', 'laundry')).toBe(false)
    expect(canOpen('/audit', 'employee', 'laundry')).toBe(false)
    expect(canOpen('/backup', 'employee', 'laundry')).toBe(false)

    const approveAttempt = assertAuthorizedScope(staffA1, { businessId: 'biz-A', outletId: 'out-A1', action: 'approve' }, NOW)
    expect(approveAttempt.allowed).toBe(false)
    expect(approveAttempt.code).toBe('FORBIDDEN_ROLE')

    const deleteAttempt = assertAuthorizedScope(staffA1, { businessId: 'biz-A', outletId: 'out-A1', action: 'delete' }, NOW)
    expect(deleteAttempt.allowed).toBe(false)
    expect(deleteAttempt.code).toBe('FORBIDDEN_ROLE')
  })

  it('4 & 5. Isolasi Multi-Business & Multi-Outlet (Business A/B, Outlet A1/A2/B1)', () => {
    // Staff A1 boleh akses Outlet A1, tetapi ditolak di Outlet A2 dan Business B
    expect(assertAuthorizedScope(staffA1, { businessId: 'biz-A', outletId: 'out-A1', action: 'create' }, NOW).allowed).toBe(true)
    expect(assertAuthorizedScope(staffA1, { businessId: 'biz-A', outletId: 'out-A2', action: 'read' }, NOW).code).toBe('FORBIDDEN_OUTLET')
    expect(assertAuthorizedScope(staffA1, { businessId: 'biz-B', outletId: 'out-B1', action: 'read' }, NOW).code).toBe('FORBIDDEN_BUSINESS')

    // Staff A2 hanya akses Outlet A2
    expect(assertAuthorizedScope(staffA2, { businessId: 'biz-A', outletId: 'out-A2', action: 'read' }, NOW).allowed).toBe(true)
    expect(assertAuthorizedScope(staffA2, { businessId: 'biz-A', outletId: 'out-A1', action: 'read' }, NOW).code).toBe('FORBIDDEN_OUTLET')

    // Owner A akses seluruh outlet Business A, tetapi ditolak di Business B
    expect(assertAuthorizedScope(ownerA, { businessId: 'biz-A', outletId: 'out-A1', action: 'view_finance_report' }, NOW).allowed).toBe(true)
    expect(assertAuthorizedScope(ownerA, { businessId: 'biz-A', outletId: 'out-A2', action: 'view_finance_report' }, NOW).allowed).toBe(true)
    expect(assertAuthorizedScope(ownerA, { businessId: 'biz-B', outletId: 'out-B1', action: 'read' }, NOW).code).toBe('FORBIDDEN_BUSINESS')

    // Owner B ditolak di Business A; Staff B1 ditolak di Business A
    expect(assertAuthorizedScope(ownerB, { businessId: 'biz-A', action: 'read' }, NOW).code).toBe('FORBIDDEN_BUSINESS')
    expect(assertAuthorizedScope(staffB1, { businessId: 'biz-A', outletId: 'out-A1', action: 'read' }, NOW).code).toBe('FORBIDDEN_BUSINESS')

    // Helper UI accessibleBusinesses juga mengisolasi bisnis per anggota aktif
    const businesses = [
      { id: 'biz-A', name: 'Idola A', kind: 'laundry' as const, active: true },
      { id: 'biz-B', name: 'Idola B', kind: 'beverage' as const, active: true },
    ]
    const members = [
      { businessId: 'biz-A', employeeId: 'emA1', active: true },
      { businessId: 'biz-B', employeeId: 'emB1', active: true },
    ]
    expect(accessibleBusinesses(businesses, members, 'employee', 'emA1').map((b) => b.id)).toEqual(['biz-A'])
    expect(accessibleBusinesses(businesses, members, 'employee', 'emB1').map((b) => b.id)).toEqual(['biz-B'])
  })

  it('6. Pengguna nonaktif ditolak secara konsisten', () => {
    const disabled = assertAuthorizedScope(
      { ...staffA1, active: false },
      { businessId: 'biz-A', outletId: 'out-A1', action: 'read' },
      NOW,
    )
    expect(disabled.allowed).toBe(false)
    expect(disabled.code).toBe('ACCOUNT_DISABLED')
  })

  it('8 & 9. Upload file tidak valid / spoofed ditolak & attachment mengikuti otorisasi induk', () => {
    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
    const spoofedExe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00])

    // Valid JPEG selfie (<= 150 KB) -> menghasilkan opaque storage key tanpa path traversal
    const ok = validateUploadFile('attendance_selfie', 'biz-A', 'att-001', {
      originalName: '../../etc/passwd.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 42_000,
      magicBytes: validJpeg,
    })
    expect(ok.ok).toBe(true)
    expect(ok.safeStorageKey).toBe('biz-A/attendance_selfie/att-001.jpg')

    // File spoofed ditolak
    const spoofed = validateUploadFile('attendance_selfie', 'biz-A', 'att-002', {
      originalName: 'selfie.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 20_000,
      magicBytes: spoofedExe,
    })
    expect(spoofed.ok).toBe(false)

    // File melebihi batas ukuran 150 KB ditolak
    const tooLarge = validateUploadFile('attendance_selfie', 'biz-A', 'att-003', {
      originalName: 'big.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 300_000,
      magicBytes: validJpeg,
    })
    expect(tooLarge.ok).toBe(false)

    // Attachment dari Outlet A2 tidak boleh dibaca Staff A1
    const attDecision = assertAuthorizedScope(
      staffA1,
      { businessId: 'biz-A', outletId: 'out-A2', action: 'read_attachment' },
      NOW,
    )
    expect(attDecision.allowed).toBe(false)
  })

  it('11 & 12. Structured logging melakukan redaksi rahasia & error tidak membocorkan info internal', () => {
    const log = createStructuredLog({
      level: 'error',
      environment: 'production',
      category: 'authentication',
      operation: 'login',
      status: 'error',
      meta: {
        username: 'dandi',
        password: 'super-secret-password',
        accessToken: 'jwt.token.here',
        databaseUrl: 'postgresql://user:pass@127.0.0.1:5432/idola_one',
        photoIn: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        nested: { note: 'Bearer abc123def456' },
      },
    })
    expect(log.meta?.password).toBe('[REDACTED]')
    expect(log.meta?.accessToken).toBe('[REDACTED]')
    expect(log.meta?.databaseUrl).toBe('[REDACTED]')
    expect(log.meta?.photoIn).toBe('[REDACTED]')
    expect((log.meta?.nested as Record<string, string> | undefined)?.note).toBe('[REDACTED]')

    const safeMsg = safeUserError(new Error('ECONNREFUSED postgresql://idola_app:pw@127.0.0.1:5432/idola_one'))
    expect(safeMsg).not.toContain('postgresql://')
    expect(safeMsg).not.toContain('ECONNREFUSED')

    const redacted = redactSensitive('Error at postgresql://u:p@host/db')
    expect(redacted).not.toContain('u:p@host')
  })

  it('13. Idempotency Guard mencegah operasi ganda & menolak konflik payload', () => {
    const reg = new IdempotencyRegistry()
    let execCount = 0

    const first = reg.run({ businessId: 'biz-A', actorId: 'em1', operation: 'payment', key: 'pay-001' }, 'ord-1:50000:cash', () => {
      execCount++
      return { paymentId: 'p-1', amount: 50_000 }
    })
    const replay = reg.run({ businessId: 'biz-A', actorId: 'em1', operation: 'payment', key: 'pay-001' }, 'ord-1:50000:cash', () => {
      execCount++
      return { paymentId: 'p-2', amount: 50_000 }
    })
    const conflict = reg.run({ businessId: 'biz-A', actorId: 'em1', operation: 'payment', key: 'pay-001' }, 'ord-1:99000:cash', () => {
      execCount++
      return { paymentId: 'p-3', amount: 99_000 }
    })

    expect(first.status).toBe('executed')
    expect(replay.status).toBe('replayed')
    expect(conflict.status).toBe('conflict')
    expect(execCount).toBe(1)

    // Kebijakan retry: operasi finansial dan cetak fisik tidak auto-retry tanpa verifikasi status
    expect(classifyRetryPolicy('financial_non_idempotent').allowAutoRetry).toBe(false)
    expect(classifyRetryPolicy('financial_non_idempotent').requireStatusCheckBeforeRetry).toBe(true)
    expect(classifyRetryPolicy('physical_print').allowAutoRetry).toBe(false)
    expect(classifyRetryPolicy('read_only').allowAutoRetry).toBe(true)
  })

  it('15. Validasi environment gagal dengan aman (fail-closed) jika tidak valid atau mengarah ke prod', () => {
    const testProdDb = validateAppEnv({
      APPLICATION_ENV: 'test',
      DATABASE_URL: 'postgresql://app:pw@idola-one.my.id:5432/prod',
    })
    expect(testProdDb.ok).toBe(false)

    const viteSecretLeak = validateAppEnv({
      APPLICATION_ENV: 'development',
      VITE_DATABASE_URL: 'postgresql://leak',
    })
    expect(viteSecretLeak.ok).toBe(false)

    const prodIncomplete = validateAppEnv({ APPLICATION_ENV: 'production' })
    expect(prodIncomplete.ok).toBe(false)

    const prodValid = validateAppEnv({
      APPLICATION_ENV: 'production',
      DATABASE_URL: 'postgresql://idola_app:strong@127.0.0.1:5432/idola_one',
      AUTH_SECRET: 'a'.repeat(40),
      SESSION_SECRET: 'b'.repeat(40),
      STORAGE_PATH: '/var/lib/idola-one/storage',
      BACKUP_PATH: '/var/backups/idola-one',
      ALLOWED_ORIGINS: 'https://idola-one.my.id',
    })
    expect(prodValid.ok).toBe(true)
  })
})

describe('Development 5 — 100 Synthetic Transactions Financial Reconciliation & Backup Integrity (Sections 57 & 59)', () => {
  it('100 transaksi (lunas, DP, parsial, belum bayar, batal, min 3kg) lulus backup, checksum, restore & rekonsiliasi 0 selisih + golden receipt identik', () => {
    const initialBackup = backupJson()
    const base = getState()
    const customer = base.customers[0]
    const kiloSvc = base.services.find((s) => s.unit === 'kg' && s.active) ?? base.services[0]
    const pcsSvc = base.services.find((s) => s.unit === 'pcs' && s.active) ?? base.services[0]

    for (let i = 1; i <= 100; i++) {
      const useKilo = i % 2 === 0
      const qty = useKilo ? (i % 4 === 0 ? 1.5 : 3.5) : (i % 3) + 1
      const svc = useKilo ? kiloSvc : pcsSvc
      const order = createOrder({
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        items: [{ serviceId: svc.id, name: svc.name, unit: svc.unit, qty, price: svc.price }],
        note: '',
        initialPayment: i % 5 === 0 ? { amount: 5000, method: 'cash' } : undefined,
      })

      if (i % 10 === 0) {
        // Dibatalkan sesuai aturan
        setOrderStatus(order.id, 'cancelled')
      } else if (i % 3 === 0) {
        // Lunas penuh
        const remaining = order.total - order.payments.reduce((s, p) => s + p.amount, 0)
        if (remaining > 0) addPayment(order.id, remaining, i % 2 === 0 ? 'cash' : 'qris')
      } else if (i % 3 === 1) {
        // Pembayaran bertahap (DP / parsial)
        const part = Math.min(5000, order.total - order.payments.reduce((s, p) => s + p.amount, 0))
        if (part > 0) addPayment(order.id, part, 'transfer')
      }
      // Sisanya belum dibayar (piutang)
    }

    const beforeState = getState()
    expect(beforeState.orders.length).toBeGreaterThanOrEqual(100)

    // Snapshot Golden ESC/POS Receipt sebelum backup
    const sampleOrder = beforeState.orders[0]
    const receiptBefore = encodeDocumentEscPos('receipt', sampleOrder, beforeState.shop)

    // Backup dengan manifest + checksum
    const { raw, manifest } = createBackupWithManifest(beforeState)
    expect(verifyBackupIntegrity(raw, manifest).ok).toBe(true)

    // File backup yang rusak wajib ditolak
    expect(verifyBackupIntegrity(`${raw} `, manifest).ok).toBe(false)

    // Simulasi restore terisolasi ke state awal bersih
    restoreBackup(initialBackup)
    const restoredState = hydrateState(raw, getState())

    // Rekonsiliasi penuh: seluruh 13 komponen wajib diff = 0
    const rec = reconcileStates(beforeState, restoredState)
    expect(rec.ok).toBe(true)
    for (const row of rec.rows) {
      expect(row.diff, `Selisih pada ${row.component}`).toBe(0)
    }

    // Golden ESC/POS Receipt setelah restore wajib identik byte-per-byte
    const receiptAfter = encodeDocumentEscPos('receipt', restoredState.orders[0], restoredState.shop)
    expect(Array.from(receiptAfter)).toEqual(Array.from(receiptBefore))

    restoreBackup(initialBackup)
  })
})
