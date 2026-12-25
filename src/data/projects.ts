// Proyek laundry besar (B2B / thrifting): proyek, karung/kg, potongan Lalamove, batch harian, dan pembayaran termin.

import { billedAmount, netBilledAmount, validateBatch, validateProject, type ProjectBatch, type RateType } from '@/lib/projects'
import { formatRupiah } from '@/lib/format'
import type { PaymentMethod } from '@/lib/orders'
import { dateKey } from '@/lib/shifts'
import {
  getState,
  makeAudit,
  projectPaymentCash,
  requirePositive,
  uid,
  update,
  type AppNotification,
  type Project,
  type ProjectBatchRow,
  type ProjectPaymentRow,
} from './store'

export interface NewProjectInput {
  customerId: string
  name: string
  targetPcs: number
  rateType: RateType
  rate: number
  note: string
  sacks?: number
  initialKg?: number
  deliveryTrips?: number
  deliveryDeduction?: number
}

export function createProject(input: NewProjectInput): Project {
  const customer = getState().customers.find((c) => c.id === input.customerId)
  if (!customer) throw new Error('Pilih pelanggan.')
  const err = validateProject(input)
  if (err) throw new Error(err)
  const sacks = input.sacks && input.sacks > 0 ? Math.round(input.sacks) : undefined
  const deliveryTrips = input.deliveryTrips && input.deliveryTrips > 0 ? Math.round(input.deliveryTrips) : undefined
  const deliveryDeduction = input.deliveryDeduction && input.deliveryDeduction > 0 ? Math.round(input.deliveryDeduction) : undefined

  const project: Project = {
    id: uid('pr'),
    customerId: customer.id,
    customerName: customer.name,
    name: input.name.trim(),
    targetPcs: input.targetPcs,
    rateType: input.rateType,
    rate: input.rate,
    note: input.note.trim(),
    status: 'active',
    createdAt: new Date().toISOString(),
    ...(sacks ? { sacks } : {}),
    ...(deliveryTrips ? { deliveryTrips } : {}),
    ...(deliveryDeduction ? { deliveryDeduction } : {}),
  }

  const initialBatch: ProjectBatchRow | null =
    input.initialKg && input.initialKg > 0
      ? {
          id: uid('pb'),
          projectId: project.id,
          date: dateKey(new Date()),
          pcs: 0,
          kg: Math.round(input.initialKg * 10) / 10,
          ...(sacks ? { sacks } : {}),
        }
      : null

  update((s) => ({
    ...s,
    projects: [project, ...s.projects],
    projectBatches: initialBatch ? [...s.projectBatches, initialBatch] : s.projectBatches,
    audit: [
      makeAudit(
        'Proyek',
        project.id,
        project.name,
        'Buat proyek',
        '-',
        `${sacks ? `${sacks} karung · ` : ''}${initialBatch ? `${initialBatch.kg} kg · ` : ''}${formatRupiah(project.rate)}/${project.rateType}${deliveryDeduction ? ` · Potongan Lalamove ${formatRupiah(deliveryDeduction)}` : ''}`,
      ),
      ...s.audit,
    ],
  }))
  return project
}

export interface EmployeeProjectReportInput {
  clientName: string
  sacks: number
  deliveryTrips: number
  note?: string
  reporterName: string
}

/**
 * Laporan proyek cepat dari Karyawan: cukup isi nama pelanggan/proyek, berapa karung,
 * dan berapa kali pakai jasa antar Lalamove. Owner langsung menerima notifikasi & bisa
 * melengkapi berat (kg), tarif/kg, serta potongan biaya Lalamove.
 */
export function reportProjectFromEmployee(input: EmployeeProjectReportInput): Project {
  const clientName = input.clientName.trim()
  if (!clientName) throw new Error('Nama pelanggan / proyek wajib diisi.')
  if (!Number.isInteger(input.sacks) || input.sacks <= 0) throw new Error('Jumlah karung harus lebih dari nol.')
  if (!Number.isInteger(input.deliveryTrips) || input.deliveryTrips < 0) throw new Error('Jumlah antar Lalamove tidak valid.')

  const matchedCustomer = getState().customers.find(
    (c) => c.active && c.name.trim().toLowerCase() === clientName.toLowerCase(),
  )
  const now = new Date().toISOString()
  const project: Project = {
    id: uid('pr'),
    customerId: matchedCustomer?.id ?? '',
    customerName: matchedCustomer?.name ?? clientName,
    name: clientName,
    targetPcs: input.sacks,
    rateType: 'kg',
    rate: 3500,
    note: (input.note ?? '').trim(),
    status: 'active',
    createdAt: now,
    sacks: input.sacks,
    deliveryTrips: input.deliveryTrips,
    deliveryDeduction: 0,
    reportedBy: input.reporterName,
  }

  const notif: AppNotification = {
    id: uid('ntf'),
    at: now,
    title: `Proyek Masuk · ${clientName}`,
    body: `${input.reporterName} melaporkan ${input.sacks} karung${input.deliveryTrips > 0 ? `, Lalamove ${input.deliveryTrips}×` : ''}. Lengkapi berat (kg) & potongan Lalamove di menu Proyek.`,
    link: '/projects',
    audience: 'owner',
    read: false,
  }

  update((s) => ({
    ...s,
    projects: [project, ...s.projects],
    notifications: [notif, ...s.notifications],
    audit: [
      makeAudit(
        'Proyek',
        project.id,
        project.name,
        'Lapor proyek (karyawan)',
        '-',
        `${input.sacks} karung · Lalamove ${input.deliveryTrips}× oleh ${input.reporterName}`,
      ),
      ...s.audit,
    ],
  }))
  return project
}

export interface ProjectDetailsPatch {
  sacks?: number
  deliveryTrips?: number
  deliveryDeduction?: number
  rate?: number
  note?: string
}

/** Owner memperbarui jumlah karung, trip Lalamove, potongan biaya Lalamove, tarif, atau catatan proyek. */
export function updateProjectDetails(projectId: string, patch: ProjectDetailsPatch): Project {
  const current = getState().projects.find((p) => p.id === projectId)
  if (!current) throw new Error('Proyek tidak ditemukan.')
  const nextRate = patch.rate !== undefined ? Math.round(patch.rate) : current.rate
  if (!Number.isInteger(nextRate) || nextRate <= 0) throw new Error('Tarif harus lebih dari nol.')
  const nextSacks = patch.sacks !== undefined ? Math.max(0, Math.round(patch.sacks)) : (current.sacks ?? 0)
  const nextTrips = patch.deliveryTrips !== undefined ? Math.max(0, Math.round(patch.deliveryTrips)) : (current.deliveryTrips ?? 0)
  const nextDeduction =
    patch.deliveryDeduction !== undefined
      ? Math.max(0, Math.round(patch.deliveryDeduction))
      : (current.deliveryDeduction ?? 0)
  const nextNote = patch.note !== undefined ? patch.note.trim() : current.note

  const updated: Project = {
    ...current,
    rate: nextRate,
    sacks: nextSacks || undefined,
    deliveryTrips: nextTrips || undefined,
    deliveryDeduction: nextDeduction,
    note: nextNote,
  }

  update((s) => ({
    ...s,
    projects: s.projects.map((p) => (p.id === projectId ? updated : p)),
    audit: [
      makeAudit(
        'Proyek',
        projectId,
        current.name,
        'Ubah rincian proyek',
        `Tarif ${formatRupiah(current.rate)} · Karung ${current.sacks ?? 0} · Lalamove ${current.deliveryTrips ?? 0}× (-${formatRupiah(current.deliveryDeduction ?? 0)})`,
        `Tarif ${formatRupiah(updated.rate)} · Karung ${updated.sacks ?? 0} · Lalamove ${updated.deliveryTrips ?? 0}× (-${formatRupiah(updated.deliveryDeduction ?? 0)})`,
      ),
      ...s.audit,
    ],
  }))
  return updated
}

function requireActiveProject(id: string): Project {
  const p = getState().projects.find((x) => x.id === id)
  if (!p) throw new Error('Proyek tidak ditemukan.')
  if (p.status !== 'active') throw new Error('Proyek sudah selesai.')
  return p
}

export function addProjectBatch(projectId: string, batch: ProjectBatch, date: Date = new Date()): ProjectBatchRow {
  requireActiveProject(projectId)
  const err = validateBatch(batch)
  if (err) throw new Error(err)
  if (date.getTime() > Date.now() + 60_000) throw new Error('Tanggal batch tidak boleh di masa depan.')
  const row: ProjectBatchRow = {
    id: uid('pb'),
    projectId,
    date: dateKey(date),
    pcs: batch.pcs,
    kg: batch.kg,
    ...(batch.sacks && batch.sacks > 0 ? { sacks: Math.round(batch.sacks) } : {}),
  }
  update((s) => ({ ...s, projectBatches: [...s.projectBatches, row] }))
  return row
}

export function projectGrossBilled(projectId: string): number {
  const s = getState()
  const p = s.projects.find((x) => x.id === projectId)
  return p ? billedAmount(p, s.projectBatches.filter((b) => b.projectId === projectId)) : 0
}

export function projectBilled(projectId: string): number {
  const s = getState()
  const p = s.projects.find((x) => x.id === projectId)
  return p ? netBilledAmount(p, s.projectBatches.filter((b) => b.projectId === projectId)) : 0
}

export function projectPaid(projectId: string): number {
  return getState().projectPayments.filter((p) => p.projectId === projectId).reduce((sum, p) => sum + p.amount, 0)
}

/**
 * Pembayaran termin. Otomatis menjadi kas masuk. Tidak boleh melebihi tagihan
 * berjalan, jadi catat batch lebih dulu bila pelanggan membayar di muka.
 */
export function addProjectPayment(projectId: string, amount: number, method: PaymentMethod): ProjectPaymentRow {
  const project = requireActiveProject(projectId)
  requirePositive(amount, 'Nominal')
  const remaining = projectBilled(projectId) - projectPaid(projectId)
  if (amount > remaining) throw new Error(`Nominal melebihi sisa tagihan proyek (${formatRupiah(Math.max(0, remaining))}).`)
  const payment: ProjectPaymentRow = { id: uid('ppay'), projectId, amount, method, at: new Date().toISOString() }
  update((s) => ({
    ...s,
    projectPayments: [...s.projectPayments, payment],
    cash: [...s.cash, projectPaymentCash(payment, project.name)],
    audit: [makeAudit('Proyek', projectId, project.name, 'Pembayaran termin', '-', formatRupiah(amount)), ...s.audit],
  }))
  return payment
}

export function setProjectStatus(projectId: string, status: 'active' | 'done') {
  const p = getState().projects.find((x) => x.id === projectId)
  if (!p) throw new Error('Proyek tidak ditemukan.')
  update((s) => ({ ...s, projects: s.projects.map((x) => (x.id === projectId ? { ...x, status } : x)) }))
}
