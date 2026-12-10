// Vancouver Commons (the team's competition entry, final model R254) as a shaped toolkit tower: the four massing steps
// of the entry's Board 2 as parameters, built here into storey outlines the engines read like any imported mass.
//   1 One plate: a square plate (side, corner radius) extruded over the entry's storey schedule (73 storeys, roof
//     +277.81 m), each storey at its own floor-to-floor.
//   2 Optimizing view: the plate turns about its centre with height, from grade (rotation ∝ z), and narrows to a waist
//     and widens again (k(t), the entry's profile law); rounded corners.
//   3 Wrapping green ribbons: planted cells cut into the facade, storey by storey, in up to three spiral runs.
//   4 Connecting ground and roof: the podium parts (Forest Hall glass line, east wing, canopies) and the blade crown.
// Everything per storey is kept in storey-local coordinates (before its turn and scale), so it follows the current twist
// and waist. Deterministic: no AI, no stored results. Ring layout after R254.design.json (gen254.py): 120 points per
// storey, 30 per side quarter (13 on the flat, 5 on the corner arc, 12 up the next flat), starting at the middle of the
// south face. The profile law: k(t) = 1 − (1−kw)(1−cos(π t/tw))/2 below tw; kw + (kt−kw)(1−cos(π(t−tw)/(1−tw)))/2 above;
// t = z0/zRoof, with the top scale tied to the waist (kt = 1 − (1−kw)·topShare; R254: kw 0.94, kt 0.975).
import type { ImportedMass, ImportedStorey, Planter, UseId } from './types'

export type P2 = [number, number]

/** One storey of the entry's schedule (src/data/vancouverCommons.json `levels`). */
export interface CommonsLevel {
  /** The entry's label (L01 … L74; L05b), its name and use. */
  l: string
  n: string
  u: UseId
  z0: number
  z1: number
  /** Planted ribbon cells on this storey: [first panel, panels] on the 120-panel ring. */
  cells?: [number, number][]
  /** The ribbon run (1–3) the cells belong to. */
  run?: number
  /** The floor's own outline where it is smaller than the plate (the Forest Hall, the belt galleries): storey-local. */
  floor?: P2[]
}

/** The shaping parameters (Tower.commons). */
export interface CommonsSpec {
  /** Plate side at grade (m) and corner radius (m). */
  side: number
  corner: number
  /** Total twist at the roof (°, counter-clockwise, from grade). */
  twist: number
  /** Plate scale at the waist (0.85–1); 1 = a straight shaft. */
  waist: number
  /** Where the waist sits (share of the roof height) and the top scale's share of the waist's narrowing (R254 profile). */
  waistAt: number
  topShare: number
  /** Ribbon runs shown (0–3) and their trees. */
  runs: number
  trees: boolean
  /** Ground and roof: the podium parts, the blade crown. */
  podium: boolean
  crown: boolean
  zRoof: number
  crownTop: number
  crownMin: number
  podiumTop: number
  /** The plate the storey-local floor outlines were taken at (R254: 47.46 m). */
  refSide: number
  levels: CommonsLevel[]
  /** Material tool (Board 4): the surface picks drawn on the model (ids in lib/commonsMaterials.ts); absent = the neutral model. */
  materials?: { glass: string; green: string; podium: string } | null
}

export const PANELS = 120
/** Depth of a planted ribbon cell, measured in from the facade (m; R254 winter gardens: 2,500 m² over 92 cells). */
export const CELL_DEPTH = 3
const r3 = (v: number) => Math.round(v * 1000) / 1000

/** Plate scale k at height z (the waist law). */
export function kAt(s: CommonsSpec, z: number): number {
  const kw = s.waist, kt = 1 - (1 - kw) * s.topShare, tw = s.waistAt
  const t = Math.max(0, Math.min(1, z / s.zRoof))
  return t <= tw ? 1 - ((1 - kw) * (1 - Math.cos((Math.PI * t) / tw))) / 2 : kw + ((kt - kw) * (1 - Math.cos((Math.PI * (t - tw)) / (1 - tw)))) / 2
}
/** Plate rotation at height z (°): constant per metre from grade. */
export const rotAt = (s: CommonsSpec, z: number) => (s.twist * z) / s.zRoof

/** The rounded-square plate, 120 points, centred, unrotated (the R254 ring layout). */
export function plateRing(side: number, corner: number): P2[] {
  const h = side / 2, r = Math.max(0, Math.min(corner, h - 0.5)), f = h - r, s = f / 12
  const q: P2[] = []
  for (let m = 0; m < 30; m++) {
    if (m <= 12) q.push([m * s, -h])
    else if (m <= 17) { const th = ((m - 12) * 15 * Math.PI) / 180; q.push([f + r * Math.sin(th), -f - r * Math.cos(th)]) }
    else q.push([h, -f + (m - 18) * s])
  }
  const out: P2[] = []
  for (let k = 0; k < 4; k++) for (const [x, y] of q) {
    let a = x, b = y
    for (let i = 0; i < k; i++) { const t = a; a = -b; b = t }
    out.push([a, b])
  }
  return out
}

/** A storey-local ring placed at height z: scaled by k (and side / refSide for stored outlines), turned by the twist. */
export function place(s: CommonsSpec, ring: P2[], z: number, scale = 1): P2[] {
  const k = kAt(s, z) * scale, a = (rotAt(s, z) * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a)
  return ring.map(([x, y]) => [r3(k * (x * c - y * sn)), r3(k * (x * sn + y * c))])
}

/** The storey's plate outline (tower frame, 120 points). */
export const outerAt = (s: CommonsSpec, L: CommonsLevel) => place(s, plateRing(s.side, s.corner), L.z0)
/**
 * Whether a storey's own floor outline is built yet: the Forest Hall's glass line comes with the podium (step 4), the
 * belt galleries with the ribbon run that rises from them (Sky Commons: run 2, Cloud Garden: run 3; step 3). Before
 * that the storey is the plain plate, so step 1 is one plate, extruded.
 */
export function floorBuilt(s: CommonsSpec, L: CommonsLevel): boolean {
  if (!L.floor) return false
  if (L.n.startsWith('Forest Hall')) return s.podium
  if (L.n.startsWith('Sky Commons')) return s.runs >= 2
  if (L.n.startsWith('Cloud Garden')) return s.runs >= 3
  return true
}
/** The storey's floor outline: its own (scaled with the plate) once built, else the plate. */
export const floorAt = (s: CommonsSpec, L: CommonsLevel) => (L.floor && floorBuilt(s, L) ? place(s, L.floor, L.z0, s.side / s.refSide) : outerAt(s, L))

export const ringArea = (r: P2[]) => Math.abs(signed(r))
const signed = (r: P2[]) => r.reduce((a, [x, y], i) => { const [x2, y2] = r[(i + 1) % r.length]; return a + x * y2 - x2 * y }, 0) / 2
const ccw = (r: P2[]) => (signed(r) >= 0 ? r : [...r].reverse())
/** Consecutive duplicate points dropped (a zero corner radius folds the arc onto the corner). */
const dedupe = (r: P2[]) => r.filter((p, i) => { const q = r[(i + r.length - 1) % r.length]; return Math.abs(p[0] - q[0]) > 1e-6 || Math.abs(p[1] - q[1]) > 1e-6 })

/** Cells shown with the current number of runs. */
export const activeCells = (s: CommonsSpec, L: CommonsLevel) => (L.cells && L.run && L.run <= s.runs ? L.cells : [])

/** One planted cell as a plan polygon (tower frame): the facade panels it spans, and the same points CELL_DEPTH in. */
export function cellRing(s: CommonsSpec, L: CommonsLevel, cell: [number, number]): P2[] {
  const ring = plateRing(s.side, s.corner), [a, w] = cell
  const outer: P2[] = [], inner: P2[] = []
  for (let i = a; i <= a + w; i++) {
    const p = ring[((i % PANELS) + PANELS) % PANELS], d = Math.hypot(p[0], p[1]) || 1, f = Math.max(0, 1 - CELL_DEPTH / d)
    outer.push(p); inner.push([p[0] * f, p[1] * f])
  }
  return place(s, [...outer, ...inner.reverse()], L.z0)
}

/** Length of a cell along the facade (m, at its storey). */
export function cellLength(s: CommonsSpec, L: CommonsLevel, cell: [number, number]): number {
  const r = place(s, plateRing(s.side, s.corner), L.z0), [a, w] = cell
  let len = 0
  for (let i = a; i < a + w; i++) { const p = r[((i % PANELS) + PANELS) % PANELS], q = r[(((i + 1) % PANELS) + PANELS) % PANELS]; len += Math.hypot(q[0] - p[0], q[1] - p[1]) }
  return len
}

/** The ribbons as the toolkit's declared planters (Tower.planters): one per planted storey, its cells' length × depth. */
export function commonsPlanters(s: CommonsSpec): Planter[] {
  const out: Planter[] = []
  s.levels.forEach((L, i) => {
    const cells = activeCells(s, L)
    if (!cells.length) return
    out.push({ level: i + 1, length: Math.round(cells.reduce((a, c) => a + cellLength(s, L, c), 0) * 10) / 10, width: CELL_DEPTH, label: `Green ribbon run ${L.run} (${L.l})` })
  })
  return out
}

/** Planted area of the ribbons shown (m², the cell polygons) and the number of cells. */
export function ribbonArea(s: CommonsSpec): { area: number; cells: number } {
  let area = 0, cells = 0
  for (const L of s.levels) for (const c of activeCells(s, L)) { area += ringArea(cellRing(s, L, c)); cells++ }
  return { area, cells }
}

/** The blade crown above the roof: one blade per facade panel, from the roof up to between crownMin and crownTop. */
export function crownBlades(s: CommonsSpec): { base: P2[]; top: P2[]; z0: number; z1: number }[] {
  if (!s.crown) return []
  const ring = plateRing(s.side, s.corner), z0 = s.zRoof, k = kAt(s, z0), out: { base: P2[]; top: P2[]; z0: number; z1: number }[] = []
  const DEPTH = 1.8, THICK = 0.5
  for (let i = 0; i < PANELS; i++) {
    const p = ring[i], d = Math.hypot(p[0], p[1]) || 1, n: P2 = [p[0] / d, p[1] / d], tg: P2 = [-n[1], n[0]]
    // Lower toward the rounded corners (the crown's top runs between crownMin and crownTop).
    const m = i % 30, corner = 0.6 * Math.max(0, 1 - Math.abs(m - 15) / 3) ** 2
    const z1 = s.crownTop - (s.crownTop - s.crownMin) * corner
    const foot: P2[] = [[-0.3, -THICK / 2], [DEPTH - 0.3, -THICK / 2], [DEPTH - 0.3, THICK / 2], [-0.3, THICK / 2]].map(([u, v]) => [p[0] + (n[0] * u + tg[0] * v) / k, p[1] + (n[1] * u + tg[1] * v) / k] as P2)
    // The blades lean on: the twist rate carries on above the roof.
    out.push({ base: place(s, foot, z0), top: place(s, foot, z1), z0, z1 })
  }
  return out
}

/** The storeys the engines read: one per level (plate or floor outline), and the crown as two structure-only storeys. */
export function commonsStoreys(s: CommonsSpec): ImportedStorey[] {
  const out: ImportedStorey[] = s.levels.map((L, i) => {
    const ring = ccw(dedupe(floorAt(s, L)))
    return { level: i + 1, z0: L.z0, z1: L.z1, area: Math.round(ringArea(ring) * 10) / 10, use: L.u, podium: L.z1 <= s.podiumTop + 0.01, hasFloor: true, loops: [ring] }
  })
  if (s.crown) {
    const mid = r3((s.zRoof + s.crownTop) / 2), roof = ccw(dedupe(place(s, plateRing(s.side, s.corner), s.zRoof)))
    for (const [z0, z1] of [[s.zRoof, mid], [mid, s.crownTop]] as const)
      out.push({ level: out.length + 1, z0, z1, area: 0, use: 'amenity', podium: false, hasFloor: false, loops: [roof], structureOnly: [roof] })
  }
  return out
}

function hull(pts: P2[]): P2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const cr = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo: P2[] = [], up: P2[] = []
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
  return lo.slice(0, -1).concat(up.slice(0, -1)).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100] as P2)
}

/** The imported-mass record of the shaped tower (format 'generated'), storeys tagged by `uses` (level → use) if given. */
export function commonsImported(s: CommonsSpec, meshId: string, uses?: (st: ImportedStorey) => UseId): ImportedMass {
  const storeys = commonsStoreys(s).map((st) => (uses && st.hasFloor ? { ...st, use: uses(st) } : st))
  const top = storeys.length ? storeys[storeys.length - 1].z1 : 0
  const firstTower = s.levels.find((L) => L.z1 > s.podiumTop + 0.01)
  return {
    meshId, fileName: 'Vancouver Commons (shaped in the toolkit)', format: 'generated', unit: 'm', unitSource: 'chosen',
    fileNorthDeg: 0, northSource: 'Project frame (shaped in the toolkit)', datumShift: 0, datumSource: 'Site grade, z = 0',
    f2f: firstTower ? r3(firstTower.z1 - firstTower.z0) : 3.8, podiumTop: s.podiumTop, podiumF2F: s.levels[0] ? r3(s.levels[0].z1 - s.levels[0].z0) : 4.5,
    storeys, hull: hull(storeys.flatMap((x) => x.loops[0] ?? [])), volume: null, top: r3(top), health: { block: 0, warn: 0 },
  }
}

// ------------------------------------------------------------------ display and export geometry
export interface Mesh { positions: number[]; indices: number[] }

/** A closed prism of a star-shaped ring (fan triangulation from its centroid: the plates and cells are star-shaped). */
export function prismOf(ring: P2[], z0: number, z1: number, out: Mesh = { positions: [], indices: [] }): Mesh {
  const r = ccw(dedupe(ring)), n = r.length
  if (n < 3 || z1 <= z0) return out
  const o = out.positions.length / 3
  let cx = 0, cy = 0
  for (const [x, y] of r) { cx += x; cy += y }
  cx /= n; cy /= n
  for (const [x, y] of r) out.positions.push(x, y, z0)
  for (const [x, y] of r) out.positions.push(x, y, z1)
  out.positions.push(cx, cy, z0, cx, cy, z1)
  const cb = o + 2 * n, ct = cb + 1
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    out.indices.push(o + i, o + j, o + n + j, o + i, o + n + j, o + n + i)
    out.indices.push(cb, o + j, o + i, ct, o + n + i, o + n + j)
  }
  return out
}
/** A blade (two quads joined: base at z0, top at z1). */
function hexa(base: P2[], top: P2[], z0: number, z1: number, out: Mesh) {
  const o = out.positions.length / 3
  const b = signed(base) >= 0 ? base : [...base].reverse(), t = signed(base) >= 0 ? top : [...top].reverse()
  for (const [x, y] of b) out.positions.push(x, y, z0)
  for (const [x, y] of t) out.positions.push(x, y, z1)
  out.indices.push(o, o + 2, o + 1, o, o + 3, o + 2, o + 4, o + 5, o + 6, o + 4, o + 6, o + 7)
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; out.indices.push(o + i, o + j, o + 4 + j, o + i, o + 4 + j, o + 4 + i) }
}

/** The storey's display ring: the plate with its planted cells cut CELL_DEPTH into the facade. */
export function notchedRing(s: CommonsSpec, L: CommonsLevel): P2[] {
  const ring = plateRing(s.side, s.corner).map((p) => [p[0], p[1]] as P2)
  for (const [a, w] of activeCells(s, L)) for (let i = a; i <= a + w; i++) {
    const k = ((i % PANELS) + PANELS) % PANELS, p = ring[k], d = Math.hypot(p[0], p[1]) || 1, f = Math.max(0, 1 - CELL_DEPTH / d)
    ring[k] = [p[0] * f, p[1] * f]
  }
  return place(s, ring, L.z0)
}

export interface PodiumData {
  eastWing: { z0: number; z1: number; ring: P2[] }[]
  canopies: { name: string; z: number; ring: P2[] }[]
}

/** The tower mass (storeys with their cells cut in; floors smaller than the plate stand inside a 0.5 m slab edge). */
export function towerMesh(s: CommonsSpec): Mesh {
  const out: Mesh = { positions: [], indices: [] }
  for (const L of s.levels) {
    if (floorBuilt(s, L)) { prismOf(floorAt(s, L), L.z0, L.z1, out); prismOf(outerAt(s, L), L.z0, Math.min(L.z1, L.z0 + 0.5), out) }
    else prismOf(notchedRing(s, L), L.z0, L.z1, out)
  }
  return out
}
export function crownMesh(s: CommonsSpec): Mesh {
  const out: Mesh = { positions: [], indices: [] }
  for (const b of crownBlades(s)) hexa(b.base, b.top, b.z0, b.z1, out)
  return out
}
/** Podium parts in the tower frame (the data are relative to the entry's tower centre). */
export function podiumMesh(s: CommonsSpec, d: PodiumData | null): Mesh {
  const out: Mesh = { positions: [], indices: [] }
  if (!s.podium || !d) return out
  for (const e of d.eastWing) prismFan(e.ring, e.z0, e.z1, out)
  for (const c of d.canopies) prismFan(c.ring, c.z - 0.35, c.z, out)
  return out
}
/** Planted cells as thin slabs (soil and planting) on their storey's floor. */
export function cellsMesh(s: CommonsSpec): Mesh {
  const out: Mesh = { positions: [], indices: [] }
  for (const L of s.levels) for (const c of activeCells(s, L)) prismFan(cellRing(s, L, c), L.z0, L.z0 + 0.9, out)
  return out
}
/** Any simple ring (ear clipping), for the podium parts and cells that are not star-shaped. */
function prismFan(ring: P2[], z0: number, z1: number, out: Mesh) {
  const r = ccw(dedupe(ring)), n = r.length
  if (n < 3) return
  const o = out.positions.length / 3
  for (const [x, y] of r) out.positions.push(x, y, z0)
  for (const [x, y] of r) out.positions.push(x, y, z1)
  const tri = earClip(r)
  for (let i = 0; i < tri.length; i += 3) { out.indices.push(o + tri[i], o + tri[i + 2], o + tri[i + 1]); out.indices.push(o + n + tri[i], o + n + tri[i + 1], o + n + tri[i + 2]) }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.indices.push(o + i, o + j, o + n + j, o + i, o + n + j, o + n + i) }
}
function earClip(r: P2[]): number[] {
  const idx = r.map((_, i) => i), out: number[] = []
  const cross = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  const inside = (p: P2, a: P2, b: P2, c: P2) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0
  let guard = 0
  while (idx.length > 3 && guard++ < r.length * r.length) {
    let cut = false
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length]
      if (cross(r[ia], r[ib], r[ic]) <= 1e-9) continue
      if (idx.some((j) => j !== ia && j !== ib && j !== ic && inside(r[j], r[ia], r[ib], r[ic]))) continue
      out.push(ia, ib, ic); idx.splice(i, 1); cut = true; break
    }
    if (!cut) break
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2])
  return out
}
export function mergeMeshes(list: Mesh[]): Mesh {
  const out: Mesh = { positions: [], indices: [] }
  for (const m of list) { const o = out.positions.length / 3; for (const v of m.positions) out.positions.push(v); for (const i of m.indices) out.indices.push(i + o) }
  return out
}

/** A tree of the entry placed in the tower frame (data: storey-local for trees on a storey, else relative to the centre). */
export interface CommonsTree { g: 'r1' | 'r2' | 'r3' | 'pod' | 'site'; lv?: number; x: number; y: number; dz?: number; z?: number; h: number; k: string }
export function treesShown(s: CommonsSpec, trees: CommonsTree[]): { x: number; y: number; z: number; h: number; k: string }[] {
  if (!s.trees) return []
  const on = (g: CommonsTree['g']) => (g === 'site' || g === 'pod' ? s.podium : Number(g[1]) <= s.runs)
  return trees.filter((t) => on(t.g)).map((t) => {
    if (t.lv == null) return { x: t.x, y: t.y, z: t.z ?? 0, h: t.h, k: t.k }
    const L = s.levels[t.lv], [p] = place(s, [[t.x, t.y]], L.z0, s.side / s.refSide)
    return { x: p[0], y: p[1], z: L.z0 + (t.dz ?? 0), h: t.h, k: t.k }
  })
}

// ------------------------------------------------------------------ the entry's data (src/data/vancouverCommons.json)
export interface CommonsData {
  source: string
  centre: P2
  side: number
  cornerRadius: number
  twist: number
  zRoof: number
  profile: { kw: number; tw: number; kt: number }
  crown: { topMin: number; topMax: number; blades: number }
  podiumTop: number
  levels: CommonsLevel[]
  trees: CommonsTree[]
  podium: PodiumData
  programme: Record<string, unknown>
}
export type CommonsParams = Pick<CommonsSpec, 'side' | 'corner' | 'twist' | 'waist' | 'runs' | 'trees' | 'podium' | 'crown'>

/** Step 1, One plate: the entry's square plate on its storey schedule, nothing shaped yet. */
export const plateParams = (d: CommonsData): CommonsParams => ({ side: d.side, corner: 0, twist: 0, waist: 1, runs: 0, trees: false, podium: false, crown: false })
/** The entry as built (R254): every step at the design's values. */
export const entryParams = (d: CommonsData): CommonsParams => ({ side: d.side, corner: d.cornerRadius, twist: d.twist, waist: d.profile.kw, runs: 3, trees: true, podium: true, crown: true })

export function commonsSpec(d: CommonsData, p: CommonsParams): CommonsSpec {
  const { kw, tw, kt } = d.profile
  return {
    ...p, waistAt: tw, topShare: (1 - kt) / (1 - kw), zRoof: d.zRoof, crownTop: d.crown.topMax, crownMin: d.crown.topMin,
    podiumTop: d.podiumTop, refSide: d.side, levels: d.levels,
  }
}
