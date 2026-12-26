import { Camera, Image as ImageIcon, Smartphone, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { createPortal } from 'react-dom'
import { isBackendMode } from '@/lib/api'

const MAX_WIDTH = 360

/** Mengecilkan gambar ke lebar maksimum dan mengubahnya menjadi JPEG kecil (data URL). */
function toSmallJpeg(source: CanvasImageSource, width: number, height: number): string {
  if (!width || !height) throw new Error('Dimensi gambar tidak valid.')
  const scale = Math.min(1, MAX_WIDTH / width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Kanvas tidak tersedia.')
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.65)
}

/** Foto contoh untuk pratinjau tanpa kamera. Jelas bertuliskan CONTOH. */
function samplePhoto(): string {
  const canvas = document.createElement('canvas')
  canvas.width = 240
  canvas.height = 180
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#e4e1f8'
  ctx.fillRect(0, 0, 240, 180)
  ctx.fillStyle = '#1e1e2d'
  ctx.font = 'bold 28px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('FOTO CONTOH', 120, 90)
  ctx.font = '14px sans-serif'
  ctx.fillText('pratinjau, bukan selfie', 120, 116)
  return canvas.toDataURL('image/jpeg', 0.6)
}

function describeCameraError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Izin kamera ditolak browser. Aktifkan izin kamera di pengaturan situs, atau gunakan tombol "Kamera HP Bawaan" di bawah.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Kamera tidak terdeteksi di perangkat ini. Gunakan tombol "Kamera HP Bawaan" atau "Pilih dari Galeri".'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Kamera sedang digunakan aplikasi lain. Tutup aplikasi kamera lain lalu coba lagi, atau pakai "Kamera HP Bawaan".'
  }
  return 'Kamera langsung tidak dapat dibuka di browser ini. Gunakan tombol "Kamera HP Bawaan" di bawah.'
}

/**
 * Dialog pengambilan selfie lintas browser (Chrome, Edge, Firefox, Safari, Samsung Internet, MIUI/Android).
 * 1. WebRTC getUserMedia (progressive fallback: facingMode ideal user -> video: true) dengan useEffect mount-safe.
 * 2. Native Android/iOS camera intent (<input type="file" accept="image/*" capture="user" />).
 * 3. Fallback galeri/file standar (<input type="file" accept="image/*" />).
 */
export function SelfieCapture({ title, onCapture, onCancel }: { title: string; onCapture: (photo: string) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [live, setLive] = useState(false)
  const [ready, setReady] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const backendMode = isBackendMode()
  const supportsGetUserMedia =
    typeof window !== 'undefined' &&
    window.isSecureContext !== false &&
    Boolean(navigator.mediaDevices?.getUserMedia)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setLive(false)
    setReady(false)
  }, [])

  useEffect(() => stop, [stop])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stop()
        onCancel()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel, stop])

  // Pasang MediaStream ke elemen <video> SETELAH render selesai (menghindari race condition rAF di Android/Firefox)
  useEffect(() => {
    if (!live || !streamRef.current || !videoRef.current) return
    const v = videoRef.current
    v.srcObject = streamRef.current
    v.setAttribute('playsinline', 'true')
    v.muted = true
    const playPromise = v.play()
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setError('Autoplay video kamera diblokir browser. Gunakan tombol "Kamera HP Bawaan" di bawah.')
      })
    }
  }, [live])

  async function start(targetFacing: 'environment' | 'user' = facing) {
    setError(null)
    if (!window.isSecureContext) {
      setError('Akses kamera langsung wajib melalui HTTPS. Gunakan tombol "Kamera HP Bawaan" di bawah.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Browser ini tidak mendukung kamera langsung. Gunakan tombol "Kamera HP Bawaan" di bawah.')
      return
    }
    stop()
    setStarting(true)
    setReady(false)
    try {
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: targetFacing }, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        })
      } catch (firstErr) {
        const errName = firstErr instanceof DOMException ? firstErr.name : ''
        if (errName === 'OverconstrainedError' || errName === 'NotFoundError' || errName === 'AbortError') {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        } else {
          throw firstErr
        }
      }
      streamRef.current = stream
      setLive(true)
    } catch (err) {
      setError(describeCameraError(err))
    } finally {
      setStarting(false)
    }
  }

  function switchFacing(next: 'environment' | 'user') {
    if (next === facing) return
    setFacing(next)
    if (live) void start(next)
  }

  function snap() {
    const v = videoRef.current
    if (!v || !v.videoWidth || !v.videoHeight) {
      setError('Kamera sedang memuat frame. Tunggu 1 detik lalu tekan "Ambil foto" lagi.')
      return
    }
    try {
      const photo = toSmallJpeg(v, v.videoWidth, v.videoHeight)
      stop()
      onCapture(photo)
    } catch {
      setError('Gagal menangkap gambar dari kamera. Coba gunakan "Kamera HP Bawaan".')
    }
  }

  function handleFileInput(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Reset value agar percobaan ulang dengan file/kamera tetap memicu onChange di Android
    e.target.value = ''
    if (!file) return
    setError(null)

    const decodeImageSrc = (src: string, revoke?: () => void) => {
      const img = new Image()
      img.onload = () => {
        try {
          const jpeg = toSmallJpeg(img, img.naturalWidth, img.naturalHeight)
          stop()
          onCapture(jpeg)
        } catch {
          setError('Gagal memproses foto. Coba ambil ulang.')
        } finally {
          revoke?.()
        }
      }
      img.onerror = () => {
        revoke?.()
        setError('Format gambar tidak dapat dibaca browser ini. Coba ambil ulang dengan kamera bawaan.')
      }
      img.src = src
    }

    try {
      const url = URL.createObjectURL(file)
      decodeImageSrc(url, () => URL.revokeObjectURL(url))
    } catch {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') decodeImageSrc(reader.result)
        else setError('Gagal membaca file gambar.')
      }
      reader.onerror = () => setError('Gagal membaca file gambar.')
      reader.readAsDataURL(file)
    }
  }

  return createPortal(
    <div className="screen-only fixed inset-0 z-50 grid place-items-end sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Tutup"
        className="absolute inset-0 bg-ink/50"
        onClick={() => {
          stop()
          onCancel()
        }}
      />
      <div className="relative max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-t-[1.5rem] bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-card sm:rounded-[1.5rem] sm:pb-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            type="button"
            aria-label="Batal"
            onClick={() => {
              stop()
              onCancel()
            }}
            className="icon-btn icon-btn-sm"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="seg w-full" role="group" aria-label="Pilih kamera">
            <button
              type="button"
              aria-pressed={facing === 'environment'}
              onClick={() => switchFacing('environment')}
              className="seg-item flex-1"
            >
              Kamera Belakang
            </button>
            <button
              type="button"
              aria-pressed={facing === 'user'}
              onClick={() => switchFacing('user')}
              className="seg-item flex-1"
            >
              Kamera Depan (Selfie)
            </button>
          </div>
        </div>

        <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-2xl bg-canvas">
          {live ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => setReady(true)}
                onCanPlay={() => setReady(true)}
                className={`size-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
              />
              {!ready && (
                <span className="absolute rounded-full bg-sidebar/80 px-3 py-1 text-xs font-semibold text-white">
                  Menyiapkan kamera...
                </span>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 text-center text-muted">
              <Camera className="size-10" aria-hidden />
              <span className="text-xs">
                {supportsGetUserMedia
                  ? `Mode aktif: ${facing === 'environment' ? 'Kamera Belakang' : 'Kamera Depan (Selfie)'}. Tekan "Buka kamera" atau "Kamera HP Bawaan".`
                  : 'Gunakan tombol "Kamera HP Bawaan" di bawah untuk mengambil foto absensi.'}
              </span>
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-peach px-3 py-2 text-xs font-semibold text-danger">
            {error}
          </p>
        )}

        <div className="mt-4 space-y-2">
          {live ? (
            <button type="button" onClick={snap} className="btn btn-primary w-full">
              <Camera className="size-4" aria-hidden />
              Ambil foto sekarang
            </button>
          ) : (
            supportsGetUserMedia && (
              <button type="button" disabled={starting} onClick={() => void start()} className="btn btn-primary w-full">
                <Camera className="size-4" aria-hidden />
                {starting ? 'Membuka kamera...' : 'Buka kamera langsung'}
              </button>
            )
          )}

          <label className="btn btn-accent w-full">
            <Smartphone className="size-4" aria-hidden />
            Kamera HP Bawaan ({facing === 'environment' ? 'Belakang' : 'Selfie'})
            <input type="file" accept="image/*" capture={facing} className="sr-only" onChange={handleFileInput} />
          </label>

          <label className="btn btn-secondary w-full">
            <ImageIcon className="size-4" aria-hidden />
            Pilih dari Galeri / File
            <input type="file" accept="image/*" className="sr-only" onChange={handleFileInput} />
          </label>

          {!backendMode && (
            <button
              type="button"
              onClick={() => {
                stop()
                onCapture(samplePhoto())
              }}
              className="btn btn-ghost btn-sm w-full"
            >
              Pakai foto contoh (hanya pratinjau)
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
