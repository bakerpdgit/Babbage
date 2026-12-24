# Ingress pickup and selector control

**[CONCEIVED]** This is a proposed way to reuse the two ingress clutches, the Mill rack bank and its zero stops. The digit spacing, two cam packs, fork geometry and concentrated read stroke belong to this construction.

## Watch the handoff

Open **Note G → Ingress pickup**. **Next I** finds a multiplication or dividend read. **Next J** finds a divisor read. Both pause at 18°, when the input has reached zero and the keys are gripped. Scrub through 13–30° to see the wheel, its rack and the pickup tongue return while the corresponding key stays in place.

Switch to **Selector cams** without moving the short slider. Orbit to see the knife edges riding the upper seven cams. **Next shift** runs the lower three cams. **Decade selector** shows the load at the far end of the control lines. Each cutaway hides surrounding hardware. Collision checks use **Full engine**.

## Force and motion path

1. The input fork couples one of the two sets of sixteen ingress sleeves to the shared pinions. Each zero pin encounters the blade on the decreasing turn. The geometric tangent determines the limit. The most a rack can move is nine pitches.
2. A stud on the back of each rack pushes a sliding dog. A projection on the dog runs between the two cheeks of the gate fork. In the open position the stud passes the dog without driving it.
3. The inclined links change the 16 mm spacing to 8 mm. Their vertical tongues occupy separate depth planes. A pushrod can slide up a tongue during a shift while still meeting its face at any of the seventeen settings.
4. The elbow on the other end of the pushrod advances a key. A pressure rail holds the keys against the travelling carrier. The input clutch stays seated until the return stroke has restored the ingress. The output clutch remains open during pickup.
5. Each released shoe comes to rest on a key or the zero rail. The locking comb takes the load before the arithmetic stroke. The counter setting uses the [one-pitch bolt](counters.md) on the first dog with both ingress clutches open.

The [pickup solver](../core/pickup.js) finds each cog click from the cut draw profile. The authoritative wheel digits change at detents. Intermediate angles come from residual rack travel. The [Mill](../core/mill.js) retains the actual full-draw distances when the pack stands at 13° and checks the clamped keys before a detent can be reused. A lost link moves the keys to a wrong distance, or not at all. The locking comb then finds a shoe between two of its teeth, or the figure is wrong.

## Control drive

The [face cam profiles](../core/selector-drive.js) are cut at 0.5° intervals. Between cuts, the follower is evaluated at the intersection of its radial plane and the chord between adjacent vertices. The [rendered mechanism](../geometry/selector-drive.js) uses the same cuts. The two shafts run separately. Each waits for the [command rails](spacers.md#drives-that-wait-for-the-command) and is in step with the crank from 15° to 345°. Its events before that come up to 6° later on the crank than the cams are cut. A shift operates the clutch, bolt and indexing capstan. A pickup operates the gate, input clutch, zero blades, drawbar, key clamp, return bail and locking comb.

The requested shift selects a signed winding ratio. A 12.8 mm index rise produces 3.2 mm of pull per requested place on a 4 mm input radius. The 10 mm pitch radius then moves the rack 8 mm per place. The clutch opens before the input returns to datum. A separate 6 mm follower stroke moves the return bail 60 mm.

## Checks and limits

Run `npm run audit:integrated` for all of the installed checks. The upper assembly inventory contains 12,920 solids. The [steam drive](steam.md) has a separate motion audit. The pickup audit covers both full-range shifts, the 17 loaded settings and a counter stroke. It uses 0.5° sampling for both full-range shifts, the counter and loaded positions 0, 7 and 16. The other settings are checked at eight event angles. The maximum-draw case exercises every key together. The retained test heads remain in place during loaded pickup checks. Position 7 uses mixed digits during subtraction.

| Check | Recorded count |
| --- | ---: |
| Rendered pickup and control poses | 4,450 |
| Cam rim and knife contacts | 44,500 |
| Engaged rack dogs | 3,815 |
| Ingress pin registrations | 2,672 |

The audit exposed conflicts between the extended pushrods and the index pinion, the highest travelling key and the gate line, and the returning cranks and the inclined links. The revised assembly uses longer keys, a higher gate connection and a relieved crank-side face on each inclined link.

Run `npm run audit:pickup` for the assembled pickup and control checks. The [audit](../audit/pickup.js) examines the rendered rack studs, dogs, fork cheeks, inclined links, tongues, pushrods, key clamps and selected zero pins. It intersects the actual cam rim vertices with the plane of the follower and checks the clearance of the follower arm. The collision pass checks the new hardware against adjacent solids, including the other bank and carry cranks. The [rigging inspection](rigging.md) checks tangent runs, sheaves, moving spring seats, actuator clearance and clutch engagement. The [decade](decade.md), [Mill](mill.md) and [transfer](transmission.md) audits cover the downstream mechanisms.

Cables pass around flanged sheaves and through loaded take-ups. Clutch faces select the cam pack and a sliding interposer selects I or J. Drum ratios and frictionless joints remain idealised. The [Mill clutch controls](routing.md) now reach the pack fork and shuttle. The [programme barrel](barrel.md) selects the stroke type. The dispatcher still requests the target decade. The model assumes adequate grip, a rigid frame and lossless transmissions. In particular, the short pickup interval needs a speed and load study before treating this layout as a buildable machine. Sampled clearance does not prove continuous non-interference or manufacturing tolerances.
