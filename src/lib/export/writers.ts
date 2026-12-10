// File writers for an ExportScene (lib/export/scene.ts): OBJ + MTL (SketchUp, Revit via conversion, most tools)
// and Rhino .3dm through rhino3dm (passed in, so the WebAssembly module loads only on export and in tests).
import type { ExportScene } from './scene'

const slug = (s: string) => s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'material'

/** OBJ (Y up by convention: x, z, −y) and its MTL, with one material per layer. */
export function toObj(scene: ExportScene, mtlName = 'model.mtl'): { obj: string; mtl: string } {
  const lines = ['# Tower Design Toolkit massing export (LOD 100), metres, Y up', ...Object.entries(scene.notes).map(([k, v]) => `# ${k}: ${v}`), `mtllib ${mtlName}`]
  let base = 1
  for (const s of scene.solids) {
    lines.push(`o ${slug(s.name)}`, `usemtl ${slug(s.layer)}`)
    for (let i = 0; i < s.positions.length; i += 3) lines.push(`v ${s.positions[i].toFixed(4)} ${s.positions[i + 2].toFixed(4)} ${(-s.positions[i + 1]).toFixed(4)}`)
    for (let i = 0; i < s.indices.length; i += 3) lines.push(`f ${s.indices[i] + base} ${s.indices[i + 1] + base} ${s.indices[i + 2] + base}`)
    base += s.positions.length / 3
  }
  for (const c of scene.curves ?? []) {
    lines.push(`o ${slug(c.name)}`, `usemtl ${slug(c.layer)}`)
    for (let i = 0; i < c.points.length; i += 3) lines.push(`v ${c.points[i].toFixed(4)} ${c.points[i + 2].toFixed(4)} ${(-c.points[i + 1]).toFixed(4)}`)
    const n = c.points.length / 3
    lines.push(`l ${Array.from({ length: n }, (_, i) => base + i).concat(c.closed ? [base] : []).join(' ')}`)
    base += n
  }
  const mtl = ['# Tower Design Toolkit materials: one per layer']
  for (const l of scene.layers) mtl.push(`newmtl ${slug(l.path)}`, `Kd ${(l.color[0] / 255).toFixed(4)} ${(l.color[1] / 255).toFixed(4)} ${(l.color[2] / 255).toFixed(4)}`, 'Ka 0 0 0', 'd 1', '')
  return { obj: lines.join('\n') + '\n', mtl: mtl.join('\n') }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Rhino .3dm (metres): layers with colours, mesh objects with names and user strings, document user text, model north. */
export function to3dm(rh: any, scene: ExportScene, o: { northDeg: number; lat: number; lon: number }): Uint8Array {
  const doc = new rh.File3dm()
  doc.settings().modelUnitSystem = rh.UnitSystem.Meters
  const layerIndex = new Map<string, number>()
  for (const l of scene.layers) layerIndex.set(l.path, doc.layers().addLayer(l.path, { r: l.color[0], g: l.color[1], b: l.color[2], a: 255 }))
  for (const s of scene.solids) {
    const m = new rh.Mesh()
    for (let i = 0; i < s.positions.length; i += 3) m.vertices().add(s.positions[i], s.positions[i + 1], s.positions[i + 2])
    for (let i = 0; i < s.indices.length; i += 3) m.faces().addTriFace(s.indices[i], s.indices[i + 1], s.indices[i + 2])
    m.normals().computeNormals()
    m.compact()
    const a = new rh.ObjectAttributes()
    a.name = s.name
    a.layerIndex = layerIndex.get(s.layer) ?? 0
    for (const [k, v] of Object.entries(s.strings)) a.setUserString(k, v)
    doc.objects().add(m, a)
  }
  for (const c of scene.curves ?? []) {
    const pts: number[][] = []
    for (let i = 0; i < c.points.length; i += 3) pts.push([c.points[i], c.points[i + 1], c.points[i + 2]])
    if (c.closed && pts.length) pts.push(pts[0])
    const a = new rh.ObjectAttributes()
    a.name = c.name
    a.layerIndex = layerIndex.get(c.layer) ?? 0
    for (const [k, v] of Object.entries(c.strings)) a.setUserString(k, v)
    doc.objects().add(new rh.PolylineCurve(pts), a)
  }
  for (const [k, v] of Object.entries(scene.notes)) doc.strings().set(k, v)
  // Model north on the Earth anchor point (Rhino reads north from it once a location is set).
  try {
    const ea = doc.settings().earthAnchorPoint
    const r = (o.northDeg * Math.PI) / 180
    ea.modelNorth = [Math.sin(r), Math.cos(r), 0]
    ea.modelEast = [Math.cos(r), -Math.sin(r), 0]
    ea.earthBasepointLatitude = o.lat
    ea.earthBasepointLongitude = o.lon
    doc.settings().earthAnchorPoint = ea
  } catch { /* older rhino3dm: north stays in the document user text */ }
  return doc.toByteArray()
}

/**
 * Binary STL of every solid (for 3D printing and render tools): one triangle soup, Z up, 1 unit = 1 m. Slicers read
 * units as millimetres, so the file opens at 1:1000 (a 305 m tower prints 305 mm tall); scale it there for other sizes.
 * Curves (site lines) have no surface and are left out. Normals are written from the winding.
 */
export function toStl(scene: ExportScene, header = 'Tower Design Toolkit massing, metres, Z up'): Uint8Array {
  const tris = scene.solids.reduce((n, s) => n + Math.floor(s.indices.length / 3), 0)
  const buf = new ArrayBuffer(84 + 50 * tris), v = new DataView(buf), u8 = new Uint8Array(buf)
  for (let i = 0; i < Math.min(80, header.length); i++) u8[i] = header.charCodeAt(i) & 0x7f
  v.setUint32(80, tris, true)
  let o = 84
  for (const s of scene.solids) {
    const p = s.positions
    for (let i = 0; i + 2 < s.indices.length; i += 3) {
      const a = s.indices[i] * 3, b = s.indices[i + 1] * 3, c = s.indices[i + 2] * 3
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2]
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
      for (const f of [nx, ny, nz, p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]]) { v.setFloat32(o, f, true); o += 4 }
      v.setUint16(o, 0, true); o += 2
    }
  }
  return u8
}
