import { Bell, X } from 'lucide-react'
import { useState } from 'react'
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  type BrowserNotifStatus,
} from '@/lib/reminders'

const DISMISS_KEY = 'idola_one_notif_prompt_dismissed'

export function NotificationPromptBanner() {
  const [status, setStatus] = useState<BrowserNotifStatus>(() => getBrowserNotificationPermission())
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })
  const [requesting, setRequesting] = useState(false)

  if (status !== 'default' || dismissed) return null

  async function enable() {
    setRequesting(true)
    const next = await requestBrowserNotificationPermission()
    setStatus(next)
    setRequesting(false)
    if (next === 'granted') {
      try {
        new Notification('Notifikasi Idola One Aktif', {
          body: 'Pengingat pesanan jatuh tempo & info penting akan muncul otomatis di perangkat ini.',
          tag: 'idola-one-welcome-notif',
        })
      } catch {
        // Beberapa browser mobile hanya mendukung notifikasi via service worker
      }
    }
  }

  function dismiss() {
    setDismissed(true)
    try {
      sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Abaikan
    }
  }

  return (
    <div
      role="region"
      aria-label="Aktifkan notifikasi browser"
      className="mb-4 flex flex-wrap items-center gap-3 rounded-card bg-surface p-3.5 shadow-card print:hidden"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-lime-soft text-success">
        <Bell className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-sm font-bold leading-snug">Aktifkan notifikasi pengingat?</p>
        <p className="mt-0.5 text-xs text-muted">
          Biar otomatis diingatkan saat pesanan jatuh tempo (misal Reguler hari ke-3) atau ada pengajuan baru.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={requesting}
          onClick={enable}
          className="btn btn-primary btn-sm"
        >
          {requesting ? 'Meminta izin...' : 'Izinkan'}
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Tutup tawaran notifikasi"
          className="icon-btn icon-btn-outline icon-btn-sm"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}
