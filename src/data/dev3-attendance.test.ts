// Development 3H — Attendance Automated Test Suite (Section 34 & 37)
// Menggunakan data sintetis terisolasi; tanpa backend/database produksi.

import { describe, expect, it } from 'vitest'
import { attendanceCsv, classifyAttendanceRecord, summarizeAttendance } from '@/lib/attendance-summary'
import { formatDuration, validateSlot, workDurationMinutes } from '@/lib/shifts'
import { activeAttendance, checkIn, checkOut, correctAttendance, setShift } from './attendance'
import { hydrateState } from './persist'
import { addEmployee, createRequest, decideRequest, getState } from './store'

const synthPhoto = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='

describe('Development 3 — Smart Attendance (Section 34)', () => {
  it('shift lintas tengah malam (20:00 -> 04:00): tetap satu sesi kerja 8 jam', () => {
    const emp = addEmployee('Staf Malam Uji', 'Cuci', 300000)
    // Validasi overnight slot diizinkan, slot normal terbalik tetap ditolak
    expect(validateSlot({ start: '20:00', end: '04:00', overnight: true })).toBeNull()
    expect(validateSlot({ start: '20:00', end: '20:00', overnight: true })).toMatch(/sama/)
    expect(validateSlot({ start: '20:00', end: '04:00' })).toMatch(/setelah/)

    // Selasa (weekday 1) shift malam 20:00–04:00
    setShift(emp.id, 1, { start: '20:00', end: '04:00', overnight: true })
    expect(getState().audit[0]).toMatchObject({ entity: 'Shift', action: 'Ubah jadwal shift' })

    const tuesdayNight = new Date(2026, 6, 7, 20, 5) // Selasa 20:05 (dalam toleransi 10 mnt)
    const wednesdayMorning = new Date(2026, 6, 8, 4, 5) // Rabu 04:05 (+8 jam)

    const inRec = checkIn(emp.id, synthPhoto, tuesdayNight)
    expect(inRec.lateMinutes).toBe(0)
    expect(activeAttendance(emp.id, wednesdayMorning)?.id).toBe(inRec.id)

    // Absen pulang pada hari berikutnya menutup sesi yang SAMA
    const outRec = checkOut(emp.id, synthPhoto, wednesdayMorning)
    expect(outRec.id).toBe(inRec.id)
    expect(workDurationMinutes(outRec.checkIn, outRec.checkOut)).toBe(480)
    expect(formatDuration(480)).toBe('8 jam')
  })

  it('double tap masuk & double tap pulang dengan idempotencyKey tidak menciptakan duplikasi', () => {
    const emp = addEmployee('Staf Idem Uji', 'Setrika', 300000)
    const dIn = new Date(2026, 6, 10, 8, 0)
    const dOut = new Date(2026, 6, 10, 16, 30)
    const countBefore = getState().attendance.length

    const a1 = checkIn(emp.id, synthPhoto, dIn, { idempotencyKey: 'idem-in-1' })
    const a2 = checkIn(emp.id, synthPhoto, dIn, { idempotencyKey: 'idem-in-1' })
    expect(a2.id).toBe(a1.id)
    expect(getState().attendance.length).toBe(countBefore + 1)

    const o1 = checkOut(emp.id, synthPhoto, dOut, { idempotencyKey: 'idem-out-1' })
    const o2 = checkOut(emp.id, synthPhoto, dOut, { idempotencyKey: 'idem-out-1' })
    expect(o2.id).toBe(o1.id)
    expect(workDurationMinutes(o1.checkIn, o1.checkOut)).toBe(510)
    expect(formatDuration(510)).toBe('8j 30m')
  })

  it('status sesi terpisah dari ketepatan waktu: CHECKED_OUT tetap mempertahankan LATE, dan lupa pulang > 18 jam menjadi INCOMPLETE', () => {
    const emp = addEmployee('Staf Status Uji', 'Kasir', 300000)
    setShift(emp.id, 0, { start: '08:00', end: '16:00' }) // Senin

    const monLate = new Date(2026, 6, 13, 8, 25) // Telat 25 menit
    const monOut = new Date(2026, 6, 13, 16, 0)
    checkIn(emp.id, synthPhoto, monLate)
    const done = checkOut(emp.id, synthPhoto, monOut)
    const classifiedDone = classifyAttendanceRecord(done, new Date(2026, 6, 13, 18, 0))
    expect(classifiedDone.sessionStatus).toBe('CHECKED_OUT')
    expect(classifiedDone.punctuality).toBe('LATE')
    expect(classifiedDone.record.lateMinutes).toBe(25)

    // Lupa absen pulang pada hari berikutnya (> 18 jam)
    const tueIn = new Date(2026, 6, 14, 8, 0)
    const openRec = checkIn(emp.id, synthPhoto, tueIn)
    const classifiedIncomplete = classifyAttendanceRecord(openRec, new Date(2026, 6, 15, 10, 0))
    expect(classifiedIncomplete.sessionStatus).toBe('INCOMPLETE')
  })

  it('perubahan jadwal shift baru tidak mengubah lateMinutes histori lama', () => {
    const emp = addEmployee('Staf Hist Shift', 'Cuci', 300000)
    setShift(emp.id, 2, { start: '08:00', end: '16:00' }) // Rabu
    const rec = checkIn(emp.id, synthPhoto, new Date(2026, 6, 15, 8, 30))
    expect(rec.lateMinutes).toBe(30)

    // Ubah shift Rabu menjadi 09:00–17:00
    setShift(emp.id, 2, { start: '09:00', end: '17:00' })
    const saved = getState().attendance.find((a) => a.id === rec.id)!
    expect(saved.lateMinutes).toBe(30) // Histori lama tetap 30 mnt
  })

  it('koreksi absensi oleh Owner wajib alasan, jaga ID & foto lama, tolak pulang < masuk, dan tercatat di Audit', () => {
    const emp = addEmployee('Staf Koreksi Uji', 'Cuci', 300000)
    const rec = checkIn(emp.id, synthPhoto, new Date(2026, 6, 16, 8, 0))

    expect(() => correctAttendance(rec.id, { checkOut: new Date(2026, 6, 16, 16, 0).toISOString() }, 'abc')).toThrow(/minimal/)
    expect(() => correctAttendance(rec.id, { checkOut: new Date(2026, 6, 16, 7, 0).toISOString() }, 'Koreksi jam salah')).toThrow(/sebelum jam masuk/)

    const updated = correctAttendance(
      rec.id,
      { checkOut: new Date(2026, 6, 16, 17, 0).toISOString(), note: 'Lupa selfie pulang' },
      'Karyawan lupa tekan absen pulang',
    )
    expect(updated.id).toBe(rec.id)
    expect(updated.photoIn).toBe(synthPhoto)
    expect(updated.corrected).toBe(true)
    expect(getState().audit[0]).toMatchObject({ entity: 'Absensi', entityId: rec.id, action: 'Koreksi absensi' })
  })

  it('rekap Owner membedakan libur vs belum hadir, menghitung izin disetujui, approval 2x ditolak, dan CSV valid', () => {
    const req = createRequest('leave', 'Rina', 'Izin urusan keluarga', 0)
    decideRequest(req.id, 'approve', 'Disetujui owner')
    expect(() => decideRequest(req.id, 'approve', 'Dobel')).toThrow(/sudah diputuskan/)

    const s = getState()
    const range = { from: new Date(2026, 0, 1), to: new Date(2027, 0, 1) }
    const now = new Date(2026, 6, 19, 10, 0) // Minggu
    const summary = summarizeAttendance(s.attendance, s.employees, s.shifts, s.requests, range, now)
    expect(summary.approvedLeaveCount).toBeGreaterThanOrEqual(1)
    // Karyawan yang libur di hari Minggu masuk offDayToday, bukan notYetToday
    for (const off of summary.offDayToday) {
      expect(summary.notYetToday.some((x) => x.id === off.id)).toBe(false)
    }

    const csv = attendanceCsv(s.attendance.slice(0, 3), s.employees, now)
    expect(csv.split('\r\n')[0]).toContain('Tanggal,Karyawan,Masuk,Pulang,Durasi')
  })

  it('kompatibilitas data absensi historis dengan field opsional null/hilang (Section 37)', () => {
    const seed = getState()
    const raw = JSON.stringify({
      version: 2,
      state: {
        attendance: [
          {
            id: 'at-legacy',
            employeeId: 'em1',
            date: '2025-12-01',
            checkIn: '2025-12-01T01:00:00.000Z',
            lateMinutes: null,
            source: 'unknown',
            note: null,
          },
        ],
      },
    })
    const hydrated = hydrateState(raw, seed)
    expect(hydrated.attendance[0]).toMatchObject({
      id: 'at-legacy',
      employeeId: 'em1',
      lateMinutes: 0,
      source: 'selfie',
      note: '',
    })
  })
})
