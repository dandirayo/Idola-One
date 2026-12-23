// Klien HTTP resmi untuk Backend Self-Hosted Idola One (/api/*).
// Aktif otomatis ketika build disetel dengan VITE_API_ENABLED=true (VPS Staging/Production).

import type { Role } from './access'

export interface ApiUser {
  id: string
  username: string
  name: string
  role: Role
  employeeId?: string
}

export interface ApiBusiness {
  id: string
  name: string
  kind: 'laundry' | 'beverage'
  active: boolean
}

export const APP_VERSION = 'v1.0.0'

export function isBackendMode(): boolean {
  return import.meta.env.VITE_API_ENABLED === 'true'
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  try {
    const res = await fetch(path, {
      credentials: 'include',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    })
    const json = (await res.json().catch(() => ({}))) as T & { error?: string }
    if (!res.ok) {
      return { ok: false, status: res.status, error: json.error ?? `Permintaan gagal (${res.status}).` }
    }
    return { ok: true, status: res.status, data: json }
  } catch {
    return { ok: false, status: 0, error: 'Tidak dapat terhubung ke server. Periksa koneksi internet.' }
  }
}

export function apiLogin(username: string, password: string) {
  return apiRequest<{ user: ApiUser; businesses: ApiBusiness[] }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}

export function apiMe() {
  return apiRequest<{ user: ApiUser; businesses: ApiBusiness[] }>('/api/auth/me')
}

export function apiLogout() {
  return apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
}

export function apiFetchState(businessId: string) {
  return apiRequest<{ businessId: string; storageVersion: number; payload: unknown; updatedAt: string }>(
    `/api/businesses/${encodeURIComponent(businessId)}/state`,
  )
}

export function apiSaveState(businessId: string, storageVersion: number, payload: unknown, idempotencyKey: string) {
  return apiRequest<{ ok: boolean; updatedAt: string; storageVersion: number }>(
    `/api/businesses/${encodeURIComponent(businessId)}/state`,
    {
      method: 'PUT',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ storageVersion, payload }),
    },
  )
}
