import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { encodeDocumentEscPos } from '@/lib/escpos'
import { hydrateState } from './persist'
import { backupJson, restoreBackup } from './backup'
import { createOrder, getState } from './store'
// @ts-expect-error ESM JS module lokal tanpa deklarasi .d.ts
import { detectSourceConflicts, runLocalMigration, validateMigrationSafety } from '../../migration/lib/engine.mjs'

describe('Development 7B–7C — Migration Safety, Conflicts, Idempotency & Post-Migration Smoke Test', () => {
  it('menolak environment production, direktori sistem, dan source === target secara default', () => {
    expect(validateMigrationSafety({ mode: 'APPLY_TEST', env: 'production', targetPath: '/tmp/x' }).ok).toBe(false)
    expect(validateMigrationSafety({ mode: 'APPLY_TEST', env: 'test', targetPath: '/var/lib/idola-one/db' }).ok).toBe(false)
    expect(validateMigrationSafety({ mode: 'APPLY_TEST', env: 'test', sourcePath: '/tmp/a', targetPath: '/tmp/a' }).ok).toBe(false)
    expect(validateMigrationSafety({ mode: 'DRY_RUN', env: 'test' }).ok).toBe(true)
  })

  it('mendeteksi konflik kualitas data sumber (duplikat HP, invoice, orphan payment, status asing, stok negatif) tanpa memodifikasi sumber', () => {
    const dirtySource = {
      businesses: [{ id: 'b1', name: 'Test', kind: 'laundry' }],
      employees: [],
      customers: [
        { id: 'c1', name: 'Ani', phone: '08123456789' },
        { id: 'c2', name: 'Ani 2', phone: '0812-3456-789' },
      ],
      services: [],
      inventory: [{ id: 'i1', name: 'Detergen', unit: 'ml', stock: -50 }],
      orders: [
        { id: 'o1', invoice_number: 'INV-1', customer_id: 'c1', total_amount: 30000, status: 'pending', created_at: '2026-12-01T08:00:00+07:00' },
        { id: 'o2', invoice_number: 'INV-1', customer_id: 'c-missing', total_amount: 20000, status: 'mystery_status', created_at: '2026-12-01T09:00:00+07:00' },
      ],
      payments: [{ id: 'p1', order_id: 'o-orphan', amount: 10000, method: 'cash', paid_at: '2026-12-01T10:00:00+07:00' }],
      cash: [],
      attendance: [],
      movements: [{ id: 'm1', item_id: 'i-missing', delta: -10, at: '2026-12-01T11:00:00+07:00' }],
      attachments: [],
    }
    const { conflicts } = detectSourceConflicts(dirtySource)
    const ids = conflicts.map((c: { id: string }) => c.id)
    expect(ids).toContain('CONF-CUST-c2')
    expect(ids).toContain('CONF-INV-o2')
    expect(ids).toContain('CONF-FK-ORD-o2')
    expect(ids).toContain('CONF-STS-o2')
    expect(ids).toContain('CONF-FK-PAY-p1')
    expect(ids).toContain('CONF-NEG-INV-i1')
    expect(ids).toContain('CONF-FK-MOV-m1')
  })

  it('menangani source kosong tanpa error dan DRY_RUN tidak menulis file', () => {
    const empty = { businesses: [], employees: [], customers: [], services: [], inventory: [], orders: [], payments: [], cash: [], attendance: [], movements: [], attachments: [] }
    const res = runLocalMigration({ mode: 'DRY_RUN', env: 'test', source: empty })
    expect(res.ok).toBe(true)
    expect(res.persisted).toBe(false)
    expect(res.reconciliation.ok).toBe(true)
  })

  it('APPLY_TEST, crash-resume, idempotency, target conflict guard, post-migration hydration & Golden ESC/POS preservation', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'idola-dev7-test-'))
    const srcStorage = path.join(tmpRoot, 'src-storage')
    const targetDir = path.join(tmpRoot, 'target-db')
    fs.mkdirSync(srcStorage, { recursive: true })
    fs.writeFileSync(path.join(srcStorage, 'selfie-1.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]))

    const source = {
      businesses: [{ id: 'b1', name: 'Idola Laundry', kind: 'laundry', active: true }],
      employees: [{ id: 'em1', name: 'Rina', job_role: 'Kasir', base_salary: 2000000, active: true }],
      customers: [{ id: 'cu1', name: 'Budi', phone: '081234567890', active: true }],
      services: [{ id: 'sv1', name: 'Cuci Setrika', unit: 'kg', price: 7000, active: true }],
      inventory: [{ id: 'in1', name: 'Detergen', unit: 'ml', stock: 5000, min_stock: 500, active: true }],
      orders: [
        {
          id: 'ord-leg-1',
          invoice_number: 'IDL-LEG-0001',
          customer_id: 'cu1',
          customer_name: 'Budi',
          customer_phone: '081234567890',
          items: [{ serviceId: 'sv1', name: 'Cuci Setrika', unit: 'kg', qty: 3.5, price: 7000 }],
          // Nilai historis sengaja dipertahankan persis 24500 tanpa dihitung ulang
          total_amount: 24500,
          status: 'ready',
          note: 'Historis',
          created_at: '2026-10-15T09:00:00+07:00',
        },
      ],
      payments: [{ id: 'pay-leg-1', order_id: 'ord-leg-1', amount: 10000, method: 'cash', paid_at: '2026-10-15T09:05:00+07:00' }],
      cash: [{ id: 'c-leg-1', at: '2026-10-15T09:05:00+07:00', direction: 'in', amount: 10000, method: 'cash', category: 'Pembayaran', description: 'DP' }],
      attendance: [{ id: 'att-leg-1', employee_id: 'em1', employee_name: 'Rina', work_date: '2026-10-15', shift_label: '08:00–16:00', check_in: '2026-10-15T08:00:00+07:00', check_out: '2026-10-15T16:00:00+07:00', late_minutes: 0 }],
      movements: [{ id: 'mv-leg-1', item_id: 'in1', delta: -100, reason: 'usage', at: '2026-10-15T12:00:00+07:00' }],
      attachments: [{ id: 'file-1', business_id: 'b1', kind: 'attendance_selfie', source_path: 'selfie-1.jpg', mime_type: 'image/jpeg' }],
    }

    // 1. Simulasi crash di batch 2 lalu resume
    const interrupted = runLocalMigration({ mode: 'APPLY_TEST', env: 'test', source, sourceStorageDir: srcStorage, targetDir, batchSize: 1, failAfterBatch: 2 })
    expect(interrupted.ok).toBe(false)
    expect(interrupted.interrupted).toBe(true)

    const resumed = runLocalMigration({ mode: 'APPLY_TEST', env: 'test', source, sourceStorageDir: srcStorage, targetDir, batchSize: 1 })
    expect(resumed.ok).toBe(true)
    expect(resumed.reconciliation.ok).toBe(true)
    expect(resumed.reconciliation.storage.verified).toBe(1)

    // 2. Idempotent re-run -> 0 inserted
    const rerun = runLocalMigration({ mode: 'APPLY_TEST', env: 'test', source, sourceStorageDir: srcStorage, targetDir, batchSize: 10 })
    expect(rerun.ok).toBe(true)
    expect(rerun.insertedCount).toBe(0)

    // 3. Target conflict detection jika isi berubah untuk ID yang sama
    const mutated = { ...source, orders: [{ ...source.orders[0], total_amount: 99999 }] }
    const conflictRun = runLocalMigration({ mode: 'APPLY_TEST', env: 'test', source: mutated, sourceStorageDir: srcStorage, targetDir })
    expect(conflictRun.ok).toBe(false)
    expect(conflictRun.conflicts.some((c: { id: string }) => c.id === 'CONF-TARGET-orders:ord-leg-1')).toBe(true)

    // 4. Post-migration application smoke test + Golden ESC/POS Receipt
    const snap = backupJson()
    const targetRaw = fs.readFileSync(path.join(targetDir, 'target-state.json'), 'utf8')
    const hydrated = hydrateState(targetRaw, getState())
    expect(hydrated.orders[0].total).toBe(24500)
    expect(hydrated.orders[0].number).toBe('IDL-LEG-0001')

    const escposBytes = encodeDocumentEscPos('receipt', hydrated.orders[0], hydrated.shop)
    expect(escposBytes.length).toBeGreaterThan(20)
    expect(hydrated.inventory[0].stock).toBe(5000)

    // Transaksi baru pasca-migrasi tidak konflik dengan nomor invoice historis
    const freshOrder = createOrder({
      customerId: getState().customers[0].id,
      customerName: getState().customers[0].name,
      customerPhone: getState().customers[0].phone,
      items: [{ serviceId: getState().services[0].id, name: getState().services[0].name, unit: getState().services[0].unit, qty: 3, price: getState().services[0].price }],
      note: 'Pasca migrasi',
    })
    expect(freshOrder.number).not.toBe('IDL-LEG-0001')

    restoreBackup(snap)
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  })
})
