# Selector feasibility review

**[CONCEIVED]** The nominal drive completes the required travel in the [barrel sequence](barrel.md#timing-and-clearances). The [pitch locks](barrel.md#pitch-locks), sprung gauge noses and step-up levers answer the three main findings of the first review. Spring rates, loads and tolerances are still open. No rated shaft speed follows from this review.

Run `npm run audit:feasibility -- 1` from the project root. The number is the assumed shaft speed in revolutions per minute. The [calculation](../audit/feasibility.js) writes `test-results/feasibility.json`. The exhibit's playback speed only controls simulation time. One rpm is an illustrative bench case.

## Lost motion on reversal

The flank relief in the model is 0.03 times the module per flank. At module 0.1 mm, reversal from one flank to the other takes 0.006 mm at the rack and 0.012 mm across each relieved pair. Starting at the rack, multiply the accumulated tangential gap by each successive driver-to-pinion ratio and add the next mesh gap. The winding radius and the last pinion pitch radius are both 1 mm.

| Winder | Stroke | Gain | Free reversal loss | Remaining travel |
| --- | ---: | ---: | ---: | ---: |
| Tray | 5 mm | 10 | 0.162 mm | 4.838 mm |
| Clamp | 1 mm | 16 | 0.180 mm | 0.820 mm |
| Lifting bail | 4 mm | 8 | 0.132 mm | 3.868 mm |
| Ordinary search | 36.5 mm | 24 | 0.276 mm | 36.224 mm |
| Late search | 36.5 mm | 48 | 0.540 mm | 35.960 mm |

These are full reversals starting unloaded on the wrong flank. They exclude bearing play, wear, shaft twist, manufacturing errors and line stretch. The clamp and late search previously lost 0.324 and 0.714 mm in this case. Doubling the clamp cam lift to 0.0625 mm and increasing the late search lift to 0.75 mm let us reduce both gains. Each drum now has an opposed strand and a compression spring to keep the teeth loaded on the same flank. The installed sweep checks spring length, winding sense and attachment. The solver assumes sufficient bias. To qualify it, measure the peak reflected inertia, friction and receiver load at the drum throughout withdrawal, then size the minimum spring tension to maintain contact and check the maximum load on the teeth and cam.

The differential needs its own allowance. Add the possible angular errors of the two change trains and three sun and planet contacts with the same sign, divide by two at the carrier and multiply by the 1.8 mm reel radius. The result is 0.02925 mm on the early slide and 0.03568 mm on the late slide. If unconstrained, those displacements would give 0.702° and 0.321° of drum error. The first blade was as wide as its slot, so either error could stop it seating. The tapered blade enters when the error is under 0.08 mm. The shoe is measured from the scale, so the worst case is both errors opposed. That leaves 0.0215 mm of margin on the early slide and 0.0086 mm on the late one. **The late margin is small.** Wear that adds an eighth to the late play would use it up, and the lock would then stop the barrel instead of indexing it wrongly.

## Timing and acceleration

For a smooth commanded rise of L millimetres in T seconds, the displacement fraction is 3u² − 2u³ at fractional time u. Peak speed is 1.5L/T and peak acceleration is 6L/T². For an arc of A degrees at N rpm, T = A/(6N). At twice the speed, acceleration quadruples. The table uses the faster of the two strokes where a return is shorter.

| Movement at 1 rpm | Travel | Shaft interval | Nominal peak acceleration |
| --- | ---: | ---: | ---: |
| Previous late fence | 9 mm | 0.125° | 124.416 m/s² |
| Revised late fence | 9 mm | 1.5° | 0.864 m/s² |
| Late pilot amplifier output | 18 mm | 1.5° | 1.728 m/s² |
| Late tappet | 2 mm | 1° | 0.432 m/s² |
| Late search | 36.5 mm | 3.5° | 0.644 m/s² |
| Late pitch lock | 0.7 mm | 0.5° | 0.605 m/s² |
| Clamp | 1 mm | 0.375° | 1.536 m/s² |
| Register slide reset | 2.5 mm | 0.375° | 3.840 m/s² |

**Contact speeds matter separately.** The crossbar keeps travelling after a gauge meets its stop. Differentiating each actual cam chord on approach to all 29 stops gives a maximum at address 14, after 18 mm of travel. At 1 rpm this is 59.7 mm/s early and 93.9 mm/s late. The sprung nose then slows the gauge over 0.5 mm. The largest deceleration on that cushion is 3.6 m/s² early and 8.8 m/s² late. It rises with the square of the shaft speed, so 3 rpm gives 79 m/s² on the late bank. Instant pick-up at the index disc, slide pickup and velocity changes at the finite cam facets still preclude a finite peak impact estimate there.

The follower pressure angles derived from the cut chords are now 29.3° at the late fork, 29.2° at the late comb and 26.2° at the late lock. They were 58.7° and 57.7° at the fork and comb before the step-up levers. The steepest that remain are 54.6° at the bail, 49.7° at the tray and at both fence cams, 41.6° at the tappet cams and 40.6° at the late bolt. Those followers have small lifts. Review their guide reactions once the loads are known. Changing the 282–318° driving arc would also require a new pitch scale.

## What the audit establishes

The [motion checks](../test/actuator.test.js) exercise broken drives, opposed bank pulls, missing pilot strokes, displaced guides, misaligned pins and a damaged cam. The [installed audit](../audit/actuator.js) measures the nominal geometry at the sampled poses. The [tooth sweep](../audit/teeth.js) bounds separation of the nominal cut outlines. None of these checks establishes force closure of a real sprung gear train. The branch takeoffs still idealise the conversion of a sensed contact into one of four retained cable settings. A physical build also needs cable stiffness and tension, winding-layer control, spring rates, materials, contact stresses, lubrication, inertia and a tolerance stack.
