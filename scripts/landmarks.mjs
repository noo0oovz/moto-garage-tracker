// Towns whose province is certain, used to catch a mislabelled report before it is published.
//
// The importer reads province labels from where they are printed relative to the towns, and a layout change can shift
// every label by one group (a town ending up under its neighbour's province) while every PRICE row still reconciles with
// the PDF's own totals. So price checks cannot see it, but a town that is obviously in the wrong province can.
//
// Each entry: town name -> the provinces it may legitimately appear under. Several names are shared by towns in different
// provinces, so a name is only listed here when every acceptable reading is listed with it. src/pricing.test.ts uses the
// same list against the shipped file, so the importer and the test can never disagree.
export const LANDMARKS = {
  // Visayas
  'Balilihan': ['Bohol'], 'Jagna': ['Bohol'], 'Tagbilaran City': ['Bohol'],
  'Borongan City': ['Eastern Samar'], 'Guiuan': ['Eastern Samar'],
  'Cadiz': ['Negros Occidental'], 'Kabankalan City': ['Negros Occidental'], 'Bacolod City': ['Negros Occidental'],
  'Dumaguete City': ['Negros Oriental'],
  'Kalibo': ['Aklan'], 'Boracay': ['Aklan'], 'Caticlan': ['Aklan'],
  'Cebu City': ['Cebu'], 'Mandaue City': ['Cebu'], 'Lapu-Lapu City': ['Cebu'], 'Danao City': ['Cebu'],
  'Tacloban City': ['Leyte'], 'Ormoc City': ['Leyte'], 'Baybay City': ['Leyte'], 'Carigara': ['Leyte'],
  'Roxas City': ['Capiz'], 'Maasin City': ['Southern Leyte'],
  'Calbayog City': ['Samar'], 'Catbalogan City': ['Samar'],
  'Passi City': ['Iloilo', 'Iloilo City'], 'Janiuay': ['Iloilo', 'Iloilo City'], 'Lambunao': ['Iloilo', 'Iloilo City'],
  // Mindanao
  'Davao City': ['Davao del Sur'], 'Tagum City': ['Davao del Norte'],
  // South Luzon
  'Calamba': ['Laguna'], 'Bacoor': ['Cavite'],
}

/** How a region's province labels compare with the landmarks: the count of towns under a province they cannot be in. */
export const mismatchCount = (areas) => provinceMismatches(areas).length

/**
 * Whether a freshly parsed region should be kept back in favour of the previous one. Some labels can already be wrong in
 * the published data (a parser limitation, tracked separately), so the test is RELATIVE: the new week must not have more
 * landmark towns under the wrong province than the data it would replace. A systematic one-group shift in a new report
 * produces many new mismatches at once and is caught; the known baseline does not block a good week.
 */
export function regionRegressed(oldAreas, newAreas) {
  return mismatchCount(newAreas) > (oldAreas ? mismatchCount(oldAreas) : 0) || provinceMoves(oldAreas, newAreas).length > 0
}

/**
 * Towns that appear in both the old and the new report under a DIFFERENT province. A town does not change province from
 * one week to the next, so any such town means a province label in the new report was misread or is missing (DOE once
 * printed no label for Negros Oriental, and its towns were filed under the province above). This needs no hand-written
 * list: it compares the report with the one before it. The same name can legitimately appear under two provinces in one
 * report, so a town only counts when the old report had it under exactly one province and the new one never uses it there.
 */
export function provinceMoves(oldAreas, newAreas) {
  if (!oldAreas?.length) return []
  const provsOf = (areas) => { const m = new Map(); for (const a of areas) { const s = m.get(a.name) ?? new Set(); s.add(a.province); m.set(a.name, s) } return m }
  const o = provsOf(oldAreas), n = provsOf(newAreas), moved = []
  for (const [name, nowSet] of n) {
    const before = o.get(name)
    if (!before) continue // not reported last week: nothing to compare
    if (![...nowSet].every((p) => !before.has(p))) continue // still under a province it had before
    // A move TO the province a landmark town certainly belongs in is a correction of an old error, not a regression.
    const known = LANDMARKS[name]
    if (known && [...nowSet].every((p) => known.includes(p))) continue
    moved.push({ name, was: [...before], now: [...nowSet] })
  }
  return moved
}

/**
 * Check a parsed region's areas against the landmark towns. Returns the towns that are under a province they cannot be in.
 * A town that is not in the report this week is simply skipped (DOE does not survey the same towns every week).
 */
export function provinceMismatches(areas) {
  const bad = []
  for (const a of areas) {
    const ok = LANDMARKS[a.name]
    if (ok && !ok.includes(a.province)) bad.push({ name: a.name, province: a.province, expected: ok })
  }
  return bad
}
