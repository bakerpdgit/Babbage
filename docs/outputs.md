# Mill decision linkages

**[CONCEIVED]** The [headless solver](../core/outputs.js) and the [installed mechanism](../geometry/outputs.js) share the same displacements. The [rear probes](rear.md) supply the input. The [Mill](finish.md) takes one of two limited rack strokes when the corresponding interposer has seated.

## Watch the contacts

Start in **Note G** with the single pass. Use **Reset** to start each search at the beginning.

1. In **Sign differential**, compare **Direct J** and **Reverse J**. At 270° the feelers have withdrawn. The slides still hold their readings. Scrub back through 240–180° to lift the shoes clear, then through 30–0° to see the subtraction selector return.
2. In **Result sign → Zero test**, watch the bar travel while the fingers approach. A single nonzero digit is enough to move it through its full stroke. The zero position blocks a minus turn.
3. In **Stop cams**, choose **Round cam** or **Minus cam**. Both cams rotate on the same shaft. The copper spacer moves into the selected path. Scrub from 0° to 30° to see the selected output lift, then to 240° to see the return and withdrawal. Use **Output stops** to see the other end of each line at the crossbars.

## Inputs and selection

The I and J sign slides stop at 1.55 or 2.30 mm. The midpoint is 1.925 mm. A 6 mm crank on J engages opposed pins in two slotted yokes. The second table therefore moves to 3.85 mm minus the first table's displacement. For subtraction the shoe crosses 12 mm to this table before the beam descends. I always uses its own table.

The beam has a sliding centre and studs 50 mm apart. Its rise measures the mean of the two throws. Its tilt measures their difference. A difference of 0.75 mm indicates opposed effective signs. Multiplication and division use this indication directly. Addition and subtraction with opposed signs use the [magnitude comparison](comparator.md) to choose the effective sign of the larger operand. The sign setting remains clamped through arithmetic and any rounding stroke.

On the accumulator, a zero pin limits a slide to 12.35 mm. Each of sixteen toes can displace the common decision bar by up to 0.65 mm. The farthest slide determines the travel. The minus latch needs both a negative sign request and a displaced bar. On P and Q, the guard trip sits at 1.625 mm between the two groups of possible throws. Values 5 through 9 admit the rounding spacer.

| Shaft interval | Motion |
| --- | --- |
| 0–30° of sign sensing | Choose the J table with the shoes raised |
| 180–240° | Seat both shoes on the captured readings |
| 270–285° of guard or zero sensing | Test the held reading. The [bolt bail](spacers.md) then lets the selected finger in while the cam is on its base circle |
| 0–30° of the following output turn | The cam presses the lifter 1.5 mm. A 2∶1 displacement gain raises the bolt 3 mm |
| 30–180° | Hold the stop during draw and return. Rounding limits draw to one pitch and minus to five |
| 180–210°, then 210–222° | Return the lifter before the bail fetches the finger back |
| 300–315° of the final consuming turn | Lift the sign shoes before erasing the slides. Return the J selector at 345–360° |

## If a part is missing

- **A sign slide, the beam or its pivot:** the crosshead comes to rest between its two lands, and no bolt can enter it.
- **A toe, the decision bar or its line:** a figure in that place no longer asks for a minus. The result prints without its sign.
- **The guard line of P or Q:** the result is never rounded up. Without the latch of the rounding bolt it always is.
- **The core of a bolt:** the crossbar goes on to its full travel instead of stopping after one unit.

## Verification

Run `node --test test/outputs.test.js test/finish.test.js` for sign combinations, the zero veto, all guard digits, stroke timing, lost links and displaced meshes. Run `npm run audit:outputs` for the [installed sweep](../audit/outputs.js), or `npm run audit:integrated` for [all eighteen reports](rigging.md#recorded-coverage).

The dedicated sweep adds 117 parts and checks 6,135 poses. Seven strokes use half-degree sampling. A further 26 use 22 event positions each. The audit also takes twelve samples from each of 43 service cases encountered during a published single pass. There were 196 observations of a crossbar seated at its stop. The counts include repeated configurations.

Checks cover interference against installed neighbours, full rack travel envelopes, yoke pin registration, beam seating, individual toe overlap, line endpoints, cam phase and knife contact, spring height, spacers, lugs and crossbar stops. At six positions per dedicated stroke a contact graph looks for parts with no path to the installed assembly. An initial check found takeoff rods crossing guides and a J sleeve crossing a control line. The rods now pass below the clamps and the sleeve passes above the crossing.

## Model limits

The slide contacts and cam profiles constrain the motion. The mechanism assumes rigid guides and lossless transmission through the sheaths. Receiver internals, including the guard trip, sign selection, zero veto, latch returns and two-to-one levers, are ideal constraints. The [programme barrel](barrel.md) supplies the selector command and timing of release. Its connection to the receiver is ideal.

The collision checks use sampled contacts and geometric envelopes. A contact path does not establish load-bearing support. Free play, elastic deflection, spring forces, continuous clearance between samples and fabrication tolerances remain unverified.
