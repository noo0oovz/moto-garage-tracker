import { describe, expect, it } from 'vitest'
import { applyMaintEdit, applyMarkServiced, reconcileAfterServiceDelete } from './logic'
import type { MaintItem, ServiceRecord } from './types'

const item = (o: Partial<MaintItem> = {}): MaintItem => ({
  id: 'm1', vehicleId: 'v1', name: 'Engine oil change', intervalKm: 5000, intervalMonths: 6,
  lastServiceKm: 1000, lastServiceDate: '2026-01-10', source: 'general', guideKey: 'engine-oil', ...o,
})
const form = (m: MaintItem, o: Partial<Parameters<typeof applyMaintEdit>[1]> = {}) => ({
  name: m.name, intervalKm: m.intervalKm, intervalMonths: m.intervalMonths, lastServiceKm: m.lastServiceKm, lastServiceDate: m.lastServiceDate, ...o,
})

describe('editing a maintenance item keeps what the form does not show', () => {
  it('saving with no changes changes nothing, so an unknown-history item stays unknown (M1)', () => {
    const m = item({ unknownLast: true, lastServiceKm: 0, lastServiceDate: '2025-05-01' })
    expect(applyMaintEdit(m, form(m))).toEqual(m)
  })
  it('keeps the guide key, source and never-done flag when only the name or an unrelated field changes (M2)', () => {
    const m = item({ neverDone: true, lastServiceKm: 0 })
    const r = applyMaintEdit(m, form(m, { name: 'Oil change (Shell)' }))
    expect(r.guideKey).toBe('engine-oil')
    expect(r.neverDone).toBe(true)
    expect(r.source).toBe('general')
    expect(r.name).toBe('Oil change (Shell)')
  })
  it('keeps the booklet source when the owner edits the name', () => {
    const m = item({ source: 'booklet' })
    expect(applyMaintEdit(m, form(m, { name: 'x' })).source).toBe('booklet')
  })
  it('clears unknown and never-done once the owner enters a real last-service date or distance', () => {
    const unknown = item({ unknownLast: true })
    expect(applyMaintEdit(unknown, form(unknown, { lastServiceDate: '2026-06-01' })).unknownLast).toBeUndefined()
    const never = item({ neverDone: true, lastServiceKm: 0 })
    expect(applyMaintEdit(never, form(never, { lastServiceKm: 800 })).neverDone).toBeUndefined()
  })
  it('a changed interval on a general-guidance item becomes the owner\'s own number', () => {
    const m = item()
    expect(applyMaintEdit(m, form(m, { intervalKm: 4000 })).source).toBe('custom')
    expect(applyMaintEdit(m, form(m, { intervalKm: 4000 })).guideKey).toBe('engine-oil')
  })
  it('never loses the id, vehicle or any field', () => {
    const m = item({ unknownLast: true })
    const r = applyMaintEdit(m, form(m))
    expect(r.id).toBe('m1'); expect(r.vehicleId).toBe('v1')
  })
})

describe('marking an item serviced only moves its last service forward', () => {
  it('a newer service replaces the last service (the normal case)', () => {
    const r = applyMarkServiced(item(), { date: '2026-06-01', odometer: 3000 })
    expect(r.lastServiceDate).toBe('2026-06-01'); expect(r.lastServiceKm).toBe(3000)
  })
  it('an older service entered late does not make the item look less recently serviced (M4)', () => {
    const m = item({ lastServiceDate: '2026-06-01', lastServiceKm: 3000 })
    expect(applyMarkServiced(m, { date: '2026-02-01', odometer: 1500 })).toBe(m)
  })
  it('an unknown-history item always takes the first real service, however old', () => {
    const m = item({ unknownLast: true, lastServiceDate: '2025-05-01', lastServiceKm: 0 })
    const r = applyMarkServiced(m, { date: '2024-12-01', odometer: 500 })
    expect(r.unknownLast).toBeUndefined(); expect(r.lastServiceDate).toBe('2024-12-01')
  })
  it('same date: the higher odometer wins', () => {
    const m = item({ lastServiceDate: '2026-06-01', lastServiceKm: 3000 })
    expect(applyMarkServiced(m, { date: '2026-06-01', odometer: 3100 }).lastServiceKm).toBe(3100)
    expect(applyMarkServiced(m, { date: '2026-06-01', odometer: 2900 })).toBe(m)
  })
})

describe('deleting a service record', () => {
  const rec = (id: string, date: string, odometer: number): ServiceRecord => ({ id, vehicleId: 'v1', maintItemId: 'm1', name: 'Oil', date, odometer })
  it('points the item at the newest remaining record (M3)', () => {
    const newest = rec('r2', '2026-06-01', 3000)
    const older = rec('r1', '2026-02-01', 1500)
    const m = item({ lastServiceDate: '2026-06-01', lastServiceKm: 3000 })
    const out = reconcileAfterServiceDelete([m], [older], newest)
    expect(out[0].lastServiceDate).toBe('2026-02-01'); expect(out[0].lastServiceKm).toBe(1500)
  })
  it('with no record left, the item keeps its figures (the work was still done)', () => {
    const only = rec('r1', '2026-06-01', 3000)
    const m = item({ lastServiceDate: '2026-06-01', lastServiceKm: 3000 })
    expect(reconcileAfterServiceDelete([m], [], only)).toEqual([m])
  })
  it('ignores a record with no maintenance item, and other items', () => {
    const free: ServiceRecord = { id: 'r9', vehicleId: 'v1', name: 'Wash', date: '2026-01-01', odometer: 1 }
    const m = item()
    expect(reconcileAfterServiceDelete([m], [], free)).toEqual([m])
    const other = item({ id: 'm2', lastServiceDate: '2026-03-03' })
    expect(reconcileAfterServiceDelete([m, other], [rec('r1', '2026-02-01', 1500)], rec('r2', '2026-06-01', 3000))[1]).toEqual(other)
  })
})

import { numVal, MAX_VALUE } from './ui'
import { isISODate } from './logic'
import { migrate } from './migrate'
import { buildDemoState } from './data'

describe('form numbers can never be negative', () => {
  it('a negative counts as 0, like blank or text, so every "must be above 0" check rejects it (ONB-2, PHC-1, RC-1, LF-2, M5)', () => {
    for (const s of ['-1', '-0.01', '-500', '-1e9', ' -7 ']) expect(numVal(s), s).toBe(0)
    expect(numVal('-0')).toBe(0)
  })
  it('positive and decimal values still parse', () => {
    expect(numVal('1500.50')).toBe(1500.5); expect(numVal('0')).toBe(0); expect(numVal(String(MAX_VALUE))).toBe(MAX_VALUE)
  })
  it('never returns a negative zero or NaN for any text', () => {
    for (const s of ['', ' ', 'abc', '-', '--5', '1e999', '-1e999', 'NaN', 'Infinity']) {
      const n = numVal(s)
      expect(Number.isFinite(n), s).toBe(true)
      expect(Object.is(n, -0), s).toBe(false)
      expect(n, s).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('dates the form accepts are dates the app keeps on reload (RC-2)', () => {
  it('a 1 or 2 digit year is not a valid date', () => {
    for (const d of ['0026-05-10', '0001-01-01', '0099-12-31', '0000-01-01']) expect(isISODate(d), d).toBe(false)
  })
  it('real dates still pass, including leap day', () => {
    for (const d of ['2026-05-10', '2024-02-29', '1999-12-31', '2100-01-01']) expect(isISODate(d), d).toBe(true)
    expect(isISODate('2025-02-29')).toBe(false)
  })
  it('a backup whose service date has a 2-digit year falls back safely, and the rest of the record is kept', () => {
    const s = JSON.parse(JSON.stringify(buildDemoState('2026-06-01')))
    s.maint[0].lastServiceDate = '0026-05-10'
    const r = migrate(s)!
    expect(isISODate(r.maint[0].lastServiceDate)).toBe(true)
    expect(r.maint[0].name).toBe(s.maint[0].name)
  })
})

import { fuelFields } from './logic'

describe('fuel form keeps litres, price and total consistent (LF-1)', () => {
  const run = (edited: 'liters' | 'ppl' | 'total', v: { liters: string; ppl: string; total: string }, typed = false) => fuelFields(edited, v, numVal, typed)

  it('litres then price gives the total, when the owner has not typed one', () => {
    expect(run('ppl', { liters: '30', ppl: '60', total: '' })).toEqual({ total: '1800.00' })
    expect(run('liters', { liters: '30', ppl: '60', total: '' })).toEqual({ total: '1800.00' })
  })
  it('a total the owner TYPED first is never wiped by adding litres: the price is worked out instead (the reported bug)', () => {
    const out = run('liters', { liters: '30', ppl: '', total: '1850' }, true)
    expect(out.total).toBeUndefined()
    expect(out.ppl).toBe('61.67')
  })
  it('a typed total plus a price works out the litres', () => {
    const out = run('ppl', { liters: '', ppl: '60', total: '1800' }, true)
    expect(out.total).toBeUndefined(); expect(out.liters).toBe('30.00')
  })
  it('a typed total stays put when litres are changed afterwards', () => {
    const out = run('liters', { liters: '25', ppl: '61.67', total: '1850' }, true)
    expect(out.total).toBeUndefined(); expect(out.ppl).toBe('74.00')
  })
  it('editing the total with litres known works out the price', () => {
    expect(run('total', { liters: '30', ppl: '', total: '1800' }, true)).toEqual({ ppl: '60.00' })
  })
  it('editing the total with no litres yet changes nothing else', () => {
    expect(run('total', { liters: '', ppl: '', total: '1800' }, true)).toEqual({})
  })
  it('a worked-out total goes away when what it came from is cleared (litres cleared after litres x price)', () => {
    expect(run('liters', { liters: '', ppl: '60', total: '1200.00' })).toEqual({ total: '' })
    expect(run('ppl', { liters: '20', ppl: '', total: '1200.00' })).toEqual({ total: '' })
  })
  it('hostile text and zeros never produce NaN, Infinity or a negative', () => {
    for (const typed of [false, true]) for (const edited of ['liters', 'ppl', 'total'] as const)
      for (const a of ['', '0', '-5', 'abc', '1e308']) for (const b of ['', '0', '-5', 'abc', '60']) for (const c of ['', '0', 'abc', '1800']) {
        const out = run(edited, { liters: a, ppl: b, total: c }, typed)
        for (const val of Object.values(out)) expect(String(val), `${edited} ${a}/${b}/${c}`).not.toMatch(/NaN|Infinity|^-/)
      }
  })
})

import { describeBackup, importWarning } from './migrate'

describe('importing a backup asks before replacing your data', () => {
  it('describes a valid backup without applying it', () => {
    const d = describeBackup(JSON.stringify(buildDemoState('2026-06-01')))
    expect(d?.vehicles).toBe(2); expect(d!.records).toBeGreaterThan(10)
  })
  it('an invalid file describes as null, whatever is wrong with it', () => {
    for (const bad of ['', 'not json', '[]', 'null', '5', '"x"', '{', '\u0000\u00ff']) expect(describeBackup(bad), bad).toBeNull()
  })
  it('an empty garage has nothing to lose, so no question is asked', () => {
    expect(importWarning({ vehicles: 0, records: 0 }, { vehicles: 2, records: 40 })).toBeNull()
  })
  it('a garage with data is named in the question, with both sides', () => {
    const q = importWarning({ vehicles: 1, records: 12 }, { vehicles: 2, records: 40 })!
    expect(q).toContain('2 vehicles'); expect(q).toContain('1 vehicle'); expect(q).toContain('12 records'); expect(q).toContain('replace')
  })
  it('a backup with no vehicles over a populated garage gets the strong warning (the wrong-file accident)', () => {
    const q = importWarning({ vehicles: 2, records: 30 }, { vehicles: 0, records: 0 })!
    expect(q).toMatch(/NO vehicles/); expect(q).toMatch(/empty/)
  })
  it('singular and plural read correctly', () => {
    expect(importWarning({ vehicles: 1, records: 1 }, { vehicles: 1, records: 1 })).toContain('1 vehicle and')
    expect(importWarning({ vehicles: 1, records: 1 }, { vehicles: 1, records: 1 })).not.toContain('1 vehicles')
  })
})

import { trapTarget } from './ui'

describe('keeping Tab inside a dialog (A11Y-1)', () => {
  it('Tab on the last control goes back to the first', () => { expect(trapTarget(5, 4, false)).toBe(0) })
  it('Shift+Tab on the first control goes to the last', () => { expect(trapTarget(5, 0, true)).toBe(4) })
  it('Shift+Tab from the dialog panel itself (not in the list) goes to the last control', () => { expect(trapTarget(5, -1, true)).toBe(4) })
  it('anywhere in the middle the browser is left to move focus normally', () => {
    expect(trapTarget(5, 2, false)).toBeNull(); expect(trapTarget(5, 2, true)).toBeNull()
  })
  it('a single control: Tab and Shift+Tab both stay on it', () => {
    expect(trapTarget(1, 0, false)).toBe(0); expect(trapTarget(1, 0, true)).toBe(0)
  })
  it('a dialog with nothing focusable never traps', () => {
    expect(trapTarget(0, -1, false)).toBeNull(); expect(trapTarget(0, 0, true)).toBeNull()
  })
})

import { DATE_MIN, dateInRange, dateMax } from './logic'

describe('date fields accept real, plausible dates only (RC-2)', () => {
  const today = '2026-06-15'
  it('today, the past and the near future are accepted', () => {
    for (const d of ['2026-06-15', '2020-02-29', '1999-12-31', '2031-12-31']) expect(dateInRange(d, today), d).toBe(true)
  })
  it('a mistyped year is refused: 0026, 20266 digits, 1900, and far in the future', () => {
    for (const d of ['0026-05-10', '0001-01-01', '1900-01-01', '2032-01-01', '9999-12-31', '2026-13-01', '2025-02-29', '', 'garbage']) expect(dateInRange(d, today), d).toBe(false)
  })
  it('the bounds are the documented ones', () => {
    expect(DATE_MIN).toBe('1990-01-01'); expect(dateMax(today)).toBe('2031-12-31')
  })
  it('every date field in the forms carries the bounds', async () => {
    const fs = await import('node:fs')
    const src = fs.readFileSync('src/modals.tsx', 'utf8')
    const inputs = src.match(/type="date"[^>]*>/g) ?? []
    expect(inputs.length).toBeGreaterThanOrEqual(5)
    for (const i of inputs) expect(i, i).toMatch(/min=\{DATE_MIN\} max=\{dateMax\(\)\}/)
  })
})

import { odometerJumpSuspicious } from './logic'

describe('a mistyped odometer is caught before it jumps the vehicle forward', () => {
  it('800,000 for 80,000 is a typo', () => { expect(odometerJumpSuspicious(78400, 800000, 35)).toBe(true) })
  it('an ordinary fill-up a few hundred km later is fine', () => {
    expect(odometerJumpSuspicious(78400, 78900, 35)).toBe(false)
    expect(odometerJumpSuspicious(78400, 79400, 35)).toBe(false)
  })
  it('the same reading or a lower one is never flagged here (the other warning handles those)', () => {
    expect(odometerJumpSuspicious(78400, 78400, 35)).toBe(false); expect(odometerJumpSuspicious(78400, 70000, 35)).toBe(false)
  })
  it('a long gap since the last log allows a bigger jump, but not an absurd one', () => {
    expect(odometerJumpSuspicious(50000, 56000, 35, 200)).toBe(false)
    expect(odometerJumpSuspicious(50000, 500000, 35, 200)).toBe(true)
  })
  it('a brand-new vehicle at 0 km logging 4,000 km is a typo only when absurd', () => {
    expect(odometerJumpSuspicious(0, 800, 30)).toBe(false)
    expect(odometerJumpSuspicious(0, 200000, 30)).toBe(true)
  })
  it('never throws or flags on junk', () => {
    for (const a of [NaN, -1, 0, Infinity]) for (const b of [NaN, -1, 0, Infinity]) expect(() => odometerJumpSuspicious(a, b, NaN, NaN)).not.toThrow()
    expect(odometerJumpSuspicious(NaN, 5000, 30)).toBe(false); expect(odometerJumpSuspicious(1000, NaN, 30)).toBe(false)
  })
})
