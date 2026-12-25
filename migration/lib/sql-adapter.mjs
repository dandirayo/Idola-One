/**
 * Idola One — LaundryApp PostgreSQL (Full 35-Table Schema) to Migration Engine Adapter
 *
 * Tujuan:
 * - Mengonversi baris hasil ekspor read-only dari SELURUH 35 tabel asli
 *   `LaundryApp/supabase/migrations/` menjadi format dataset yang dipahami
 *   `migration/lib/engine.mjs` tanpa kehilangan satu tabel pun (`dataset.extended`).
 * - 100% READ-ONLY & FINANCIAL PRESERVATION: tidak pernah menghitung ulang total_price,
 *   unit_price, paid_amount, subtotal, kas, atau saldo stok historis.
 * - Mendeteksi mismatch antara `orders.paid_amount` dan `SUM(payments.amount)`,
 *   selisih dual cash ledger (`cashbook_entries` vs `cash_transactions`), serta
 *   `attendance_records` check-in tanpa `photo_path` sebagai conflict read-only.
 */

export const LAUNDRYAPP_35_TABLES = Object.freeze([
  'shops', 'shop_settings', 'businesses', 'business_daily_operations',
  'profiles', 'business_members', 'employees', 'weekly_shifts', 'employee_requests', 'payroll_payments',
  'customers', 'customer_point_balances', 'customer_point_events',
  'service_categories', 'services', 'orders', 'order_items', 'order_item_incentives',
  'payments', 'cashbook_entries', 'cash_transactions', 'cash_closings', 'expenses',
  'attendance_records', 'inventory_items', 'inventory_movements',
  'laundry_projects', 'laundry_project_batches', 'laundry_project_payments',
  'pos_products', 'pos_sales', 'pos_sale_items',
  'audit_logs', 'notifications', 'database_repair_archive',
])

function normalizeCashMethod(method = '') {
  const m = String(method).trim().toLowerCase()
  if (m === 'tunai' || m === 'cash') return 'cash'
  if (m === 'qris') return 'qris'
  return 'transfer'
}

function asArray(value) {
  return Array.isArray(value) ? value : []
}

function calcLedgerNet(entries) {
  let net = 0
  for (const e of entries) {
    const amt = Number(e.amount ?? 0)
    net += String(e.type ?? 'IN').toUpperCase() === 'OUT' ? -amt : amt
  }
  return net
}

/**
 * @param {object} tables - Object berisi array baris per nama tabel asli LaundryApp (35 tabel).
 * @returns {{ dataset: object, adapterWarnings: Array<object>, tableCoverage: object }}
 */
export function adaptLaundryAppTables(tables = {}) {
  const adapterWarnings = []

  const shops = asArray(tables.shops)
  const rawBusinesses = asArray(tables.businesses)
  const employees = asArray(tables.employees)
  const customers = asArray(tables.customers)
  const services = asArray(tables.services)
  const orders = asArray(tables.orders)
  const orderItems = asArray(tables.order_items)
  const payments = asArray(tables.payments)
  const cashbookRaw = asArray(tables.cashbook_entries)
  const cashTxRaw = asArray(tables.cash_transactions)
  const cashbookEntries = cashbookRaw.length > 0 ? cashbookRaw : cashTxRaw
  const attendanceRecords = asArray(tables.attendance_records)
  const inventoryItems = asArray(tables.inventory_items)
  const inventoryMovements = asArray(tables.inventory_movements)

  // Deteksi selisih dual cash ledger bila keduanya terisi (D3-ISS-002)
  if (cashbookRaw.length > 0 && cashTxRaw.length > 0) {
    const cbNet = calcLedgerNet(cashbookRaw)
    const ctNet = calcLedgerNet(cashTxRaw)
    if (cbNet !== ctNet || cashbookRaw.length !== cashTxRaw.length) {
      adapterWarnings.push({
        id: 'WARN-DUAL-CASH-LEDGER',
        entity: 'cash',
        sourceRef: 'cashbook_entries vs cash_transactions',
        issue: `Dual cash ledger berbeda: cashbook_entries (${cashbookRaw.length} rows, net ${cbNet}) vs cash_transactions (${cashTxRaw.length} rows, net ${ctNet})`,
        severity: 'HIGH',
        action: 'MANUAL_REVIEW',
      })
    }
  }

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
      incentiveRate: item.incentive_rate != null ? Number(item.incentive_rate) : undefined,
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

  // Pertahankan seluruh baris absensi + catat referensi attachment foto selfie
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

  // Gabungkan shops + businesses tanpa duplikasi ID
  const bizMap = new Map()
  for (const s of shops) {
    bizMap.set(s.id, { id: s.id, name: s.name, kind: 'laundry', active: true })
  }
  for (const b of rawBusinesses) {
    if (!bizMap.has(b.id)) {
      bizMap.set(b.id, {
        id: b.id,
        name: b.name,
        kind: b.kind === 'beverage' ? 'beverage' : 'laundry',
        active: b.status !== 'inactive',
      })
    }
  }

  // Preservasi penuh seluruh 24 tabel tambahan LaundryApp (B2B, POS, Loyalty, HR, Cash Closings, Archive)
  const extended = {
    shop_settings: asArray(tables.shop_settings).map((r) => ({ ...r })),
    business_daily_operations: asArray(tables.business_daily_operations).map((r) => ({ ...r })),
    profiles: asArray(tables.profiles).map((r) => ({
      id: r.id,
      shop_id: r.shop_id,
      employee_id: r.employee_id ?? null,
      full_name: r.full_name ?? '',
      role: r.role ?? 'EMPLOYEE',
      is_active: r.is_active !== false,
      username: r.username ?? null,
      created_at: r.created_at,
    })),
    business_members: asArray(tables.business_members).map((r) => ({ ...r })),
    weekly_shifts: asArray(tables.weekly_shifts).map((r) => ({ ...r })),
    employee_requests: asArray(tables.employee_requests).map((r) => ({ ...r })),
    payroll_payments: asArray(tables.payroll_payments).map((r) => ({ ...r })),
    service_categories: asArray(tables.service_categories).map((r) => ({ ...r })),
    order_item_incentives: asArray(tables.order_item_incentives).map((r) => ({ ...r })),
    cash_transactions_secondary: cashbookRaw.length > 0 ? cashTxRaw.map((r) => ({ ...r })) : [],
    cash_closings: asArray(tables.cash_closings).map((r) => ({ ...r })),
    expenses: asArray(tables.expenses).map((r) => ({ ...r })),
    customer_point_balances: asArray(tables.customer_point_balances).map((r) => ({ ...r })),
    customer_point_events: asArray(tables.customer_point_events).map((r) => ({ ...r })),
    laundry_projects: asArray(tables.laundry_projects).map((r) => ({ ...r })),
    laundry_project_batches: asArray(tables.laundry_project_batches).map((r) => ({ ...r })),
    laundry_project_payments: asArray(tables.laundry_project_payments).map((r) => ({ ...r })),
    pos_products: asArray(tables.pos_products).map((r) => ({ ...r })),
    pos_sales: asArray(tables.pos_sales).map((r) => ({ ...r })),
    pos_sale_items: asArray(tables.pos_sale_items).map((r) => ({ ...r })),
    audit_logs: asArray(tables.audit_logs).map((r) => ({ ...r })),
    notifications: asArray(tables.notifications).map((r) => ({ ...r })),
    database_repair_archive: asArray(tables.database_repair_archive).map((r) => ({ ...r })),
  }

  const tableCoverage = {
    totalSupportedTables: LAUNDRYAPP_35_TABLES.length,
    tablesWithRows: LAUNDRYAPP_35_TABLES.filter((t) => asArray(tables[t]).length > 0).length,
    counts: Object.fromEntries(LAUNDRYAPP_35_TABLES.map((t) => [t, asArray(tables[t]).length])),
  }

  const dataset = {
    businesses: Array.from(bizMap.values()),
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
    extended,
  }

  return { dataset, adapterWarnings, tableCoverage }
}
