import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'

/**
 * Indikator konektivitas jaringan yang aman (read-only).
 * Tidak pernah menghapus data lokal, draft, atau antrean; hanya memberi tahu pengguna saat offline.
 */
export function OfflineBanner() {
  const [offline, setOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false))

  useEffect(() => {
    const onOffline = () => setOffline(true)
    const onOnline = () => setOffline(false)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  if (!offline) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-3 flex items-center gap-2 rounded-2xl bg-peach px-4 py-2.5 text-xs font-semibold text-danger print:hidden"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      <span>Koneksi internet terputus. Data tetap tersimpan lokal di perangkat ini; periksa status sebelum sinkronisasi ulang.</span>
    </div>
  )
}
