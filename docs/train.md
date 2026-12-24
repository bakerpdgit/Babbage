# Crank cams and automatic steam trip

**[CONCEIVED]** This is a proposed control train for the exhibit. It uses a crank extension, knife followers and sheathed push-pull controls. It is not a claim about the construction of Babbage's original engine.

## Inspect it in Note G

1. Select **Crank cams**, choose a register and press **Next reset**. Scrub the cycle back to 0°. A spacer enters the drive, the profile raises the follower, and the selected comb advances. P selects two followers for its two stacks.
2. Choose **End catches**, select Carry, Product or Quotient and press **Run test**. The shaft stops for inspection at 255° with the keeper under the cap. The readout identifies the source of the trip.
3. Switch to **Crank cams** or **Steam trip** without leaving the trial. The latter view hides the near guide cheek to show the sliding dog. Step by cog click to the stop. In a carry trial the dog is already up while the wire withdraws. In a product or quotient trial the valve closes before any further arithmetic.
4. Use **Back to deck** to restart the original programme. Rewinding to a point before the trip also reconstructs the untripped supply path. The regulator and the boiler pressure relief have their own movements.

## Power and selection

The crank journal ends at Z 315 mm. A coaxial extension carries fourteen profiled discs between two bearings. Each disc has a 19 mm base radius, a 3 mm bore radius and 720 angular intervals per revolution. The [headless solver](../core/control-train.js) takes the shaft angle from the steam drive and intersects a radial follower with the chords of the rising and falling flanks. Constant-radius dwells are ideal arcs.

Each output has a sliding spacer. It fills a 5 mm gap between the follower and a cable button. The [supervising barrel](supervisor.md) moves the spacers of the combs, the cap lines move those of the keepers, and two feelers move those of the strikers. The closing slide needs none. An unselected follower can make its complete stroke without hitting the button. A seated spacer transmits the full stroke. Spring returns oppose the follower and the cable button separately. The selected output throws pass through [fixed guides](../core/circuits.js) to the installed parts. Each exposed end shortens as the other lengthens. An unselected pusher at I or J can separate from the comb when the transfer or pickup actuator moves it.

| Discs | Actuation | Rise | Travel |
| --- | --- | --- | ---: |
| 1–8 | I, J, P low, P high, Q, V6, V7, V11 | 6–30° | 4 mm |
| 9–10 | Width and quotient strikers | 185–240° | 2 mm |
| 11–12 | A and P keepers | 240–255° | 2 mm |
| 13 | Bail of the two limit feelers | 150–180° | 2 mm |
| 14 | Closing slide for every trip | 255–315° | 2 mm |

The reset blades stay in place until after clutch release. They withdraw between 210° and 240°. Q has a rigid sliding comb. Each of its seventeen toes connects to a side post by a link above the pin. The post runs between guides at top and bottom. Raising the upper band by 0.5 mm cleared the highest link.

## What actually trips the valve?

**Product width.** A tapered point bears on the face of the comparison pointer, 30 mm from the beam pivot. At the 180° dwell, equality puts the face at Z 147.8 mm. A one-place excess advances the face by over 0.52 mm. The receiver threshold corresponds to Z 148.06 mm.

**Quotient.** A tab on the moving nine slide contacts a vertical fence across the head's travel. A nine leaves this slide at home. Other digits displace it 1.2 mm. The receiver threshold is halfway between the two positions.

Both receiver heads have a lost-motion spring and a small plate. From 150° a [bail](spacers.md#the-two-limits) lets a feeler go in past each plate. If the plate is in the way, the feeler stops and its spacer stays clear of the striker cam. A feeler that has passed its plate stays there when the receiver follows the returning probe, so the trip is not cancelled. The line of a test lifts its striker only through a key, which the command for that test pushes in.

**Keeper and cut-off.** Either the raised terminal wire or the striker pushes the cap up. A cable from the flag then inserts the keeper spacer. The keeper moves under the cap and its side lug raises a dog at a separate valve in the common steam supply. Either keeper can lift this dog. The closing slide passes over a lowered dog without touching the valve stem. When the dog is raised the same slide depresses the stem by 2 mm, closing the series stop. The [steam drive](../core/steam.js) latches off and rejects further admission and stepping pulses. A connection which is broken leaves the valve open, and the engine then runs past its limit. See [reset and overflow](reset.md) for the trial operands and wheel states.

## If a part is missing

- **Without its cam, shoe, line or spacer** a comb never comes in. Its wheels then find no stop at zero.
- **Without its return spring** a follower stays up. Its spacer meets it at the next change and cannot get in.
- **Without the spring at its far end** a comb stays where it was last pushed.
- **Without the plate of a receiver** its feeler always goes in. The valve then shuts at a figure which is within the limit.

## Evidence and limits

Run `node --test test/train.test.js` for the [fault and replay tests](../test/train.test.js). They take out the shaft, bearing, followers, spacers, cables, springs, pickups, keeper outputs, dog and valve, and check what follows. They also displace rendered components to check that the inspection detects the change.

Run `npm run audit:train` for the [combined inspection](../audit/train.js) and `npm run audit:integrated` for [the full set of reports](rigging.md#recorded-coverage). This mechanism spans the upper and steam assemblies, so it has its own inventory. The inspection uses the full engine view, including the valve cheek hidden in the close-up.

The combined sweep covers 221 control train parts and 19 guided lines. The feelers, their bail and the keys have [an audit of their own](../audit/limits.js) with 42 more. Its 18 strokes cover 4,859 poses and 68,026 cam contacts. P and Q resets, both terminal wires, both auxiliary trips and a loaded pickup use half-degree samples. Other reset banks, three beam readings and three Q head heights use event samples. The inspection measures the crank handoff, disc and knife positions, spring envelope, cable travel, sensing contacts, keeper and closing stroke. It also checks guide tubes by bounding consecutive rings of their rendered surfaces. The rest-position support test looks for a contact path into the assembled machine.

The internal valve, return forces, rigid guides and cable transmission use ideal constraints. Cable friction, buckling, bend fatigue, anchorage strength, response time and braking distance remain unverified. The shaft stops at the computed seat position. A [barring wheel and release pin](rear.md) now rearm the trip. Rewinding still reconstructs a previous state. Mechanical programme sequencing remains open. Sampling does not certify continuous clearance or suitability for fabrication.
