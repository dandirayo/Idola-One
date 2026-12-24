/**
 * Idola One — Modular Local Migration Engine (Development 7B–7C)
 *
 * Mode yang didukung: PLAN | VALIDATE | DRY_RUN (default) | APPLY_TEST | RECONCILE | VERIFY
 *
 * ATURAN KESELAMATAN NON-NEGOTIABLE:
 * - Default mode adalah DRY_RUN (tanpa penulisan persisten).
 * - Mode APPLY_TEST MENOLAK environment production, path sistem (/var/lib, /opt, /srv, /etc),
 *   dan target yang sama dengan source.
 * - Tidak pernah mengubah atau menghapus data sumber (copy-only untuk storage).
 * - Tidak pernah menghitung ulang nominal transaksi historis (financial preservation).
 * - Idempotent: menjalankan ulang pada sumber identik menghasilkan 0 duplikasi.
 */

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export const VALID_MODES = new Set(['PLAN', 'VALIDATE', 'DRY_RUN', 'APPLY_TEST', 'RECONCILE', 'VERIFY'])

export const LEGACY_ORDER_STATUS_MAP = {
  pending: 'received',
  received: 'received',
  process: 'processing',
  processing: 'processing',
  ready: 'ready',
  completed: 'picked_up',
  picked_up: 'picked_up',
  cancelled: 'cancelled',
}

export function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex')
}

export function sha256Json(obj) {
  return sha256Buffer(Buffer.from(JSON.stringify(obj)))
}

/** Validasi keselamatan environment & jalur sebelum migrasi berjalan. */
export function validateMigrationSafety({ mode = 'DRY_RUN', env = process.env.APPLICATION_ENV ?? 'local-test', sourcePath, targetPath }) {
  const errors = []
  if (!VALID_MODES.has(mode)) {
    errors.push(`Mode migrasi tidak dikenali: "${mode}".`)
  }
  if (String(env).toLowerCase() === 'production') {
    errors.push('Tooling migrasi lokal MENOLAK eksekusi pada APPLICATION_ENV=production.')
  }
  if (mode === 'APPLY_TEST') {
    if (!targetPath) {
      errors.push('Mode APPLY_TEST wajib menyertakan targetPath terisolasi.')
    } else {
      const resolvedTarget = path.resolve(targetPath)
      if (/^\/(var\/lib\/idola-one|opt\/idola-one|srv\/|etc\/)/.test(resolvedTarget)) {
        errors.push('Target path mengarah ke direktori sistem/produksi — diblokir demi keselamatan.')
      }
      if (sourcePath && path.resolve(sourcePath) === resolvedTarget) {
        errors.push('Target migrasi tidak boleh sama dengan direktori sumber.')
      }
    }
  }
  return { ok: errors.length === 0, errors }
}

/** Pemeriksaan kualitas & deteksi konflik read-only tanpa memodifikasi sumber. */
export function detectSourceConflicts(source, sourceStorageDir = '') {
  const conflicts = []
  const businesses = Array.isArray(source.businesses) ? source.businesses : []
  const employees = Array.isArray(source.employees) ? source.employees : []
  const customers = Array.isArray(source.customers) ? source.customers : []
  const services = Array.isArray(source.services) ? source.services : []
  const inventory = Array.isArray(source.inventory) ? source.inventory : []
  const orders = Array.isArray(source.orders) ? source.orders : []
  const payments = Array.isArray(source.payments) ? source.payments : []
  const movements = Array.isArray(source.movements) ? source.movements : []
  const attachments = Array.isArray(source.attachments) ? source.attachments : []

  const customerIds = new Set(customers.map((c) => c.id))
  const orderIds = new Set(orders.map((o) => o.id))
  const inventoryIds = new Set(inventory.map((i) => i.id))

  // 1. Duplicate customer phone (laporkan, JANGAN auto-merge)
  const phoneSeen = new Map()
  for (const c of customers) {
    const phone = String(c.phone ?? '').replace(/\D/g, '')
    if (!phone) continue
    if (phoneSeen.has(phone)) {
      conflicts.push({
        id: `CONF-CUST-${c.id}`,
        entity: 'customer',
        sourceRef: c.id,
        issue: `Nomor telepon duplikat dengan pelanggan ${phoneSeen.get(phone)}`,
        severity: 'MEDIUM',
        action: 'MANUAL_REVIEW',
      })
    } else {
      phoneSeen.set(phone, c.id)
    }
  }

  // 2. Duplicate invoice number & status tidak dikenali & missing customer FK
  const invoiceSeen = new Set()
  for (const o of orders) {
    if (invoiceSeen.has(o.invoice_number)) {
      conflicts.push({
        id: `CONF-INV-${o.id}`,
        entity: 'order',
        sourceRef: o.invoice_number,
        issue: 'Nomor invoice duplikat pada sumber',
        severity: 'HIGH',
        action: 'MANUAL_REVIEW',
      })
    } else {
      invoiceSeen.add(o.invoice_number)
    }
    if (o.customer_id && !customerIds.has(o.customer_id)) {
      conflicts.push({
        id: `CONF-FK-ORD-${o.id}`,
        entity: 'order',
        sourceRef: o.id,
        issue: `Customer ID ${o.customer_id} tidak ditemukan di master pelanggan`,
        severity: 'HIGH',
        action: 'MANUAL_REVIEW',
      })
    }
    if (!Object.prototype.hasOwnProperty.call(LEGACY_ORDER_STATUS_MAP, o.status)) {
      conflicts.push({
        id: `CONF-STS-${o.id}`,
        entity: 'order',
        sourceRef: o.id,
        issue: `Status legacy tidak dikenali: "${o.status}"`,
        severity: 'MEDIUM',
        action: 'MANUAL_REVIEW',
      })
    }
  }

  // 3. Orphan payments (pembayaran tanpa transaksi induk)
  for (const p of payments) {
    if (!orderIds.has(p.order_id)) {
      conflicts.push({
        id: `CONF-FK-PAY-${p.id}`,
        entity: 'payment',
        sourceRef: p.id,
        issue: `Order ID ${p.order_id} tidak ditemukan`,
        severity: 'CRITICAL',
        action: 'MANUAL_REVIEW',
      })
    }
  }

  // 4. Negative stock / orphan stock movement
  for (const i of inventory) {
    if (Number(i.stock) < 0) {
      conflicts.push({
        id: `CONF-NEG-INV-${i.id}`,
        entity: 'inventory',
        sourceRef: i.id,
        issue: `Saldo stok negatif di sumber (${i.stock})`,
        severity: 'MEDIUM',
        action: 'MANUAL_REVIEW',
      })
    }
  }
  for (const m of movements) {
    if (!inventoryIds.has(m.item_id)) {
      conflicts.push({
        id: `CONF-FK-MOV-${m.id}`,
        entity: 'movement',
        sourceRef: m.id,
        issue: `Inventory item ID ${m.item_id} tidak ditemukan`,
        severity: 'HIGH',
        action: 'MANUAL_REVIEW',
      })
    }
  }

  // 5. Missing attachment files
  if (sourceStorageDir) {
    for (const a of attachments) {
      const full = path.join(sourceStorageDir, a.source_path)
      if (!fs.existsSync(full)) {
        conflicts.push({
          id: `CONF-FILE-${a.id}`,
          entity: 'attachment',
          sourceRef: a.source_path,
          issue: 'File attachment referensi database tidak ditemukan di storage sumber',
          severity: 'MEDIUM',
          action: 'MANUAL_REVIEW',
        })
      }
    }
  }

  return {
    counts: {
      businesses: businesses.length,
      employees: employees.length,
      customers: customers.length,
      services: services.length,
      inventory: inventory.length,
      orders: orders.length,
      payments: payments.length,
      cash: Array.isArray(source.cash) ? source.cash.length : 0,
      attendance: Array.isArray(source.attendance) ? source.attendance.length : 0,
      movements: movements.length,
      attachments: attachments.length,
    },
    conflicts,
  }
}

/** Transformasi deterministik dengan preservasi ID, timezone, & nominal historis. */
export function transformLegacyDataset(source) {
  const paymentsByOrder = new Map()
  for (const p of source.payments ?? []) {
    const list = paymentsByOrder.get(p.order_id) ?? []
    list.push({
      id: p.id,
      amount: Number(p.amount),
      method: p.method ?? 'cash',
      at: p.paid_at,
    })
    paymentsByOrder.set(p.order_id, list)
  }

  const transformed = {
    businesses: (source.businesses ?? []).map((b) => ({
      id: b.id,
      name: b.name,
      kind: b.kind ?? 'laundry',
      active: b.active !== false,
    })),
    employees: (source.employees ?? []).map((e) => ({
      id: e.id,
      name: e.name,
      role: e.job_role ?? 'Staf',
      baseSalary: Number(e.base_salary ?? 0),
      active: e.active !== false,
    })),
    customers: (source.customers ?? []).map((c) => ({
      id: c.id,
      name: c.name ?? '',
      phone: c.phone ?? '',
      active: c.active !== false,
    })),
    services: (source.services ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      unit: s.unit ?? 'kg',
      price: Number(s.price),
      active: s.active !== false,
    })),
    inventory: (source.inventory ?? []).map((i) => ({
      id: i.id,
      name: i.name,
      unit: i.unit ?? 'pcs',
      stock: Number(i.stock),
      minStock: Number(i.min_stock ?? 0),
      active: i.active !== false,
    })),
    orders: (source.orders ?? []).map((o) => ({
      id: o.id,
      number: o.invoice_number,
      customerId: o.customer_id,
      customerName: o.customer_name ?? '',
      customerPhone: o.customer_phone ?? '',
      items: Array.isArray(o.items) ? o.items : [],
      // FINANCIAL PRESERVATION: pertahankan total_amount sumber apa adanya (tidak dihitung ulang)
      total: Number(o.total_amount),
      status: LEGACY_ORDER_STATUS_MAP[o.status] ?? o.status,
      note: o.note ?? '',
      createdAt: o.created_at,
      payments: paymentsByOrder.get(o.id) ?? [],
      skipMinKg: Boolean(o.skip_min_kg),
    })),
    cash: (source.cash ?? []).map((c) => ({
      id: c.id,
      at: c.at,
      direction: c.direction ?? c.type ?? 'in',
      amount: Number(c.amount),
      method: c.method ?? 'cash',
      category: c.category ?? 'Lainnya',
      description: c.description ?? '',
    })),
    attendance: (source.attendance ?? []).map((a) => ({
      id: a.id,
      employeeId: a.employee_id,
      employeeName: a.employee_name ?? '',
      date: a.work_date,
      shift: a.shift_label ?? '08:00–16:00',
      checkIn: a.check_in,
      checkOut: a.check_out ?? undefined,
      lateMinutes: Number(a.late_minutes ?? 0),
      source: a.source ?? 'selfie',
      note: a.note ?? '',
    })),
    movements: (source.movements ?? []).map((m) => ({
      id: m.id,
      itemId: m.item_id,
      delta: Number(m.delta),
      reason: m.reason ?? 'usage',
      note: m.note ?? '',
      at: m.at,
    })),
    attachments: (source.attachments ?? []).map((a) => ({
      id: a.id,
      businessId: a.business_id ?? 'b1',
      kind: a.kind ?? 'document',
      sourcePath: a.source_path,
      targetKey: `${a.business_id ?? 'b1'}/${a.kind ?? 'document'}/${a.id}${path.extname(a.source_path) || '.bin'}`,
      mimeType: a.mime_type ?? 'application/octet-stream',
    })),
  }

  return transformed
}

/** Rekonsiliasi menyeluruh: jumlah entitas, finansial (per-transaksi + grand total), stok, absensi, & storage. */
export function reconcileMigration(source, targetState, storageReport = { verified: 0, missing: 0, failed: 0 }) {
  const srcActiveOrders = (source.orders ?? []).filter((o) => o.status !== 'cancelled')
  const tgtActiveOrders = (targetState.orders ?? []).filter((o) => o.status !== 'cancelled')

  const srcOrderTotal = srcActiveOrders.reduce((s, o) => s + Number(o.total_amount), 0)
  const tgtOrderTotal = tgtActiveOrders.reduce((s, o) => s + Number(o.total), 0)

  const srcPaymentsByOrder = new Map()
  for (const p of source.payments ?? []) {
    srcPaymentsByOrder.set(p.order_id, (srcPaymentsByOrder.get(p.order_id) ?? 0) + Number(p.amount))
  }
  const srcPaidTotal = srcActiveOrders.reduce((s, o) => s + (srcPaymentsByOrder.get(o.id) ?? 0), 0)
  const tgtPaidTotal = tgtActiveOrders.reduce(
    (s, o) => s + (o.payments ?? []).reduce((ps, p) => ps + Number(p.amount), 0),
    0,
  )

  const srcReceivable = srcActiveOrders.reduce((s, o) => s + Math.max(0, Number(o.total_amount) - (srcPaymentsByOrder.get(o.id) ?? 0)), 0)
  const tgtReceivable = tgtActiveOrders.reduce(
    (s, o) => s + Math.max(0, Number(o.total) - (o.payments ?? []).reduce((ps, p) => ps + Number(p.amount), 0)),
    0,
  )

  const srcCashIn = (source.cash ?? []).filter((c) => (c.direction ?? c.type) === 'in').reduce((s, c) => s + Number(c.amount), 0)
  const srcCashOut = (source.cash ?? []).filter((c) => (c.direction ?? c.type) === 'out').reduce((s, c) => s + Number(c.amount), 0)
  const tgtCashIn = (targetState.cash ?? []).filter((c) => c.direction === 'in').reduce((s, c) => s + Number(c.amount), 0)
  const tgtCashOut = (targetState.cash ?? []).filter((c) => c.direction === 'out').reduce((s, c) => s + Number(c.amount), 0)

  const srcStockTotal = Math.round((source.inventory ?? []).reduce((s, i) => s + Number(i.stock), 0) * 1000) / 1000
  const tgtStockTotal = Math.round((targetState.inventory ?? []).reduce((s, i) => s + Number(i.stock), 0) * 1000) / 1000

  // Per-transaction verification (mencegah selisih antar-transaksi saling menutupi)
  const tgtOrderMap = new Map((targetState.orders ?? []).map((o) => [o.id, o]))
  let perOrderMismatches = 0
  for (const so of source.orders ?? []) {
    const to = tgtOrderMap.get(so.id)
    if (!to || to.total !== Number(so.total_amount) || to.number !== so.invoice_number) {
      perOrderMismatches++
    }
  }

  const financial = [
    { component: 'Total transaksi', source: srcOrderTotal, target: tgtOrderTotal, diff: tgtOrderTotal - srcOrderTotal },
    { component: 'Total pembayaran', source: srcPaidTotal, target: tgtPaidTotal, diff: tgtPaidTotal - srcPaidTotal },
    { component: 'Total piutang', source: srcReceivable, target: tgtReceivable, diff: tgtReceivable - srcReceivable },
    { component: 'Kas masuk', source: srcCashIn, target: tgtCashIn, diff: tgtCashIn - srcCashIn },
    { component: 'Kas keluar', source: srcCashOut, target: tgtCashOut, diff: tgtCashOut - srcCashOut },
    { component: 'Saldo akhir kas', source: srcCashIn - srcCashOut, target: tgtCashIn - tgtCashOut, diff: (tgtCashIn - tgtCashOut) - (srcCashIn - srcCashOut) },
  ]

  const entities = [
    { entity: 'businesses', source: (source.businesses ?? []).length, target: (targetState.businesses ?? []).length },
    { entity: 'employees', source: (source.employees ?? []).length, target: (targetState.employees ?? []).length },
    { entity: 'customers', source: (source.customers ?? []).length, target: (targetState.customers ?? []).length },
    { entity: 'services', source: (source.services ?? []).length, target: (targetState.services ?? []).length },
    { entity: 'inventory', source: (source.inventory ?? []).length, target: (targetState.inventory ?? []).length },
    { entity: 'orders', source: (source.orders ?? []).length, target: (targetState.orders ?? []).length },
    { entity: 'cash', source: (source.cash ?? []).length, target: (targetState.cash ?? []).length },
    { entity: 'attendance', source: (source.attendance ?? []).length, target: (targetState.attendance ?? []).length },
    { entity: 'movements', source: (source.movements ?? []).length, target: (targetState.movements ?? []).length },
  ].map((e) => ({ ...e, diff: e.target - e.source }))

  const ok =
    perOrderMismatches === 0 &&
    financial.every((f) => f.diff === 0) &&
    entities.every((e) => e.diff === 0) &&
    tgtStockTotal === srcStockTotal &&
    storageReport.failed === 0

  return {
    ok,
    perOrderMismatches,
    stockBalance: { source: srcStockTotal, target: tgtStockTotal, diff: Math.round((tgtStockTotal - srcStockTotal) * 1000) / 1000 },
    storage: storageReport,
    financial,
    entities,
  }
}

/**
 * Menjalankan siklus migrasi lokal dengan dukungan:
 * - Idempotency (checkpoint + hash per ID; deteksi konflik payload jika ID sama isi beda)
 * - Batch checkpoint & resume (failAfterBatch untuk uji recovery drill)
 * - Copy-only storage migration dengan verifikasi SHA-256
 */
export function runLocalMigration({
  mode = 'DRY_RUN',
  env = process.env.APPLICATION_ENV ?? 'local-test',
  source,
  sourcePath = '',
  sourceStorageDir = '',
  targetDir = '',
  batchSize = 500,
  failAfterBatch = 0,
}) {
  const t0 = Date.now()
  const safety = validateMigrationSafety({ mode, env, sourcePath, targetPath: targetDir })
  if (!safety.ok) {
    return { ok: false, mode, blocked: true, errors: safety.errors }
  }

  const tExtractStart = Date.now()
  const quality = detectSourceConflicts(source, sourceStorageDir)
  const extractMs = Date.now() - tExtractStart

  if (mode === 'PLAN' || mode === 'VALIDATE') {
    return {
      ok: true,
      mode,
      counts: quality.counts,
      conflicts: quality.conflicts,
      timings: { extractMs, totalMs: Date.now() - t0 },
    }
  }

  const tTransformStart = Date.now()
  const transformed = transformLegacyDataset(source)
  const transformMs = Date.now() - tTransformStart

  if (mode === 'DRY_RUN') {
    const reconciliation = reconcileMigration(source, transformed, {
      verified: (source.attachments ?? []).length - quality.conflicts.filter((c) => c.entity === 'attachment').length,
      missing: quality.conflicts.filter((c) => c.entity === 'attachment').length,
      failed: 0,
    })
    return {
      ok: reconciliation.ok,
      mode,
      persisted: false,
      counts: quality.counts,
      conflicts: quality.conflicts,
      reconciliation,
      timings: { extractMs, transformMs, loadMs: 0, storageMs: 0, totalMs: Date.now() - t0 },
    }
  }

  if (mode === 'RECONCILE' || mode === 'VERIFY') {
    const targetDbPath = targetDir ? path.join(targetDir, 'target-state.json') : ''
    if (!targetDbPath || !fs.existsSync(targetDbPath)) {
      return {
        ok: false,
        mode,
        persisted: false,
        errors: [`Mode ${mode} membutuhkan target-state.json yang sudah ada di --target.`],
      }
    }
    const existingTarget = JSON.parse(fs.readFileSync(targetDbPath, 'utf8')).state ?? {}
    const targetStorageRoot = path.join(targetDir, 'storage')
    const storageReport = { verified: 0, missing: 0, failed: 0 }
    for (const att of transformed.attachments) {
      const srcFile = sourceStorageDir ? path.join(sourceStorageDir, att.sourcePath) : ''
      const dstFile = path.join(targetStorageRoot, att.targetKey)
      if (!srcFile || !fs.existsSync(srcFile) || !fs.existsSync(dstFile)) {
        storageReport.missing++
        continue
      }
      const srcSha = sha256Buffer(fs.readFileSync(srcFile))
      const dstSha = sha256Buffer(fs.readFileSync(dstFile))
      if (srcSha === dstSha) storageReport.verified++
      else storageReport.failed++
    }
    const tRecStart = Date.now()
    const reconciliation = reconcileMigration(source, existingTarget, storageReport)
    const reconcileMs = Date.now() - tRecStart
    return {
      ok: reconciliation.ok,
      mode,
      persisted: false,
      counts: quality.counts,
      conflicts: quality.conflicts,
      reconciliation,
      timings: { extractMs, transformMs, loadMs: 0, storageMs: 0, reconcileMs, totalMs: Date.now() - t0 },
    }
  }

  // APPLY_TEST: tulis ke target terisolasi dengan checkpoint, idempotency, & copy-only storage
  const tLoadStart = Date.now()
  fs.mkdirSync(targetDir, { recursive: true })
  const checkpointPath = path.join(targetDir, 'checkpoint.json')
  const targetDbPath = path.join(targetDir, 'target-state.json')

  const checkpoint = fs.existsSync(checkpointPath)
    ? JSON.parse(fs.readFileSync(checkpointPath, 'utf8'))
    : { hashes: {}, completedBatches: 0 }

  const existingState = fs.existsSync(targetDbPath)
    ? JSON.parse(fs.readFileSync(targetDbPath, 'utf8')).state
    : {
        businesses: [],
        employees: [],
        customers: [],
        services: [],
        inventory: [],
        orders: [],
        cash: [],
        attendance: [],
        movements: [],
      }

  const runtimeConflicts = []
  const entityKeys = ['businesses', 'employees', 'customers', 'services', 'inventory', 'orders', 'cash', 'attendance', 'movements']

  let batchCounter = 0
  let insertedCount = 0
  let skippedDuplicateCount = 0

  for (const key of entityKeys) {
    const rows = transformed[key] ?? []
    const existingList = existingState[key] ?? []
    const existingById = new Map(existingList.map((r) => [r.id, r]))

    for (let i = 0; i < rows.length; i += batchSize) {
      batchCounter++
      const batch = rows.slice(i, i + batchSize)
      for (const row of batch) {
        const ckKey = `${key}:${row.id}`
        const rowHash = sha256Json(row)
        if (existingById.has(row.id)) {
          if (checkpoint.hashes[ckKey] && checkpoint.hashes[ckKey] !== rowHash) {
            runtimeConflicts.push({
              id: `CONF-TARGET-${ckKey}`,
              entity: key,
              sourceRef: row.id,
              issue: 'ID sudah ada di target dengan isi berbeda — tidak ditimpa diam-diam',
              severity: 'HIGH',
              action: 'MANUAL_REVIEW',
            })
          } else {
            skippedDuplicateCount++
          }
          continue
        }
        existingList.push(row)
        existingById.set(row.id, row)
        checkpoint.hashes[ckKey] = rowHash
        insertedCount++
      }
      existingState[key] = existingList
      checkpoint.completedBatches = batchCounter

      // Simpan checkpoint & state per batch agar aman bila terputus di tengah
      fs.writeFileSync(targetDbPath, JSON.stringify({ version: 2, state: existingState }), { mode: 0o600 })
      fs.writeFileSync(checkpointPath, JSON.stringify(checkpoint), { mode: 0o600 })

      if (failAfterBatch > 0 && batchCounter >= failAfterBatch) {
        return {
          ok: false,
          mode,
          interrupted: true,
          completedBatches: batchCounter,
          insertedCount,
          skippedDuplicateCount,
          message: `Simulasi gangguan pada batch ke-${batchCounter}. Jalankan ulang untuk resume dari checkpoint.`,
          timings: { extractMs, transformMs, loadMs: Date.now() - tLoadStart, totalMs: Date.now() - t0 },
        }
      }
    }
  }
  const loadMs = Date.now() - tLoadStart

  // Storage migration: COPY ONLY + SHA-256 verification
  const tStorageStart = Date.now()
  const storageReport = { verified: 0, missing: 0, failed: 0, files: [] }
  const targetStorageRoot = path.join(targetDir, 'storage')
  for (const att of transformed.attachments) {
    const srcFile = sourceStorageDir ? path.join(sourceStorageDir, att.sourcePath) : ''
    if (!srcFile || !fs.existsSync(srcFile)) {
      storageReport.missing++
      continue
    }
    const dstFile = path.join(targetStorageRoot, att.targetKey)
    fs.mkdirSync(path.dirname(dstFile), { recursive: true })
    const srcSha = sha256Buffer(fs.readFileSync(srcFile))
    if (!fs.existsSync(dstFile)) {
      fs.copyFileSync(srcFile, dstFile)
      fs.chmodSync(dstFile, 0o600)
    }
    const dstSha = sha256Buffer(fs.readFileSync(dstFile))
    if (srcSha === dstSha) {
      storageReport.verified++
      storageReport.files.push({ id: att.id, targetKey: att.targetKey, sha256: dstSha })
    } else {
      storageReport.failed++
    }
  }
  const storageMs = Date.now() - tStorageStart

  const tRecStart = Date.now()
  const reconciliation = reconcileMigration(source, existingState, {
    verified: storageReport.verified,
    missing: storageReport.missing,
    failed: storageReport.failed,
  })
  const reconcileMs = Date.now() - tRecStart

  const manifest = {
    migrationId: `mig-${new Date().toISOString().replace(/[:.]/g, '-')}`,
    mode,
    completedAt: new Date().toISOString(),
    insertedCount,
    skippedDuplicateCount,
    conflicts: [...quality.conflicts, ...runtimeConflicts],
    reconciliation,
    timings: { extractMs, transformMs, loadMs, storageMs, reconcileMs, totalMs: Date.now() - t0 },
  }
  fs.writeFileSync(path.join(targetDir, 'migration-manifest.json'), JSON.stringify(manifest, null, 2), { mode: 0o600 })

  return {
    ok: reconciliation.ok && runtimeConflicts.length === 0,
    mode,
    persisted: true,
    insertedCount,
    skippedDuplicateCount,
    conflicts: manifest.conflicts,
    reconciliation,
    timings: manifest.timings,
  }
}
