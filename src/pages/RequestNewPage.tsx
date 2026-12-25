import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Card, inputClass, primaryButton, TimeField } from '@/components/ui'
import { createRequest, type RequestPayload } from '@/data/store'
import { useAuth } from '@/lib/auth'
import { sanitizeDecimalInput, sanitizeIntegerInput, sanitizeLettersOnlyInput } from '@/lib/input-sanitize'
import { dateKey } from '@/lib/shifts'
import { buildRequestDetail, expenseKinds, isMoneyRequest, leaveTypes, OVERTIME_BONUS, requestTypeLabel, type RequestFields, type RequestType } from '@/lib/requests'

const placeholders: Record<RequestType, string> = {
  stock: 'Contoh: Plastik 40, 200 pcs',
  overtime: 'Contoh: Lembur Jumat 17.00–20.00 karena pesanan menumpuk',
  shift_swap: 'Contoh: Tukar shift Sabtu dengan Dika',
  leave: 'Contoh: Izin sakit tanggal 20 November',
  cash_advance: 'Contoh: Kasbon untuk keperluan keluarga',
  forgot_attendance: 'Contoh: Lupa absen masuk karena HP mati',
  incentive: 'Contoh: Insentif cuci 12 sepatu pada nota IDL-20261117-0003',
  expense: 'Contoh: Struk terlampir di toko',
}

const SHIFT_TYPES: RequestType[] = ['overtime', 'shift_swap', 'leave', 'forgot_attendance']
const GENERAL_TYPES: RequestType[] = ['stock', 'cash_advance', 'incentive', 'expense']
const PLASTIC_SIZES = ['30', '35', '40', '45', '50', '55'] as const

export function RequestNewPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { session } = useAuth()
  const isEmployee = session?.role === 'employee'

  const rawParamType = params.get('type') as RequestType | null
  const isShiftGroup =
    params.get('group') === 'shift' || (rawParamType !== null && SHIFT_TYPES.includes(rawParamType))
  const availableTypes = isShiftGroup ? SHIFT_TYPES : GENERAL_TYPES
  const initialType: RequestType =
    rawParamType && availableTypes.includes(rawParamType) ? rawParamType : availableTypes[0]

  const [type, setType] = useState<RequestType>(initialType)
  const [requester, setRequester] = useState(isEmployee ? (session?.name ?? '') : '')
  const [detail, setDetail] = useState('')
  const today = dateKey(new Date())
  const [f, setF] = useState<RequestFields>({
    leaveType: 'Sakit',
    expenseKind: 'Dana operasional',
    startDate: today,
    endDate: today,
    startTime: '17:00',
    endTime: '20:00',
  })
  const set = (patch: Partial<RequestFields>) => setF((v) => ({ ...v, ...patch }))
  const structured = type === 'stock' || type === 'leave' || type === 'shift_swap' || type === 'overtime' || type === 'expense'
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(dateKey(new Date(Date.now() - 86_400_000)))
  const [checkIn, setCheckIn] = useState('08:00')
  const [checkOut, setCheckOut] = useState('')
  const [error, setError] = useState<string | null>(null)

  const backTo = isShiftGroup && isEmployee ? '/shifts/me' : isEmployee ? '/requests/me' : '/requests/review'
  const quickExpenseMode = isEmployee && rawParamType === 'expense' && type === 'expense'
  const quickOvertimeMode = isEmployee && rawParamType === 'overtime' && type === 'overtime'
  const pageTitle = quickExpenseMode
    ? 'Catat Pengeluaran'
    : quickOvertimeMode
      ? 'Ajukan Lembur'
      : isShiftGroup
        ? 'Pengajuan Jadwal & Shift'
        : 'Buat Pengajuan'

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      const payload: RequestPayload | undefined =
        type === 'forgot_attendance' ? { date, checkIn, ...(checkOut ? { checkOut } : {}) } : undefined
      const text = buildRequestDetail(type, { ...f, note: detail })
      const reqAmount = type === 'overtime' ? OVERTIME_BONUS : Number(amount.replace(/\./g, '').replace(',', '.')) || 0
      createRequest(type, requester, text, reqAmount, payload)
      navigate(backTo, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pengajuan.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">{pageTitle}</h1>
        <Link to={backTo} className="text-sm font-semibold text-muted hover:text-ink">
          Batal
        </Link>
      </div>

      <Card className="max-w-2xl">
        <form onSubmit={submit} noValidate className="space-y-4">
          {!quickExpenseMode && !quickOvertimeMode && (
            <label className="block text-sm font-semibold">
              Jenis pengajuan
              <select value={type} onChange={(e) => setType(e.target.value as RequestType)} className={`${inputClass} mt-1.5`}>
                {availableTypes.map((t) => (
                  <option key={t} value={t}>
                    {requestTypeLabel[t]}
                  </option>
                ))}
              </select>
            </label>
          )}

          {!isEmployee && (
            <label className="block text-sm font-semibold">
              Nama pengaju
              <input
                value={requester}
                onChange={(e) => setRequester(sanitizeLettersOnlyInput(e.target.value))}
                className={`${inputClass} mt-1.5`}
              />
            </label>
          )}

          {type === 'stock' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm font-semibold sm:col-span-3">
                Nama barang
                <input value={f.item ?? ''} onChange={(e) => set({ item: e.target.value })} placeholder="Contoh: Deterjen cair" className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-semibold">
                Jumlah
                <input inputMode="decimal" value={f.quantity ?? ''} onChange={(e) => set({ quantity: sanitizeDecimalInput(e.target.value) })} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-semibold sm:col-span-2">
                Satuan
                <input value={f.unit ?? ''} onChange={(e) => set({ unit: sanitizeLettersOnlyInput(e.target.value) })} placeholder="Contoh: liter, botol, bungkus" className={`${inputClass} mt-1.5`} />
              </label>
            </div>
          )}

          {type === 'leave' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm font-semibold">
                Jenis izin
                <select value={f.leaveType} onChange={(e) => set({ leaveType: e.target.value })} className={`${inputClass} mt-1.5`}>
                  {leaveTypes.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Tanggal mulai
                <input type="date" value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-semibold">
                Tanggal selesai
                <input type="date" value={f.endDate} min={f.startDate} onChange={(e) => set({ endDate: e.target.value })} className={`${inputClass} mt-1.5`} />
              </label>
              <p className="text-xs text-muted sm:col-span-3">Tidak perlu menuliskan detail pribadi atau kondisi kesehatan.</p>
            </div>
          )}

          {type === 'shift_swap' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Tanggal tukar shift
                <input type="date" value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-semibold">
                Rekan pengganti
                <input value={f.colleague ?? ''} onChange={(e) => set({ colleague: sanitizeLettersOnlyInput(e.target.value) })} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-semibold">
                Shift asal
                <input value={f.fromShift ?? ''} onChange={(e) => set({ fromShift: e.target.value })} placeholder="Contoh: 06.00–14.00" className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-semibold">
                Shift tujuan
                <input value={f.toShift ?? ''} onChange={(e) => set({ toShift: e.target.value })} placeholder="Contoh: 12.00–20.00" className={`${inputClass} mt-1.5`} />
              </label>
            </div>
          )}

          {type === 'overtime' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <p className="rounded-xl bg-lime-soft px-3 py-2 text-xs font-semibold text-success sm:col-span-3">
                Bonus lembur: Rp20.000 · Owner otomatis menerima notifikasi pengajuan lembur.
              </p>
              <label className="block text-sm font-semibold">
                Tanggal lembur
                <input type="date" value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-semibold">
                Jam mulai
                <TimeField value={f.startTime ?? ''} onChange={(v) => set({ startTime: v })} />
              </label>
              <label className="block text-sm font-semibold">
                Jam selesai
                <TimeField value={f.endTime ?? ''} onChange={(v) => set({ endTime: v })} />
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-3">
                <input type="checkbox" checked={!!f.nextDay} onChange={(e) => set({ nextDay: e.target.checked })} />
                Selesai pada hari berikutnya
              </label>
              <label className="block text-sm font-semibold sm:col-span-3">
                Pekerjaan yang diselesaikan
                <textarea value={f.purpose ?? ''} onChange={(e) => set({ purpose: e.target.value })} rows={2} className="field field-area mt-1.5" />
              </label>
            </div>
          )}

          {type === 'expense' && (() => {
            const isPlastic = (f.purpose ?? '').toLowerCase().includes('plastik')
            const isFreelance = (f.purpose ?? '').toLowerCase().includes('freelance')
            return (
            <div className="grid gap-3">
              <div>
                <p className="text-xs font-semibold text-muted">Ketuk untuk pilih cepat</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    { label: 'Gas LPG', purpose: 'Beli Gas LPG', kind: 'other' },
                    { label: 'Plastik', purpose: 'Beli Plastik Kemasan', kind: 'plastic' },
                    { label: 'Deterjen / Parfum', purpose: 'Beli Deterjen / Parfum', kind: 'other' },
                    { label: 'Freelance', purpose: 'Bayar Freelance', kind: 'freelance' },
                    { label: 'Listrik / Air', purpose: 'Bayar Listrik / Air', kind: 'other' },
                    { label: 'Bensin / Parkir', purpose: 'Bensin / Parkir Operasional', kind: 'other' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        set({
                          purpose: preset.purpose,
                          plasticSizes: preset.kind === 'plastic' ? (f.plasticSizes ?? []) : [],
                          freelanceKg: preset.kind === 'freelance' ? (f.freelanceKg ?? '') : '',
                          freelanceItems: preset.kind === 'freelance' ? (f.freelanceItems ?? '') : '',
                          expenseQty: preset.kind === 'freelance' ? '' : (f.expenseQty ?? ''),
                        })
                      }
                      className="btn btn-outline btn-sm"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {isPlastic && (
                <div>
                  <p className="text-xs font-semibold text-muted">Ukuran plastik (opsional, bisa pilih beberapa)</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PLASTIC_SIZES.map((sz) => {
                      const selected = (f.plasticSizes ?? []).includes(sz)
                      return (
                        <button
                          key={sz}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            const cur = f.plasticSizes ?? []
                            const next = selected
                              ? cur.filter((x) => x !== sz)
                              : PLASTIC_SIZES.filter((x) => cur.includes(x) || x === sz)
                            set({ plasticSizes: next })
                          }}
                          className={`btn btn-sm ${selected ? 'btn-primary' : 'btn-outline'}`}
                        >
                          {sz}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {isFreelance && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-semibold">
                    Berapa kg (opsional)
                    <input
                      inputMode="decimal"
                      value={f.freelanceKg ?? ''}
                      onChange={(e) => set({ freelanceKg: sanitizeDecimalInput(e.target.value) })}
                      placeholder="Contoh: 12.5"
                      className={`${inputClass} mt-1.5`}
                    />
                  </label>
                  <label className="block text-sm font-semibold">
                    Berapa item (opsional)
                    <input
                      inputMode="numeric"
                      value={f.freelanceItems ?? ''}
                      onChange={(e) => set({ freelanceItems: sanitizeIntegerInput(e.target.value) })}
                      placeholder="Contoh: 5"
                      className={`${inputClass} mt-1.5`}
                    />
                  </label>
                </div>
              )}

              {!quickExpenseMode && (
                <label className="block text-sm font-semibold">
                  Jenis biaya
                  <select value={f.expenseKind} onChange={(e) => set({ expenseKind: e.target.value })} className={`${inputClass} mt-1.5`}>
                    {expenseKinds.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block text-sm font-semibold">
                {quickExpenseMode ? (isFreelance ? 'Nama / keterangan freelance' : 'Untuk beli apa?') : 'Tujuan penggunaan'}
                <textarea value={f.purpose ?? ''} onChange={(e) => set({ purpose: e.target.value })} rows={2} placeholder={isFreelance ? 'Contoh: Bayar Freelance - Rina' : 'Contoh: Beli Gas LPG / Plastik kemasan'} className="field field-area mt-1.5" />
              </label>
              {!isFreelance && (
                <label className="block text-sm font-semibold">
                  Quantity (opsional)
                  <input
                    inputMode="decimal"
                    value={f.expenseQty ?? ''}
                    onChange={(e) => set({ expenseQty: sanitizeDecimalInput(e.target.value) })}
                    placeholder="Contoh: 2 (hanya acuan beli berapa)"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>
              )}
              {!quickExpenseMode && (
                <p className="text-xs text-muted">Untuk biaya yang perlu persetujuan. Jangan ajukan ulang biaya yang sudah dicatat atau diganti.</p>
              )}
            </div>
            )
          })()}

          {!quickExpenseMode && !quickOvertimeMode && (
            <label className="block text-sm font-semibold">
              {structured ? 'Catatan tambahan (opsional)' : 'Detail'}
              <textarea
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                rows={3}
                placeholder={placeholders[type]}
                className="field field-area mt-1.5"
              />
            </label>
          )}

          {type === 'forgot_attendance' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm font-semibold">
                Tanggal
                <input type="date" value={date} max={dateKey(new Date())} onChange={(e) => setDate(e.target.value)} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-semibold">
                Jam masuk
                <TimeField value={checkIn} onChange={setCheckIn} />
              </label>
              <label className="block text-sm font-semibold">
                Jam pulang (opsional)
                <TimeField value={checkOut} onChange={setCheckOut} />
              </label>
            </div>
          )}

          {isMoneyRequest(type) && (
            <label className="block text-sm font-semibold">
              Nominal (Rp)
              <input inputMode="numeric" value={amount} onChange={(e) => setAmount(sanitizeIntegerInput(e.target.value))} placeholder="Contoh: 25000" className={`${inputClass} mt-1.5`} />
            </label>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}
          <button type="submit" className={`${primaryButton} w-full sm:w-auto`}>
            {quickExpenseMode ? 'Simpan Pengeluaran' : quickOvertimeMode ? 'Kirim Lembur' : 'Kirim Pengajuan'}
          </button>
        </form>
      </Card>
    </div>
  )
}
