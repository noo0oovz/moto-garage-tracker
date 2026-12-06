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
  return mismatchCount(newAreas) > (oldAreas ? mismatchCount(oldAreas) : 0)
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
