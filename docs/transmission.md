# Store–Mill transmission

**[HISTORICAL]** The programme reads decimal Store axes into the Mill and returns results to the Store. A reading may consume or restore its source. The design below is **[CONCEIVED]**, including the opposed racks, shared sign level, dimensions, drive timing and clutches.

## Drive path

The 17 Store axes face the Mill across 160 mm. Each decimal place has a Store rack at Z = −96 mm and a Mill rack at Z = 44 mm. Two copper crossbars join their backs. Each rigid frame slides along X by up to nine pitches in either direction. Three pairs of stationary guides support the frames. Store gears mesh on the rear side and Mill gears on the front, so the same translation gives opposite rotations.

Each column has loose ten-tooth split pinions. Their neutral angles account for the actual column spacing. Each half takes up 0.06 mm of backlash at the pitch radius. The chosen source and receiver each close a 0.30 mm clutch gap. Unselected pinions turn freely while the sleeves retain their digits. On the cutaway the other sleeves and frame are hidden. The black stroke rotates with a selected sleeve and the label stays upright.

| Shaft angle | Transfer action |
| --- | --- |
| 0–30° | Insert the source catch comb and close the home jaw opposite the direction of travel. |
| 30–60° | Seat the two selected clutch stacks. |
| 60–180° | Move each slide to its source zero stop. One pitch of 2π mm turns both coupled sleeves by 36° in opposite directions. |
| 180–210° | Release the receiving clutch. A clearing read also releases the source. |
| 210–255° | Hold the drawbars stationary. Withdraw the catches by 240°. |
| 255–315° | Return the slides home. A restoring read keeps the source coupled. |
| 315–345° | Release the remaining clutch. |
| 345–360° | Open the home jaw. |

The seventeenth level carries sign. Positive requires no motion and negative travels five pitches. The highest quotient wheel shares this level. Q[0] is the guard at the bottom of the stack. The Q clutches stay open during transfers. When an operation writes several destinations, the accumulator restores between copies and clears on the last write.

## Selector and draw gear

Choose **Note G → Fork & zero stop → Next transfer**. The first operand is V2. At 45° the fork has travelled halfway. By 90° the units pin has reached the blade and the longer strokes can continue. At 225° the blade is withdrawing. Switch to **Return drive** and drag between 255° and 315° to see the drive reverse. In this view the short slider reports the displacement of the common drawbar and how far it has slipped relative to the chosen row.

Each of the 20 transfer stations has a selector rod and a radial catch comb. The rod carries 17 pairs of tines. They bear between the clutch face and the upper lip of a rotating thrust groove. A hexagonal sliding socket passes rotation to the hub while the fork stays aligned with the rod. The receiving clutch opens before reversal. Only the restoring source clutch remains seated.

The zero pin follows a 9.75 mm radius on the upper flange. The arresting face is one pin radius from the zero line. The solver finds the decreasing-angle tangent from the source pin's starting position. A zero wheel is already there. Each blade withdraws by 4 mm before the return. A sign wheel follows the same contact rule.

A reversing split pinion drives the top rack, spine and 17 steel drawbars. At zero the source catch arrests the coupled slide. The drawbar continues through a slipping shoe on the crossbar. On reversal the shoe carries that row back until the crossbar meets the home jaw. The remaining travel slips through the shoe. The resisting jaw is selected according to the direction of transfer. The opposite jaw clears a nine-pitch stroke by about 0.45 mm.

## When a part is missing

The solver has one model for every rack. It is the same for transfers, the Mill, the reset and the printer.

| Question | Parts which answer it | If one is missing |
| --- | --- | --- |
| Does the crosshead take the rack along? | Drawbar, shoe, crossbar | The rack stays at home, and its wheels with it. |
| Does a stop meet the source wheel at zero? | Zero pin, catch, catch rail | The rack runs on for nine pitches. The receiver takes a nine. |
| Is the clutch of the source closed? | Clutch, fork, groove, rod, selector | The wheel keeps its figure, cannot stop the rack, and the receiver takes a nine. |
| Is the clutch of the receiver closed? | The same parts at the receiver | The rack makes its stroke, but the receiver stays at zero. |

Without the drive pinion or the crosshead no rack moves at all. Without the return drive the racks are still out when the home jaws close, and the engine stops there. Without the home jaws the racks run back too far and take a restored wheel with them.

A wrong figure travels on until something is out of place because of it, such as a wheel which is not empty when the next number arrives. Otherwise it is printed.

## Checks

Run `npm run audit:transmission` from the project root. It writes `test-results/transmission.json` and `test-results/transmission.csv`. The CSV lists each visible assembled mesh or instance with its motion class, home centre, half-extents, radius and bore in mm. The audit exits unsuccessfully on an unexplained overlap, a missing required contact or a pose outside its assigned motion.

Run `node --test test/transmission.test.js test/transfer-drive.test.js test/engine-clearance.test.js` for the focused checks. Run `npm test` for the entire regression suite and `npm run test:browser` for the interactive path.

- The headless preflight checks split flank contact, full pinion coverage, guide support and crossbar clearances. The shortest rack-end reserve is approximately 0.99 mm at Q after allowing for the maximum radial reach of the teeth. The smallest lateral margin between a crossbar foot and a guide is approximately 3.45 mm.
- Each transfer resolves the selected ports, clutch seating and signed pitch motion before committing wheel detents. No check asks whether the parts are there. [A missing part](#when-a-part-is-missing) changes how far a rack or a wheel goes.
- The [part register](../core/parts.js) gives each clutch, fork, stop and shoe a name of its own, and a [test](../test/ablation.test.js) compares the names with the number of drawn solids.
- Tests exercise 17 Store addresses × three routes × two return modes. They check every unselected register during a bootstrap run, sweep the pinion offsets and test misalignment, excessive or missing preload, missing couplings and blocked guides.
- The geometry tests check the actual Three.js transforms of both rack banks, ties, feet, rivets, split pinions and clutch plates. Full-travel bounding boxes cover the slides against the adjacent guides and direct frame meshes. Separate tests check the quotient rack against the sign wheels and the upper product bank against the drum.

## Whole-assembly audit

The upper assembly contributed 12,931 solids, including 2,501 fixed obstacles (with the parked [variable](variable.md), [operation](operation.md) and [number](number.md) readers), 155 [reset and limit](reset.md) parts, 122 [sign and rounding](finish.md) parts, 169 [counter](counters.md) parts, 321 [comparator](comparator.md) parts, 618 [decade selector](decade.md) parts and 763 [pickup and control](pickup.md) parts. The [barrel audit](barrel.md) covers the drum, key rods and comb separately. The inventory includes adjacent hardware and individual instanced parts. The Mill sectors remain parked during transfers. The [Mill audit](mill.md) covers their arithmetic stroke. The [steam audit](steam.md) checks the plant and spindle handoff separately. Cutaway annotations are excluded. Static-to-static fit is outside the motion audit.

The audit applies full-stroke bounds to translating solids, annular envelopes to the orbiting pins and radial envelopes to the wheels. It checks moving against stationary parts and other moving parts. Remaining candidates require a specific contact or relative-motion test. These include the split mesh, matched hex profiles, pin against blade, crossbar against jaw, relative travel of a shoe and parts constrained to parallel motion. The coordinate comparison tolerance is 0.00005 mm for the renderer’s single-precision matrices.

All 102 address, direction and restore combinations passed. The script examined 74,766 kinematic poses at half-degree intervals plus exact stops. It checked the actual Three.js transforms at 14 phases per combination, 1,428 assembled poses in total. No unresolved overlaps remained. A regression test deliberately puts the pinion support back in the path of the second crossbar and checks that the audit catches it. Another displaces a fork from its groove.

The first sweep exposed interference at a support, selector rods, catch guides and the top rack end. The support moved 6 mm, the selector rods were narrowed, the comb received a clear lower seat, and the spine was relieved at the rack heel. The drum trim now uses annular hoops.

## Model boundary

The [Store selector](address.md) now moves the rods of the Store columns. The sequencer still commands the indexed pinion angle, the Mill rods, the catch comb and the jaw positions. Their upstream connection to the programme barrel remains ideal. The model assumes grip while free, controlled slip at a stop, sufficient clutch torque and rigid parts. It does not solve preload, frictional heating, impact, deflection, wear or manufacturing tolerances. The pinion contact law uses ideal profiles and the screen uses lower-resolution teeth at a distance. Swept envelopes and sampled transforms do not establish continuous triangle-level clearance or fabrication readiness.
