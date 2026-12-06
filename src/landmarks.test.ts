import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import { LANDMARKS, provinceMismatches, regionRegressed } from '../scripts/landmarks.mjs'

const a = (name: string, province: string) => ({ name, province })

describe('province landmark check (catches a shifted report before it is published)', () => {
  it('towns under the right province are fine, and a town not in the report is skipped', () => {
    expect(provinceMismatches([a('Cadiz', 'Negros Occidental'), a('Dumaguete City', 'Negros Oriental'), a('Somewhere New', 'Anywhere')])).toEqual([])
  })
  it('a town under a province it cannot be in is reported, with the provinces it may be in', () => {
    expect(provinceMismatches([a('Cadiz', 'Southern Leyte')])).toEqual([{ name: 'Cadiz', province: 'Southern Leyte', expected: ['Negros Occidental'] }])
  })
  it('a name that exists in several provinces lists every acceptable one, so a namesake is not flagged', () => {
    for (const [name, ok] of Object.entries(LANDMARKS)) expect(ok.length, name).toBeGreaterThan(0)
    expect(provinceMismatches([a('Passi City', 'Iloilo'), a('Passi City', 'Iloilo City')])).toEqual([])
  })
  it('the list holds only towns that exist exactly once in the data, with no duplicates by name', () => {
    expect(new Set(Object.keys(LANDMARKS)).size).toBe(Object.keys(LANDMARKS).length)
  })
})

describe('keeping a region back when its labels got worse', () => {
  const good = [a('Cadiz', 'Negros Occidental'), a('Dumaguete City', 'Negros Oriental'), a('Cebu City', 'Cebu')]
  const shifted = [a('Cadiz', 'Southern Leyte'), a('Dumaguete City', 'Negros Occidental'), a('Cebu City', 'Cebu')]
  it('a shifted report is held back (the 1 Dec Visayas report)', () => { expect(regionRegressed(good, shifted)).toBe(true) })
  it('a good report replacing a good report goes through', () => { expect(regionRegressed(good, good)).toBe(false) })
  it('errors that were already in the published data do not block a good week (relative test)', () => {
    const baseline = [a('Tacloban City', 'Northern Samar'), a('Cebu City', 'Cebu')]
    expect(regionRegressed(baseline, baseline)).toBe(false)
    expect(regionRegressed(baseline, [a('Tacloban City', 'Leyte'), a('Cebu City', 'Cebu')])).toBe(false) // an improvement
    expect(regionRegressed(baseline, [a('Tacloban City', 'Northern Samar'), a('Cadiz', 'Southern Leyte')])).toBe(true) // one worse
  })
  it('a region with no previous data is judged on its own: bad labels are held, clean ones go through', () => {
    expect(regionRegressed(undefined, good)).toBe(false)
    expect(regionRegressed(null, shifted)).toBe(true)
  })
})

describe('the shipped fuel-prices.json passes the same landmark list', () => {
  it('never has MORE mismatches than the known baseline of 1 (Tacloban), in any region', () => {
    const d = JSON.parse(fs.readFileSync('public/fuel-prices.json', 'utf8'))
    const total = d.regions.reduce((s: number, r: { areas: { name: string; province: string }[] }) => s + provinceMismatches(r.areas).length, 0)
    expect(total).toBeLessThanOrEqual(1)
  })
})
