// Assign towns (y descending, top of page first) to province labels (y descending), where each label sits at the vertical
// middle of its own contiguous run of towns. Returns, per town, the index of the label it belongs to (-1 for none).
//
// Why not "halfway between neighbouring label centres": that rule assumes neighbouring groups are the same size. When a
// three-town group sits above a seven-town group, the halfway line falls inside the bigger group and hands its first
// towns to the smaller one (Iloilo City, the town, ended up under Guimaras).
//
// This picks the cut points that minimise how far each label is from the centre of the run it is given. The runs are
// contiguous and in label order, so a dynamic programme finds the exact best split. It is not a heuristic.
export function assignRuns(townYs, labelYs, withOffsets = false) {
  const n = townYs.length, m = labelYs.length
  if (!m || !n) return withOffsets ? { owner: new Array(n).fill(-1), offsets: new Array(m).fill(0) } : new Array(n).fill(-1)
  if (m === 1) return withOffsets ? { owner: new Array(n).fill(0), offsets: [Math.abs((townYs[0] + townYs[n - 1]) / 2 - labelYs[0]) / (n > 1 ? (townYs[0] - townYs[n - 1]) / (n - 1) : 1)] } : new Array(n).fill(0)
  const INF = 1e18
  const cost = (k, i, j) => Math.abs((townYs[i] + townYs[j]) / 2 - labelYs[k])
  // More labels than towns on a page (a continuation page showing the tail of a group): drop the labels farthest from any town.
  let use = labelYs.map((_, k) => k)
  if (m > n) {
    const far = labelYs.map((y, k) => ({ k, d: Math.min(...townYs.map((t) => Math.abs(t - y))) })).sort((a, b) => b.d - a.d).slice(0, m - n).map((x) => x.k)
    use = use.filter((k) => !far.includes(k))
  }
  const M = use.length
  const dp = Array.from({ length: M }, () => new Array(n).fill(INF)), from = Array.from({ length: M }, () => new Array(n).fill(-1))
  for (let j = 0; j < n; j++) dp[0][j] = cost(use[0], 0, j)
  for (let k = 1; k < M; k++)
    for (let j = k; j < n; j++)
      for (let i = k; i <= j; i++) { // label k takes towns i..j; label k-1 ended at i-1
        const c = dp[k - 1][i - 1] + cost(use[k], i, j)
        if (c < dp[k][j]) { dp[k][j] = c; from[k][j] = i }
      }
  const out = new Array(n).fill(-1)
  let j = n - 1
  for (let k = M - 1; k >= 0; k--) {
    const i = k === 0 ? 0 : from[k][j]
    for (let t = i; t <= j; t++) out[t] = use[k]
    j = i - 1
  }
  if (!withOffsets) return out
  // how far each label is from the middle of the run it got, in town-spacings (0 = exactly centred)
  const pitch = n > 1 ? (townYs[0] - townYs[n - 1]) / (n - 1) : 1
  const offsets = labelYs.map((y, k) => {
    const idx = out.map((o, t) => (o === k ? t : -1)).filter((t) => t >= 0)
    return idx.length ? Math.abs((townYs[idx[0]] + townYs[idx[idx.length - 1]]) / 2 - y) / pitch : Infinity
  })
  return { owner: out, offsets }
}
