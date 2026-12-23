# Selector feasibility review

**[CONCEIVED]** The nominal drive completes the required travel in the [barrel sequence](barrel.md#timing-and-clearances). The present dimensions still require positive seating and controlled deceleration before a build at scale. No rated shaft speed follows from this review.

Run `npm run audit:feasibility -- 1` from the project root. The number is the assumed shaft speed in revolutions per minute. The [calculation](../audit/feasibility.js) writes `test-results/feasibility.json`. The exhibit's playback speed only controls simulation time. One rpm is an illustrative bench case.

## Lost motion on reversal

The flank relief in the model is 0.03 times the module per flank. At module 0.1 mm, reversal from one flank to the other takes 0.006 mm at the rack and 0.012 mm across each relieved pair. Starting at the rack, multiply the accumulated tangential gap by each successive driver-to-pinion ratio and add the next mesh gap. The winding radius and the last pinion pitch radius are both 1 mm.

| Winder | Stroke | Gain | Free reversal loss | Remaining travel |
| --- | ---: | ---: | ---: | ---: |
| Tray | 5 mm | 10 | 0.162 mm | 4.838 mm |
| Clamp | 1 mm | 16 | 0.180 mm | 0.820 mm |
| Lifting bail | 4 mm | 8 | 0.132 mm | 3.868 mm |
| Ordinary search | 36 mm | 24 | 0.276 mm | 35.724 mm |
| Late search | 36 mm | 48 | 0.540 mm | 35.460 mm |

These are full reversals starting unloaded on the wrong flank. They exclude bearing play, wear, shaft twist, manufacturing errors and line stretch. The clamp and late search previously lost 0.324 and 0.714 mm in this case. Doubling the clamp cam lift to 0.0625 mm and increasing the late search lift to 0.75 mm let us reduce both gains. Each drum now has an opposed strand and a compression spring to keep the teeth loaded on the same flank. The installed sweep checks spring length, winding sense and attachment. The solver assumes sufficient bias. To qualify it, measure the peak reflected inertia, friction and receiver load at the drum throughout withdrawal, then size the minimum spring tension to maintain contact and check the maximum load on the teeth and cam.

The differential needs its own allowance. Add the possible angular errors of the two change trains and three sun and planet contacts with the same sign, divide by two at the carrier and multiply by the 1.8 mm reel radius. The result is 0.02925 mm on the early slide and 0.03568 mm on the late slide. The straight 0.24 mm blade exactly fills a 0.24 mm slot. Either error can therefore prevent seating. If unconstrained, those displacements would give 0.702° and 0.321° of drum error. A stuck blade must prevent indexing. A tapered lead-in and compliant overtravel to a hard registration face are the next design changes to test. Simply widening the slot would introduce position uncertainty.

## Timing and acceleration

For a smooth commanded rise of L millimetres in T seconds, the displacement fraction is 3u² − 2u³ at fractional time u. Peak speed is 1.5L/T and peak acceleration is 6L/T². For an arc of A degrees at N rpm, T = A/(6N). At twice the speed, acceleration quadruples. The table uses the faster of the two strokes where a return is shorter.

| Movement at 1 rpm | Travel | Shaft interval | Nominal peak acceleration |
| --- | ---: | ---: | ---: |
| Previous late fence | 9 mm | 0.125° | 124.416 m/s² |
| Revised late fence | 9 mm | 1.5° | 0.864 m/s² |
| Late pilot amplifier output | 18 mm | 1.5° | 1.728 m/s² |
| Late tappet | 2 mm | 1° | 0.432 m/s² |
| Late search | 36 mm | 3.5° | 0.635 m/s² |
| Clamp | 1 mm | 0.375° | 1.536 m/s² |
| Register slide reset | 2.5 mm | 0.375° | 3.840 m/s² |

**Contact speeds matter separately.** The crossbar keeps travelling after a gauge meets its stop. Differentiating each actual cam chord on approach to all 28 intermediate stops gives a maximum at address 14, after 18.5 mm of travel. At 1 rpm this is 58.96 mm/s early and 92.54 mm/s late. Address 28 lies at the end of the stroke. The 6 mm reference and four key positions are included in the 28 intermediate heights. The model arrests each gauge instantly. Dissipating the late impact uniformly over even 0.1 mm would require about 42.8 m/s² of deceleration. That distance is an example, and there is no such buffer in the current stop. Instant pick-up at the index disc, slide pickup and velocity changes at the finite cam facets also preclude a finite peak impact estimate from the ideal animation.

The maximum follower pressure angles derived from the cut chords include 58.72° at the late fork, 57.72° at the late comb, 49.74° at the fence and 37.10° at the late search. The late fork can impose transverse guide force around 1.65 times the axial load before friction. Reducing rpm helps inertia but leaves this geometry unchanged. Review longer working arcs or enlarged base circles, follower radii and guide reactions. Changing the 282–318° driving arc would also require a new pitch scale.

## What the audit establishes

The [motion checks](../test/actuator.test.js) exercise broken drives, opposed bank pulls, missing pilot strokes, displaced guides, misaligned pins and a damaged cam. The [installed audit](../audit/actuator.js) measures the nominal geometry at the sampled poses. The [tooth sweep](../audit/teeth.js) bounds separation of the nominal cut outlines. None of these checks establishes force closure of a real sprung gear train. The branch takeoffs still idealise the conversion of a sensed contact into one of four retained cable settings. A physical build also needs cable stiffness and tension, winding-layer control, spring rates, materials, contact stresses, lubrication, inertia and a tolerance stack.
