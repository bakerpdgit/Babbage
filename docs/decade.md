# Decade selector

**[CONCEIVED]** This is a proposed transmission for the split Mill. Its 8 mm index spacing, sloping links and clutch sequence are design choices for this model.

## Follow a shift

In **Note G**, choose **Decade selector** and press **Next shift**. At 165° the first shift is halfway from position 0 to 1. The crossing takes place with the rack stops parked and the bolt withdrawn. Scrub the short slider to 270° to see the next slot align, then to 315° to seat the bolt. The cutaway hides the bearing plate and surrounding machinery to expose the split pinion. Both racks remain visible. Return to **Full engine** to see the installed assembly.

Press **Next stops** to pause at full draw. The first multiplication uses a nonzero digit at offset 13. Amber rods indicate nonzero stops while locked. Scrub back to 15° and then advance to 45°, 60° and 105° to inspect key setting, shoe contact, locking and rack contact.

## Drive path

The master sequencer requests a position between 0 and 16. The input clutch seats during 0–15° and carries the load while the index bolt retracts over 15–60°. The spindle then turns the two preloaded halves of a ten-tooth pinion. Its pitch radius of 10 mm gives 8 mm of rack travel per 0.8 radian. A full lift is 128 mm. The shaft stops at 270°, the bolt enters the aligned slot by 315° and the clutch releases by 330°. Only a locked lift can select the next stroke.

Sixteen horizontal keys move with the lift rack. A key's height selects the shoe opposite it. For each input figure, one 36° wheel step sets the key by 2π mm. On a [counter stroke](counters.md), the raised bolt on the first dog sets the first key to one pitch. The 32 fixed shoe levels are 8 mm apart. The lower sixteen links fan out to the 16 mm spacing of the Mill racks. The upper sixteen run in the opposite direction to the product racks. The control barrel was moved 52 mm along X with its reader assembly to make room for the lock comb.

| Arithmetic shaft phase | Selector action |
| --- | --- |
| 0–13° | Seat the ingress clutch, engage the dogs and read to zero. |
| 13–30° | Clamp the keys by 18°, then restore the ingress from 21° to 30°. |
| 30–45° | Withdraw the dogs and release the return bail. Each shoe follows the bail until it meets a key or the common zero rail. |
| 45–60° | Drop the locking teeth behind the shoes. Each position must be an integral pitch. |
| 60–165° | The rods limit rack draw. The lock stays down through the complete return. |
| 165–210° | Raise the locks, park the shoes and withdraw the keys in that order. |

[The solver](../core/decade.js) derives the selected inputs from face heights and the stop distances from the key positions. [The Mill](../core/mill.js) checks those distances against the requested stroke before committing a digit. The arithmetic path uses the same stop constraints during normal playback and Turbo. If a shoe is missing its rack runs on to the end. A lost key lets its shoe pass to the zero rail. Without the locking comb the shoes give way and every rack runs on. The separate P and Q output taps used for rounding are fixed offsets.

## Integrated audit

Run `npm run audit:decade` to regenerate `test-results/decade.json`. The [audit](../audit/decade.js) checks the assembled engine with the cutaway disabled. Its measured contacts use the rendered instance matrices. The clearance check compares overlapping sloping webs at both ends of their common depth interval. The separation is linear in depth, so the thick webs must maintain the same order across that interval.

| Test | Recorded coverage |
| --- | ---: |
| Start and end combinations including dwells | 289 |
| Kinematic samples at 0.5° | 208,369 |
| Rendered poses | 4,605 |
| Pinion flank registrations | 9,210 |
| Locked shoe positions | 29,664 |
| Rack ends against stops | 9,520 |

Both full-range shifts and loaded strokes at positions 0, 7 and 16 are inspected at half-degree intervals. The other fourteen settings are inspected at the Mill's event angles. The [transmission audit](transmission.md) checks the parked selector against moving Store and Mill hardware. The [Mill audit](mill.md) exercises the carriage and split relay. The tests deliberately move a guide into a key and misalign individual parts to check detection.

The [ingress pickup and face cams](pickup.md) drive the travelling keys, clutch, spindle, bolt, lock and return bail. The sequencer requests a cam pack and gearing. The [drive collar and interposers](rigging.md) must seat to transmit the motion. The pitch stop actuator, telescoping drives and shoe bias are kinematic constraints. The audit does not prove continuous triangle clearance, spring preload, clutch torque, or safe operation of a fabricated mechanism.
