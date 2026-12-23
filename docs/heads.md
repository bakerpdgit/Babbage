# Comparator and counter head drives

**[CONCEIVED]** This is a proposed takeoff for the Note G exhibit. The dimensions, cams and timing belong to this model. The [head drive](../core/heads.js) operates without Three.js. The [installed components](../geometry/heads.js) use the same cuts and drum angles.

## Inspect a stroke

Choose **Note G → Reader camshaft**. **Compare** finds the next arithmetic comparison, including equal pairs. **Counter** finds the next J or Q sensing stroke outside the preliminary divisor scan. Both stop at 180°. The short slider shows lift from the parking position and the proportion of clamp travel. Amber marks the raised cams selected for the stroke.

On a fresh published pass, **Compare** reaches I[15] and J[15]. Move back to 40° to see 128 mm of take-up, then advance to 180° for the full 248 mm. Switch to **Balance beam** to watch the pin drop clear. For a blocked example reset and use **Counter** to reach J[0]. Switch to **Zero & nine** and follow the two tips as the clamp holds their reading. **Counter wheels** follows the later one-tooth stroke. **Full engine** shows the connection back to the shaft below the steam flywheel.

## Power and timing

The [crank extension](train.md) feeds a flexible shaft that turns the overhead shaft once per revolution. The shaft runs in three journal bearings. Each of the 33 discs has 720 radial cuts, a 9 mm base circle and a 1.5 mm lift. Between cuts the solver intersects a radial line with the flank, with constant radius on a circular dwell. A sprung knife follows each disc. The discs turn continuously with the shaft, but only the selected outputs transmit motion.

Six winding drums have a 32 mm pitch circumference. An index dog admits a 40 to 1 speed increase for 82° of the turn. That provides about 291.56 mm of available line travel, enough for the highest Q station at 267.8 mm from home. The selected drum stops at its own row, with an ideal slipping clutch taking the excess. Rewind uses a 64 to 1 increase. The shortest rewind window of 52° supplies about 295.82 mm. The free strand, witness pin, spindle and carriage all follow the resulting angle.

| Input interval | Comparison | J or Q sensing |
| --- | --- | --- |
| 4–86° | Index four shoe forks from the previous position | Lift one head to a settled wheel |
| 90–150° | Two buffered bails drive the shoes against the collar lands | Twin tapes approach the pin on separate tracks |
| 150–180° | Brake the balance at the measured tilt | Seat the slide clamp and latch the reading |
| 180–210° | Slide the rigid pin down 3 mm inside its bush | Start returning the feelers under lock |
| 210–270° | Unload the bails and read the retained tilt | Read the retained slides at 240° |
| 270–360° | Rewind a completed scan at 274–326°, release the brake at 300–315°, centre the beam and reinsert the pin | For a blocked or divisor test open the latch at 270–285°, clear by 300° and rewind at 304–356° |

Equal places above the last comparison keep their heights for the next index stroke. A permitted J or Q reading stays clamped with the tips clear throughout the arithmetic turn. During the count turn the head holds until 210°, unlocks by 225°, clears the slides by 240° and returns over 244–326°. The [pitch stop](counters.md) remains a separate part of the one-tooth drive. A live quotient overflow can trip the steam stop before the normal parking sequence.

## Verification and limits

Run `node --test test/heads.test.js` to exercise the drive, fault injection and displaced geometry. Run `npm run audit:heads` to generate `test-results/heads.json`. The [installed audit](../audit/heads.js) is one of the [integrated checks](rigging.md#recorded-coverage).

The sweep covers 263 new parts in 17 strokes. Nine strokes use half-degree increments, including both tilt extremes, an equal pair, a blank stop, high J and Q tests and counts, and a divisor test. Eight use event angles, including retained readings during loaded arithmetic. The 6,777 assembled poses give 223,641 disc and knife registrations. The audit measures the crank handoff, shaft phase, follower flank and spring clearance, line tangency, drum rotation, fork seating, pin, brake, tape and clamp contacts. It traces contact paths into the surrounding machine at four phases per stroke. A marker originally crossed a frame member by 0.05 mm on the J stroke. The witness pins now sit on the opposite drum faces.

Two additional checks cover motion between samples. The first encloses each of the six markers in the annulus swept by a full revolution and checks it against the installed assembly at rest. The second sweeps 28 travelling parts through their entire vertical lift against fixed obstacles and guides in the retracted configuration. Regression tests restore the old J marker position and place an obstacle midway up its lift. Both faults must be detected.

A separate integration test checks the first example of each stroke in the published single pass, distinguishing transfer destinations and reset banks. It adds ten phases for each of 35 cases plus the three steam cutoff poses. These 353 checks are separate from the head sweep report.

Only pairs involving the new drive are checked here. The other sweeps check the surrounding mechanisms, including the [Mill clutch cams](routing.md) sharing this shaft. The flexible shaft uses consecutive tube ring bounds. Sliding contacts and bores use nominal dimensions. These sampled checks cannot certify continuous clearance or fabrication tolerances.

The [programme barrel](barrel.md) selects the test. The stroke dispatcher still requests head position and row. The enclosed increase gears, selector dogs, slipping clutches, pawl internals, beam centring return and local tape reels are kinematic constraints. The winding model assumes a constant radius, tensioned return and no cable build-up. The flexible shaft transmits rotation without torsional lag. The model does not establish clutch grip, bearing loads, spring forces, inertia or safe operating speed.
