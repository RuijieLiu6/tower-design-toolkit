// Vancouver Commons in the app (engine/commons.ts): the entry's data loaded on demand, the four shaping steps applied to
// a tower record, and the display mesh kept in the import store (as for drawn masses, lib/drawn.ts) so the viewport,
// the exports and the view checks read the shaped tower like an imported model. The mesh is rebuilt from the record and
// never saved with the autosave; a reopened project gets it back from `commons`.
import { tagByBands, towerPatch } from '../engine/imported'
import {
  cellsMesh, commonsImported, commonsPlanters, commonsSpec, crownMesh, mergeMeshes, plateParams, podiumMesh, towerMesh,
  type CommonsData, type CommonsParams, type CommonsSpec, type Mesh,
} from '../engine/commons'
import type { Tower, UseId } from '../engine/types'
import { DEFAULT_SKY_ROOM, useStore } from '../store'
import { breakStep } from './project/history'
import { useImportStore, type MeshEntry } from './import/store'
import { VTC_SITE } from './siteGeometry'
import { create } from 'zustand'

let dataP: Promise<CommonsData> | null = null
let dataNow: CommonsData | null = null
/** The entry's trimmed design data (src/data/vancouverCommons.json), its own chunk: the first screen does not carry it. */
export function loadCommonsData(): Promise<CommonsData> {
  return (dataP ??= import('../data/vancouverCommons.json').then((m) => { dataNow = m.default as unknown as CommonsData; return dataNow }))
}
export const commonsDataNow = () => dataNow

export const isCommons = (t: Tower | undefined): t is Tower & { commons: CommonsSpec } => !!t?.commons
export const commonsMeshId = (id: string) => `commons:${id}`

/** Every field of the tower that follows from its shaping: the storeys the checks read, height, plate, planters. */
export function commonsFields(t: Tower, spec: CommonsSpec): Partial<Tower> {
  const m = commonsImported(spec, commonsMeshId(t.id))
  const imported = { ...m, storeys: tagByBands(m.storeys, t.bands, t.podiumUse) }
  const planters = commonsPlanters(spec)
  return { ...towerPatch(imported), imported, commons: spec, podiumUse: t.podiumUse, planters: planters.length ? planters : undefined }
}

const current = () => { const s = useStore.getState(); return s.towers[s.project].find((x) => x.id === s.selectedTower) ?? s.towers[s.project][0] }

/** Step 1, One plate: the selected tower (a new one on an empty site) becomes the entry's square plate on its storeys. */
export async function applyCommonsPlate(): Promise<string | null> {
  const d = await loadCommonsData()
  const s = useStore.getState()
  breakStep()
  if (!s.towers[s.project].length) s.addTower()
  const t = current()
  if (!t) return null
  const spec = commonsSpec(d, plateParams(d))
  // The entry's place on the block: its plate centre in the project frame, square to the grid (R254 design frame).
  const base: Tower = { ...t, name: 'Vancouver Commons', x: d.centre[0], y: d.centre[1], rotation: 0, blocks: undefined, boxFromBlocks: undefined, form: undefined, drawn: undefined }
  useStore.getState().updateTower(t.id, { ...base, ...commonsFields(base, spec) })
  useStore.getState().set({ placing: false, announce: 'Vancouver Commons, step 1: one square plate, 47.46 m, on the entry\'s 73 storeys (roof +277.81 m).' })
  breakStep()
  return t.id
}

/** Steps 2–4: change the shaping parameters (no undo step of its own: a slider drag is grouped by the caller). */
export function setCommons(id: string, patch: Partial<CommonsParams>) {
  const s = useStore.getState(), t = s.towers[s.project].find((x) => x.id === id)
  if (!t?.commons) return
  s.updateTower(id, commonsFields(t, { ...t.commons, ...patch }))
}

/** The entry's programme (R254.specs.json): bands, floor uses, sky lobbies and sky room, plant and outrigger floors, public stops, basement, core. */
export async function applyCommonsProgramme(id: string) {
  const d = await loadCommonsData()
  const s = useStore.getState(), t = s.towers[s.project].find((x) => x.id === id)
  if (!t?.commons) return
  const P = d.programme as {
    bands: { use: UseId; share: number; f2f?: number }[]; floorUses: Record<string, UseId>; podiumUse: UseId; skyLobbies: number[]; skyRoom: Record<string, unknown> & { level: number }
    plantLevels: number[]; outriggerFloors: number[]; publicStops: Tower['publicStops']; deckUses: Tower['deckUses']; basement: { levels: number; f2f: number; use: string; extent: string }
    core: { side: number; centre: [number, number]; steps: { fromLevel: number; side: number; centre: [number, number] }[] }; stairPlacement: Tower['stairPlacement']; facadeZones: Tower['facadeZones']
  }
  const floorUses = Object.fromEntries(Object.entries(P.floorUses).map(([k, v]) => [Number(k), v])) as Tower['floorUses']
  const typical = [...t.imported!.storeys].filter((x) => x.hasFloor && !x.podium).map((x) => x.area).sort((a, b) => a - b)
  const plate = typical[Math.floor(typical.length / 2)] || 2000
  const next: Tower = {
    ...t, bands: P.bands.map((b) => ({ ...b })), podiumUse: P.podiumUse, floorUses, skyLobbies: [...P.skyLobbies],
    skyRoom: { ...DEFAULT_SKY_ROOM, ...P.skyRoom } as Tower['skyRoom'], plantLevels: [...P.plantLevels], plantEvery: 0, outriggerFloors: [...P.outriggerFloors],
    publicStops: P.publicStops, deckUses: P.deckUses, stairPlacement: P.stairPlacement, facadeZones: P.facadeZones,
    basement: { levels: P.basement.levels, f2f: P.basement.f2f, use: (P.basement.use === 'parking' ? 'parking' : 'mixed') as never, extent: 'site', ring: VTC_SITE.ring as [number, number][] },
    coreAuto: false, coreShare: Math.min(0.6, (P.core.side * P.core.side) / plate), coreCentre: P.core.centre, coreSteps: P.core.steps.map((x) => ({ ...x })),
  }
  breakStep()
  s.updateTower(id, { ...next, ...commonsFields(next, t.commons) })
  breakStep()
}

// ------------------------------------------------------------------ the mesh
const entryOf = (m: Mesh, notes: string[]): MeshEntry => ({
  positions: new Float32Array(m.positions), indices: new Uint32Array(m.indices), openSegments: new Float32Array(0), flippedTriangles: new Uint32Array(0), health: [],
  report: { objects: 1, triangles: m.indices.length / 3, sources: ['Vancouver Commons shaped in the toolkit (engine/commons.ts)'], skipped: [], notes, unitNote: 'metres', northNote: 'project frame' },
})
/** The shaped tower as one mesh: storeys (cells cut in), crown blades, podium parts. */
export function commonsMeshEntry(spec: CommonsSpec, d: CommonsData | null): MeshEntry {
  return entryOf(mergeMeshes([towerMesh(spec), crownMesh(spec), podiumMesh(spec, d?.podium ?? null)]), [])
}
/** The planted cells (export layer of their own). */
export const commonsCellsMesh = (spec: CommonsSpec) => cellsMesh(spec)

let watching = false
const built = new WeakMap<CommonsSpec, boolean>()
/** Keeps every shaped tower's mesh in step with its record (both projects). */
export function watchCommons() {
  if (watching) return
  watching = true
  const sync = () => {
    const s = useStore.getState()
    const meshes: Record<string, MeshEntry> = {}
    let need = false
    for (const list of Object.values(s.towers)) for (const t of list) {
      if (!t.commons) continue
      need = true
      const id = commonsMeshId(t.id)
      if (built.get(t.commons) === !!dataNow && useImportStore.getState().meshes[id]) continue
      built.set(t.commons, !!dataNow)
      meshes[id] = commonsMeshEntry(t.commons, dataNow)
    }
    if (Object.keys(meshes).length) useImportStore.setState((st) => ({ meshes: { ...st.meshes, ...meshes } }))
    if (need && !dataNow) void loadCommonsData().then(sync)
  }
  sync()
  useStore.subscribe((st, prev) => { if (st.towers !== prev.towers) sync() })
}

// ------------------------------------------------------------------ live preview while a slider moves
// A drag reshapes the mesh and its floor lines every frame, without writing the record: the checks (which read the
// record) run once, when the drag ends or pauses (COMMIT_MS), so the tower turns smoothly under the mouse.
export const useCommonsPreview = create<{ id: string | null; spec: CommonsSpec | null }>(() => ({ id: null, spec: null }))
const COMMIT_MS = 450
let commitTimer: ReturnType<typeof setTimeout> | null = null

export function previewCommons(id: string, patch: Partial<CommonsParams>) {
  const s = useStore.getState(), t = s.towers[s.project].find((x) => x.id === id)
  if (!t?.commons) return
  const pv = useCommonsPreview.getState()
  const spec: CommonsSpec = { ...(pv.id === id && pv.spec ? pv.spec : t.commons), ...patch }
  useCommonsPreview.setState({ id, spec })
  useImportStore.setState((st) => ({ meshes: { ...st.meshes, [commonsMeshId(id)]: commonsMeshEntry(spec, dataNow) } }))
  if (commitTimer) clearTimeout(commitTimer)
  commitTimer = setTimeout(commitCommonsPreview, COMMIT_MS)
}

/** Writes the previewed shape to the tower record (one Undo step with the drag). */
export function commitCommonsPreview() {
  if (commitTimer) { clearTimeout(commitTimer); commitTimer = null }
  const { id, spec } = useCommonsPreview.getState()
  if (!id || !spec) return
  const s = useStore.getState(), t = s.towers[s.project].find((x) => x.id === id)
  if (t?.commons) s.updateTower(id, commonsFields(t, spec))
  useCommonsPreview.setState({ id: null, spec: null })
}
