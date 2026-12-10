// Vancouver Commons in the 3D view, beside its mass (ImportedMass draws the storeys, crown and podium from the shaped
// mesh, lib/commons.ts): the planted ribbon cells in the planting green and the entry's trees, instanced. Display only;
// the checks read the ribbons through the declared planters (engine/commons.ts commonsPlanters).
import { useLayoutEffect, useMemo, useRef, useState, useEffect } from 'react'
import * as THREE from 'three'
import { cellsMesh, crownMesh, podiumMesh, treesShown, type Mesh } from '../engine/commons'
import { NEUTRAL_TOWER } from '../lib/displayMode'
import { colorOf, GREEN, PODIUM } from '../lib/commonsMaterials'
import type { Tower } from '../engine/types'
import { commonsDataNow, loadCommonsData, useCommonsPreview } from '../lib/commons'

const PLANTED = '#5f9a4f', CONIFER = '#3f6f45', BROAD = '#6f9a5a'

export default function CommonsExtras({ t, baseZ, xray }: { t: Tower; baseZ: number; xray: boolean }) {
  const preview = useCommonsPreview((st) => (st.id === t.id ? st.spec : null))
  const s = preview ?? t.commons!
  const [data, setData] = useState(commonsDataNow())
  useEffect(() => { if (!data) void loadCommonsData().then(setData) }, [data])
  const cells = useMemo(() => geometry(cellsMesh(s)), [s])
  const crown = useMemo(() => geometry(crownMesh(s)), [s])
  const podium = useMemo(() => geometry(podiumMesh(s, data?.podium ?? null)), [s, data])
  const podiumEdges = useMemo(() => (podium ? new THREE.EdgesGeometry(podium, 30) : null), [podium])
  useEffect(() => () => { cells?.dispose(); crown?.dispose(); podium?.dispose(); podiumEdges?.dispose() }, [cells, crown, podium, podiumEdges])
  const trees = useMemo(() => (data ? treesShown(s, data.trees) : []), [s, data])
  const conifers = useMemo(() => trees.filter((x) => x.k.startsWith('conifer')), [trees])
  const broad = useMemo(() => trees.filter((x) => !x.k.startsWith('conifer')), [trees])
  return (
    <group position={[t.x, t.y, baseZ]} rotation={[0, 0, (t.rotation * Math.PI) / 180]} visible={!xray}>
      {cells && <mesh geometry={cells} receiveShadow castShadow><meshStandardMaterial color={s.materials ? colorOf(GREEN, s.materials.green) : PLANTED} roughness={0.95} /></mesh>}
      {/* Crown blades: light, without edge lines (120 blades would read as a dark block). */}
      {crown && <mesh geometry={crown} castShadow receiveShadow><meshStandardMaterial color="#f4f4f1" roughness={0.6} side={THREE.DoubleSide} /></mesh>}
      {podium && <mesh geometry={podium} castShadow receiveShadow><meshStandardMaterial color={s.materials ? colorOf(PODIUM, s.materials.podium) : NEUTRAL_TOWER.fill} roughness={0.9} side={THREE.DoubleSide} /></mesh>}
      {podiumEdges && <lineSegments geometry={podiumEdges}><lineBasicMaterial color={NEUTRAL_TOWER.edge} transparent opacity={0.8} /></lineSegments>}
      <Trees list={conifers} kind="cone" color={CONIFER} />
      <Trees list={broad} kind="ball" color={BROAD} />
    </group>
  )
}

function Trees({ list, kind, color }: { list: { x: number; y: number; z: number; h: number }[]; kind: 'cone' | 'ball'; color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geom = useMemo(() => {
    const g = kind === 'cone' ? new THREE.ConeGeometry(0.32, 1, 7) : new THREE.IcosahedronGeometry(0.5, 0)
    g.rotateX(Math.PI / 2)
    g.translate(0, 0, 0.5)
    return g
  }, [kind])
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    list.forEach((p, i) => {
      // Crown from a third of the height up (the trunk is not drawn): a cone as tall as the tree's crown, a ball as wide.
      const ch = p.h * 0.75
      o.position.set(p.x, p.y, p.z + p.h - ch)
      o.scale.set(kind === 'cone' ? ch : ch * 0.8, kind === 'cone' ? ch : ch * 0.8, ch)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.count = list.length
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [list, kind])
  if (!list.length) return null
  return (
    <instancedMesh key={list.length} ref={ref} args={[geom, undefined, Math.max(1, list.length)]} castShadow>
      <meshStandardMaterial color={color} roughness={0.9} flatShading />
    </instancedMesh>
  )
}

function geometry(m: Mesh): THREE.BufferGeometry | null {
  if (!m.indices.length) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.positions, 3))
  g.setIndex(m.indices)
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose()
  return flat
}
