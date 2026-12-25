import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runLocalMigration } from '../lib/engine.mjs'
import { adaptLaundryAppTables, LAUNDRYAPP_35_TABLES } from '../lib/sql-adapter.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../..')

function makeTempDir(prefix) {
  const base = process.env.TMPDIR || os.tmpdir()
  const dir = path.join(base, `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

test('D3 SQL Audit Pack bersifat 100% read-only & bebas operasi destruktif', () => {
  const sql = fs.readFileSync(path.join(REPO_ROOT, 'migration/sql/d3_readonly_audit.sql'), 'utf8')
  assert.match(sql, /BEGIN READ ONLY;/i)
  assert.match(sql, /ROLLBACK;/i)
  for (const forbidden of ['DROP TABLE', 'DROP DATABASE', 'TRUNCATE ', 'DELETE FROM', 'INSERT INTO', 'UPDATE public.', 'ALTER TABLE']) {
    assert.equal(sql.toUpperCase().includes(forbidden), false, `SQL audit tidak boleh memuat: ${forbidden}`)
  }
})

test('D3 Modular SQL Suite (01–17) lengkap, 100% read-only, pakai timeout & bebas SELECT * / auth.users', () => {
  const d3Dir = path.join(REPO_ROOT, 'migration/sql/d3')
  const files = fs.readdirSync(d3Dir).filter((f) => f.endsWith('.sql')).sort()
  assert.equal(files.length, 17, 'Harus terdapat 17 script SQL audit D3 (01..17)')
  const forbidden = [
    'INSERT ', 'UPDATE ', 'DELETE ', 'MERGE ', 'TRUNCATE ', 'DROP ', 'ALTER ',
    'CREATE ', 'GRANT ', 'REVOKE ', 'VACUUM ', 'SELECT *', 'AUTH.USERS', 'PASSWORD_HASH',
  ]
  for (const file of files) {
    const raw = fs.readFileSync(path.join(d3Dir, file), 'utf8')
    const noComments = raw.replace(/--.*$/gm, '')
    const upper = noComments.toUpperCase()
    assert.match(raw, /BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;/i, `${file} wajib REPEATABLE READ READ ONLY`)
    assert.match(raw, /SET LOCAL statement_timeout/i, `${file} wajib set statement_timeout`)
    assert.match(raw, /SET LOCAL lock_timeout/i, `${file} wajib set lock_timeout`)
    assert.match(raw, /ROLLBACK;/i, `${file} wajib diakhiri ROLLBACK`)
    for (const kw of forbidden) {
      assert.equal(upper.includes(kw), false, `${file} tidak boleh memuat: ${kw}`)
    }
  }
})

test('SQL Adapter memetakan schema asli LaundryApp & mendeteksi mismatch paid_amount/photo_path', () => {
  const { dataset, adapterWarnings } = adaptLaundryAppTables({
    shops: [{ id: 'shop-1', name: 'Idola Laundry Utama' }],
    employees: [{ id: 'emp-1', shop_id: 'shop-1', name: 'Rina Uji', position: 'Kasir', weekly_salary: 500000, is_active: true }],
    customers: [{ id: 'cust-1', shop_id: 'shop-1', name: 'Budi Uji', phone: '081234567890', normalized_phone: '081234567890' }],
    services: [{ id: 'svc-1', shop_id: 'shop-1', item_name: 'Cuci Komplit', size_variant: '', material_variant: '', unit: 'KG', price: 7000, is_active: true }],
    inventory_items: [{ id: 'inv-1', shop_id: 'shop-1', name: 'Detergen Cair', stock: 12.5, unit: 'liter', min_stock: 5, is_active: true }],
    inventory_movements: [{ id: 'mov-1', shop_id: 'shop-1', item_id: 'inv-1', type: 'OUT', quantity: 1.5, note: 'Pakai harian', created_at: '2026-12-20T08:00:00Z' }],
    orders: [
      { id: 'ord-1', shop_id: 'shop-1', order_number: 'IDL-001', customer_id: 'cust-1', customer_name_snapshot: 'Budi Uji', customer_phone_snapshot: '081234567890', order_status: 'ready', payment_status: 'partial', total_price: 28000, paid_amount: 10000, note: '', created_at: '2026-12-20T07:00:00Z' },
      { id: 'ord-2', shop_id: 'shop-1', order_number: 'IDL-002', customer_id: 'cust-1', customer_name_snapshot: 'Budi Uji', customer_phone_snapshot: '081234567890', order_status: 'completed', payment_status: 'paid', total_price: 21000, paid_amount: 15000, note: 'Mismatch uji', created_at: '2026-12-20T08:00:00Z' },
    ],
    order_items: [
      { id: 'oi-1', shop_id: 'shop-1', order_id: 'ord-1', service_id: 'svc-1', service_name_snapshot: 'Cuci Komplit', category_snapshot: 'Kiloan', unit: 'KG', quantity: 4, unit_price: 7000, subtotal: 28000 },
    ],
    payments: [
      { id: 'pay-1', shop_id: 'shop-1', order_id: 'ord-1', amount: 10000, method: 'Tunai', created_at: '2026-12-20T07:05:00Z' },
      { id: 'pay-2', shop_id: 'shop-1', order_id: 'ord-2', amount: 21000, method: 'QRIS', created_at: '2026-12-20T08:05:00Z' },
    ],
    cashbook_entries: [
      { id: 'cb-1', shop_id: 'shop-1', type: 'IN', category: 'Pembayaran', description: 'IDL-001', amount: 10000, method: 'Tunai', created_at: '2026-12-20T07:05:00Z' },
      { id: 'cb-2', shop_id: 'shop-1', type: 'IN', category: 'Pembayaran', description: 'IDL-002', amount: 21000, method: 'QRIS', created_at: '2026-12-20T08:05:00Z' },
      { id: 'cb-3', shop_id: 'shop-1', type: 'OUT', category: 'Plastik', description: 'Kantong', amount: 5000, method: 'Tunai', created_at: '2026-12-20T09:00:00Z' },
    ],
    attendance_records: [
      { id: 'att-1', shop_id: 'shop-1', employee_id: 'emp-1', employee_name: 'Rina Uji', type: 'CHECK_IN', status: 'on_time', late_minutes: 0, photo_path: 'shop-1/att-1.jpg', created_at: '2026-12-20T06:00:00Z' },
      { id: 'att-2', shop_id: 'shop-1', employee_id: 'emp-1', employee_name: 'Rina Uji', type: 'CHECK_IN', status: 'late', late_minutes: 15, photo_path: '', created_at: '2026-12-21T06:15:00Z' },
    ],
  })

  assert.equal(dataset.orders.length, 2)
  assert.equal(dataset.orders[0].total_amount, 28000)
  assert.equal(dataset.payments[1].method, 'qris')
  assert.equal(dataset.movements[0].delta, -1.5)
  assert.equal(dataset.attachments.length, 1)
  assert.equal(adapterWarnings.some((w) => w.id === 'WARN-PAID-MISMATCH-ord-2'), true)
  assert.equal(adapterWarnings.some((w) => w.id === 'WARN-ATT-PHOTO-att-2'), true)
})

test('SQL Adapter mendukung penuh 35 tabel LaundryApp (B2B, POS, Loyalty, Archive) & deteksi dual cash ledger', () => {
  assert.equal(LAUNDRYAPP_35_TABLES.length, 35)
  const { dataset, adapterWarnings, tableCoverage } = adaptLaundryAppTables({
    shops: [{ id: 'shop-1', name: 'Idola Laundry' }],
    businesses: [{ id: 'biz-pos-1', shop_id: 'shop-1', name: 'Idola Drink', kind: 'beverage', status: 'active' }],
    cashbook_entries: [{ id: 'cb-1', shop_id: 'shop-1', type: 'IN', amount: 50000, method: 'Tunai', created_at: '2026-12-20T08:00:00Z' }],
    cash_transactions: [{ id: 'ct-1', shop_id: 'shop-1', type: 'IN', amount: 40000, method: 'Tunai', created_at: '2026-12-20T08:00:00Z' }],
    cash_closings: [{ id: 'cc-1', shop_id: 'shop-1', business_date: '2026-12-20', expected_balance: 50000, actual_balance: 50000, difference: 0 }],
    laundry_projects: [{ id: 'prj-1', shop_id: 'shop-1', title: 'Hotel A', status: 'active' }],
    pos_sales: [{ id: 'pos-1', business_id: 'biz-pos-1', sale_number: 'POS-001', total: 15000, payment_method: 'QRIS' }],
    customer_point_balances: [{ customer_id: 'cust-1', shop_id: 'shop-1', points: 25 }],
    database_repair_archive: [{ id: 'arc-1', repair_batch: 'b1', source_table: 'orders', source_id: 'o1' }],
  })
  assert.equal(tableCoverage.totalSupportedTables, 35)
  assert.equal(dataset.businesses.length, 2)
  assert.equal(dataset.extended.cash_closings.length, 1)
  assert.equal(dataset.extended.laundry_projects.length, 1)
  assert.equal(dataset.extended.pos_sales.length, 1)
  assert.equal(dataset.extended.customer_point_balances.length, 1)
  assert.equal(dataset.extended.database_repair_archive.length, 1)
  assert.equal(adapterWarnings.some((w) => w.id === 'WARN-DUAL-CASH-LEDGER'), true)
})

test('Pipeline D3→D7 penuh: Dry Run, Crash-Resume, Idempotency, Read-Only RECONCILE & Production Guard', () => {
  const work = makeTempDir('idola-d3d7')
  try {
    const srcStorage = path.join(work, 'src-storage')
    const photoRel = 'shop-1/att-1.jpg'
    fs.mkdirSync(path.join(srcStorage, 'shop-1'), { recursive: true })
    fs.writeFileSync(path.join(srcStorage, photoRel), crypto.randomBytes(1024))

    const { dataset } = adaptLaundryAppTables({
      shops: [{ id: 'shop-1', name: 'Idola Laundry Utama' }],
      employees: [{ id: 'emp-1', shop_id: 'shop-1', name: 'Rina Uji', position: 'Kasir', weekly_salary: 500000, is_active: true }],
      customers: [{ id: 'cust-1', shop_id: 'shop-1', name: 'Budi Uji', phone: '081234567890', normalized_phone: '081234567890' }],
      services: [{ id: 'svc-1', shop_id: 'shop-1', item_name: 'Cuci Komplit', unit: 'KG', price: 7000, is_active: true }],
      inventory_items: [{ id: 'inv-1', shop_id: 'shop-1', name: 'Detergen Cair', stock: 10, unit: 'liter', min_stock: 2, is_active: true }],
      inventory_movements: [{ id: 'mov-1', shop_id: 'shop-1', item_id: 'inv-1', type: 'OUT', quantity: 2, note: 'Pakai', created_at: '2026-12-20T08:00:00Z' }],
      orders: [{ id: 'ord-1', shop_id: 'shop-1', order_number: 'IDL-001', customer_id: 'cust-1', customer_name_snapshot: 'Budi Uji', order_status: 'completed', payment_status: 'paid', total_price: 35000, paid_amount: 35000, created_at: '2026-12-20T07:00:00Z' }],
      order_items: [{ id: 'oi-1', shop_id: 'shop-1', order_id: 'ord-1', service_id: 'svc-1', service_name_snapshot: 'Cuci Komplit', unit: 'KG', quantity: 5, unit_price: 7000, subtotal: 35000 }],
      payments: [{ id: 'pay-1', shop_id: 'shop-1', order_id: 'ord-1', amount: 35000, method: 'Tunai', created_at: '2026-12-20T07:05:00Z' }],
      cashbook_entries: [{ id: 'cb-1', shop_id: 'shop-1', type: 'IN', category: 'Pembayaran', description: 'IDL-001', amount: 35000, method: 'Tunai', created_at: '2026-12-20T07:05:00Z' }],
      attendance_records: [{ id: 'att-1', shop_id: 'shop-1', employee_id: 'emp-1', employee_name: 'Rina Uji', type: 'CHECK_IN', status: 'on_time', late_minutes: 0, photo_path: photoRel, created_at: '2026-12-20T06:00:00Z' }],
    })

    const targetDir = path.join(work, 'mig-target')

    // 1. Production env blocked
    const blocked = runLocalMigration({ mode: 'DRY_RUN', env: 'production', source: dataset })
    assert.equal(blocked.ok, false)
    assert.equal(blocked.blocked, true)

    // 2. PLAN & DRY_RUN read-only
    const plan = runLocalMigration({ mode: 'PLAN', source: dataset, sourceStorageDir: srcStorage })
    assert.equal(plan.ok, true)
    assert.equal(plan.conflicts.length, 0)

    const dry = runLocalMigration({ mode: 'DRY_RUN', source: dataset, sourceStorageDir: srcStorage })
    assert.equal(dry.ok, true)
    assert.equal(dry.persisted, false)

    // 3. Crash at batch 2 -> resume -> idempotent re-run
    const crash = runLocalMigration({ mode: 'APPLY_TEST', source: dataset, sourceStorageDir: srcStorage, targetDir, batchSize: 1, failAfterBatch: 2 })
    assert.equal(crash.ok, false)
    assert.equal(crash.interrupted, true)

    const resume = runLocalMigration({ mode: 'APPLY_TEST', source: dataset, sourceStorageDir: srcStorage, targetDir, batchSize: 1 })
    assert.equal(resume.ok, true)
    assert.equal(resume.reconciliation.perOrderMismatches, 0)
    assert.equal(resume.reconciliation.storage.verified, 1)
    assert.ok(resume.reconciliation.financial.every((f) => f.diff === 0))

    const rerun = runLocalMigration({ mode: 'APPLY_TEST', source: dataset, sourceStorageDir: srcStorage, targetDir, batchSize: 1 })
    assert.equal(rerun.ok, true)
    assert.equal(rerun.insertedCount, 0)

    // 4. Read-only RECONCILE & VERIFY
    const rec = runLocalMigration({ mode: 'RECONCILE', source: dataset, sourceStorageDir: srcStorage, targetDir })
    assert.equal(rec.ok, true)
    assert.equal(rec.persisted, false)

    // 5. Backup + Restore drill against migrated target-state.json
    const backupOut = JSON.parse(
      execFileSync('node', [path.join(REPO_ROOT, 'scripts/backup-local.mjs'), '--source', path.join(targetDir, 'target-state.json'), '--storage', path.join(targetDir, 'storage'), '--dest', path.join(work, 'backups')], { encoding: 'utf8' }),
    )
    assert.equal(backupOut.status, 'ok')
    const restoreOut = JSON.parse(
      execFileSync('node', [path.join(REPO_ROOT, 'scripts/restore-local.mjs'), '--backup', backupOut.backupDir, '--target', path.join(work, 'restored')], { encoding: 'utf8' }),
    )
    assert.equal(restoreOut.status, 'ok')
    assert.equal(restoreOut.reconciliationOk, true)
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
})
