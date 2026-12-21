// [CONCEIVED] Two independently preloaded flanks on a split pinion.
// The ideal involute relation is independent of scene tessellation.
export const pitch=2*Math.PI
export const tooth=Math.PI/5

export const pressureAngle=Math.PI/6
export const flankRelief=module=>.03*module
const radius=pitch/tooth
export const rackPreload=flankRelief(2)/radius
export const sectorPreload=2*rackPreload

export function rackContact(angleRadians,rackTravelMm,centreDistance=radius,preload=rackPreload){
  const phase=radius*(angleRadians-tooth/2)-rackTravelMm
  const slip=(phase-pitch*Math.round(phase/pitch))*Math.cos(pressureAngle)
  const gap=(rackPreload-preload)*radius*Math.cos(pressureAngle)+
    (centreDistance-radius)*Math.sin(pressureAngle)
  return {negative:gap+slip,positive:gap-slip}
}
