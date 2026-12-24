# Steam trip recovery and rear probe drive

**[CONCEIVED]** These are proposed linkages for the Note G exhibit. Their timing, proportions and controls are design choices for this machine.

## Recover a stopped engine

Choose **Note G → Steam trip**, select Carry, Product or Quotient and press **Run test**. The machine pauses at 255° with a keeper under the cap. Press **Turbo** or **Play** to close the stop. A terminal carry stops at 315°. The two auxiliary trips stop at 270°.

1. **Bar to rest** moves the viewpoint to the handwheel on the exposed end of the crank extension. A spring pin retains the closed valve. Hand rotation takes the remaining 45° or 90° to unload the trip gear. The ram and keeper return over 315–342°. The cap stays up until the keeper clears and descends over 342–354°.
2. **Lift pin** returns the viewpoint to the valve. With the crank parked at 360°, the release rod lifts the pin clear of the stem. The stem returns 2 mm, then the pin settles onto its surface. The near guide and post are hidden only in this cutaway.
3. **Back to deck** starts the unmodified programme from its initial conditions. The original failed calculation cannot advance, print or write back its invalid result. Reset and timeline rewind still reconstruct an earlier state for inspection.

The [barring sequence](../core/limits.js) checks for a seated trip and closed regulator. The [transmission](../core/control-train.js) separates the dog position from the retained stem position. The spring pin has 0.2 mm of engagement. The next 30 units of manual input after barring are divided equally between raising the pin, returning the stem and lowering the pin. They add no shaft rotation. The simulated operator supplies the effort. Steam stays isolated until the end, and the regulator remains closed afterwards.

## Follow a probe

Choose **Probe camshaft → Read signs** or **Test zero**. Amber discs identify selected followers on lift. **Sign selector**, **Rounding guard** and **Result sign** show individual contacts. Use the short slider to compare the approach, clamping and return at the same wheel setting.

A flexible shaft turns back from the end of the [reader shaft](heads.md). It drives a second shaft on three bearings with 20 discs in five banks. Each bank has approach, capture, unlock and clearing profiles cut at half-degree intervals. The [drive solver](../core/rear.js) reads the radial lift from the profiles. [Sliding fingers](spacers.md) couple the discs of one command. The [installed gear](../geometry/rear.js) uses the same profiles with the opposite winding because the shaft returns along X.

| Shaft phase | What moves |
| --- | --- |
| 30–150° | A 1.5 mm input gives 2.5 mm of free travel at the sign and guard probes or 13 mm at the zero comb. Each spring absorbs its own overrun. |
| 150–180° | Clamp the measuring slides against the settled tips. |
| 180–270° | The plungers return. Only the held positions feed the sign, rounding and zero decisions. |
| 285–300° | Release the selected latch after its final use. |
| 300–335° | Return the freed slides to their start positions. |

The I and J probes test the sign collars independently. Their readings remain clamped during arithmetic. The P and Q probes test the first discarded wheel. A guard of five or above holds the slide through a rounding stroke. On A the common bar pushes sixteen spring fingers. A zero pin limits its finger to 12.35 mm. A free finger reaches 13 mm. The retained slides are read against a 12.675 mm threshold. See [Mill output](finish.md) for the resulting decisions.

## Collision checks

Run `node --test test/rear.test.js` and `npm run audit:rear`. The [installed sweep](../audit/rear.js) writes `test-results/rear.json` and is included in `npm run audit:integrated`.

The rear assembly adds 283 solids. The sweep covers 4,045 poses with 80,900 cam registrations. It includes four full sensing strokes at 0.5°, three further sensing cases at event angles, three trip recoveries, and 40 service cases sampled at twelve phases each. The audit checks the shaft connections, cam cuts, spring envelopes, contact endpoints, retained slides, barring rim and trip pin. It includes the cutaway parts hidden in close views. The support check traces contact paths at selected stops.

The first fit fouled the frame at the brake return and grazed the slide guides at the probe springs. A loaded transfer and a V11 reset then revealed collisions with a rear pillar and the P rods. The pillar now stands at X −225 mm. The P rods descend at X −214 mm and reach the probe at X −194 mm below the crossbar. Both crossbars are also checked over their full nine-pitch travel against the new hardware.

## Limits

The mechanism is kinematic. The model assumes rigid guides, a tensioned flexible drive, ideal direction-changing levers inside the elbows, internal pawls, a cap detent and a spring return inside the stop valve. The operator's sequence interlocks the release. There is no separately modelled lock from the crank to the knob. The [programme barrel](barrel.md) selects the active bank and requests release. The [output linkages](outputs.md) connect these probes to the differential, zero bar and cam-driven bolts. The [clutch controls](routing.md) take the sign and order readings to the Mill. The receiver internals and transmission from the comb remain idealised. The checks do not establish continuous clearance of all moving surfaces, real forces, boiler safety, braking distance or suitability for fabrication.
