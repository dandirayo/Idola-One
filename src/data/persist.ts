// Penyimpanan data pratinjau di browser (localStorage). Jembatan sampai backend ada:
// data bertahan saat halaman dimuat ulang, tetapi hanya di satu browser dan perangkat.
// Semua akses dibungkus try/catch (mode privat, kuota penuh, penyimpanan diblokir).

import { apiFetchState, apiSaveState, isBackendMode } from '@/lib/api'
import type { State } from './store'

export const STORAGE_KEY = 'idola-one:data:v1'
export const STORAGE_VERSION = 2 // 2: katalog layanan asli
const SAVE_DELAY_MS = 300

export function serializeState(state: State): string {
  return JSON.stringify({ version: STORAGE_VERSION, state })
}

/** Normalisasi non-destruktif untuk data historis dengan field opsional null/hilang tanpa mengubah ID atau nominal sah. */
function normalizeHydratedState(s: State): State {
  return {
    ...s,
    customers: s.customers.map((c) => ({
      ...c,
      name: typeof c.name === 'string' ? c.name : '',
      phone: typeof c.phone === 'string' ? c.phone : '',
      active: typeof c.active === 'boolean' ? c.active : true,
    })),
    services: s.services.map((sv) => ({
      ...sv,
      active: typeof sv.active === 'boolean' ? sv.active : true,
    })),
    orders: s.orders.map((o) => {
      const items = Array.isArray(o.items) ? o.items : []
      const payments = Array.isArray(o.payments) ? o.payments : []
      return {
        ...o,
        customerName: typeof o.customerName === 'string' ? o.customerName : '',
        customerPhone: typeof o.customerPhone === 'string' ? o.customerPhone : '',
        note: typeof o.note === 'string' ? o.note : '',
        skipMinKg: Boolean(o.skipMinKg),
        items,
        payments,
      }
    }),
    cash: s.cash.map((e) => ({
      ...e,
      category: typeof e.category === 'string' && e.category ? e.category : 'Lainnya',
      description: typeof e.description === 'string' ? e.description : '',
    })),
    attendance: s.attendance.map((a) => ({
      ...a,
      lateMinutes: typeof a.lateMinutes === 'number' && Number.isFinite(a.lateMinutes) ? a.lateMinutes : 0,
      source: a.source === 'manual' ? 'manual' : 'selfie',
      note: typeof a.note === 'string' ? a.note : '',
    })),
    inventory: s.inventory.map((i) => ({
      ...i,
      active: typeof i.active === 'boolean' ? i.active : true,
    })),
    movements: s.movements.map((m) => ({
      ...m,
      note: typeof m.note === 'string' ? m.note : '',
    })),
  }
}

/** Menggabungkan data tersimpan ke data contoh. Versi v1 dimigrasikan non-destruktif; rusak atau versi lebih baru memakai data contoh. */
export function hydrateState(raw: string | null, seed: State): State {
  if (!raw) return seed
  try {
    const parsed = JSON.parse(raw) as { version?: number; state?: Record<string, unknown> }
    const version = parsed.version
    if (
      typeof version !== 'number' ||
      !Number.isInteger(version) ||
      version < 1 ||
      version > STORAGE_VERSION ||
      !parsed.state ||
      typeof parsed.state !== 'object'
    ) {
      return seed
    }
    const merged: Record<string, unknown> = { ...seed }
    for (const key of Object.keys(seed) as (keyof State)[]) {
      const stored = parsed.state[key]
      const base = seed[key]
      if (stored === undefined || stored === null) continue
      if (Array.isArray(base) ? Array.isArray(stored) : typeof stored === 'object' && !Array.isArray(stored)) {
        // Pada migrasi v1 -> v2, pertahankan layanan tersimpan bila ada, atau pakai katalog v2 bila kosong.
        if (version === 1 && key === 'services' && Array.isArray(stored) && stored.length === 0) continue
        merged[key] = stored
      }
    }
    return normalizeHydratedState(merged as unknown as State)
  } catch {
    return seed
  }
}

/** Aktif hanya di browser, dan tidak saat audit visual memakai ?as= (selalu mulai dari data contoh segar). */
export function persistenceEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined' || typeof window === 'undefined') return false
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('as')) return false
    return true
  } catch {
    return false
  }
}

export function loadState(seed: State): State {
  if (!persistenceEnabled()) return seed
  try {
    return hydrateState(localStorage.getItem(STORAGE_KEY), seed)
  } catch {
    return seed
  }
}

/** Foto absensi (data URL) paling besar; dibuang bila kuota penuh. */
function withoutPhotos(state: State): State {
  return { ...state, attendance: state.attendance.map(({ photoIn: _in, photoOut: _out, ...rest }) => (void _in, void _out, rest)) }
}

let timer: ReturnType<typeof setTimeout> | null = null
let activeBackendBusinessId: string | null = null
let backendSyncCounter = 0

export function setActiveBackendBusiness(id: string | null) {
  activeBackendBusinessId = id
}

export async function loadRemoteState(businessId: string, seed: State): Promise<State | null> {
  if (!isBackendMode()) return null
  const res = await apiFetchState(businessId)
  if (!res.ok || !res.data?.payload) return null
  const wrapped = JSON.stringify({ version: res.data.storageVersion ?? STORAGE_VERSION, state: res.data.payload })
  return hydrateState(wrapped, seed)
}

export function scheduleSave(getState: () => State) {
  if (!persistenceEnabled()) return
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    const snapshot = getState()
    try {
      localStorage.setItem(STORAGE_KEY, serializeState(snapshot))
    } catch {
      try {
        localStorage.setItem(STORAGE_KEY, serializeState(withoutPhotos(snapshot)))
      } catch {
        // kuota penuh atau diblokir: data tetap hidup selama tab terbuka
      }
    }
    if (isBackendMode() && activeBackendBusinessId) {
      const idemKey = `sync-${Date.now()}-${++backendSyncCounter}`
      void apiSaveState(activeBackendBusinessId, STORAGE_VERSION, snapshot, idemKey)
    }
  }, SAVE_DELAY_MS)
}

/** Hapus data tersimpan lalu muat ulang: kembali ke data contoh. */
export function resetSavedData() {
  if (timer) clearTimeout(timer)
  timer = null
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // diblokir
  }
  window.location.reload()
}
