import { describe, expect, it } from 'vitest'
import { assignRuns } from '../scripts/assign-runs.mjs'

// Real positions from DOE reports. `towns` are the vertical middle of each town's block (top of page first); `labels` are
// the province labels printed beside them. Each province label is printed at the middle of its own run of towns.
const group = (towns: string[], ys: number[], labels: [string, number][]) => {
  const owner = assignRuns(ys, labels.map((l) => l[1]))
  const out: Record<string, string[]> = {}
  owner.forEach((k, i) => { const p = k >= 0 ? labels[k][0] : '(none)'; (out[p] ??= []).push(towns[i]) })
  return out
}

describe('assigning towns to the province label printed beside them', () => {
  it('Visayas 1 Dec, page 1: a 3-town group above a 7-town group (the case the halfway rule got wrong)', () => {
    const towns = ['Boracay', 'Caticlan', 'Kalibo', 'San Jose', 'Roxas City', 'Sigma', 'Jordan', 'Nueva Valencia', 'San Lorenzo', 'Iloilo City', 'Janiuay', 'Lambunao', 'Leon', 'Passi City', 'San Dioniso', 'Zarraga']
    const ys = [646, 617, 587, 558, 529, 499, 470, 440, 411, 382, 352, 323, 293, 264, 235, 205]
    const g = group(towns, ys, [['Aklan', 617], ['Antique', 558], ['Capiz', 514], ['Guimaras', 440], ['Iloilo', 294]])
    expect(g.Guimaras).toEqual(['Jordan', 'Nueva Valencia', 'San Lorenzo'])
    expect(g.Iloilo).toEqual(['Iloilo City', 'Janiuay', 'Lambunao', 'Leon', 'Passi City', 'San Dioniso', 'Zarraga'])
    expect(g.Aklan).toEqual(['Boracay', 'Caticlan', 'Kalibo'])
  })

  it('Visayas 24 Nov, page 4: Negros Occidental, Negros Oriental and Siquijor, with the footer already removed', () => {
    const towns = ['Bacolod', 'Cadiz', 'E.B. Magalona', 'Kabankalan', 'San Carlos', 'Bais', 'Bayawan', 'Canlaon', 'Dumaguete', 'Guihulngan', 'La Libertad', 'Tanjay', 'Siquijor']
    const ys = [640, 608, 577, 546, 514, 483, 452, 420, 389, 357, 326, 295, 263]
    const g = group(towns, ys, [['Negros Occidental', 577], ['Negros Oriental', 389], ['Siquijor', 264]])
    expect(g['Negros Occidental']).toEqual(['Bacolod', 'Cadiz', 'E.B. Magalona', 'Kabankalan', 'San Carlos'])
    expect(g['Negros Oriental']).toContain('Bais')
    expect(g['Negros Oriental']).toContain('Dumaguete')
    expect(g.Siquijor).toEqual(['Siquijor'])
  })

  it('a footer treated as a province would steal the last town: why non-place labels must be removed first', () => {
    const ys = [640, 608, 577, 546, 514, 483, 452, 420, 389, 357, 326, 295, 263]
    const withFooter = assignRuns(ys, [577, 389, 264, 235])
    const without = assignRuns(ys, [577, 389, 264])
    expect(without[12]).toBe(2) // Siquijor keeps its own label
    expect(withFooter).not.toEqual(without)
  })

  it('South Luzon Bicol page: a block with no town label still takes part, so Ligao stays with Albay', () => {
    // Legazpi 499, Tabaco 435, Ligao 372, and a fourth block (no town text) at 308. Albany label at 435, Catanduanes at 308.
    const owner = assignRuns([499, 435, 372, 308], [435, 308])
    expect(owner).toEqual([0, 0, 0, 1])
  })

  it('one label takes everything; no labels gives none; no towns gives nothing', () => {
    expect(assignRuns([300, 200, 100], [200])).toEqual([0, 0, 0])
    expect(assignRuns([300, 200], [])).toEqual([-1, -1])
    expect(assignRuns([], [100, 50])).toEqual([])
  })

  it('every town gets exactly one label, in order, and runs are contiguous', () => {
    const ys = Array.from({ length: 17 }, (_, i) => 650 - i * 29.4)
    for (const labels of [[620, 560, 500], [600, 400, 200], [650, 500, 400, 300, 200]]) {
      const o = assignRuns(ys, labels)
      expect(o).toHaveLength(ys.length)
      expect(o.every((k) => k >= 0)).toBe(true)
      for (let i = 1; i < o.length; i++) expect(o[i]).toBeGreaterThanOrEqual(o[i - 1]) // never goes back to an earlier province
    }
  })

  it('more labels than towns (the tail of a group on a continuation page) never throws and uses each town once', () => {
    const o = assignRuns([300, 200], [310, 250, 190, 100])
    expect(o).toHaveLength(2); expect(o.every((k) => k >= 0)).toBe(true)
  })

  it('is exact: with equal groups it agrees with the simple halfway rule', () => {
    const ys = [600, 570, 540, 510, 480, 450]
    expect(assignRuns(ys, [570, 480])).toEqual([0, 0, 0, 1, 1, 1])
  })

  it('does not blow up on a large page (the dynamic programme is quadratic in towns)', () => {
    const ys = Array.from({ length: 60 }, (_, i) => 700 - i * 11)
    const t0 = performance.now()
    assignRuns(ys, [650, 560, 470, 380, 290, 200, 110])
    expect(performance.now() - t0).toBeLessThan(500)
  })
})
