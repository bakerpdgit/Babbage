# Selector drive and control lines

**[CONCEIVED]** The two cam packs, selectable clutches, wire runs and spring rates are proposed engineering choices. They are separate from the historical principles of decimal storage, repeated addition and anticipating carriage.

## Inspect the drive

In **Note G**, choose the following cameras. Use the short slider to follow one shaft revolution. A cutaway hides neighbouring machinery. Return to **Full engine** to see the installation.

| Camera | What to try |
| --- | --- |
| Drive clutch | **Next shift** seats the lower face. **Next pickup** seats the upper one. Scrub back to 0° to see both open. |
| Ingress selector | **Next I** and **Next J** pause while the wheels are read. Follow the two long slide bars to the pads above the selected clutch and blade plungers. |
| Cable tensioners | **Next shift** shows the index cable paying out. At 270° its tension reaches its minimum. The readout follows the line with the greatest travel. |
| Selector cams | Compare the lower three indexing cams with the upper seven pickup cams. Orbit to see their followers and return springs. |

## Drive selection

The collar has 1.4 mm clearance to each pack in neutral. A fork moves the collar before the input turns. The fork waits for the fence of the command rails and moves from 5° to 6.5° of the master revolution. The driven angle remains at 0° until then. It rejoins master phase at 15°, leaves it at 345° and finishes rotating at 353.5°. The fork can then return to neutral. The two faces cannot transmit simultaneously.

The same dwell positions the ingress shuttle. Travel of −4.4 mm aligns the I pads and +2.5 mm aligns the J pads. A [floating beam](keys.md#the-two-long-beams) of the Mill keys moves it. Both pairs miss the plungers during a counter stroke. The seat and blade crossbars descend independently by 0.3 mm and 4 mm. Vertical slots let the shared shuttle move the two pad bars sideways without forcing them to descend together. Each of the four plungers has a captive spring.

## Cables, sheaves and springs

The [line solver](../core/rigging.js) trims the straight runs at the quarter-circle tangency points. For radius r, a bend replaces 2r of straight line with πr/2 of wrap. The ten primary lines have 58 sheaves. Two additional sheaves turn the blade pulls at I and J. Most pitch radii are 1.35 mm. The short lock connection uses 0.72 mm at its last bend. The wire radius is 0.09 mm.

The follower pays out line as its cam rises. A take-up spring acts on the travelling seat along the rising run. The spring above the follower maintains contact as the cam falls. At a follower rise of h mm, the following linear model gives forces in newtons at the input.

| Part | Free length | Installed length | Rate | Force |
| --- | ---: | ---: | ---: | ---: |
| Take-up | 37 mm | 18 + h mm | 0.18 N/mm | 0.18 × (19 − h) |
| Follower return | 23 mm | 16.6 − h mm | 0.75 N/mm | 0.75 × (6.4 + h) |

The return margin is the follower force less cable tension. The minimum is 1.38 N at rest. Minimum tension is 1.116 N at maximum index rise. The solver stops on coil bind and on loss of preload.

A lost part leaves the line where the other parts would put it. The follower pays the line out and the take-up spring draws it on. A line which has lost its hold on the follower therefore runs out to the end of its stroke and stays there. Without its take-up spring, or without the arm at its far end, it moves nothing.

These margins omit load-side work and transmission losses.

## Verification

Run `npm run audit:integrated` to regenerate the assembled reports. The [rigging checks](../audit/rigging.js) use actual instance matrices to check pulley rotation, pin bores, cord endpoints, wrap placement, total line length, clutch gaps, moving spring seats and selected plungers. The flanges extend beyond the cord radius. An overlap of the flange envelope with an adjacent tangent run is accepted only on that sheave's own route. The overhead gantry is modelled as a rigid casting.

The regression tests break individual cables, pulleys, return springs and selector parts. They also displace a rendered sheave and rescale a wire. The packed collision search is compared with an exhaustive box-pair search on the control hardware and a sample of its neighbours.

### Recorded coverage

| Report in `test-results/` | Coverage |
| --- | --- |
| [`barrel.json`](barrel.md) | 410 barrel and 2,802 drive and decoder parts, 48 transitions, 68,340 poses, 5,016 lug contacts, 546,720 main cam readings, 341,700 decoder cam readings, 7,140 roller contacts, 2,323,560 gear checks, 273,360 pilot cam readings and 434 extra Mill handoff poses |
| [`number.json`](number.md) | 26 reads and settings, 11,261 poses, 2,060,763 pin positions, 213,959 stop positions and 286 transmission checks |
| [`operation.json`](operation.md) | 120 reads, 6,954 poses, 69,540 pin inspections, 27,816 key checks and 1,968 latch seats |
| [`variable.json`](variable.md) | 121 card reads, 5,458 poses, 654,960 pin inspections and 14,520 individual latch readings |
| [`routing.json`](routing.md) | 147 additional parts, 66 cases and 6,890 poses across eight cam paths and the pack and shuttle controls |
| [`outputs.json`](outputs.md) | 117 additional parts, 6,135 poses, 33 dedicated strokes, 43 service cases and 196 stop contacts |
| [`rear.json`](rear.md) | 283 additional parts, 4,045 poses, 80,900 cam registrations and three manual trip recoveries |
| [`heads.json`](heads.md) | 263 additional drive parts, 6,777 poses and 223,641 cam contacts during indexing, capture, withdrawal and release |
| [`train.json`](train.md) | 4,859 poses, 20 guided lines, 68,026 cam contacts and four automatic trips across the upper assembly and the steam plant |
| [`reset.json`](reset.md) | 5,404 poses across seven reset routes and four limit trips, including 5,165 pin and blade contact observations |
| [`finish.json`](finish.md) | 4,463 poses including 292 rear probe contacts, 915 zero pin contacts and 182 stop registrations |
| [`counter.json`](counters.md) | 3,236 poses across 35 sensing and 33 count strokes |
| [`steam.json`](steam.md) | 721 poses and 1,442 joint checks |
| [`comparator.json`](comparator.md) | 4,165 poses and 1,937 measured plunger contacts |
| `transmission.json` | 12,920 upper assembly solids excluding the separately audited drum and card gear, 102 routes, 74,766 kinematic samples and 1,428 rendered poses |
| `mill.json` | 7,370 rendered poses over ten addition and subtraction cases, including a carry and a borrow across the split between banks |
| `decade.json` | 289 start and end combinations, 208,369 kinematic samples and 4,605 rendered poses |
| `pickup.json` | 20 strokes, 4,450 rendered poses, 44,500 cam contacts and 267,000 sheave checks |
| [`card-drive.json`](cards.md) | 1,203 additional parts, 5,760 poses, 144,000 cam contacts and 126,720 pin positions |
| [`address.json`](address.md) | 807 additional parts, 8,640 poses, 24,480 stop positions and 4,002 seated lugs |
| [`backing.json`](backing.md) | 360 additional parts, 10,800 poses and 75,600 landing nose readings |
| [`keys.json`](keys.md) | 82 additional parts, a proof of 10,488 rails against their blades, and 46 strokes |
| [`countdown.json`](countdown.md) | 316 additional parts, 31,023 knife contacts, 72,387 wire ends and 732 pin readings |
| [`supervisor.json`](supervisor.md) | 1,096 additional parts, 17,904 poses, 71,616 knife contacts and 78,637 lug contacts |
| [`printer.json`](printer.md) | 102 additional parts, 4,320 poses, 7,701 type faces, 2,160 readings of the accumulator's fork, stop and sign wheel |

The pickup pass sweeps both full-range shifts, three loaded settings (0, 7 and 16) and a quotient count in 0.5° increments, including extra event angles. Each of the other fourteen settings contributes eight event poses. Each pose checks all 60 sheaves, including those on the stationary pack. The lowest measured spring margins round to 1.116 N of cable tension and 1.380 N of follower contact force under the assumptions above.

## Model boundary

The [steam drive](steam.md) supplies the master input. The [Mill clutch controls](routing.md) transmit the requested pack and ingress selections. The [barrel](barrel.md) selects the stroke and the dispatcher requests its target decade. The fork, collar and shuttle transmit the chosen motion through ideal rigid guides and seated contacts. The draw, index and bail reductions use fixed or selected winding ratios. Internal reduction gearing, cable layering on drums and a physical programme-barrel linkage to the selection commands remain unresolved.

The force model assumes frictionless bearings, an inextensible cord, no slip and linear springs. Coil clearance is checked against solid height and radial envelopes. Individual turns are a visual approximation. This is a sampled kinematic audit. Continuous surface clearance, fatigue, inertial loads, spring sizing and fabrication tolerances remain open.
