/**
 * Idola One — LaundryApp PostgreSQL (35-Table Schema) to Legacy Engine Adapter
 *
 * Tujuan:
 * - Mengonversi baris hasil ekspor read-only dari tabel asli `LaundryApp/supabase/migrations/`
 *   menjadi format dataset yang dipahami `migration/lib/engine.mjs`.
 * - 100% READ-ONLY & FINANCIAL PRESERVATION: tidak pernah menghitung ulang total_price,
 *   unit_price, paid_amount, atau subtotal historis.
 * - Mendeteksi mismatch antara `orders.paid_amount` dan `SUM(payments.amount)` serta
 *   `attendance_records` check-in tanpa `photo_path` sebagai conflict read-only.
 */

function normalizeCashMethod(method = '') {
  const m = String(method).trim().toLowerCase()
  if (m === 'tunai' || m === 'cash') return 'cash'
  if (m === 'qris') return 'qris'
  return 'transfer'
}

/**
 * @param {object} tables - Object berisi array baris per nama tabel asli LaundryApp.
 * @returns {{ dataset: object, adapterWarnings: Array<object> }}
 */
export function adaptLaundryAppTables(tables = {}) {
  const adapterWarnings = []

  const shops = Array.isArray(tables.shops) ? tables.shops : []
  const employees = Array.isArray(tables.employees) ? tables.employees : []
  const customers = Array.isArray(tables.customers) ? tables.customers : []
  const services = Array.isArray(tables.services) ? tables.services : []
  const orders = Array.isArray(tables.orders) ? tables.orders : []
  const orderItems = Array.isArray(tables.order_items) ? tables.order_items : []
  const payments = Array.isArray(tables.payments) ? tables.payments : []
  const cashbookEntries = Array.isArray(tables.cashbook_entries)
    ? tables.cashbook_entries
    : Array.isArray(tables.cash_transactions)
      ? tables.cash_transactions
      : []
  const attendanceRecords = Array.isArray(tables.attendance_records) ? tables.attendance_records : []
  const inventoryItems = Array.isArray(tables.inventory_items) ? tables.inventory_items : []
  const inventoryMovements = Array.isArray(tables.inventory_movements) ? tables.inventory_movements : []

  // Group order_items by order_id tanpa mengubah unit_price / quantity / subtotal historis
  const itemsByOrder = new Map()
  for (const item of orderItems) {
    const list = itemsByOrder.get(item.order_id) ?? []
    list.push({
      id: item.id,
      serviceId: item.service_id ?? null,
      serviceName: item.service_name_snapshot ?? '',
      category: item.category_snapshot ?? '',
      unit: item.unit ?? 'PCS',
      qty: Number(item.quantity),
      price: Number(item.unit_price),
      subtotal: Number(item.subtotal),
    })
    itemsByOrder.set(item.order_id, list)
  }

  // Hitung SUM(payments) per order untuk cross-check read-only terhadap orders.paid_amount
  const paidSumByOrder = new Map()
  for (const p of payments) {
    paidSumByOrder.set(p.order_id, (paidSumByOrder.get(p.order_id) ?? 0) + Number(p.amount))
  }
  for (const o of orders) {
    const paidCol = Number(o.paid_amount ?? 0)
    const sumPay = paidSumByOrder.get(o.id) ?? 0
    if (paidCol !== sumPay) {
      adapterWarnings.push({
        id: `WARN-PAID-MISMATCH-${o.id}`,
        entity: 'order',
        sourceRef: o.order_number ?? o.id,
        issue: `orders.paid_amount (${paidCol}) berbeda dari SUM(payments.amount) (${sumPay})`,
        severity: 'HIGH',
        action: 'MANUAL_REVIEW',
      })
    }
  }

  // Gabungkan CHECK_IN & CHECK_OUT per employee + tanggal WIB bila perlu, atau pertahankan per baris
  const attachments = []
  const adaptedAttendance = attendanceRecords.map((a) => {
    const datePart = String(a.created_at ?? '').slice(0, 10)
    const photoPath = String(a.photo_path ?? '').trim()
    if (a.type === 'CHECK_IN' && !photoPath) {
      adapterWarnings.push({
        id: `WARN-ATT-PHOTO-${a.id}`,
        entity: 'attendance',
        sourceRef: a.id,
        issue: 'CHECK_IN tidak memiliki photo_path di database sumber',
        severity: 'LOW',
        action: 'MANUAL_REVIEW',
      })
    }
    if (photoPath) {
      attachments.push({
        id: `att-photo-${a.id}`,
        business_id: a.shop_id ?? 'b1',
        kind: 'attendance_selfie',
        source_path: photoPath,
        mime_type: 'image/jpeg',
      })
    }
    return {
      id: a.id,
      employee_id: a.employee_id,
      employee_name: a.employee_name ?? '',
      work_date: datePart,
      shift_label: a.type === 'CHECK_OUT' ? 'CHECK_OUT' : 'CHECK_IN',
      check_in: a.type === 'CHECK_IN' ? a.created_at : '',
      check_out: a.type === 'CHECK_OUT' ? a.created_at : undefined,
      late_minutes: Number(a.late_minutes ?? 0),
      source: 'selfie',
      note: `legacy_status:${a.status ?? 'on_time'}`,
    }
  })

  const dataset = {
    businesses: shops.map((s) => ({
      id: s.id,
      name: s.name,
      kind: 'laundry',
      active: true,
    })),
    employees: employees.map((e) => ({
      id: e.id,
      name: e.name,
      job_role: e.position ?? 'Operator',
      base_salary: Number(e.weekly_salary ?? 0),
      active: e.is_active !== false,
    })),
    customers: customers.map((c) => ({
      id: c.id,
      name: c.name ?? '',
      phone: c.phone ?? c.normalized_phone ?? '',
      active: true,
    })),
    services: services.map((s) => ({
      id: s.id,
      name: [s.item_name, s.size_variant, s.material_variant].filter(Boolean).join(' '),
      unit: String(s.unit ?? 'PCS').toLowerCase(),
      price: Number(s.price ?? 0),
      active: s.is_active !== false,
    })),
    inventory: inventoryItems.map((i) => ({
      id: i.id,
      name: i.name,
      unit: i.unit ?? 'pcs',
      stock: Number(i.stock ?? 0),
      min_stock: Number(i.min_stock ?? 0),
      active: i.is_active !== false,
    })),
    orders: orders.map((o) => ({
      id: o.id,
      invoice_number: o.order_number,
      customer_id: o.customer_id,
      customer_name: o.customer_name_snapshot ?? '',
      customer_phone: o.customer_phone_snapshot ?? '',
      items: itemsByOrder.get(o.id) ?? [],
      // FINANCIAL PRESERVATION: gunakan total_price historis apa adanya
      total_amount: Number(o.total_price),
      status: o.order_status ?? 'received',
      note: o.note ?? '',
      created_at: o.created_at,
      skip_min_kg: false,
    })),
    payments: payments.map((p) => ({
      id: p.id,
      order_id: p.order_id,
      amount: Number(p.amount),
      method: normalizeCashMethod(p.method),
      paid_at: p.created_at,
    })),
    cash: cashbookEntries.map((c) => ({
      id: c.id,
      at: c.created_at,
      direction: String(c.type ?? 'IN').toUpperCase() === 'OUT' ? 'out' : 'in',
      amount: Number(c.amount),
      method: normalizeCashMethod(c.method),
      category: c.category ?? 'Lainnya',
      description: c.description ?? '',
    })),
    attendance: adaptedAttendance,
    movements: inventoryMovements.map((m) => ({
      id: m.id,
      item_id: m.item_id,
      delta: String(m.type ?? '').toUpperCase() === 'OUT' ? -Number(m.quantity) : Number(m.quantity),
      reason: String(m.type ?? 'usage').toLowerCase(),
      note: m.note ?? '',
      at: m.created_at,
    })),
    attachments,
  }

  return { dataset, adapterWarnings }
}
