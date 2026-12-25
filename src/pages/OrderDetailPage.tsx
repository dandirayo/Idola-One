import { ArrowLeft, MessageCircle, Printer } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { DeleteButton } from '@/components/ConfirmDialog'
import { deleteOrder, updateOrderInfo } from '@/data/admin'
import { KiloEditor } from '@/components/KiloEditor'
import { OrderIncentives } from '@/components/OrderIncentives'
import { PaymentHistory } from '@/components/PaymentHistory'
import { PrintDialog } from '@/components/PrintDialog'
import { buildLaundryAppPreviewLines, encodeDocumentEscPos } from '@/lib/escpos'
import { loadPrinterConfig } from '@/lib/printer'
import { getPreferredWhatsappApp, setPreferredWhatsappApp, whatsappAppUrl, type WhatsappApp } from '@/lib/reports'
import { buildDocument, docKindLabel, type DocKind } from '@/lib/receipt'
import { Card, inputClass, orderStatusTone, paymentTone, primaryButton, SectionTitle, StatusChip } from '@/components/ui'
import { addPayment, setOrderStatus, useStore } from '@/data/store'
import { useAuth } from '@/lib/auth'
import { formatQty, formatRupiah } from '@/lib/format'
import { sanitizeIntegerInput } from '@/lib/input-sanitize'
import {
  lineAmount,
  nextStatuses,
  orderProgressMessage,
  orderStatusLabel,
  paymentMethodLabel,
  paymentStatus,
  paymentStatusLabel,
  paymentRequestMessage,
  readyPickupMessage,
  type OrderStatus,
  type PaymentMethod,
} from '@/lib/orders'

const actionLabel: Record<OrderStatus, string> = {
  received: 'Diterima',
  processing: 'Proses Cucian',
  ready: 'Tandai Siap Diambil',
  picked_up: 'Tandai Diambil',
  cancelled: 'Batalkan Pesanan',
}

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

export function OrderDetailPage() {
  const { orderId } = useParams()
  const orders = useStore((s) => s.orders)
  const employees = useStore((s) => s.employees)
  const shop = useStore((s) => s.shop)
  const order = orders.find((o) => o.id === orderId)
  const [printKinds, setPrintKinds] = useState<DocKind[] | null>(null)
  const { session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Cetak otomatis setelah pesanan dibuat (Nota + Label), seperti aplikasi Android.
  const autoPrint = (location.state as { print?: DocKind[] } | null)?.print
  useEffect(() => {
    if (!autoPrint?.length) return
    setPrintKinds(autoPrint)
    navigate(location.pathname, { replace: true, state: null })
  }, [autoPrint, location.pathname, navigate])

  const [editInfo, setEditInfo] = useState(false)
  const [infoCashier, setInfoCashier] = useState('')
  const [infoNote, setInfoNote] = useState('')
  const [infoError, setInfoError] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [cashTendered, setCashTendered] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [error, setError] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [paySubmitting, setPaySubmitting] = useState(false)
  const paySubmittingRef = useRef(false)
  const [waApp, setWaApp] = useState<WhatsappApp>(() => getPreferredWhatsappApp())
  const pickWaApp = (next: WhatsappApp) => {
    setWaApp(next)
    setPreferredWhatsappApp(next)
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <Link to="/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-muted">
          <ArrowLeft className="size-4" aria-hidden /> Kembali
        </Link>
        <Card>
          <p className="font-semibold">Pesanan tidak ditemukan.</p>
          <p className="mt-1 text-sm text-muted">Data contoh hilang saat halaman dimuat ulang.</p>
        </Card>
      </div>
    )
  }

  const remaining = order.total - order.paid
  const waOrder = {
    customer: order.customerName,
    number: order.number,
    total: order.total,
    remaining,
    items: order.items,
    note: order.note,
  }
  const pay = paymentStatus(order.total, order.paid)
  const transitions = nextStatuses(order.status)

  function changeStatus(status: OrderStatus) {
    if (!order) return
    setStatusError(null)
    if (status === 'cancelled') {
      const msg =
        order.paid > 0
          ? `Pesanan ini sudah menerima pembayaran ${formatRupiah(order.paid)}. Membatalkan status tidak otomatis membalik buku kas. Gunakan Hapus Pesanan atau Batalkan Pembayaran (Owner) jika dana dikembalikan. Tetap batalkan pesanan?`
          : 'Batalkan pesanan ini?'
      if (!window.confirm(msg)) return
    }
    try {
      setOrderStatus(order.id, status)
      // Tanda terima pengambilan langsung ditawarkan saat pesanan diambil.
      if (status === 'picked_up') setPrintKinds(['pickup'])
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Gagal mengubah status pesanan.')
    }
  }

  function submitPayment(e: FormEvent) {
    e.preventDefault()
    if (!order || paySubmittingRef.current) return
    paySubmittingRef.current = true
    setPaySubmitting(true)
    setError(null)
    try {
      const value = Number(amount.replace(/\./g, '').replace(',', '.'))
      const idemKey = `pay-${order.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      addPayment(order.id, value, method, { idempotencyKey: idemKey })
      setAmount('')
      setCashTendered('')
      // Pelunasan setelah barang diambil: tawarkan Nota Lunas.
      if (order.status === 'picked_up' && value >= order.total - order.paid) setPrintKinds(['receipt'])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.')
    } finally {
      paySubmittingRef.current = false
      setPaySubmitting(false)
    }
  }

  const canPay = remaining > 0 && order.status !== 'cancelled'

  return (
    <div className="space-y-5">
      <Link to="/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Pesanan
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{order.customerName}</h1>
          <p className="mt-1 text-sm text-muted">
            {order.number} · {dateTime.format(new Date(order.createdAt))}
          </p>
        </div>
        <div className="flex gap-2">
          <StatusChip label={orderStatusLabel[order.status]} tone={orderStatusTone[order.status]} />
          <StatusChip label={paymentStatusLabel[pay]} tone={paymentTone[pay]} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Card>
            <SectionTitle>Item</SectionTitle>
            <ul className="divide-y divide-line">
              {order.items.map((i, idx) => (
                <li key={idx} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span>
                    <span className="font-semibold">{i.name}</span>
                    <span className="block text-xs text-muted">
                      {formatQty(i.qty)} {i.unit} × {formatRupiah(i.price)}
                    </span>
                  </span>
                  <span className="font-semibold">{formatRupiah(lineAmount(i.qty, i.price))}</span>
                </li>
              ))}
            </ul>
            {order.note && <p className="mt-3 rounded-xl bg-canvas p-3 text-sm">Catatan: {order.note}</p>}
            <p className="mt-3 text-sm text-muted">Penanggung jawab: {order.cashier ?? '-'}</p>
            {session?.role === 'owner' && !editInfo && (
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-3"
                onClick={() => {
                  setInfoCashier(order.cashier ?? '')
                  setInfoNote(order.note)
                  setInfoError(null)
                  setEditInfo(true)
                }}
              >
                Ubah info
              </button>
            )}
            {editInfo && (
              <form
                noValidate
                className="mt-3 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  try {
                    updateOrderInfo(order.id, infoCashier, infoNote)
                    setEditInfo(false)
                  } catch (err) {
                    setInfoError(err instanceof Error ? err.message : 'Gagal menyimpan.')
                  }
                }}
              >
                <label className="block text-sm font-semibold">
                  Penanggung jawab
                  <select value={infoCashier} onChange={(e) => setInfoCashier(e.target.value)} className={`${inputClass} mt-1.5`}>
                    <option value="">-</option>
                    {order.cashier && !employees.some((e) => e.name === order.cashier) && <option value={order.cashier}>{order.cashier}</option>}
                    {employees.filter((e) => e.active).map((e) => (
                      <option key={e.id} value={e.name}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-semibold">
                  Catatan
                  <textarea value={infoNote} onChange={(e) => setInfoNote(e.target.value)} rows={2} className="field field-area mt-1.5" />
                </label>
                {infoError && (
                  <p role="alert" className="text-sm font-medium text-danger">
                    {infoError}
                  </p>
                )}
                <div className="flex gap-2">
                  <button type="submit" className={primaryButton}>
                    Simpan
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setEditInfo(false)}>
                    Batal
                  </button>
                </div>
              </form>
            )}
          </Card>

          <PaymentHistory order={order} />
          <OrderIncentives order={order} />
          <Card>
            <SectionTitle>Cetak</SectionTitle>
            <p className="mb-3 text-xs text-muted">
              Nota + Label tercetak sekali tekan, dipisah garis potong. Tanda Terima untuk pesanan yang diambil.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setPrintKinds(['receipt', 'label'])} className="btn btn-primary">
                <Printer className="size-4" aria-hidden />
                Nota + Label
              </button>
              {(['receipt', 'label', 'pickup'] as DocKind[]).map((k) => (
                <button key={k} type="button" onClick={() => setPrintKinds([k])} className="btn btn-secondary">
                  {docKindLabel[k]}
                </button>
              ))}
            </div>
          </Card>
          {session?.role === 'owner' && <KiloEditor order={order} />}
        </div>

        <aside className="order-first space-y-5 lg:order-none">
          <Card>
            <SectionTitle>Tagihan</SectionTitle>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Total</dt>
                <dd className="font-semibold tabular-nums">{formatRupiah(order.total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Dibayar</dt>
                <dd className="tabular-nums">{formatRupiah(order.paid)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
                <dt>Sisa</dt>
                <dd className="tabular-nums">{formatRupiah(remaining)}</dd>
              </div>
            </dl>

            {canPay && (
              <form onSubmit={submitPayment} className="mt-4 space-y-2.5" noValidate>
                <label className="block text-sm font-semibold" htmlFor="pay-amount">
                  Terima pembayaran
                </label>
                <input
                  id="pay-amount"
                  inputMode="numeric"
                  placeholder={`Maks. ${formatRupiah(remaining)}`}
                  value={amount}
                  onChange={(e) => setAmount(sanitizeIntegerInput(e.target.value))}
                  className={inputClass}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAmount(String(Math.min(remaining, Math.ceil(remaining / 2 / 1000) * 1000)))}
                    className="btn btn-secondary btn-sm flex-1"
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmount(String(remaining))}
                    className="btn btn-secondary btn-sm flex-1"
                  >
                    Lunasi ({formatRupiah(remaining)})
                  </button>
                </div>
                <select
                  aria-label="Metode bayar"
                  value={method}
                  onChange={(e) => {
                    const next = e.target.value as PaymentMethod
                    setMethod(next)
                    if (next !== 'cash') setCashTendered('')
                  }}
                  className={inputClass}
                >
                  {(Object.keys(paymentMethodLabel) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {paymentMethodLabel[m]}
                    </option>
                  ))}
                </select>
                {method === 'cash' && (
                  <div className="space-y-1.5 rounded-xl bg-canvas p-3">
                    <label className="block text-xs font-semibold text-muted" htmlFor="pay-tendered">
                      Uang diterima tunai (opsional — hitung kembalian)
                    </label>
                    <input
                      id="pay-tendered"
                      inputMode="numeric"
                      placeholder="Contoh: 50000"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(sanitizeIntegerInput(e.target.value))}
                      className={inputClass}
                    />
                    {(() => {
                      const payVal = Number(amount.replace(/\./g, '').replace(',', '.'))
                      const given = Number(cashTendered.replace(/\./g, '').replace(',', '.'))
                      if (!cashTendered.trim() || !Number.isFinite(given) || !Number.isFinite(payVal) || payVal <= 0) return null
                      const change = given - payVal
                      return change >= 0 ? (
                        <p className="text-xs font-bold text-success tabular-nums">
                          Kembalian: {formatRupiah(change)} (tidak dicatat ke kas)
                        </p>
                      ) : (
                        <p className="text-xs font-semibold text-warning tabular-nums">
                          Kurang {formatRupiah(Math.abs(change))} dari nominal yang dicatat
                        </p>
                      )
                    })()}
                  </div>
                )}
                <button type="submit" disabled={paySubmitting} className={`${primaryButton} w-full`}>
                  {paySubmitting ? 'Menyimpan...' : 'Catat Pembayaran'}
                </button>
                {error && (
                  <p role="alert" className="text-sm font-medium text-danger">
                    {error}
                  </p>
                )}
              </form>
            )}
          </Card>

          <Card>
            <SectionTitle>Status</SectionTitle>
            {transitions.length === 0 ? (
              <p className="text-sm text-muted">Tidak ada perubahan status lanjutan.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {transitions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => changeStatus(s)}
                    className={
                      s === 'cancelled'
                        ? 'btn btn-danger'
                        : 'btn btn-primary'
                    }
                  >
                    {actionLabel[s]}
                  </button>
                ))}
              </div>
            )}
            {statusError && (
              <p role="alert" className="mt-2 text-sm font-medium text-danger">
                {statusError}
              </p>
            )}
            {order.status !== 'cancelled' && (
              <div className="mt-3 space-y-2 border-t border-line pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted">Aplikasi WhatsApp</span>
                  <div className="inline-flex rounded-full bg-canvas p-0.5 text-xs font-semibold" role="group" aria-label="Pilih aplikasi WhatsApp">
                    {(
                      [
                        ['business', 'WA Business'],
                        ['regular', 'WA Biasa'],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={waApp === value}
                        onClick={() => pickWaApp(value)}
                        className={`rounded-full px-2.5 py-1 transition-colors ${
                          waApp === value ? 'bg-sidebar text-white' : 'text-muted hover:text-ink'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {order.status === 'ready' ? (
                  <a
                    href={whatsappAppUrl(order.customerPhone, readyPickupMessage(waOrder, shop.name, formatRupiah), waApp)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-accent w-full"
                  >
                    <MessageCircle className="size-4" aria-hidden />
                    Kabari via {waApp === 'business' ? 'WA Business' : 'WhatsApp'}
                  </a>
                ) : (order.status === 'received' || order.status === 'processing') ? (
                  <a
                    href={whatsappAppUrl(
                      order.customerPhone,
                      orderProgressMessage(waOrder, shop.name, orderStatusLabel[order.status], formatRupiah),
                      waApp,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-accent w-full"
                  >
                    <MessageCircle className="size-4" aria-hidden />
                    Kabari via {waApp === 'business' ? 'WA Business' : 'WhatsApp'}
                  </a>
                ) : null}

                {order.status === 'picked_up' && remaining > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted">Minta pelunasan lewat {waApp === 'business' ? 'WA Business' : 'WhatsApp'}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {['Transfer', 'QRIS'].map((m) => (
                        <a
                          key={m}
                          href={whatsappAppUrl(order.customerPhone, paymentRequestMessage(waOrder, m, formatRupiah), waApp)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-accent"
                        >
                          <MessageCircle className="size-4" aria-hidden />
                          {m}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {session?.role === 'owner' && (
              <DeleteButton
                label={`Hapus pesanan ${order.number}`}
                className="btn btn-danger mt-2 w-full"
                title={`Hapus pesanan ${order.number}?`}
                impacts={[
                  order.payments.length > 0
                    ? `${order.payments.length} pembayaran dibatalkan dan kas masuk ${formatRupiah(order.paid)} dibalik.`
                    : 'Belum ada pembayaran, kas tidak berubah.',
                  'Hak insentif yang belum dibayar ikut dihapus.',
                  'Poin pelanggan dari pesanan ini hilang.',
                  'Salinan lengkap pesanan disimpan di Audit.',
                ]}
                reasonRequired
                confirmLabel="Hapus Pesanan"
                onConfirm={(reason) => {
                  deleteOrder(order.id, reason)
                  navigate('/orders')
                }}
              >
                Hapus Pesanan
              </DeleteButton>
            )}
            {order.status === 'ready' && remaining > 0 && (
              <p className="mt-2 text-xs text-muted">Boleh diambil walau belum lunas. Sisa tetap tercatat.</p>
            )}
          </Card>
        </aside>
      </div>

      {printKinds && (
        <PrintDialog
          title={`${printKinds.map((k) => docKindLabel[k]).join(' + ')} · ${order.number}`}
          jobContextId={order.number}
          requireLaundryContext
          build={(w) => {
            const cfg = loadPrinterConfig()
            const shopForWidth = { ...shop, paperWidth: w }
            return printKinds.map((k) => ({
              kind: k,
              title: docKindLabel[k],
              lines:
                cfg.receiptFormat === 'laundryapp'
                  ? buildLaundryAppPreviewLines(k, order, shopForWidth, cfg.includeLogo)
                  : buildDocument(k, order, shopForWidth),
              buildEscPos: (logoRaster) => encodeDocumentEscPos(k, order, shopForWidth, { logoRaster }),
            }))
          }}
          paperWidth={shop.paperWidth}
          onClose={() => setPrintKinds(null)}
        />
      )}
    </div>
  )
}
