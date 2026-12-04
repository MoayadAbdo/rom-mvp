import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  Line,
  LineDashedMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { COLORS } from './palette'

const matte = (color: string) => new MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 })

/** Soft round shadow on the floor, so the person stands on something without drawing a floor. */
export function floorShadow(width: number, depth: number): Mesh {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(21, 34, 48, 0.22)')
  g.addColorStop(0.55, 'rgba(21, 34, 48, 0.09)')
  g.addColorStop(1, 'rgba(21, 34, 48, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const shadow = new Mesh(
    new PlaneGeometry(width, depth),
    new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.002
  return shadow
}

export interface Box {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

/** Table: top surface at topY over the box, four legs to the floor. */
export function table(topY: number, box: Box): Group {
  const group = new Group()
  const thick = 0.03
  const w = box.maxX - box.minX
  const d = box.maxZ - box.minZ
  const top = new Mesh(new BoxGeometry(w, thick, d), matte(COLORS.tableTop))
  top.position.set((box.minX + box.maxX) / 2, topY - thick / 2, (box.minZ + box.maxZ) / 2)
  group.add(top)
  const legHeight = topY - thick
  const leg = new BoxGeometry(0.035, legHeight, 0.035)
  const legMat = matte(COLORS.tableSide)
  for (const x of [box.minX + 0.05, box.maxX - 0.05])
    for (const z of [box.minZ + 0.05, box.maxZ - 0.05]) {
      const m = new Mesh(leg, legMat)
      m.position.set(x, legHeight / 2, z)
      group.add(m)
    }
  return group
}

/** Plain chair: seat top at seatY centred on (x, z), back behind. */
export function chair(seatY: number, x: number, z: number): Group {
  const group = new Group()
  const mat = matte(COLORS.chair)
  const seat = new Mesh(new BoxGeometry(0.44, 0.04, 0.42), mat)
  seat.position.set(x, seatY - 0.02, z)
  const back = new Mesh(new BoxGeometry(0.42, 0.42, 0.03), mat)
  back.position.set(x, seatY + 0.26, z - 0.2)
  group.add(seat, back)
  const leg = new BoxGeometry(0.03, seatY - 0.04, 0.03)
  for (const dx of [-0.19, 0.19])
    for (const dz of [-0.18, 0.18]) {
      const m = new Mesh(leg, mat)
      m.position.set(x + dx, (seatY - 0.04) / 2, z + dz)
      group.add(m)
    }
  return group
}

/**
 * The phone filming the person, looking along its +z (the lens side faces the person).
 * Drawn about twice life size so it reads in a small picture.
 */
export function phone(size = 2): Group {
  const group = new Group()
  const body = new Mesh(new RoundedBoxGeometry(0.075 * size, 0.15 * size, 0.01 * size, 2, 0.008 * size), matte(COLORS.ink))
  const lens = new Mesh(new CylinderGeometry(0.011 * size, 0.011 * size, 0.004 * size, 20), matte('#5b6977'))
  lens.rotation.x = Math.PI / 2
  lens.position.set(-0.018 * size, 0.05 * size, 0.006 * size)
  group.add(body, lens)
  return group
}

const rod = (from: Vector3, to: Vector3, radius: number) => {
  const m = new Mesh(new CylinderGeometry(radius, radius, from.distanceTo(to), 8), matte(COLORS.ink))
  m.position.copy(from).add(to).multiplyScalar(0.5)
  m.lookAt(to)
  m.rotateX(Math.PI / 2)
  return m
}

/** Tripod from the phone down to the floor, or to a table top (base = its height). */
export function stand(top: Vector3, base = 0): Group {
  const group = new Group()
  const height = top.y - base
  const spread = Math.min(0.16, height * 0.45)
  group.add(rod(new Vector3(top.x, base + height * 0.3, top.z), top, 0.008))
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + 0.5
    const foot = new Vector3(top.x + Math.cos(a) * spread, base, top.z + Math.sin(a) * spread)
    group.add(rod(new Vector3(top.x, base + height * 0.3, top.z), foot, 0.006))
  }
  return group
}

/** Floor stand with an arm reaching over, holding the phone above the hand; the pole stands that way. */
export function boomStand(phoneAt: Vector3, away: Vector3): Group {
  const group = new Group()
  const foot = phoneAt.clone().addScaledVector(away, 0.55).setY(0)
  const top = foot.clone().setY(phoneAt.y + 0.04)
  group.add(rod(foot, top, 0.007), rod(top, phoneAt.clone().setY(top.y), 0.006), floorFoot(foot))
  return group
}

function floorFoot(at: Vector3): Mesh {
  const m = new Mesh(new CylinderGeometry(0.09, 0.09, 0.012, 24), matte(COLORS.ink))
  m.position.copy(at).setY(0.008)
  return m
}

/** Dashed line between the phone and what it films. */
export function sightLine(from: Vector3, to: Vector3): Line {
  const line = new Line(
    new BufferGeometry().setFromPoints([from, to]),
    new LineDashedMaterial({ color: COLORS.ink, dashSize: 0.05, gapSize: 0.04, transparent: true, opacity: 0.55 }),
  )
  line.computeLineDistances()
  return line
}

/** Frees the geometry and materials of everything under an object. */
export function disposeTree(root: Object3D) {
  root.traverse((o) => {
    const m = o as Mesh
    m.geometry?.dispose()
    for (const mat of [m.material ?? []].flat()) {
      ;(mat as MeshBasicMaterial).map?.dispose()
      mat.dispose()
    }
  })
}
