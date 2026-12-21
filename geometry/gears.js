import { ExtrudeGeometry, Path, Shape, Vector2 } from 'three'

// [CONCEIVED] Dimensions in mm. Full-depth 30° teeth, a radial relief below
// the base circle and 0.12 mm total circular backlash taken off the pinion.
// Bore is a radius. These are illustrative profiles, without cutter fillets.
import {flankRelief,pressureAngle as alpha} from '../core/contact.js'
export {rackPreload,sectorPreload,rackContact} from '../core/contact.js'
const slope = Math.tan(alpha)
const cos = Math.cos(alpha)
const pitch = 2 * Math.PI
const halfWidth = pitch / 4
const tipWidth = halfWidth - 2 * slope
const rootWidth = halfWidth + 2.5 * slope
const pitchRadius = 10
function pinion(teeth, module, segments=32) {
  const radius = teeth * module / 2
  const base = radius * cos
  const root = radius - 1.25 * module
  const tip = radius + module
  const step = 2 * Math.PI / teeth
  const offset = step / 4 - flankRelief(module) / radius + slope - alpha
  const roll = r => Math.sqrt(Math.max(0, (r / base) ** 2 - 1))
  const start = roll(root)
  const end = roll(tip)
  // The involute parameter t is the length unwound per unit base radius.
  const flank = Array.from({ length: segments+1 }, (_, i) => {
    const t = start + (end - start) * i / segments
    return { r: base * Math.hypot(1, t), a: offset - t + Math.atan(t) }
  })
  const points = []
  const add = (r, a) => points.push(new Vector2(r * Math.sin(a), r * Math.cos(a)))
  for (let i = 0; i < teeth; i++) {
    const centre = i * step
    for (const p of flank) add(p.r, centre - p.a)
    add(tip, centre)
    for (let j = flank.length - 1; j >= 0; j--) add(flank[j].r, centre + flank[j].a)
    const boundary = flank[0].a
    for (let j = root < base ? 0 : 1; j <= (root < base ? 8 : 7); j++) {
      add(root, centre + boundary + j * (step - 2 * boundary) / 8)
    }
  }
  return points
}

function extrude(shape, depth) {
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false })
    .translate(0, 0, -depth / 2).rotateX(Math.PI / 2)
}

const outline = pinion(10, 2)
// [CONCEIVED] Four teeth cut from the same involute blank, facing -X.
export function sectorGeometry({depth=1.1}={}){
  const arc=outline.slice(6*outline.length/10)
  return extrude(new Shape([new Vector2(0,0), ...arc]),depth)
}
export function gearGeometry({ teeth = 10, module = 2, depth = 3, bore = 2.2, segments=32 } = {}) {
  const shape = new Shape(teeth === 10 && module === 2 && segments===32 ? outline : pinion(teeth, module, segments))
  if (bore > 0) {
    const hole = new Path()
    hole.absarc(0, 0, bore, 0, pitch, false)
    shape.holes.push(hole)
  }
  return extrude(shape, depth)
}

export function rackGeometry({ teeth = 13, depth = 3 } = {}) {
  const shape = new Shape()
  const left = (-Math.floor(teeth / 2) - 0.5) * pitch
  const right = left + teeth * pitch
  shape.moveTo(left, 4.5)
  shape.lineTo(left, 2.5)
  for (let i = 0; i < teeth; i++) {
    const x = left + (i + 0.5) * pitch
    shape.lineTo(x - rootWidth, 2.5)
    shape.lineTo(x - tipWidth, -2)
    shape.lineTo(x + tipWidth, -2)
    shape.lineTo(x + rootWidth, 2.5)
  }
  shape.lineTo(right, 2.5)
  shape.lineTo(right, 4.5)
  shape.closePath()
  return extrude(shape, depth)
}

// Distance from a point to a rack tooth extended into the solid base.
// x is relative to the tooth centre. Project onto the nearest flank,
// clamping to its tip corner when the perpendicular falls beyond it.
function toothDistance(x, z) {
  const u = Math.abs(x) - tipWidth
  const v = z + 2
  const flank = cos * (u - slope * v)
  if (u <= 0) return Math.max(-v, flank)
  return v + u * slope < 0 ? Math.hypot(u, v) : flank
}

// Signed gap for the default pinion against a repeating rack. Angle is the
// absolute Three.js rotation.y. Negative values indicate interference.
export function meshClearance(angleRadians, rackTravelMm, centreDistance = 10) {
  const s = Math.sin(angleRadians)
  const c = Math.cos(angleRadians)
  let gap = Infinity
  let x, z
  for (let i = -1; i < outline.length; i++) {
    const p = outline[i < 0 ? outline.length - 1 : i]
    const prevX = x, prevZ = z
    x = c * p.x + s * p.y - rackTravelMm
    z = c * p.y - s * p.x - centreDistance
    if (i < 0 || -2 - Math.max(z, prevZ) > gap) continue
    gap = Math.min(gap, 2.5 - z, toothDistance(x - pitch * Math.round(x / pitch), z))

    // A closest pair can also be a rack corner and the interior of a
    // pinion segment. Root corners are covered by the continuous base.
    const dx = x - prevX, dz = z - prevZ
    const first = Math.ceil((Math.min(x, prevX) - tipWidth - Math.max(0, gap)) / pitch)
    const last = Math.floor((Math.max(x, prevX) + tipWidth + Math.max(0, gap)) / pitch)
    for (let k = first; k <= last; k++) {
      const u = prevX - k * pitch
      const centre = -u / dx
      if (centre > 0 && centre < 1) gap = Math.min(gap, toothDistance(0, prevZ + centre * dz))
      for (let side = -1; side <= 1; side += 2) {
        // Inside a tooth the deepest point can fall on the bisector
        // between tip and flank, including when both endpoints are outside.
        const m = slope - 1 / cos
        const b = (tipWidth + m * (prevZ + 2) - side * u) / (side * dx - m * dz)
        if (b > 0 && b < 1) gap = Math.min(gap, toothDistance(u + b * dx, prevZ + b * dz))
        const corner = k * pitch + side * tipWidth
        const t = ((corner - prevX) * dx + (-2 - prevZ) * dz) / (dx * dx + dz * dz)
        if (t > 0 && t < 1) {
          gap = Math.min(gap, toothDistance(prevX + t * dx - k * pitch, prevZ + t * dz))
        }
      }
    }
  }
  return gap
}
