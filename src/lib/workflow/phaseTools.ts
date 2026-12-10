// The workspace's two levels (Ruijie, 8 Nov): the top row picks the design phase (Site, Form, Program, Schematic,
// Present); the left panel shows that phase's own part of the project workflow, its tool workflow, and the active
// tool's controls under it. The same project workflow as the landing page (lib/workflow/projectWorkflow.ts): the landing
// page shows the whole process, the workspace the selected phase's portion, Overview the whole while designing.
//
// A node belongs to one phase for display (its home), but any tool can be added to any phase's workflow when a process
// needs it: a node's place in the run decides where it shows, not a fixed list.
import { create } from 'zustand'
import { BUILT_NODES, MERGES, type Category } from '../../data/registry'
import { PHASES, phaseOfNode, type PhaseId } from '../phases'
import { useStep, type StepId } from '../step'
import { edgeKey, walk, type Board, type Edge } from '../workflowGraph'
import { designNode, DESIGN_NODES } from './designNodes'

export const PHASE_IDS: PhaseId[] = ['site', 'form', 'program', 'schematic', 'present']
export const PHASE_NAME: Record<PhaseId, string> = { site: 'Site', form: 'Form', program: 'Program', schematic: 'Schematic', present: 'Presentation' }
export const STEP_PHASE: Record<StepId, PhaseId> = { site: 'site', volume: 'form', program: 'program', plates: 'schematic', frame: 'present' }
export const PHASE_STEP: Record<PhaseId, StepId> = { site: 'site', form: 'volume', program: 'program', schematic: 'plates', present: 'frame' }

const CAT_PHASE: Partial<Record<Category, PhaseId>> = { SITE: 'site', DATA: 'site', CLIM: 'form', ECOL: 'form', PROG: 'program', PUBL: 'program', MOBI: 'program', STRC: 'schematic', SYST: 'schematic', SPAC: 'schematic', ENER: 'schematic', CULT: 'present', PRES: 'present' }
const BUILT = new Map(BUILT_NODES.map((n) => [n.id, n]))

/** A node's home phase: a design node's, a built check's phase list, a custom tool's by its category. */
export function homePhase(id: string, communityCategory?: (id: string) => Category | undefined): PhaseId {
  const d = designNode(id)
  if (d) return d.phase
  const p = phaseOfNode(id)?.id
  if (p) return p
  const c = BUILT.get(id)?.category ?? communityCategory?.(id)
  return (c && CAT_PHASE[c]) || 'site'
}

/**
 * The phase's portion of the workflow: its nodes in working order, the connections between them, and the connections
 * that leave or enter the phase (shown as small destination links, "Return to Form / Massing").
 */
export function phasePortion(b: Board, phase: PhaseId, home: (id: string) => PhaseId) {
  const run = walk(b.edges)
  const order = [...run, ...b.nodes.filter((x) => !run.includes(x))]
  const nodes = order.filter((id) => home(id) === phase)
  const inside = new Set(nodes)
  const internal: Edge[] = [], crossing: { edge: Edge; inside: string; other: string; out: boolean }[] = []
  for (const e of b.edges) {
    const ai = inside.has(e.a), bi = inside.has(e.b)
    if (ai && bi) internal.push(e)
    else if (ai && e.b !== 'enter') crossing.push({ edge: e, inside: e.a, other: e.b, out: true })
    else if (bi && e.a !== 'start') crossing.push({ edge: e, inside: e.b, other: e.a, out: false })
  }
  return { nodes, internal, crossing, keys: new Set(internal.map(edgeKey)) }
}

/**
 * The design controls an analysis tool opens with (tools/registry.ts ids): its settings live there (the sun's date and
 * hour for the sun tools; the program for floor area; the ground plane for the public realm). Its results and evidence
 * are in the right panel. A design node opens all of its phase's design tools.
 */
export const NODE_CONTROLS: Record<string, string[]> = {
  'built.view-from': ['view-choose'], 'built.vista': ['view-choose'],
  'built.sun': ['sun'], 'built.solar-access': ['sun'], 'built.heights': ['height-suggestion'],
  'built.fsr': ['program'], 'built.economics': ['program'], 'built.interior': ['program'],
  'built.pr-streetwall': ['ground'], 'built.pr-frontage': ['ground'], 'built.pr-ground': ['ground'], 'built.sky-room': ['ground'],
  'built.core-lifts': ['core'], 'built.egress': ['core'], 'built.life-safety': ['core'], 'built.structure': ['anatomy'],
  // Node placement (21 Nov): Storey height by use acts in place (Use typical, the storey height per use).
  'built.f2f-use': ['f2f-use-set'],
  // Board 4's nodes (demo/vancouver-commons, components/fourNodes.tool.tsx).
  'built.tower-height': ['tower-height-set'], 'built.material': ['material-set'], 'built.room-facade': ['room-facade-set'], 'built.skyline-view': ['skyline-view-set'],
  // Sun & Wind Studio tools (components/sw/sw.tool.tsx): their settings and the towers' façade zones.
  'built.sw-shadow': ['sw-sun-set'], 'built.sw-sun-faces': ['sw-hour-set'], 'built.sw-pv': ['sw-pv-set', 'facade-zones'],
  'built.sw-wind-comfort': ['sw-wind-set'], 'built.sw-wind-height': ['sw-wind-set'], 'built.sw-rain-water': ['sw-rain-set'], 'built.sw-rain-faces': ['sw-rain-set'],
  'built.sw-glazing': ['facade-zones'], 'built.sw-daylight': ['sw-dl-set', 'facade-zones'],
  'built.sw-light-hour': ['sw-hour-set', 'facade-zones'], 'built.sw-natvent': ['sw-vent-set', 'facade-zones'], 'built.sw-airflow': ['sw-vent-set', 'facade-zones'],
  'built.sw-energy': ['facade-zones'], 'built.sw-form': ['sw-form-set'], 'built.sw-indoor-temp': ['sw-temp-set', 'facade-zones'],
}
// A merged tool opens its parts' controls too (data/registry.ts MERGES).
for (const [lead, m] of Object.entries(MERGES)) {
  const all = [...new Set([lead, ...m.parts.map((p) => p.id)].flatMap((id) => NODE_CONTROLS[id] ?? []))]
  if (all.length) NODE_CONTROLS[lead] = all
}
// Sun and shadow: the Studio's Sun settings hold the date, the viewport hour and the study hours (16 Nov, Sinnie), so
// the separate hour and sun-and-time controls would repeat them.
NODE_CONTROLS['built.sw-shadow'] = ['sw-sun-set']

/**
 * The open tool of each phase (a node id), remembered in this browser; the phase's design node when none is picked.
 * `placed`: tools added to a phase other than their home ("Add tool" in Form, a check from Site), so they show where
 * the user put them. Kept with the workflow in this browser and carried by phase packages.
 */
interface ActiveState {
  active: Partial<Record<PhaseId, string>>; placed: Record<string, PhaseId>; collapsed: boolean
  setActive: (p: PhaseId, id: string) => void; place: (id: string, p: PhaseId | null) => void; setCollapsed: (v: boolean) => void
}
const KEY = 'ts.phase.active', PLACED = 'ts.phase.placed'
const read = <T,>(k: string, fallback: T): T => { try { const v = JSON.parse(localStorage.getItem(k) ?? 'null'); return v && typeof v === 'object' ? v : fallback } catch { return fallback } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* this visit only */ } }
export const usePhaseTools = create<ActiveState>((set, get) => ({
  active: typeof window !== 'undefined' ? read(KEY, {}) : {},
  placed: typeof window !== 'undefined' ? read(PLACED, {}) : {},
  collapsed: false,
  setActive: (p, id) => { const active = { ...get().active, [p]: id }; set({ active }); write(KEY, active) },
  place: (id, p) => {
    const placed = { ...get().placed }
    // a custom tool's home comes from its category, which this store doesn't read: its placement is always kept
    if (p && (id.startsWith('community.') || p !== homePhase(id))) placed[id] = p; else delete placed[id]
    set({ placed }); write(PLACED, placed)
  },
  setCollapsed: (collapsed) => set({ collapsed }),
}))

export const designOf = (phase: PhaseId) => DESIGN_NODES.find((d) => d.phase === phase)!
/** True while the Massing tool itself is open (the Form step with its design node active, or none picked yet). */
export function massingToolOpen(): boolean {
  if (STEP_PHASE[useStep.getState().step] !== 'form') return false
  const a = usePhaseTools.getState().active.form
  return !a || a === designOf('form').id
}
export const phaseIndexOf = (p: PhaseId) => PHASES.findIndex((x) => x.id === p)

/** The view tool is open (View from here or its Vista tab): the view-angle tabs (City, Observer, Inspect, Plan) show
 *  only then (17 Nov, Sinnie: "it shouldnt show up during other tool or phases"). */
export function useViewToolOpen(): boolean {
  const step = useStep((s) => s.step)
  const a = usePhaseTools((s) => s.active[STEP_PHASE[step]])
  return a === 'built.view-from' || a === 'built.vista'
}
