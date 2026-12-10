// Vancouver Commons in the app: the four steps and the programme on a tower record, read by the engines, then saved
// and opened again (lib/commons.ts).
import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from '../store'
import { towerFloors } from '../engine/massing'
import { fsrSummary } from '../engine/vtcRules'
import { entryParams } from '../engine/commons'
import { applyCommonsPlate, applyCommonsProgramme, commonsMeshEntry, loadCommonsData, setCommons } from './commons'
import { pickDesign } from './project/design'
import { exportProject, readProject, toDesign } from './project/projectFile'
import { undo, resetHistory, startHistory } from './project/history'

const fresh = () => { useStore.setState(useStore.getInitialState(), true); useStore.getState().setProject('vtc'); useStore.setState({ towers: { ...useStore.getState().towers, vtc: [] } }) }
const tower = () => { const s = useStore.getState(); return s.towers.vtc.find((t) => t.id === s.selectedTower)! }

describe('Vancouver Commons on a tower', () => {
  beforeEach(fresh)
  it('builds the entry on an empty competition site and reads it like R254', async () => {
    const d = await loadCommonsData()
    expect(useStore.getState().towers.vtc.length).toBe(0)
    const id = (await applyCommonsPlate())!
    let t = tower()
    expect(t.commons).toBeTruthy()
    expect(towerFloors(t).length).toBe(73)
    expect(t.height).toBeCloseTo(277.8, 1)
    setCommons(id, entryParams(d))
    await applyCommonsProgramme(id)
    t = tower()
    const floors = towerFloors(t)
    const f = fsrSummary([t])
    const line = `height ${t.height} m · ${floors.length} storeys · GFA ${f.total.toFixed(0)} m² · FSR t1 ${f.tier1.toFixed(2)} t2 ${f.tier2.toFixed(2)} t3 ${f.tier3.toFixed(2)} · ` +
      Object.entries(f.gfa).map(([u, a]) => `${u} ${Math.round(a as number)}`).join(', ')
    console.log(line)
    expect(t.height).toBeCloseTo(304.7, 1)
    expect(floors.length).toBe(73)
    // R254 readings (round21/R254/R254_readings.md): GFA 146,059 m², FSR tier 2 9.87.
    expect(Math.abs(f.total - 146059) / 146059).toBeLessThan(0.01)
    expect(f.tier2).toBeGreaterThan(9.7)
    expect(t.planters?.length).toBe(46)
    expect(t.skyLobbies).toEqual([29, 50])
    const mesh = commonsMeshEntry(t.commons!, d)
    expect(mesh.indices.length).toBeGreaterThan(1000)
  })
  it('survives save and open, and Undo steps back through the shaping', async () => {
    const d = await loadCommonsData()
    resetHistory(); startHistory()
    const id = (await applyCommonsPlate())!
    setCommons(id, { twist: d.twist })
    const text = exportProject(pickDesign(useStore.getState()))
    const r = readProject(text)
    expect(r.problems).toEqual([])
    const back = toDesign(r.file!).towers.vtc.find((t) => t.id === id)!
    expect(back.commons?.twist).toBe(d.twist)
    expect(back.imported?.storeys.length).toBe(73)
    expect(back.imported?.storeys[72].loops[0]).toEqual(tower().imported!.storeys[72].loops[0])
    undo()
    expect(tower().commons?.twist ?? 0).toBe(0)
  })
})
