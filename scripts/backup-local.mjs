#!/usr/bin/env node
/**
 * Idola One — Isolated Local Backup Script (Development 5)
 *
 * Fitur keselamatan:
 * - Validasi argumen & environment (tanpa mencetak secret).
 * - Lockfile mencegah 2 backup berjalan bersamaan.
 * - Tidak pernah menimpa backup lama yang valid bila proses gagal (staging dir → atomic rename).
 * - Menghitung SHA-256 untuk snapshot data + seluruh file attachment sintetis.
 * - Menulis manifest.json lengkap dengan versi aplikasi, versi storage, ringkasan metrik, dan checksum.
 *
 * Contoh pemakaian (LOCAL TESTING ONLY):
 *   node scripts/backup-local.mjs --source /tmp/idola-fixture/snapshot.json --storage /tmp/idola-fixture/storage --dest /tmp/idola-backups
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

function walkFiles(dir, baseDir = dir) {
  if (!dir || !fs.existsSync(dir)) return []
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, baseDir))
    } else if (entry.isFile()) {
      results.push({ rel: path.relative(baseDir, full), full })
    }
  }
  return results.sort((a, b) => a.rel.localeCompare(b.rel))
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
  const sourceFile = args.source
  const storageDir = args.storage ?? ''
  const destRoot = args.dest

  if ((process.env.APPLICATION_ENV ?? '').toLowerCase() === 'production') {
    console.error('[BLOCKED] backup-local.mjs menolak eksekusi saat APPLICATION_ENV=production.')
    process.exit(3)
  }
  if (!sourceFile || !destRoot) {
    console.error('[ERROR] Argumen wajib: --source <snapshot.json> --dest <backup-dir> [--storage <storage-dir>]')
    process.exit(1)
  }
  if (!fs.existsSync(sourceFile)) {
    console.error('[ERROR] File snapshot sumber tidak ditemukan.')
    process.exit(1)
  }

  fs.mkdirSync(destRoot, { recursive: true })
  const lockPath = path.join(destRoot, '.backup.lock')
  let lockFd
  try {
    lockFd = fs.openSync(lockPath, 'wx')
    fs.writeFileSync(lockFd, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }))
  } catch {
    console.error('[ERROR] Backup lain sedang berjalan (lockfile aktif). Operasi dibatalkan dengan aman.')
    process.exit(2)
  }

  const backupId = `idola-backup-${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}`
  const stagingDir = path.join(destRoot, `.staging-${backupId}`)
  const finalDir = path.join(destRoot, backupId)

  try {
    // Cek kapasitas disk (jika didukung Node >= 18.15 fs.statfsSync)
    if (typeof fs.statfsSync === 'function') {
      const stat = fs.statfsSync(destRoot)
      const freeBytes = stat.bavail * stat.bsize
      if (freeBytes < 10 * 1024 * 1024) {
        throw new Error('Kapasitas disk tujuan terlalu rendah (< 10 MB tersedia).')
      }
    }

    const rawSnapshot = fs.readFileSync(sourceFile, 'utf8')
    const parsed = JSON.parse(rawSnapshot)
    if (!parsed || typeof parsed !== 'object' || typeof parsed.version !== 'number' || !parsed.state) {
      throw new Error('Format snapshot sumber bukan backup Idola One yang valid.')
    }

    fs.mkdirSync(stagingDir, { recursive: true })
    const outSnapshot = path.join(stagingDir, 'snapshot.json')
    fs.writeFileSync(outSnapshot, rawSnapshot, { mode: 0o600 })
    const snapshotSha256 = sha256File(outSnapshot)

    const attachments = walkFiles(storageDir)
    const attachmentManifest = []
    if (attachments.length > 0) {
      const outStorage = path.join(stagingDir, 'storage')
      for (const file of attachments) {
        const target = path.join(outStorage, file.rel)
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.copyFileSync(file.full, target)
        fs.chmodSync(target, 0o600)
        attachmentManifest.push({
          path: file.rel,
          sizeBytes: fs.statSync(target).size,
          sha256: sha256File(target),
        })
      }
    }

    const pkgPath = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../package.json')
    const appVersion = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version : 'unknown'

    const manifest = {
      backupId,
      createdAt: new Date().toISOString(),
      environment: process.env.APPLICATION_ENV ?? 'local-isolated',
      appVersion,
      storageVersion: parsed.version,
      snapshotFile: 'snapshot.json',
      snapshotBytes: fs.statSync(outSnapshot).size,
      snapshotSha256,
      attachmentCount: attachmentManifest.length,
      attachments: attachmentManifest,
      metrics: summarizeSnapshot(parsed),
      durationMs: Date.now() - startedAt,
    }

    fs.writeFileSync(path.join(stagingDir, 'manifest.json'), JSON.stringify(manifest, null, 2), { mode: 0o600 })
    fs.renameSync(stagingDir, finalDir)

    console.log(
      JSON.stringify({
        status: 'ok',
        operation: 'backup-local',
        backupId,
        backupDir: finalDir,
        snapshotBytes: manifest.snapshotBytes,
        snapshotSha256,
        attachmentCount: manifest.attachmentCount,
        durationMs: manifest.durationMs,
      }),
    )
  } catch (err) {
    if (fs.existsSync(stagingDir)) fs.rmSync(stagingDir, { recursive: true, force: true })
    console.error(JSON.stringify({ status: 'error', operation: 'backup-local', message: err instanceof Error ? err.message : String(err) }))
    process.exit(1)
  } finally {
    if (lockFd !== undefined) fs.closeSync(lockFd)
    if (fs.existsSync(lockPath)) fs.unlinkSync(lockPath)
  }
}

main()
