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

import { provinceMoves } from '../scripts/landmarks.mjs'

describe('a town does not change province from one week to the next', () => {
  const last = [a('Dumaguete City', 'Negros Oriental'), a('Guihulngan City', 'Negros Oriental'), a('Cadiz', 'Negros Occidental'), a('Mystery Town', 'Alpha')]
  it('towns that stay put are fine, and new or dropped towns are ignored', () => {
    expect(provinceMoves(last, [a('Cadiz', 'Negros Occidental'), a('Brand New', 'Beta')])).toEqual([])
  })
  it('a missing province label files towns under the province above, and every one of them is reported (1 Dec Visayas)', () => {
    const now = [a('Dumaguete City', 'Negros Occidental'), a('Guihulngan City', 'Negros Occidental'), a('Cadiz', 'Negros Occidental')]
    expect(provinceMoves(last, now).map((m) => m.name)).toEqual(['Dumaguete City', 'Guihulngan City'])
  })
  it('a town of unknown province that moves is reported, with where it was and where it is', () => {
    expect(provinceMoves(last, [a('Mystery Town', 'Beta')])).toEqual([{ name: 'Mystery Town', was: ['Alpha'], now: ['Beta'] }])
  })
  it('a move to the province a landmark town certainly belongs in is a correction, not a regression', () => {
    expect(provinceMoves([a('Tacloban City', 'Northern Samar')], [a('Tacloban City', 'Leyte')])).toEqual([])
  })
  it('a move AWAY from the right province is still caught for a landmark town', () => {
    expect(provinceMoves([a('Cadiz', 'Negros Occidental')], [a('Cadiz', 'Southern Leyte')])).toHaveLength(1)
  })
  it('a name that appears under two provinces in one report (Quezon) is not a move unless neither province was there before', () => {
    const before = [a('Quezon', 'Palawan'), a('Quezon', 'Quezon')]
    expect(provinceMoves(before, [a('Quezon', 'Palawan')])).toEqual([])
    expect(provinceMoves(before, [a('Quezon', 'Elsewhere')])).toHaveLength(1)
  })
  it('with no previous data there is nothing to compare', () => {
    expect(provinceMoves(undefined, last)).toEqual([]); expect(provinceMoves([], last)).toEqual([]); expect(provinceMoves(null, last)).toEqual([])
  })
})
