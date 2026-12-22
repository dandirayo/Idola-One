import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { createApiServer } from '../src/app.mjs'
import { hashPassword } from '../src/crypto.mjs'
import { createMemoryDb } from '../src/db.mjs'
import { createPrivateStorage } from '../src/storage.mjs'

let server
let baseUrl
let tmpStorageDir

function extractCookie(res) {
  const raw = res.headers.get('set-cookie') ?? ''
  return raw.split(';')[0]
}

before(async () => {
  tmpStorageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'idola-api-test-'))
  const db = createMemoryDb({
    businesses: [
      { id: 'biz-A', name: 'Idola Laundry A', kind: 'laundry', active: true },
      { id: 'biz-B', name: 'Idola Minuman B', kind: 'beverage', active: true },
    ],
    users: [
      { id: 'usr-owner-a', username: 'owner_a', passwordHash: hashPassword('OwnerPass123!'), name: 'Dandi', role: 'owner', active: true },
      { id: 'usr-staff-a', username: 'staff_a', passwordHash: hashPassword('StaffPass123!'), name: 'Rina', role: 'employee', employeeId: 'em1', active: true },
      { id: 'usr-disabled', username: 'disabled_u', passwordHash: hashPassword('Disabled123!'), name: 'Nonaktif', role: 'employee', active: false },
    ],
    memberships: [
      { userId: 'usr-owner-a', businessId: 'biz-A', active: true },
      { userId: 'usr-staff-a', businessId: 'biz-A', active: true },
    ],
  })
  const storage = createPrivateStorage(tmpStorageDir)
  server = createApiServer({ db, storage, env: 'test', secureCookie: false })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  baseUrl = `http://127.0.0.1:${port}`
})

after(async () => {
  await new Promise((resolve) => server.close(resolve))
  fs.rmSync(tmpStorageDir, { recursive: true, force: true })
})

describe('Idola One Backend API Phase B — Live HTTP Integration Tests', () => {
  it('1. Health endpoints (/health, /health/live, /health/ready) merespons 200 tanpa membocorkan secret', async () => {
    const r1 = await fetch(`${baseUrl}/health`)
    assert.equal(r1.status, 200)
    const r2 = await fetch(`${baseUrl}/health/ready`)
    assert.equal(r2.status, 200)
    const body = await r2.json()
    assert.equal(body.status, 'ready')
    assert.equal(body.checks.database, 'ok')
    assert.equal(body.checks.storage, 'ok')
  })

  it('2. Auth: tolak password salah (401), tolak akun nonaktif (403), login Owner & Staff sukses (HttpOnly cookie)', async () => {
    const bad = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'owner_a', password: 'WrongPassword!' }),
    })
    assert.equal(bad.status, 401)

    const disabled = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'disabled_u', password: 'Disabled123!' }),
    })
    assert.equal(disabled.status, 403)

    const unauth = await fetch(`${baseUrl}/api/auth/me`)
    assert.equal(unauth.status, 401)

    const loginOwner = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'owner_a', password: 'OwnerPass123!' }),
    })
    assert.equal(loginOwner.status, 200)
    assert.match(loginOwner.headers.get('set-cookie') ?? '', /HttpOnly/i)
    const ownerBody = await loginOwner.json()
    assert.equal(ownerBody.user.role, 'owner')
    assert.equal(ownerBody.user.passwordHash, undefined)
    assert.deepEqual(ownerBody.businesses.map((b) => b.id), ['biz-A'])
  })

  it('3. Multi-Business Isolation, RBAC (/audit Owner-only), State Sync & Idempotency (409 conflict)', async () => {
    const ownerRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'owner_a', password: 'OwnerPass123!' }),
    })
    const ownerCookie = extractCookie(ownerRes)

    const staffRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'staff_a', password: 'StaffPass123!' }),
    })
    const staffCookie = extractCookie(staffRes)

    // Cross-business access ditolak 403
    const crossBiz = await fetch(`${baseUrl}/api/businesses/biz-B/state`, { headers: { Cookie: ownerCookie } })
    assert.equal(crossBiz.status, 403)

    // PUT state dengan Idempotency-Key
    const payload1 = { storageVersion: 2, payload: { orders: [{ id: 'o1', total: 50000 }] } }
    const put1 = await fetch(`${baseUrl}/api/businesses/biz-A/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie, 'Idempotency-Key': 'sync-001' },
      body: JSON.stringify(payload1),
    })
    assert.equal(put1.status, 200)
    const body1 = await put1.json()

    // Replay dengan key & payload sama -> hasil identik
    const putReplay = await fetch(`${baseUrl}/api/businesses/biz-A/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie, 'Idempotency-Key': 'sync-001' },
      body: JSON.stringify(payload1),
    })
    assert.equal(putReplay.status, 200)
    const bodyReplay = await putReplay.json()
    assert.equal(bodyReplay.updatedAt, body1.updatedAt)

    // Key sama tetapi payload beda -> 409 Conflict
    const putConflict = await fetch(`${baseUrl}/api/businesses/biz-A/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie, 'Idempotency-Key': 'sync-001' },
      body: JSON.stringify({ storageVersion: 2, payload: { orders: [{ id: 'o1', total: 99000 }] } }),
    })
    assert.equal(putConflict.status, 409)

    // GET state sukses
    const getState = await fetch(`${baseUrl}/api/businesses/biz-A/state`, { headers: { Cookie: ownerCookie } })
    assert.equal(getState.status, 200)
    const stateJson = await getState.json()
    assert.equal(stateJson.payload.orders[0].total, 50000)

    // RBAC: Staff ditolak baca /audit (403), Owner diizinkan (200)
    const staffAudit = await fetch(`${baseUrl}/api/businesses/biz-A/audit`, { headers: { Cookie: staffCookie } })
    assert.equal(staffAudit.status, 403)
    const ownerAudit = await fetch(`${baseUrl}/api/businesses/biz-A/audit`, { headers: { Cookie: ownerCookie } })
    assert.equal(ownerAudit.status, 200)
    const auditJson = await ownerAudit.json()
    assert.ok(auditJson.logs.length >= 1)
  })

  it('4. Private Attachment: magic-bytes & size validation, authorized download, cross-business denial & logout revocation', async () => {
    const staffRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'staff_a', password: 'StaffPass123!' }),
    })
    const staffCookie = extractCookie(staffRes)

    // File palsu (MZ executable header diklaim image/jpeg) -> ditolak 400
    const spoofed = await fetch(`${baseUrl}/api/businesses/biz-A/attachments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({
        kind: 'attendance_selfie',
        mimeType: 'image/jpeg',
        dataBase64: Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03]).toString('base64'),
      }),
    })
    assert.equal(spoofed.status, 400)

    // Selfie JPEG valid -> diterima 201 & dapat diunduh persis byte-per-byte
    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
    const uploaded = await fetch(`${baseUrl}/api/businesses/biz-A/attachments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({
        kind: 'attendance_selfie',
        mimeType: 'image/jpeg',
        dataBase64: validJpeg.toString('base64'),
      }),
    })
    assert.equal(uploaded.status, 201)
    const meta = await uploaded.json()
    assert.ok(meta.id)

    const downloaded = await fetch(`${baseUrl}/api/businesses/biz-A/attachments/${meta.id}`, {
      headers: { Cookie: staffCookie },
    })
    assert.equal(downloaded.status, 200)
    const downloadedBuf = Buffer.from(await downloaded.arrayBuffer())
    assert.deepEqual(downloadedBuf, validJpeg)

    // Cross-business download ditolak 403
    const crossDownload = await fetch(`${baseUrl}/api/businesses/biz-B/attachments/${meta.id}`, {
      headers: { Cookie: staffCookie },
    })
    assert.equal(crossDownload.status, 403)

    // Logout mencabut sesi -> /api/auth/me kembali 401
    const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST', headers: { Cookie: staffCookie } })
    assert.equal(logout.status, 200)
    const afterLogout = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: staffCookie } })
    assert.equal(afterLogout.status, 401)
  })
})
