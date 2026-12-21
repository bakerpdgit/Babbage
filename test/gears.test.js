import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  gearGeometry, rackGeometry, meshClearance, sectorGeometry,
  rackPreload, sectorPreload, rackContact
} from '../geometry/gears.js'

const pitch = 2 * Math.PI
const initial = Math.PI / 10
const gear = gearGeometry()
const rack = rackGeometry()

// Recover the actual boundary edges from the upper rim of side triangles.
function rim(geometry) {
  const p = geometry.getAttribute('position')
  const edges = []
  for (let i = 0; i < p.count; i += 3) {
    const top = [i, i + 1, i + 2].filter(j => p.getY(j) > 0)
    if (top.length === 2) edges.push(top.map(j => [p.getX(j), p.getZ(j)]))
  }
  return edges
}

test('pinion and rack dimensions, orientation and nominal tip clearances', () => {
  const radii = rim(gear).flat().map(([x, z]) => Math.hypot(x, z))
  const root = Math.min(...radii.filter(r => r > 3))
  const profile = rim(rack).flat()
  const zs = profile.map(p => p[1])
  assert.ok(Math.abs(Math.min(...radii) - 2.2) < 1e-6)
  assert.ok(Math.abs(root - 7.5) < 1e-6)
  assert.ok(Math.abs(10 + Math.min(...zs) - root - 0.5) < 1e-6)
  assert.ok(Math.abs(10 + Math.max(...zs.filter(z => z < 4)) - Math.max(...radii) - 0.5) < 1e-6)
  assert.ok(rim(gear).flat().some(([x, z]) => x === 0 && z === 12))
  assert.equal(Math.max(...zs), 4.5)
  assert.equal(profile.filter(([x, z]) => Math.abs(x) < 1 && z === -2).length, 4)
  rack.computeBoundingBox()
  assert.ok(Math.abs(rack.boundingBox.max.x - 13 * Math.PI) < 2e-6)
  assert.ok(Math.abs(rack.boundingBox.min.x + 13 * Math.PI) < 2e-6)
  for (const mesh of [gear, rack]) {
    mesh.computeBoundingBox()
    assert.equal(mesh.boundingBox.min.y, -1.5)
    assert.equal(mesh.boundingBox.max.y, 1.5)
  }
})

// Independent check against the triangles. On each common X interval the
// difference of the two linear profiles has its minimum at an endpoint.
const pinionEdges = rim(gear)
const rackEdges = rim(rack).filter(([[x, z], [u]]) => x !== u && z < 4)
function verticalGap(angle, travel) {
  const c = Math.cos(angle), s = Math.sin(angle)
  let gap = Infinity
  for (const [[x, z], [u, v]] of pinionEdges) {
    const y0 = c * z - s * x - 10, y1 = c * v - s * u - 10
    if (Math.max(y0, y1) < -3) continue
    const x0 = c * x + s * z - travel, x1 = c * u + s * v - travel
    for (const [[a, b], [d, e]] of rackEdges) {
      const lo = Math.max(Math.min(x0, x1), Math.min(a, d))
      const hi = Math.min(Math.max(x0, x1), Math.max(a, d))
      if (hi < lo) continue
      for (const t of [lo, hi]) {
        const surface = b + (e - b) * (t - a) / (d - a)
        const tooth = x0 === x1 ? Math.max(y0, y1) : y0 + (y1 - y0) * (t - x0) / (x1 - x0)
        gap = Math.min(gap, surface - tooth)
      }
    }
  }
  return gap
}

test('swept mesh remains clear through one pitch in 0.1 degree steps', () => {
  for (let i = 0; i <= 360; i++) {
    const travel = i * pitch / 360
    const angle = initial + travel / 10
    const gap = meshClearance(angle, travel)
    assert.ok(gap > 0.0519 && gap < 0.0523, `step ${i}, gap ${gap}`)
    const vertical = verticalGap(angle, travel)
    assert.ok(vertical > 0.051 && vertical < 0.105, `step ${i}, vertical gap ${vertical}`)
  }
})

test('incorrect phase and reduced centre distance cause interference', () => {
  assert.ok(meshClearance(0, 0) < 0)
  assert.ok(verticalGap(0, 0) < 0)
  assert.ok(meshClearance(initial, 0, 9.5) < 0)
})

test('split pinion takes up backlash on both flanks over a full pitch', () => {
  assert.equal(rackPreload, 0.006)
  for (let i = 0; i <= 360; i++) {
    const travel = i * pitch / 360
    const angle = initial + travel / 10
    const { negative, positive } = rackContact(angle, travel)
    assert.ok(Math.abs(negative) < 1e-12 && Math.abs(positive) < 1e-12)
    for (const sign of [-1, 1]) {
      const loaded = angle + sign * rackPreload
      const gap = meshClearance(loaded, travel)
      assert.ok(gap >= -1e-10 && gap < 0.001, `step ${i}, flank ${sign}, gap ${gap}`)
      const vertical = verticalGap(loaded, travel)
      assert.ok(vertical >= -2e-6 && vertical < 0.002, `rim gap ${vertical}`)
    }
  }
})

test('lost preload, shaft displacement and phase errors are detectable', () => {
  const free = rackContact(initial, 0, 10, 0)
  assert.ok(free.negative > 0.0519 && free.positive > 0.0519)
  const slip = rackContact(initial + 0.001, 0)
  assert.ok(slip.negative > 0.008 && slip.positive < -0.008)
  for (const sign of [-1, 1]) {
    const distance = 10 + sign * 0.1
    const gaps = rackContact(initial, 0, distance)
    for (const value of Object.values(gaps)) assert.ok(Math.abs(value - sign * 0.05) < 1e-12)
    for (const preload of [-rackPreload, rackPreload]) {
      assert.ok(sign * meshClearance(initial + preload, 0, distance) > 0.049)
    }
  }
})

// The secondary gearing is horizontal. Sweep actual opposing edges,
// including the radial entry stroke and both signs of the carry.
test('split carry sector approaches, drives in either direction and withdraws',()=>{
  const half = sectorGeometry({depth: 0.55})
  half.computeBoundingBox()
  assert.ok(Math.abs(half.boundingBox.max.y - 0.275) < 1e-6)
  assert.equal(sectorPreload, 0.012)
  const sector=rim(half)
  function facing(edges,angle,x,side) {
    const c=Math.cos(angle),s=Math.sin(angle)
    return edges.map(pair=>pair.map(([u,v])=>[x+c*u+s*v,c*v-s*u]))
      .filter(([[a],[b]])=>side>0?Math.max(a,b)>7.9:Math.min(a,b)<12.1)
  }
  function crosses([[a,b],[c,d]],[[u,v],[x,y]]){
    if(Math.max(b,d)<Math.min(v,y)||Math.max(v,y)<Math.min(b,d))return false
    const orient=(ax,ay,bx,by,cx,cy)=>(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
    return orient(a,b,c,d,u,v)*orient(a,b,c,d,x,y)<0 &&
      orient(u,v,x,y,a,b)*orient(u,v,x,y,c,d)<0
  }
  function distance([x,y], [[a,b],[c,d]]) {
    const u=c-a, v=d-b
    const t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v)))
    return Math.hypot(x-a-t*u,y-b-t*v)
  }
  // Exact nearest edge distance within the 0.01 mm contact band.
  function check(angle, offset, separation,reverse=false) {
    const a=facing(pinionEdges,initial+angle+(reverse?offset/2:0),0,1)
    const b=facing(reverse?pinionEdges:sector,-angle+(reverse?offset/2:offset),20+separation,-1)
    let gap=0.01
    for (const e of a) for (const f of b) {
      if (Math.max(e[0][0],e[1][0])+gap < Math.min(f[0][0],f[1][0]) ||
          Math.max(f[0][0],f[1][0])+gap < Math.min(e[0][0],e[1][0]) ||
          Math.max(e[0][1],e[1][1])+gap < Math.min(f[0][1],f[1][1]) ||
          Math.max(f[0][1],f[1][1])+gap < Math.min(e[0][1],e[1][1])) continue
      if (crosses(e,f)) return -1
      gap=Math.min(gap,distance(e[0],f),distance(e[1],f),distance(f[0],e),distance(f[1],e))
    }
    return gap
  }
  for(const offset of [-sectorPreload,sectorPreload]) {
    // Both halves are preloaded in the reversing pair. Rotate the pair
    // into the same coordinate system as the sector fixture (swap sides).
    for(let i=0;i<=360;i++){
      const gap=check(i*Math.PI/1800,offset,0,true)
      assert.ok(gap>=0&&gap<.0015,'reverse idler '+i+' gap '+gap)
    }
    for(let i=-360;i<=360;i++){
      const angle=i*Math.PI/1800
      const gap=check(angle,offset,0)
      assert.ok(gap>=0 && gap<0.0015, `step ${i}, preload ${offset}, gap ${gap}`)
    }
    for (const angle of [0, -pitch/10, pitch/10]) {
      for(let i=1;i<=100;i++) assert.ok(check(angle,offset,i/20)>0.0015)
      assert.equal(check(angle,offset,-0.05),-1)
    }
  }
})
