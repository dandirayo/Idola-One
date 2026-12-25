/**
 * Method 05 — Device Contact Picker API (Feature Detected + Graceful Fallback)
 *
 * Persyaratan:
 * - Hanya berjalan atas klik eksplisit pengguna (user gesture).
 * - Memerlukan konteks aman (HTTPS / localhost).
 * - Tidak pernah membaca seluruh kontak secara diam-diam.
 * - Tidak menyimpan kontak yang tidak dipilih.
 */

import type { RawContactDraft } from './csv'

interface BrowserContactEntry {
  name?: string[]
  tel?: string[]
  email?: string[]
  address?: { addressLine?: string[]; city?: string }[]
}

interface ContactsManagerLike {
  select: (properties: string[], options?: { multiple?: boolean }) => Promise<BrowserContactEntry[]>
  getProperties?: () => Promise<string[]>
}

export function isContactPickerSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const secure = window.isSecureContext !== false
  const nav = navigator as Navigator & { contacts?: ContactsManagerLike }
  return Boolean(secure && nav.contacts && typeof nav.contacts.select === 'function' && 'ContactsManager' in window)
}

export async function pickContactsFromDevice(): Promise<RawContactDraft[]> {
  if (!isContactPickerSupported()) {
    throw new Error(
      'Browser atau perangkat ini belum mendukung Pilih dari Kontak HP. Gunakan Import VCF, Google CSV, Excel, atau Copy & Paste.',
    )
  }
  const nav = navigator as Navigator & { contacts: ContactsManagerLike }
  const supportedProps = nav.contacts.getProperties ? await nav.contacts.getProperties() : ['name', 'tel', 'email']
  const props = ['name', 'tel', 'email', 'address'].filter((p) => supportedProps.includes(p))
  const picked = await nav.contacts.select(props.length ? props : ['name', 'tel'], { multiple: true })

  return picked.map((entry, idx) => {
    const phones = (entry.tel ?? []).map((t) => String(t).trim()).filter(Boolean)
    const addr = entry.address?.[0]
    const addrText = addr ? [...(addr.addressLine ?? []), addr.city].filter(Boolean).join(', ') : ''
    return {
      lineNumber: idx + 1,
      name: (entry.name?.[0] ?? '').trim(),
      phone: phones[0] ?? '',
      altPhones: phones.slice(1),
      whatsapp: '',
      email: (entry.email?.[0] ?? '').trim(),
      address: addrText,
      organization: '',
      note: '',
      category: '',
    }
  })
}
