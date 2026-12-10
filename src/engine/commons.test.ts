// Vancouver Commons shaped in the toolkit (engine/commons.ts) against the entry's own model (R254.design.json).
import { describe, expect, it } from 'vitest'
import data from '../data/vancouverCommons.json'
import ref from './__fixtures__/r254_outlines.json'
import { commonsImported, commonsSpec, entryParams, floorAt, outerAt, plateParams, ribbonArea, ringArea, treesShown, type CommonsData } from './commons'

const d = data as unknown as CommonsData
const R = ref as { l: string; outer: [number, number][]; glass: [number, number][]; area: number }[]

describe('Vancouver Commons outlines', () => {
  const s = commonsSpec(d, entryParams(d))
  it('matches every storey outline of R254 at the entry settings', () => {
    let max = 0, maxFloor = 0
    s.levels.forEach((L, i) => {
      const o = outerAt(s, L), r = R[i].outer
      expect(o.length).toBe(r.length)
      o.forEach((p, j) => { max = Math.max(max, Math.hypot(p[0] - r[j][0], p[1] - r[j][1])) })
      if (L.floor) floorAt(s, L).forEach((p, j) => { maxFloor = Math.max(maxFloor, Math.hypot(p[0] - R[i].glass[j][0], p[1] - R[i].glass[j][1])) })
    })
    console.log(`max outline deviation ${(max * 1000).toFixed(1)} mm; floor outlines ${(maxFloor * 1000).toFixed(1)} mm`)
    expect(max).toBeLessThan(0.01)
    expect(maxFloor).toBeLessThan(0.01)
  })
  it('reads the entry storey areas and heights', () => {
    const m = commonsImported(s, 'x')
    const floors = m.storeys.filter((x) => x.hasFloor)
    expect(floors.length).toBe(73)
    expect(m.top).toBeCloseTo(304.71, 2)
    floors.forEach((x, i) => expect(Math.abs(x.area - ringArea(R[i].glass))).toBeLessThan(0.5))
    const gfa = floors.reduce((a, x) => a + x.area, 0)
    console.log(`gross plate area ${gfa.toFixed(0)} m²`)
  })
  it('one plate is a straight square extrusion to the roof', () => {
    const p = commonsSpec(d, plateParams(d))
    const m = commonsImported(p, 'x')
    expect(m.top).toBeCloseTo(277.81, 2)
    expect(m.storeys.length).toBe(73)
    expect(m.storeys[40].area).toBeCloseTo(47.46 * 47.46, 0)
  })
  it('ribbons and trees follow the runs', () => {
    const a = ribbonArea(s), one = ribbonArea({ ...s, runs: 1 })
    expect(a.cells).toBe(92)
    expect(one.cells).toBeLessThan(a.cells)
    console.log(`planted ${a.area.toFixed(0)} m² in ${a.cells} cells; trees ${treesShown(s, d.trees).length}`)
    expect(treesShown({ ...s, trees: false }, d.trees).length).toBe(0)
  })
})
