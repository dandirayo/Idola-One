import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { loadRemoteState, setActiveBackendBusiness } from '@/data/persist'
import { getState, setActor, update } from '@/data/store'
import type { Role } from '@/lib/access'
import { apiLogin, apiLogout, apiMe, isBackendMode } from '@/lib/api'

export type { Role }

export interface Session {
  name: string
  role: Role
  /** Id karyawan, kosong untuk owner. */
  employeeId?: string
}

interface AuthValue {
  session: Session | null
  /** Usaha yang sedang aktif. Null bila belum dipilih. */
  businessId: string | null
  signIn: (session: Session) => void
  signInWithPassword: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>
  signOut: () => void
  selectBusiness: (id: string | null) => void
}

const SESSION_KEY = 'idola.preview.session'
const BUSINESS_KEY = 'idola.preview.business'
const AuthContext = createContext<AuthValue | null>(null)

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // penyimpanan diblokir: sesi hanya hidup selama tab terbuka
  }
}

const PREVIEW_PEOPLE: Record<string, Session> = {
  owner: { name: 'Dandi', role: 'owner' },
  em1: { name: 'Rina', role: 'employee', employeeId: 'em1' },
  em2: { name: 'Dika', role: 'employee', employeeId: 'em2' },
  em3: { name: 'Sari', role: 'employee', employeeId: 'em3' },
}

/**
 * Hanya mode pengembangan: `?as=owner|em1|em2|em3&biz=b1|b2` masuk otomatis.
 * Dipakai untuk audit visual dan uji otomatis. Tidak aktif pada build produksi
 * karena `import.meta.env.DEV` bernilai false di sana.
 */
function previewFromUrl(): { session: Session; businessId: string } | null {
  if (!import.meta.env.DEV) return null
  const params = new URLSearchParams(window.location.search)
  const person = PREVIEW_PEOPLE[params.get('as') ?? '']
  if (!person) return null
  return { session: person, businessId: params.get('biz') ?? 'b1' }
}

/** Sesi lama (tanpa peran valid) dianggap tidak ada. */
function readSession(): Session | null {
  const s = read<Session>(SESSION_KEY)
  return s && (s.role === 'owner' || s.role === 'employee') && typeof s.name === 'string' ? s : null
}

/**
 * Mode pratinjau: belum ada backend, jadi masuk cukup dengan memilih orang.
 * Akan diganti autentikasi backend sendiri (lihat docs/04-BACKEND.md).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => previewFromUrl()?.session ?? readSession())
  const [businessId, setBusinessId] = useState<string | null>(
    () => previewFromUrl()?.businessId ?? (session ? read<string>(BUSINESS_KEY) : null),
  )

  useEffect(() => {
    setActor(session?.name ?? 'Sistem')
  }, [session])

  // Pada mode backend VPS, sinkronkan sesi aktif dari HttpOnly cookie saat aplikasi dibuka.
  useEffect(() => {
    if (!isBackendMode()) return
    let active = true
    void apiMe().then((res) => {
      if (!active) return
      if (res.ok && res.data?.user) {
        const u = res.data.user
        const next: Session = { name: u.name, role: u.role, employeeId: u.employeeId }
        write(SESSION_KEY, next)
        setSession(next)
      } else if (res.status === 401) {
        write(SESSION_KEY, null)
        write(BUSINESS_KEY, null)
        setSession(null)
        setBusinessId(null)
      }
    })
    return () => {
      active = false
    }
  }, [])

  // Ketika bisnis aktif berubah pada mode backend, muat snapshot dari PostgreSQL 16.
  useEffect(() => {
    if (!isBackendMode()) return
    setActiveBackendBusiness(businessId)
    if (!businessId || !session) return
    let active = true
    void loadRemoteState(businessId, getState()).then((remote) => {
      if (!active || !remote) return
      update(() => remote)
    })
    return () => {
      active = false
    }
  }, [businessId, session])

  const signIn = useCallback((next: Session) => {
    write(SESSION_KEY, next)
    write(BUSINESS_KEY, null)
    setSession(next)
    setBusinessId(null)
  }, [])

  const signInWithPassword = useCallback(async (username: string, password: string) => {
    const res = await apiLogin(username, password)
    if (!res.ok || !res.data?.user) {
      return { ok: false, error: res.error ?? 'Gagal masuk.' }
    }
    const u = res.data.user
    const next: Session = { name: u.name, role: u.role, employeeId: u.employeeId }
    write(SESSION_KEY, next)
    write(BUSINESS_KEY, null)
    setSession(next)
    setBusinessId(null)
    return { ok: true }
  }, [])

  const signOut = useCallback(() => {
    if (isBackendMode()) {
      setActiveBackendBusiness(null)
      void apiLogout()
    }
    write(SESSION_KEY, null)
    write(BUSINESS_KEY, null)
    setSession(null)
    setBusinessId(null)
  }, [])

  const selectBusiness = useCallback((id: string | null) => {
    write(BUSINESS_KEY, id)
    setBusinessId(id)
  }, [])

  const value = useMemo(
    () => ({ session, businessId, signIn, signInWithPassword, signOut, selectBusiness }),
    [session, businessId, signIn, signInWithPassword, signOut, selectBusiness],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return ctx
}
