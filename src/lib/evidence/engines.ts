// Every built node's results for one design, computed straight from the engines (no React), for the Sources hub and
// its tests. Nodes whose inputs live in their own stores (economics, parking, facade) get the defaults here; energy and
// solar run only when switched on (their declared sources stand in). The hub page swaps in live results.
// The engagement-and-claims guard and the AI-use log run when a culture input is given (gap G15): the app passes the
// browser's ledger (lib/cultureStore.ts), the design harness passes a design's records and board text.
import { VTC_NORTH_DEG } from '../../context'
import type { ConeResult } from '../../engine/cityInNature'
import { cityInNatureFrom } from '../../engine/natureSources'
import { claimsLines, type MotifReader, type Nation, type NationRecord } from '../../engine/culture'
import { DEFAULT_ECON } from '../../engine/economics'
import { kpfReadings } from '../../engine/kpfFeasibility'
import { egressCheck, type EgressPresets } from '../../engine/egress'
import { DEFAULT_FACADE, facadeCheck, type FacadeInput } from '../../engine/facade'
import { interiorCheck } from '../../engine/interior'
import { daylightScreen } from '../../engine/daylightDepth'
import { f2fUse } from '../../engine/f2fUse'
import { skyVillages } from '../../engine/skyVillages'
import { DEFAULT_SYSTEMS_PRESETS, lifeSafety, type SystemsPresets } from '../../engine/lifeSafety'
import { hbpChecklist } from '../../engine/hbpArea'
import { aviationChecklist, relaxationChecklist } from '../../engine/relaxAviation'
import { CITY_ORIGIN } from '../../store'
import { liftCheck, type LiftPresets } from '../../engine/lifts'
import { towerFloors } from '../../engine/massing'
import { DEFAULT_MOBILITY, mobilityCheck } from '../../engine/mobility'
import { provenanceLines, type ProvEntry } from '../../engine/provenance'
import { cityGroundPlaneCheck, cityStreetwallCheck, groundPlaneCheck, streetwallCheck, type CityStreetsCtx, type PublicRealmInput } from '../../engine/publicRealm'
import { cityFrontageWithSquare, frontageWithSquare } from '../../engine/squareEdges'
import { silhouetteReading, skyContext, type SkyContext, type SkyScreens } from '../../engine/silhouette'
import { datumLevels, datumRule, stepHeights, viewpointReadings, viewpointRules, viewSite, type Contrast, type ViewpointRef } from '../../engine/silhouetteViewpoint'
import { skyRoomCheck, type SkyTerraceLine } from '../../engine/skyRoom'
import { structureCheck } from '../../engine/structure'
import { DEFAULT_WEIGHT_PRESETS, type WeightPresets } from '../../engine/storeyWeight'
import type { Tower } from '../../engine/types'
import { SITE, vtcRules, type FsrTier } from '../../engine/vtcRules'
import { estimateLines } from '../../engine/estimateCheck'
import { windProcedure, windStudyRules, type WindPresets } from '../../engine/windStructure'
import type { ModelTree, NatureInput } from '../../engine/cityInNature'

/** The engagement ledger's data, as lib/cultureStore.ts holds it (that store's state can be passed as it is). */
export interface CultureInput {
  /** Engagement record per Nation (engine/culture.ts NationRecord: status 0 = N0 · No engagement … 4 = N4 · Written
   *  permission). A Nation or field left out takes DEFAULT_RECORD: N0, not confirmed. */
  records: Partial<Record<Nation, Partial<NationRecord>>>
  /** Board and narrative text to check: the store's one string, or a list of sentences or paragraphs. */
  claimsText: string | string[]
  /** AI-use log entries (engine/provenance.ts ProvEntry); fields left out take the log's new-entry defaults. Absent = nothing logged. */
  prov?: Partial<ProvEntry>[]
  /** The person who read the motif wording (node built.claims-coverage). Absent or no name: motif wording fails. */
  motifReader?: MotifReader | null
}

export interface EvidenceInput {
  project: 'vtc' | 'city'
  towers: Tower[]
  fsrTier: FsrTier
  transitLink: boolean
  liftPresets: LiftPresets
  egressPresets: EgressPresets
  publicRealm: PublicRealmInput
  cityInNature: NatureInput
  windPresets: WindPresets
  systemsPresets?: SystemsPresets
  /** Real Vancouver: the study site's area (lib/siteArea.ts), when one is chosen. */
  studyArea?: number | null
  /** Real Vancouver: the study site's boundary, when one is chosen. */
  cityRing?: [number, number][] | null
  /** Real Vancouver: the site's streets and their settings (lib/siteStreets.ts streetsCtx), once found. */
  cityStreets?: CityStreetsCtx | null
  /** The sky room terrace wind by tower id, from Wind on terraces and roofs (its data.skyTerraces), when it has run. */
  skyTerraces?: Record<string, SkyTerraceLine> | null
  /** Skyline silhouette: the viewing distance (m); default 2 km (engine/silhouette.ts). */
  silhouetteDistance?: number
  /**
   * Skyline silhouette, sky through the tower (gap G23): masses to check behind each tower besides the design's other
   * towers (always checked), e.g. the city's buildings, and what they are in words.
   */
  silhouetteContext?: SkyContext | null
  /** Skyline silhouette, sky through glass (gap G33): transmittance of the marked glass (0–1); absent: glass blocks. Counts in the judgement. */
  silhouetteGlassT?: number | null
  /**
   * Skyline silhouette, sky through screens (gap G33): screens across the open storeys, height (m) and transmittance
   * (0–1, e.g. the wind settings' deck screen and its open share); reported apart, judged only with `set`.
   */
  silhouetteScreens?: SkyScreens | null
  /**
   * Skyline silhouette from the city's viewpoints (R7 tool 1): the contrast that sets the pass line ('clear': 10′ /
   * 100 arcmin², 'overcast': 16′ / 250 arcmin²); default clear.
   */
  silhouetteContrast?: Contrast
  /**
   * Skyline silhouette from the city's viewpoints: viewpoints read besides Queen Elizabeth Park (judged), every other
   * City view-cone origin and the named places (reported). Each: an id ('cone-K', 'kits-point'), a cone id ('9.1'), or
   * { name?, bearing, distance, eye? } from the tower (bearing of the viewer from the tower, degrees from grid north; m).
   */
  silhouetteViewpoints?: ViewpointRef[]
  /** Real Vancouver: the tower's grade (geodetic m) for the viewpoint reading's angles; default the default site's ground. */
  silhouetteGround?: number | null
  /**
   * Structure: storey-weight presets (gap G21; engine/storeyWeight.ts WeightPresets: soil depth on planted decks in mm,
   * which decks are planted, facade kPa, core wall thickness; P1 #13 slabFrom; P1 #10 coreWallBands, coreFc, cracked).
   * A coreWall given without coreWallBands means that thickness full height. Fields left out keep DEFAULT_WEIGHT_PRESETS (600 mm of
   * soil on the decks of open garden storeys and public-amenity floors). The structure node has no settings of its own,
   * so this lives in the evidence input only. Per-deck use and soil (gaps G25, G32) live on the tower instead,
   * `Tower.deckUses`, so Wind on terraces and roofs reads the same entries.
   */
  weightPresets?: Partial<WeightPresets> | null
  /** Engagement records, board text and the AI-use log; with it, the claims guard and the AI-use log give lines. */
  culture?: CultureInput | null
  /**
   * City in Nature from the model (gap G12): the ground wind study's trees and screens (project frame; only trees with a
   * crown count), read beside the typed canopy, and planting typed at grade (m²) added to the planted decks' cover.
   * Since node built.nature-inputs these live on the input (`cityInNature.groundPorous`, `.groundPlantedM2`), which the
   * panel reads too; given here, they take the input's place.
   */
  groundPorous?: readonly ModelTree[] | null
  groundPlantedM2?: number | null
  /**
   * The Facade node's settings (lib/facadeStore.ts: system, WWR by face, treated share …). Fields left out keep
   * DEFAULT_FACADE. They feed the facade lines and City in Nature's glazing and treated share, as in the panel.
   */
  facade?: Partial<FacadeInput> | null
  /** Real Vancouver: the view-cone results (useResults().cones), for City in Nature's views and QE Park lines. */
  cones?: ConeResult[] | null
}

/** Both projects' results side by side, so the hub lists every node's sources whichever project is open. */
export function mergeGroups(...list: Record<string, unknown>[]): Record<string, unknown> {
  const out: Record<string, unknown[]> = {}
  for (const g of list) for (const [k, v] of Object.entries(g)) (out[k] ??= []).push(v)
  return out
}

export function evidenceGroups(i: EvidenceInput): Record<string, unknown> {
  const { towers } = i
  const vtc = i.project === 'vtc' && towers.length > 0
  const lifts = towers.map((t) => liftCheck(t, i.liftPresets, i.egressPresets))
  const north = i.project === 'vtc' ? VTC_NORTH_DEG : 0
  const egress = towers.map((t) => egressCheck(t, i.egressPresets, i.liftPresets, north))
  const facadeSettings: FacadeInput = { ...DEFAULT_FACADE, ...Object.fromEntries(Object.entries(i.facade ?? {}).filter(([, v]) => v !== undefined)) }
  const facade = facadeCheck(towers, facadeSettings, north)
  const natureInput: NatureInput = { ...i.cityInNature, ...(i.groundPorous != null ? { groundPorous: i.groundPorous } : {}), ...(i.groundPlantedM2 != null ? { groundPlantedM2: i.groundPlantedM2 } : {}) }
  const given = Object.fromEntries(Object.entries(i.weightPresets ?? {}).filter(([, v]) => v !== undefined && v !== null))
  // a full-height wall thickness given without bands means walls of that thickness all the way up, as before (P1 #10)
  const weightPresets: WeightPresets = { ...DEFAULT_WEIGHT_PRESETS, ...given, ...('coreWall' in given && !('coreWallBands' in given) ? { coreWallBands: null } : {}) }
  const wind = towers.map((t) => windProcedure(t, i.windPresets, weightPresets))
  return {
    // the designer's own estimates beside the engine's readings (gap G81), when a tower carries them
    'built.vtc-rules': [...(vtc ? vtcRules(towers, { fsrTier: i.fsrTier, transitLink: i.transitLink }) : []), ...towers.flatMap((t) => estimateLines(t, t.estimates, vtc ? SITE.area : null))],
    'built.core-lifts': lifts.map((l) => l.rules),
    'built.egress': egress.map((e) => e.rules),
    'built.life-safety': towers.map((t, k) => lifeSafety(t, lifts[k], egress[k], { transitLink: i.transitLink, liftPresets: i.liftPresets, presets: i.systemsPresets ?? DEFAULT_SYSTEMS_PRESETS, entrances: vtc ? Object.values(i.publicRealm.frontage).reduce((n, f) => n + f.entrances, 0) : null }).rules),
    'built.sky-room': towers.map((t, k) => skyRoomCheck(t, lifts[k], egress[k], i.egressPresets, i.liftPresets, i.skyTerraces?.[t.id]).rules),
    'built.pr-streetwall': vtc ? streetwallCheck(towers, i.publicRealm).rules : i.project === 'city' ? cityStreetwallCheck(towers, i.cityStreets ?? null, i.cityRing ?? null, i.publicRealm.openPublicShare).rules : [],
    // Book node #17 (built.base-edges): the square's edges, sight lines, desire line, level and type, and L1–L6.
    'built.pr-frontage': vtc ? frontageWithSquare(towers, i.publicRealm).rules : i.project === 'city' ? cityFrontageWithSquare(towers, i.cityStreets ?? null).rules : [],
    'built.pr-ground': vtc ? groundPlaneCheck(towers, i.publicRealm).rules : i.project === 'city' ? cityGroundPlaneCheck(towers, i.cityRing ?? null, i.publicRealm, {}, i.cityStreets ?? null).rules : [],
    // One input set with the panel (node built.nature-inputs): the same sources, through the same function.
    'built.city-in-nature': cityInNatureFrom(natureInput, i.project === 'vtc' ? SITE.area : i.studyArea ?? null, { project: i.project, towers, north, facade, facadeFromSettings: !!i.facade, facadeTreated: i.facade?.treated ?? null, cones: i.project === 'city' ? i.cones ?? undefined : null, soilMm: weightPresets.soilMm, personsPerHome: i.liftPresets.personsPerHome, homeM2: i.liftPresets.homeM2 }),
    'built.wind-procedure': wind.map((w) => w.rules),
    'built.structure': towers.map((t, k) => structureCheck(t, wind[k], weightPresets, north).rules),
    'built.wind-study': windStudyRules(Math.max(0, ...towers.map((t) => t.height))),
    'built.mobility': mobilityCheck(towers, DEFAULT_MOBILITY, { project: i.project, transitLink: i.transitLink, homeM2: i.liftPresets.homeM2, hotelM2PerKey: i.liftPresets.hotelM2PerKey }).rules,
    'built.facade': facade.rules,
    // Board 4's thin nodes read other engines' lines (10 Dec demo): Room Facade and Material the facade's, Height the
    // storey heights and the competition's height line, Skyline view the viewpoint readings.
    'built.room-facade': facade.rules,
    'built.material': facade.rules,
    'built.tower-height': [...(vtc ? vtcRules(towers, { fsrTier: i.fsrTier, transitLink: i.transitLink }).filter((r) => /height/i.test(r.label)) : []), ...towers.map((t) => f2fUse(t, towerFloors(t)).rules)],
    'built.skyline-view': towers.map((t) => { const vp = viewpointReadings(t, { site: viewSite(i.project, i.silhouetteGround), contrast: i.silhouetteContrast, context: skyContext(towers, t, i.silhouetteContext), viewpoints: i.silhouetteViewpoints }); return viewpointRules(vp.qe, vp.others) }),
    'built.silhouette': towers.map((t) => {
      const context = skyContext(towers, t, i.silhouetteContext)
      const vp = viewpointReadings(t, { site: viewSite(i.project, i.silhouetteGround), contrast: i.silhouetteContrast, context, viewpoints: i.silhouetteViewpoints })
      const r = silhouetteReading(t, { northDeg: north, distance: i.silhouetteDistance, context, glassT: i.silhouetteGlassT, screens: i.silhouetteScreens })
      // R7 tool 9 (cheap form): neighbours' roofs (the masses checked behind, with the design's other towers), belts, the QE ridge line
      const datums = datumLevels(t, { steps: stepHeights(r.axes), base: r.base, top: r.top, roofs: (context?.prisms ?? []).map((p) => ({ ring: p.ring, z1: p.z1, name: p.name })), ridge: vp.qe?.terrain ?? null })
      return [...r.rules, ...viewpointRules(vp.qe, vp.others), datumRule(datums)]
    }),
    // The assumption ledger, and the readings beside the residual (KPF office lot test, cost band against height).
    'built.economics': [DEFAULT_ECON, kpfReadings(towers)],
    'built.interior': towers.map((t) => interiorCheck(t, towerFloors(t)).rules),
    'built.daylight-depth': towers.map((t) => daylightScreen(t, towerFloors(t)).rules),
    'built.f2f-use': towers.map((t) => f2fUse(t, towerFloors(t)).rules),
    'built.sky-villages': towers.map((t, k) => skyVillages(t, towerFloors(t), { north, homeM2: i.liftPresets.homeM2, rises: lifts[k].rises }).rules),
    // Higher Buildings area and ceiling (book node #1; its own node since 21 Nov): both projects, the competition site an assumed site.
    'built.hbp': towers.map((t) => hbpChecklist(t, i.project, CITY_ORIGIN, { routeOn: false, ceilingFt: null, streets: i.cityStreets?.streets.map((s) => s.name) ?? null })),
    'built.relax-aviation': towers.map((t) => [
      ...(i.project === 'city' ? relaxationChecklist(t, [], 15, i.studyArea ?? null, CITY_ORIGIN) : []), ...aviationChecklist(t, i.project === 'city' ? [t.x + CITY_ORIGIN[0], t.y + CITY_ORIGIN[1]] : null)]),
    ...(i.culture ? { 'built.culture-claims': claimsLines(i.culture.claimsText, i.culture.records, i.culture.motifReader), 'built.provenance': provenanceLines(i.culture.prov ?? []) } : {}),
  }
}
