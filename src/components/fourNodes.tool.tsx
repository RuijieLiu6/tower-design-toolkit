// Board 4's nodes Height, Material, Room Facade and Skyline view (10 Dec demo): their panels, opened by the nodes
// (lib/workflow/phaseTools.ts NODE_CONTROLS) and never shown as tools of their own. Bodies: FourNodes.tsx.
import { lazy } from 'react'
import { Combine, Mountain, ScanLine, WindowSky } from './icons'
import type { DesignTool } from './tools/registry'

const part = (k: 'HeightPanel' | 'MaterialPanel' | 'RoomFacadePanel' | 'SkylineViewPanel') => lazy(() => import('./FourNodes').then((m) => ({ default: m[k] })))
const tools: DesignTool[] = [
  { id: 'tower-height-set', label: 'Height', short: 'Height', icon: ScanLine, stages: ['basic', 'advanced'], order: 201, hint: 'Height and storeys against the height lines', component: part('HeightPanel'), when: () => false },
  { id: 'material-set', label: 'Material', short: 'Material', icon: Combine, stages: ['basic', 'advanced'], order: 202, hint: 'Glass, ribbon planting and podium finish on the model', component: part('MaterialPanel'), when: () => false },
  { id: 'room-facade-set', label: 'Room Facade', short: 'Room Facade', icon: WindowSky, stages: ['basic', 'advanced'], order: 203, hint: 'One room bay at a chosen level and facing', component: part('RoomFacadePanel'), when: () => false },
  { id: 'skyline-view-set', label: 'Skyline view', short: 'Skyline', icon: Mountain, stages: ['basic', 'advanced', 'present'], order: 204, hint: 'The tower from a named viewpoint against the skyline', component: part('SkylineViewPanel'), when: () => false },
]
export default tools
