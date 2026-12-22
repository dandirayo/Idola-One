import fs from 'node:fs'
import path from 'node:path'
import { sha256Hex } from './crypto.mjs'

const RULES = {
  attendance_selfie: { maxBytes: 150 * 1024, mimes: ['image/jpeg', 'image/png', 'image/webp'] },
  receipt_proof: { maxBytes: 5 * 1024 * 1024, mimes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] },
  logo: { maxBytes: 1 * 1024 * 1024, mimes: ['image/jpeg', 'image/png', 'image/webp'] },
  document: { maxBytes: 5 * 1024 * 1024, mimes: ['application/pdf', 'image/jpeg', 'image/png'] },
}

const EXT_MAP = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
}

function matchesMagic(mime, buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 4) return false
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  if (mime === 'image/png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
  if (mime === 'image/webp') return buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46
  if (mime === 'application/pdf') return buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46
  return false
}

export function createPrivateStorage(rootDir) {
  const resolvedRoot = path.resolve(rootDir)
  fs.mkdirSync(resolvedRoot, { recursive: true })

  return {
    save({ businessId, kind, fileId, mimeType, buffer }) {
      const rule = RULES[kind]
      if (!rule) return { ok: false, error: 'Kategori file tidak dikenal.' }
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(businessId) || !/^[a-zA-Z0-9_-]{1,64}$/.test(fileId)) {
        return { ok: false, error: 'Identifier bisnis atau file tidak valid.' }
      }
      if (!rule.mimes.includes(mimeType)) {
        return { ok: false, error: `Tipe file ${mimeType} tidak diizinkan.` }
      }
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        return { ok: false, error: 'File kosong.' }
      }
      if (buffer.length > rule.maxBytes) {
        return { ok: false, error: `Ukuran file melebihi batas maksimal (${Math.round(rule.maxBytes / 1024)} KB).` }
      }
      if (!matchesMagic(mimeType, buffer)) {
        return { ok: false, error: 'Isi file tidak cocok dengan tipe MIME yang diklaim.' }
      }

      const ext = EXT_MAP[mimeType]
      const storageKey = `${businessId}/${kind}/${fileId}.${ext}`
      const fullPath = path.resolve(resolvedRoot, storageKey)
      if (!fullPath.startsWith(resolvedRoot + path.sep)) {
        return { ok: false, error: 'Jalur penyimpanan tidak diizinkan.' }
      }

      fs.mkdirSync(path.dirname(fullPath), { recursive: true })
      fs.writeFileSync(fullPath, buffer, { mode: 0o600 })
      return {
        ok: true,
        storageKey,
        sizeBytes: buffer.length,
        sha256: sha256Hex(buffer),
      }
    },

    read(storageKey) {
      const fullPath = path.resolve(resolvedRoot, storageKey)
      if (!fullPath.startsWith(resolvedRoot + path.sep) || !fs.existsSync(fullPath)) {
        return null
      }
      return fs.readFileSync(fullPath)
    },

    isHealthy() {
      try {
        fs.accessSync(resolvedRoot, fs.constants.R_OK | fs.constants.W_OK)
        return true
      } catch {
        return false
      }
    },
  }
}
