#!/usr/bin/env node
/**
 * Idola One — Isolated Local Restore & Reconciliation Script (Development 5)
 *
 * Fitur keselamatan:
 * - MENOLAK target production secara default (APPLICATION_ENV=production atau path /var/lib/idola-one).
 * - TIDAK PERNAH menimpa direktori target yang sudah ada (wajib direktori baru kosong).
 * - Memverifikasi SHA-256 snapshot + seluruh file attachment sebelum & sesudah restore.
 * - Menghasilkan laporan rekonsiliasi metrik (selisih harus 0 untuk semua komponen).
 *
 * Contoh pemakaian (LOCAL TESTING ONLY):
 *   node scripts/restore-local.mjs --backup /tmp/idola-backups/idola-backup-... --target /tmp/idola-restore-drill-1
 */

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2)
      out[k] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true'
    }
  }
  return out
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256')
  hash.update(fs.readFileSync(filePath))
  return hash.digest('hex')
}

function summarizeSnapshot(parsed) {
  const s = parsed.state ?? {}
  const orders = Array.isArray(s.orders) ? s.orders : []
  const activeOrders = orders.filter((o) => o.status !== 'cancelled')
  const totalOrdersAmount = activeOrders.reduce((acc, o) => acc + (Number(o.total) || 0), 0)
  const paymentCount = orders.reduce((acc, o) => acc + (Array.isArray(o.payments) ? o.payments.length : 0), 0)
  const totalPaidAmount = activeOrders.reduce(
    (acc, o) => acc + (Array.isArray(o.payments) ? o.payments.reduce((p, x) => p + (Number(x.amount) || 0), 0) : 0),
    0,
  )
  const cash = Array.isArray(s.cash) ? s.cash : []
  const cashBalance = cash.reduce((acc, e) => acc + ((e.direction ?? e.type) === 'in' ? Number(e.amount) || 0 : -(Number(e.amount) || 0)), 0)
  const inventory = Array.isArray(s.inventory) ? s.inventory : []
  const stockBalance = Math.round(inventory.reduce((acc, i) => acc + (Number(i.stock) || 0), 0) * 1000) / 1000
  return {
    customers: Array.isArray(s.customers) ? s.customers.length : 0,
    employees: Array.isArray(s.employees) ? s.employees.length : 0,
    orders: orders.length,
    payments: paymentCount,
    totalOrdersAmount,
    totalPaidAmount,
    receivables: Math.max(0, totalOrdersAmount - totalPaidAmount),
    cashBalance,
    attendance: Array.isArray(s.attendance) ? s.attendance.length : 0,
    inventory: inventory.length,
    movements: Array.isArray(s.movements) ? s.movements.length : 0,
    stockBalance,
    requests: Array.isArray(s.requests) ? s.requests.length : 0,
  }
}

function main() {
  const startedAt = Date.now()
  const args = parseArgs(process.argv.slice(2))
  const backupDir = args.backup
  const targetDir = args.target

  if ((process.env.APPLICATION_ENV ?? '').toLowerCase() === 'production') {
    console.error('[BLOCKED] Restore script menolak eksekusi saat APPLICATION_ENV=production.')
    process.exit(3)
  }
  if (!backupDir || !targetDir) {
    console.error('[ERROR] Argumen wajib: --backup <backup-dir> --target <new-isolated-dir>')
    process.exit(1)
  }
  const resolvedTarget = path.resolve(targetDir)
  if (/^\/(var\/lib\/idola-one|opt\/idola-one|srv\/|etc\/)/.test(resolvedTarget)) {
    console.error('[BLOCKED] Target restore mengarah ke direktori sistem/produksi — ditolak demi keselamatan.')
    process.exit(3)
  }
  if (fs.existsSync(resolvedTarget)) {
    console.error('[BLOCKED] Direktori target sudah ada. Wajib gunakan direktori baru kosong agar tidak menimpa data aktif.')
    process.exit(3)
  }

  const manifestPath = path.join(backupDir, 'manifest.json')
  if (!fs.existsSync(manifestPath)) {
    console.error('[ERROR] manifest.json tidak ditemukan di direktori backup.')
    process.exit(1)
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const sourceSnapshot = path.join(backupDir, manifest.snapshotFile ?? 'snapshot.json')
  if (!fs.existsSync(sourceSnapshot)) {
    console.error('[ERROR] File snapshot tidak ditemukan di direktori backup.')
    process.exit(1)
  }

  // 1. Verifikasi integritas SHA-256 sebelum restore
  const actualSha = sha256File(sourceSnapshot)
  if (actualSha !== manifest.snapshotSha256) {
    console.error('[ERROR] Checksum SHA-256 snapshot tidak cocok (file backup rusak). Restore dibatalkan.')
    process.exit(4)
  }

  // 2. Restore ke target baru terisolasi
  fs.mkdirSync(resolvedTarget, { recursive: true })
  const restoredSnapshotPath = path.join(resolvedTarget, 'snapshot.json')
  fs.copyFileSync(sourceSnapshot, restoredSnapshotPath)

  // 3. Restore & verifikasi seluruh attachment
  const attachments = Array.isArray(manifest.attachments) ? manifest.attachments : []
  let verifiedAttachments = 0
  for (const att of attachments) {
    const srcAtt = path.join(backupDir, 'storage', att.path)
    const dstAtt = path.join(resolvedTarget, 'storage', att.path)
    if (!fs.existsSync(srcAtt)) {
      console.error(`[ERROR] Attachment hilang dari backup: ${att.path}`)
      process.exit(4)
    }
    if (sha256File(srcAtt) !== att.sha256) {
      console.error(`[ERROR] Checksum SHA-256 attachment rusak: ${att.path}`)
      process.exit(4)
    }
    fs.mkdirSync(path.dirname(dstAtt), { recursive: true })
    fs.copyFileSync(srcAtt, dstAtt)
    if (sha256File(dstAtt) !== att.sha256) {
      console.error(`[ERROR] Verifikasi pasca-restore gagal pada attachment: ${att.path}`)
      process.exit(4)
    }
    verifiedAttachments++
  }

  // 4. Rekonsiliasi data lengkap pasca-restore
  const restoredParsed = JSON.parse(fs.readFileSync(restoredSnapshotPath, 'utf8'))
  const afterMetrics = summarizeSnapshot(restoredParsed)
  const beforeMetrics = manifest.metrics ?? {}
  const reconciliation = Object.keys(beforeMetrics).map((key) => {
    const before = beforeMetrics[key]
    const after = afterMetrics[key]
    const diff = Math.round((after - before) * 1000) / 1000
    return { component: key, before, after, diff, ok: diff === 0 }
  })
  const allMatch = reconciliation.every((r) => r.ok) && verifiedAttachments === attachments.length

  console.log(
    JSON.stringify(
      {
        status: allMatch ? 'ok' : 'mismatch',
        operation: 'restore-local',
        backupId: manifest.backupId,
        restoredTo: resolvedTarget,
        snapshotVerified: true,
        attachmentsVerified: `${verifiedAttachments}/${attachments.length}`,
        reconciliationOk: allMatch,
        reconciliation,
        durationMs: Date.now() - startedAt,
      },
      null,
      2,
    ),
  )

  if (!allMatch) process.exit(5)
}

main()
