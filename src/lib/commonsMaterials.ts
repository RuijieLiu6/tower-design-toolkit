// Material tool (Board 4, 10 Dec demo): the surfaces of Vancouver Commons drawn in illustrative colours. Colours only:
// no thermal, carbon or cost value is read from a pick.
export interface MaterialPick { id: string; word: string; color: string }
export const GLASS: MaterialPick[] = [
  { id: 'clear', word: 'Clear', color: '#d3e4eb' },
  { id: 'blue', word: 'Blue-grey', color: '#9cb5c5' },
  { id: 'bronze', word: 'Bronze', color: '#b9a588' },
]
export const GREEN: MaterialPick[] = [
  { id: 'meadow', word: 'Meadow', color: '#6aa84f' },
  { id: 'forest', word: 'Forest', color: '#3f7a45' },
  { id: 'autumn', word: 'Autumn', color: '#b08a3e' },
]
export const PODIUM: MaterialPick[] = [
  { id: 'concrete', word: 'Concrete', color: '#c9c5bd' },
  { id: 'timber', word: 'Timber', color: '#b98d62' },
  { id: 'stone', word: 'Stone', color: '#e2dacb' },
]
export const DEFAULT_MATERIALS = { glass: 'blue', green: 'meadow', podium: 'timber' }
export const colorOf = (list: MaterialPick[], id: string | undefined) => (list.find((m) => m.id === id) ?? list[0]).color
