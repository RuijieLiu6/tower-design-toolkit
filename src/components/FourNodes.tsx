// Board 4's thirteen workflow nodes (10 Dec 2026 demo): the four the app held only inside other tools, each a thin
// panel over readings other engines already make (no number of its own). Opened by their nodes (lib/workflow/
// phaseTools.ts NODE_CONTROLS); every edit applies at once and Ctrl+Z takes it back.
//   Height       — the tower's height and storeys (Massing, or Vancouver Commons' crown top) against the height lines.
//   Material     — Vancouver Commons' glass, green ribbon bands and podium finish, drawn on the model.
//   Room Facade  — one room bay at a chosen level and facing: storey height, glass share, bird-collision zone.
//   Skyline view — the tower from a named viewpoint, in true angles, with the ridge line where it was read.
import { useMemo, useState, type ReactNode } from 'react'
import { useStore, useTowers } from '../store'
import { towerFloors } from '../engine/massing'
import type { Tower } from '../engine/types'
import { ribbonArea } from '../engine/commons'
import { SYSTEMS, zoneTop, type Quadrant } from '../engine/facade'
import { ALL_VIEWPOINTS, viewpointOutline, viewpointReading, viewSite } from '../engine/silhouetteViewpoint'
import { skyContext } from '../engine/silhouette'
import { useResults } from '../hooks/useResults'
import { useFacade } from '../hooks/useFacade'
import { useFacadeStore } from '../lib/facadeStore'
import { commitCommonsPreview, previewCommons, setCommons } from '../lib/commons'
import { DEFAULT_MATERIALS, GLASS, GREEN, PODIUM, type MaterialPick } from '../lib/commonsMaterials'
import { trueNorthDeg } from '../lib/northView'
import { breakStep } from '../lib/project/history'
import { NumberField } from './ui'
import Help from './Help'
import { flyToFitAz } from './VistaLook'
import { useBoardStore } from '../lib/boardStore'

function useTower(): Tower | null {
  const towers = useTowers()
  const selected = useStore((s) => s.selectedTower)
  return towers.find((x) => x.id === selected) ?? towers[0] ?? null
}
const Head = ({ title, help }: { title: string; help: ReactNode }) => (
  <h4 className="flex items-center gap-1.5 text-control font-semibold text-ink">{title}<Help label={`About ${title}`}>{help}</Help></h4>
)
const Fig = ({ label, value, testid, tone }: { label: string; value: string; testid: string; tone?: string }) => (
  <div className="min-w-0 rounded-md border border-line px-2 py-1"><div className="truncate text-meta text-muted">{label}</div><div className="truncate text-control font-semibold tabular-nums" style={tone ? { color: tone } : undefined} data-testid={testid}>{value}</div></div>
)
const STATE_TONE: Record<string, string> = { pass: '#1a7f4b', warn: '#a15c00', fail: '#b42318', unknown: '#59636e' }
const NoTower = () => <p className="text-meta text-muted">Place a tower first (Form › Massing).</p>

// ---------------------------------------------------------------- Height
export function HeightPanel() {
  const t = useTower()
  const up = useStore((s) => s.updateTower)
  const project = useStore((s) => s.project)
  const r = useResults()
  if (!t) return <NoTower />
  const floors = towerFloors(t)
  const band = r.rules.find((x) => x.id === `height-${t.id}`)
  const cone = r.cones.find((c) => c.tower.id === t.id)
  const c = t.commons
  const spread = c ? c.crownTop - c.crownMin : 0
  return (
    <section data-testid="tower-height-panel" className="grid gap-2 px-3 py-2">
      <Head title="Height" help="How tall the tower is, in storeys and to the top, beside the height lines the Site limits and the VTC hard rules already read. For Vancouver Commons the storeys are the entry's; the crown's blades set the top." />
      {c ? (
        <label className="block text-meta">
          <span className="flex justify-between text-muted"><span>Crown top (blades)</span><output className="tabular-nums text-ink" data-testid="tower-height-crown-value">+{c.crownTop.toFixed(1)} m</output></span>
          <input type="range" min={Math.ceil(c.zRoof + spread + 1)} max={312} step={0.1} value={c.crownTop} disabled={!c.crown} aria-label="Crown top" data-testid="tower-height-crown" className="w-full"
            onPointerDown={() => breakStep()} onPointerUp={() => { commitCommonsPreview(); breakStep() }} onBlur={() => commitCommonsPreview()}
            onChange={(e) => { const v = Number(e.target.value); previewCommons(t.id, { crownTop: v, crownMin: v - spread }) }} />
          {!c.crown && <span className="text-muted">Switch the crown on (Ground + roof) to set its top.</span>}
          <span className="block text-muted">Roof of the last storey +{c.zRoof.toFixed(2)} m</span>
        </label>
      ) : t.imported ? <p className="text-meta text-muted">An imported tower keeps its file's height; Massing › Import sets it.</p>
        : <NumberField label="Height (architectural top)" value={t.height} onChange={(v) => up(t.id, { height: v })} min={60} max={420} step={1} unit="m" />}
      <div className="grid grid-cols-2 gap-1" data-testid="tower-height-figures">
        <Fig label="Height" value={`${t.height.toFixed(1)} m`} testid="tower-height-value" />
        <Fig label="Storeys" value={String(floors.length)} testid="tower-height-storeys" />
        {band && <Fig label="Brief 244–305 m" value={band.state === 'pass' ? 'Inside' : band.state === 'warn' ? 'One unit only' : 'Outside'} tone={STATE_TONE[band.state]} testid="tower-height-band" />}
        {cone && <Fig label="View cones" value={cone.overall} tone={STATE_TONE[cone.overall === 'clear' ? 'pass' : cone.overall === 'outside' ? 'unknown' : 'fail']} testid="tower-height-cones" />}
      </div>
      {project === 'vtc' && !band && <p className="text-meta text-muted">Switch on VTC hard rules to read the brief's height band here.</p>}
    </section>
  )
}

// ---------------------------------------------------------------- Material
function Swatches({ list, value, onPick, group, label }: { list: MaterialPick[]; value: string; onPick: (id: string) => void; group: string; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-1 text-meta">
      <span className="col-span-3 text-muted">{label}</span>
      {list.map((m) => (
        <button key={m.id} type="button" role="radio" aria-checked={value === m.id} data-testid={`material-${group}-${m.id}`} onClick={() => onPick(m.id)} title={m.word}
          className={`flex min-w-0 items-center gap-1 rounded-md border px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-accent ${value === m.id ? 'border-accent bg-accent/[0.08]' : 'border-line bg-panel hover:border-accent'}`}>
          <span className="h-4 w-4 shrink-0 rounded-sm border border-black/10" style={{ background: m.color }} aria-hidden /><span className="truncate">{m.word}</span>
        </button>
      ))}
    </div>
  )
}
export function MaterialPanel() {
  const t = useTower()
  const facade = useFacade()
  if (!t) return <NoTower />
  const c = t.commons
  if (!c) return (
    <section data-testid="material-panel" className="px-3 py-2"><Head title="Material" help="Surface colours drawn on the model." />
      <p className="mt-1 text-meta text-muted">Material colours are drawn on Vancouver Commons (Form › Massing › Typology). For other towers, View › Façade shows glass and spandrels.</p></section>
  )
  const m = c.materials
  const set = (patch: Partial<typeof DEFAULT_MATERIALS> | null) => { breakStep(); setCommons(t.id, { materials: patch === null ? null : { ...DEFAULT_MATERIALS, ...(m ?? {}), ...patch } }); breakStep() }
  const rib = ribbonArea(c)
  return (
    <section data-testid="material-panel" className="grid gap-1.5 px-3 py-2">
      <Head title="Material" help="The glass, the green ribbon bands and the podium finish of Vancouver Commons, drawn on the model in the Geometry view. Illustrative colours: no thermal, carbon or cost value is read from a pick." />
      <div className="flex min-w-0 items-center justify-between gap-2 pr-1 text-meta">
        <span className="text-ink">Show materials</span>
        <button type="button" role="switch" aria-checked={!!m} aria-label="Show materials" data-testid="material-on" onClick={() => set(m ? null : {})}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent ${m ? 'bg-accent' : 'bg-slate-300'}`}>
          <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${m ? 'translate-x-4' : 'translate-x-0.5'}`} />
        </button>
      </div>
      {m && <>
        <Swatches list={GLASS} value={m.glass} onPick={(id) => set({ glass: id })} group="glass" label="Glass" />
        <Swatches list={GREEN} value={m.green} onPick={(id) => set({ green: id })} group="green" label="Ribbons" />
        <Swatches list={PODIUM} value={m.podium} onPick={(id) => set({ podium: id })} group="podium" label="Podium" />
      </>}
      <div className="grid grid-cols-2 gap-1">
        <Fig label="Glass (facade check)" value={`${Math.round(facade.glass).toLocaleString('en-CA')} m²`} testid="material-glass-area" />
        <Fig label="Planted ribbons" value={`${Math.round(rib.area).toLocaleString('en-CA')} m²`} testid="material-green-area" />
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- Room Facade
const QUADS: Quadrant[] = ['N', 'E', 'S', 'W']
export function RoomFacadePanel() {
  const t = useTower()
  const project = useStore((s) => s.project)
  const facade = useFacade()
  const { wwr, system, vegetation, set } = useFacadeStore()
  const floors = useMemo(() => (t ? towerFloors(t).filter((f) => !f.podium) : []), [t])
  const [level, setLevel] = useState<number | null>(null)
  const [q, setQ] = useState<Quadrant>('S')
  if (!t || !floors.length) return <NoTower />
  const f = floors.find((x) => x.level === level) ?? floors[Math.floor(floors.length / 2)]
  const mid = (f.z0 + f.z1) / 2
  // The facade engine's faces of this tower, facing this way, that span this storey; the longest is the bay.
  const faces = facade.faces.filter((x) => x.tower === t.id && x.quadrant === q && x.z0 <= mid && x.z1 >= mid)
  const face = faces.reduce<(typeof faces)[number] | null>((a, x) => (!a || x.length > a.length ? x : a), null)
  const h = f.z1 - f.z0
  const ratio = face?.wwr ?? wwr[q] ?? SYSTEMS[system].wwr
  const w = face ? Math.min(face.length, 9) : 0
  const inZone = f.z0 < zoneTop(vegetation)
  const look = () => {
    if (!face) return
    const north = trueNorthDeg(project)
    flyToFitAz([[t.x - 28, t.y - 28, f.z0 - 6], [t.x + 28, t.y + 28, f.z1 + 6]], 8, face.azimuth + north, 70)
  }
  // The bay to scale: slab and spandrel below, glass above them (curtain wall: an opaque spandrel at each slab).
  const W = 150, H = 150, k = Math.min((W - 20) / Math.max(w, 3), (H - 20) / h), bw = w * k, bh = h * k, x0 = (W - bw) / 2, y0 = (H - bh) / 2
  const glassH = bh * ratio
  return (
    <section data-testid="room-facade-panel" className="grid gap-1.5 px-3 py-2">
      <Head title="Room Facade" help="One room bay of the facade at the level and facing you pick, drawn to scale from the facade check's faces: its storey height, its share of glass (the facing's window-to-wall ratio) and whether it sits in the bird-collision zone. The ratio set here is the Facade: glazing & bird safety check's own input." />
      <label className="block text-meta">
        <span className="flex justify-between text-muted"><span>Level</span><output className="tabular-nums text-ink" data-testid="room-facade-level-value">L{f.level} · +{f.z0.toFixed(1)} m</output></span>
        <input type="range" min={floors[0].level} max={floors[floors.length - 1].level} step={1} value={f.level} aria-label="Level" data-testid="room-facade-level" className="w-full" onChange={(e) => setLevel(Number(e.target.value))} />
      </label>
      <div role="radiogroup" aria-label="Facing" className="flex items-center gap-1 text-meta">
        <span className="mr-auto text-muted">Facing</span>
        {QUADS.map((d) => <button key={d} type="button" role="radio" aria-checked={q === d} data-testid={`room-facade-facing-${d}`} onClick={() => setQ(d)}
          className={`h-7 w-8 rounded-md border outline-none focus-visible:ring-2 focus-visible:ring-accent ${q === d ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-ink hover:border-accent'}`}>{d}</button>)}
      </div>
      {face ? <>
        <figure className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="rounded-md bg-[#f7f8fa]" role="img" data-testid="room-facade-bay" aria-label={`Room bay at level ${f.level}, facing ${q}: ${w.toFixed(1)} by ${h.toFixed(2)} m, ${Math.round(ratio * 100)}% glass`}>
            <rect x={x0} y={y0} width={bw} height={bh} fill="#c9ced6" stroke="#3a4250" strokeWidth={1} />
            <rect x={x0 + 2} y={y0 + 2} width={bw - 4} height={Math.max(0, glassH - 2)} fill="#9cc3de" stroke="#3a4250" strokeWidth={0.6} />
            <line x1={x0 + bw / 2} x2={x0 + bw / 2} y1={y0 + 2} y2={y0 + glassH} stroke="#3a4250" strokeWidth={0.6} />
            <line x1={x0 - 4} x2={x0 + bw + 4} y1={y0 + bh} y2={y0 + bh} stroke="#3a4250" strokeWidth={2} />
          </svg>
          <div className="grid gap-1">
            <Fig label="Storey height" value={`${h.toFixed(2)} m`} testid="room-facade-f2f" />
            <Fig label="Glass share" value={`${Math.round(ratio * 100)}%`} testid="room-facade-wwr" />
            <Fig label="Bird zone" value={inZone ? `In it (below +${zoneTop(vegetation)} m)` : 'Above it'} tone={inZone ? STATE_TONE.warn : undefined} testid="room-facade-bird" />
          </div>
        </figure>
        <label className="block text-meta">
          <span className="flex justify-between text-muted"><span>Glass share, {q} faces</span><output className="tabular-nums text-ink">{Math.round(ratio * 100)}%</output></span>
          <input type="range" min={0.2} max={0.9} step={0.05} value={ratio} aria-label={`Window-to-wall ratio, ${q} faces`} data-testid="room-facade-wwr-set" className="w-full"
            onChange={(e) => set({ wwr: { ...wwr, [q]: Number(e.target.value) } })} />
        </label>
        <button type="button" onClick={look} data-testid="room-facade-look" className="rounded-md border border-line bg-panel px-2 py-1 text-control outline-none hover:border-accent focus-visible:ring-2 focus-visible:ring-accent">Look at this bay</button>
        <p className="text-meta text-muted">Bay {w.toFixed(1)} m wide (one facade panel, at most 9 m), facing {Math.round(face.azimuth)}° true.</p>
      </> : <p className="text-meta text-muted" data-testid="room-facade-none">No facade faces {q} at this level.</p>}
    </section>
  )
}

// ---------------------------------------------------------------- Skyline view
export function SkylineViewPanel() {
  const t = useTower()
  const towers = useTowers()
  const project = useStore((s) => s.project)
  const ground = useStore((s) => s.groundElevation)
  const [vpId, setVp] = useState('qe')
  const site = useMemo(() => viewSite(project, ground), [project, ground])
  const options = useMemo(() => ALL_VIEWPOINTS, [])
  const vp = options.find((v) => v.id === vpId) ?? options[0]
  const o = useMemo(() => (t ? viewpointOutline(t, vp.id, { site, contrast: 'clear', context: skyContext(towers, t) }) : null), [t, towers, vp, site])
  const r = useMemo(() => (t ? viewpointReading(t, vp.id, { site, contrast: 'clear', context: skyContext(towers, t) }) : null), [t, towers, vp, site])
  if (!t) return <NoTower />
  const look = () => {
    if (!o) return
    // The viewer stands at the reading's bearing, turned from true to the model frame; the camera keeps the viewer's low angle (5° at least).
    const az = (o.bearing + 180 + trueNorthDeg(project)) % 360
    // From the Presentation page the model is behind the sheets: go back to the model first, then fly.
    const fly = () => flyToFitAz([[t.x - 40, t.y - 40, 0], [t.x + 40, t.y + 40, t.height]], Math.max(5, o.top.deg), az, 200)
    if (useBoardStore.getState().open) { useBoardStore.getState().setOpen(false); setTimeout(fly, 400) } else fly()
  }
  let svg: ReactNode = null
  if (o && o.outline.length) {
    const pts = o.outline.flatMap((p) => p.angles)
    const az0 = Math.min(...pts.map((p) => p[0])), az1 = Math.max(...pts.map((p) => p[0]))
    const el0 = Math.min(0, ...pts.map((p) => p[1])), el1 = Math.max(...pts.map((p) => p[1]), o.terrain?.deg ?? -Infinity)
    const W = 260, H = 190, pad = 14
    const span = Math.max(az1 - az0, (el1 - el0) * 1.2)
    const k = Math.min((W - 2 * pad) / span, (H - 2 * pad) / Math.max(1e-6, el1 - el0))
    const mid = (az0 + az1) / 2
    const X = (a: number) => W / 2 + (a - mid) * k, Y = (e: number) => H - pad - (e - el0) * k
    const poly = (ps: [number, number][]) => ps.map(([a, e]) => `${X(a).toFixed(1)},${Y(e).toFixed(1)}`).join(' ')
    svg = (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-md bg-gradient-to-b from-[#dfeaf3] to-[#f7f8fa]" role="img" data-testid="skyline-view-drawing"
        aria-label={`${t.name} from ${o.viewpoint.name}, ${(o.distance / 1000).toFixed(1)} km away, drawn in true angles`}>
        <line x1={0} x2={W} y1={Y(0)} y2={Y(0)} stroke="#7a8794" strokeWidth={0.6} />
        {o.terrain && <polygon points={`0,${Y(o.terrain.deg)} ${W},${Y(o.terrain.deg)} ${W},${Y(el0)} 0,${Y(el0)}`} fill="#a9b7a4" opacity={0.55}><title>{`North Shore ridge line, ${o.terrain.deg.toFixed(2)}° (R7d §2)`}</title></polygon>}
        {o.parts.map((p, i) => <polygon key={i} points={poly(p.angles)} fill="#5d6b7c" />)}
        {o.outline.map((p, i) => <polygon key={`o${i}`} points={poly(p.angles)} fill="none" stroke="#28313d" strokeWidth={0.8} />)}
        {o.openings.flatMap((op, i) => op.cells.map((c, j) => <polygon key={`s${i}-${j}`} points={poly(c.angles)} fill="#dfeaf3" />))}
      </svg>
    )
  }
  return (
    <section data-testid="skyline-view-panel" className="grid gap-1.5 px-3 py-2">
      <Head title="Skyline view" help="The tower seen from a place the city looks from (the City's view-cone origins and named places), drawn in true angles over the horizon, with the North Shore ridge where it was read (Queen Elizabeth Park). The same viewpoint method as the Skyline silhouette; other towers and haze are not drawn. Look from here turns the 3D view to face the tower from that direction." />
      <label className="flex items-center gap-2 text-meta"><span className="text-muted">From</span>
        <select value={vp.id} onChange={(e) => setVp(e.target.value)} data-testid="skyline-view-from" aria-label="Viewpoint" className="min-w-0 flex-1 rounded border border-line bg-panel px-1.5 py-1 text-control">
          {options.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      </label>
      {svg ?? <p className="text-meta text-muted">No tower storeys to draw from this viewpoint.</p>}
      {o && r && (
        <div className="grid grid-cols-3 gap-1">
          <Fig label="Distance" value={`${(o.distance / 1000).toFixed(1)} km`} testid="skyline-view-distance" />
          <Fig label="Crown" value={`${o.top.deg.toFixed(2)}°`} testid="skyline-view-crown" />
          <Fig label="Widest" value={r.widest ? `${r.widest.m.toFixed(0)} m` : '—'} testid="skyline-view-widest" />
        </div>
      )}
      <button type="button" onClick={look} disabled={!o} data-testid="skyline-view-look" className="rounded-md border border-line bg-panel px-2 py-1 text-control outline-none hover:border-accent focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40">Look from here</button>
    </section>
  )
}
