// Vancouver Commons, the team's competition entry, built step by step in the Typology start (Board 2's four massing
// steps): One plate → Optimizing view (twist, waist, corners) → Wrapping green ribbons → Connecting ground and roof.
// Each step is an icon and a word; its controls open below it and apply at once (a slider drag is one Undo step).
// The tower they shape is read by every check like an imported model (engine/commons.ts, lib/commons.ts).
import { useState, type ReactNode } from 'react'
import { useStore, useTowers } from '../../store'
import { towerFloors } from '../../engine/massing'
import { fsrSummary } from '../../engine/vtcRules'
import { ribbonArea, treesShown, type CommonsParams } from '../../engine/commons'
import { applyCommonsPlate, applyCommonsProgramme, commitCommonsPreview, commonsDataNow, previewCommons, setCommons, useCommonsPreview } from '../../lib/commons'
import { breakStep } from '../../lib/project/history'
import Help from '../Help'
import { flyToFitAt } from '../VistaLook'

type Step = 'plate' | 'view' | 'ribbons' | 'ground'
// Silhouettes in the Tower form tiles' style (26 × 38).
const ICON: Record<Step, ReactNode> = {
  plate: <rect x="7" y="3" width="12" height="33" />,
  view: <><path d="M6,36 L20,36 L19,19 L21,3 L9,3 L7,19 Z" /><path d="M9,3 C14,14 7,24 13,36" style={{ fill: 'none' }} /></>,
  ribbons: <><path d="M6,36 L20,36 L19,19 L21,3 L9,3 L7,19 Z" /><path d="M7,30 L19,22 M7,20 L19,12 M8,10 L20,4" style={{ fill: 'none', stroke: '#5f9a4f', strokeWidth: 2.2 }} /></>,
  ground: <><path d="M8,34 L18,34 L17,19 L19,8 L10,8 L9,19 Z" /><path d="M9,8 L9,2 M12,8 L12,2 M15,8 L15,2 M18,8 L18,2" style={{ fill: 'none', strokeWidth: 1.2 }} /><rect x="17" y="27" width="8" height="8" /><rect x="1" y="34" width="24" height="2" /></>,
}
const STEPS: { id: Step; word: string; board: string; hint: string }[] = [
  { id: 'plate', word: 'One plate', board: 'One plate', hint: "The entry's square plate, 47.46 m, extruded over its 73 storeys to the roof at +277.81 m." },
  { id: 'view', word: 'Twist + waist', board: 'Optimizing view', hint: 'The plate turns with height from grade, narrows to a waist and widens again; rounded corners.' },
  { id: 'ribbons', word: 'Green ribbons', board: 'Wrapping green ribbons', hint: 'Planted cells cut into the facade, rising in up to three spiral runs, with their trees.' },
  { id: 'ground', word: 'Ground + roof', board: 'Connecting ground and roof', hint: 'The podium parts (Forest Hall, east wing, canopies) and the blade crown to +304.7 m.' },
]

export default function CommonsSteps() {
  const towers = useTowers()
  const selected = useStore((s) => s.selectedTower)
  const t = towers.find((x) => x.id === selected) ?? towers[0] ?? null
  const pv = useCommonsPreview((s) => (t && s.id === t.id ? s.spec : null))
  const c = pv ?? t?.commons ?? null
  const [open, setOpen] = useState<Step | null>(c ? 'plate' : null)
  const [busy, setBusy] = useState(false)
  const pick = async (k: Step) => {
    if (k === 'plate' && !c) {
      setBusy(true); await applyCommonsPlate(); setBusy(false)
      // Frame the whole tower, crown height included, so every step after this one is seen whole.
      const n = useStore.getState().towers[useStore.getState().project].find((x) => x.commons)
      if (n) flyToFitAt([[n.x - 60, n.y - 40, 0], [n.x + 80, n.y + 40, 0], [n.x, n.y, 305]], 22, -45, 200)
    }
    setOpen((o) => (o === k && c ? null : k))
  }
  const set = (patch: Partial<CommonsParams>) => { if (t && c) setCommons(t.id, patch) }
  const tap = (patch: Partial<CommonsParams>) => { commitCommonsPreview(); breakStep(); set(patch); breakStep() }
  const slider = (key: 'side' | 'twist' | 'waist' | 'corner', label: string, min: number, max: number, step: number, fmt: (v: number) => string) => (
    <label key={key} className="mt-1.5 block text-meta">
      <span className="flex justify-between text-muted"><span>{label}</span><output className="tabular-nums text-ink" data-testid={`commons-${key}-value`}>{fmt(c![key])}</output></span>
      <input type="range" min={min} max={max} step={step} value={c![key]} aria-label={label} data-testid={`commons-${key}`} className="w-full"
        onPointerDown={() => breakStep()} onPointerUp={() => { commitCommonsPreview(); breakStep() }} onBlur={() => commitCommonsPreview()}
        onChange={(e) => { if (t) previewCommons(t.id, { [key]: Number(e.target.value) } as Partial<CommonsParams>) }} />
    </label>
  )
  const sw = (key: 'trees' | 'podium' | 'crown', label: string, note: string) => (
    <div className="mt-1.5 flex items-center justify-between gap-2 text-meta">
      <span className="min-w-0"><span className="block text-ink">{label}</span><span className="block text-muted">{note}</span></span>
      <button type="button" role="switch" aria-checked={!!c![key]} aria-label={label} data-testid={`commons-${key}`} onClick={() => tap({ [key]: !c![key] } as Partial<CommonsParams>)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent ${c![key] ? 'bg-accent' : 'bg-slate-300'}`}>
        <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${c![key] ? 'translate-x-4' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )
  // Readouts from the tower record, as the checks read it.
  const floors = t && c ? towerFloors(t) : []
  const gfa = floors.reduce((a, f) => a + f.area, 0)
  const fsr = t && c ? fsrSummary([t]) : null
  const rib = c ? ribbonArea(c) : null
  const data = commonsDataNow()
  const trees = c && data ? treesShown(c, data.trees).length : 0
  return (
    <section data-testid="commons-steps" aria-labelledby="commons-head" className="border-t border-line px-3 py-2">
      <h4 id="commons-head" className="flex items-center gap-1.5 text-control font-semibold text-ink">Vancouver Commons<span className="font-normal text-muted">· entry</span>
        <Help label="About Vancouver Commons">The team&apos;s competition entry (final model R254), built in four steps as on Board 2: One plate, Optimizing view, Wrapping green ribbons, Connecting ground and roof. Each step reshapes the tower at once; Ctrl+Z undoes. Every check reads the shaped storeys as it reads an imported model. The ribbons, trees, crown blades and podium parts are drawn from the entry&apos;s own model data.</Help>
      </h4>
      <div role="group" aria-label="Vancouver Commons steps" className="mt-1.5 grid grid-cols-4 gap-1">
        {STEPS.map((s, i) => {
          const on = open === s.id && !!c
          const done = !!c && (s.id === 'plate' || (s.id === 'view' && (c.twist > 0 || c.waist < 1 || c.corner > 0)) || (s.id === 'ribbons' && c.runs > 0) || (s.id === 'ground' && (c.podium || c.crown)))
          return (
            <button key={s.id} type="button" data-testid={`commons-step-${s.id}`} aria-expanded={on} aria-pressed={done} disabled={(i > 0 && !c) || busy} title={`${i + 1} ${s.board}: ${s.hint}`} onClick={() => void pick(s.id)}
              className={`flex min-w-0 flex-col items-center gap-0.5 rounded-md border px-0.5 py-1 outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 ${on ? 'border-accent bg-accent/[0.08]' : 'border-line bg-panel hover:border-accent'}`}>
              <svg viewBox="0 0 26 38" className="h-8 w-6" aria-hidden fill={done ? '#1f5f8b' : '#9aa3ad'} stroke={done ? '#1f5f8b' : '#7d8792'} strokeWidth="0.8">{ICON[s.id]}</svg>
              <span className={`text-center text-meta leading-tight ${on ? 'font-semibold text-ink' : 'text-muted'}`}>{s.word}</span>
            </button>
          )
        })}
      </div>
      {c && open === 'plate' && (
        <div data-testid="commons-panel-plate">
          {slider('side', 'Plate side at grade', 40, 55, 0.01, (v) => `${v.toFixed(2)} m`)}
          <p className="mt-1 text-meta text-muted">{c.levels.length} storeys at the entry&apos;s floor heights · roof +{c.zRoof.toFixed(2)} m</p>
        </div>
      )}
      {c && open === 'view' && (
        <div data-testid="commons-panel-view">
          {slider('twist', 'Twist from grade', 0, 90, 0.5, (v) => `${v.toFixed(1)}°`)}
          {slider('waist', 'Waist (plate scale)', 0.85, 1, 0.005, (v) => `${(v * 100).toFixed(1)}%`)}
          {slider('corner', 'Corner radius', 0, 8, 0.01, (v) => `${v.toFixed(2)} m`)}
        </div>
      )}
      {c && open === 'ribbons' && (
        <div data-testid="commons-panel-ribbons">
          <div role="radiogroup" aria-label="Ribbon runs" className="mt-1.5 flex items-center gap-1 text-meta">
            <span className="mr-auto text-muted">Runs</span>
            {[0, 1, 2, 3].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={c.runs === n} data-testid={`commons-runs-${n}`} onClick={() => tap({ runs: n })}
                className={`h-7 w-8 rounded-md border tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-accent ${c.runs === n ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-ink hover:border-accent'}`}>{n}</button>
            ))}
          </div>
          {sw('trees', 'Trees', 'in the cells and the sky gardens')}
          <p className="mt-1.5 text-meta text-ink" data-testid="commons-ribbon-readout">
            <span className="tabular-nums">{Math.round(rib!.area).toLocaleString('en-CA')} m²</span> planted · <span className="tabular-nums">{rib!.cells}</span> cells · <span className="tabular-nums">{trees}</span> trees
          </p>
        </div>
      )}
      {c && open === 'ground' && (
        <div data-testid="commons-panel-ground">
          {sw('podium', 'Podium', 'Forest Hall, east wing, canopies')}
          {sw('crown', 'Crown', `blades to +${c.crownTop.toFixed(1)} m`)}
        </div>
      )}
      {c && t && (
        <dl data-testid="commons-readout" aria-label="Vancouver Commons in figures" className="mt-2 grid grid-cols-4 gap-1 text-center text-meta">
          <div><dt className="text-muted">Height</dt><dd className="tabular-nums font-semibold text-ink" data-testid="commons-height">{t.height.toFixed(1)} m</dd></div>
          <div><dt className="text-muted">Storeys</dt><dd className="tabular-nums font-semibold text-ink" data-testid="commons-storeys">{floors.length}</dd></div>
          <div><dt className="text-muted">Floor</dt><dd className="tabular-nums font-semibold text-ink" data-testid="commons-gfa">{Math.round(gfa / 100) / 10}k m²</dd></div>
          <div><dt className="text-muted">FSR t2</dt><dd className="tabular-nums font-semibold text-ink" data-testid="commons-fsr">{fsr!.tier2.toFixed(2)}</dd></div>
        </dl>
      )}
    </section>
  )
}

/** The entry's programme in one action (Program tool, also under Program value & land residual): R254's uses floor by floor. */
export function CommonsProgramme({ t }: { t: import('../../engine/types').Tower }) {
  const [busy, setBusy] = useState(false)
  const applied = !!t.floorUses && (t.skyLobbies ?? []).includes(29) && (t.plantLevels ?? []).includes(31)
  return (
    <div className="border-b border-line px-3 py-3" data-testid="commons-programme-card">
      <h4 className="flex items-center gap-1.5 text-control font-semibold text-ink">Programme preset
        <Help label="About the Vancouver Commons programme">The competition entry&apos;s programme (R254): Forest Hall and Canopy Garden (civic), market floor, plant floors L04, L31 and L52, offices to L49 with the Sky Commons sky room at L28–L30, hotel from the Cloud Garden sky lobby (L50), homes L65–L74; three basement levels to the site edge; the stepped round core read as a square of the same area. It sets the floor uses, sky lobbies, sky room, plant and outrigger floors, public stops, decks and basement. Ctrl+Z undoes it.</Help>
      </h4>
      <button type="button" data-testid="commons-programme" aria-pressed={applied} disabled={busy} onClick={async () => { setBusy(true); await applyCommonsProgramme(t.id); setBusy(false) }}
        className={`mt-2 flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-control outline-none focus-visible:ring-2 focus-visible:ring-accent ${applied ? 'border-accent bg-accent/[0.08] text-ink' : 'border-line bg-panel text-ink hover:border-accent'}`}>
        <span className="min-w-0"><span className="block font-semibold">Vancouver Commons</span><span className="block text-meta text-muted">competition entry · civic, office, hotel, homes</span></span>
        <span className="shrink-0 text-meta font-semibold text-accent-hover">{applied ? 'Applied' : 'Apply'}</span>
      </button>
    </div>
  )
}
