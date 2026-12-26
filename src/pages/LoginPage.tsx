import { LogoMark } from '@/components/LogoMark'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useStore } from '@/data/store'
import { APP_VERSION, isBackendMode } from '@/lib/api'
import { useAuth, type Session } from '@/lib/auth'

export function LoginPage() {
  const { session, signIn, signInWithPassword } = useAuth()
  const employees = useStore((s) => s.employees).filter((e) => e.active)
  const navigate = useNavigate()
  const [choice, setChoice] = useState('owner')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const backendEnabled = isBackendMode()

  if (session) return <Navigate to="/businesses" replace />

  async function onBackendSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    const res = await signInWithPassword(username.trim(), password)
    setSubmitting(false)
    if (!res.ok) {
      setError(res.error ?? 'Username atau password salah.')
      return
    }
    navigate('/businesses', { replace: true })
  }

  function onPreviewSubmit(e: FormEvent) {
    e.preventDefault()
    const next: Session =
      choice === 'owner'
        ? { name: 'Dandi', role: 'owner' }
        : (() => {
            const emp = employees.find((x) => x.id === choice)
            return { name: emp?.name ?? 'Karyawan', role: 'employee' as const, employeeId: emp?.id }
          })()
    signIn(next)
    navigate('/businesses', { replace: true })
  }

  if (backendEnabled) {
    return (
      <div className="grid min-h-screen place-items-center bg-lilac/60 p-4">
        <form onSubmit={onBackendSubmit} className="w-full max-w-sm rounded-[1.75rem] bg-surface p-7 shadow-card">
          <div className="mb-6 flex items-center gap-2.5">
            <LogoMark variant="dark" className="size-10" />
            <span className="text-xl font-bold">Idola One</span>
            <span className="rounded-full bg-lilac px-2 py-0.5 text-xs font-semibold text-ink">{APP_VERSION}</span>
          </div>
          <h1 className="text-2xl font-bold">Masuk</h1>
          <p className="mt-1 text-sm text-muted">Masuk dengan akun Idola One Anda.</p>

          {error && (
            <p className="mt-4 rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger" role="alert">
              {error}
            </p>
          )}

          <div className="mt-5 space-y-3">
            <div>
              <label htmlFor="login-username" className="mb-1 block text-xs font-semibold text-muted">
                Username
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                required
                className="field"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
              />
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-muted">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                className="field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn btn-primary mt-6 w-full">
            {submitting ? 'Memproses…' : 'Masuk'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="grid min-h-screen place-items-center bg-lilac/60 p-4">
      <form onSubmit={onPreviewSubmit} className="w-full max-w-sm rounded-[1.75rem] bg-surface p-7 shadow-card">
        <div className="mb-6 flex items-center gap-2.5">
          <LogoMark variant="dark" className="size-10" />
          <span className="text-xl font-bold">Idola One</span>
        </div>
        <h1 className="text-2xl font-bold">Masuk</h1>
        <p className="mt-1 text-sm text-muted">Mode pratinjau: pilih peran untuk mencoba tampilannya.</p>

        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-semibold">Masuk sebagai</legend>
          <div className="space-y-2">
            <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-sm ${choice === 'owner' ? 'border-ink bg-canvas' : 'border-line'}`}>
              <input type="radio" name="who" value="owner" checked={choice === 'owner'} onChange={() => setChoice('owner')} />
              <span>
                <span className="block font-semibold">Owner</span>
                <span className="block text-xs text-muted">Dandi · semua usaha dan administrasi</span>
              </span>
            </label>
            {employees.map((emp) => (
              <label
                key={emp.id}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-sm ${choice === emp.id ? 'border-ink bg-canvas' : 'border-line'}`}
              >
                <input type="radio" name="who" value={emp.id} checked={choice === emp.id} onChange={() => setChoice(emp.id)} />
                <span>
                  <span className="block font-semibold">{emp.name}</span>
                  <span className="block text-xs text-muted">Karyawan · {emp.position}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" className="btn btn-primary mt-6 w-full">
          Masuk
        </button>

        <p className="mt-4 rounded-xl bg-lilac px-3 py-2 text-xs" role="note">
          Belum terhubung ke server dan tanpa password. Jangan dipakai di produksi.
        </p>
      </form>
    </div>
  )
}
