# Note G steam drive

**[CONCEIVED]** The [Science Museum Group](https://collection.sciencemuseumgroup.org.uk/objects/co62248/punched-cards-for-babbages-analytical-engine) describes a steam-powered Analytical Engine. The arrangement, geometry, operating sequence and gauge here are a proposal for the exhibit. The independent six-digit **Carriage** still has a handwheel and belt.

## Try it

1. Switch to **Note G** and choose **Steam engine**. This hides the upper engine and slows fast playback to one revolution per second. Choose ¼ rev/s to see the motion more closely.
2. Press **Play**. The red regulator handle turns and steam travels through the copper manifold to the two oscillating cylinders. The brass rings move with the rocking cylinder bodies. Spent steam leaves through the two exhausts.
3. Press **Pause**. Admission shuts and an ideal brake holds the shaft exactly. Watch the gauge. Residual firing raises the simulated pressure, the sprung valve beside the dome lifts, a short plume appears and the needle falls. The virtual fire then banks and the valve reseats.
4. Select **Main shaft** to follow the crankshaft to the two equal friction cones below the plinth. A bored bearing guides the vertical shaft up to the control spindle. Return to **Full engine** to see the assembly in place.
5. Use **Cog click**, **Cycle** or **Operation** with Step. Drag the short slider to inspect a single turn. The lower timeline still follows the whole programme.

## Power and time

The [drive](../core/steam.js) has two double-acting cylinders with a 16 mm throw, quartered on a shaft with a 58 mm radius flywheel. Each cylinder swivels on its trunnion so the piston rod stays aligned with the wrist pin. The other cylinder provides leverage at dead centre. Port reversal is ideal at each end of travel. The marked rim replaces the unsupported cycle drum.

The regulator takes a quarter second to open. The solver integrates admission over that interval and checks the loaded path and available driving effort. Equal pitch radii turn clockwise motion viewed from the front into positive spindle motion. An ideal intermittent coupling in the top of the bore allows the [selector's seating dwell](rigging.md). Speed is a playback setting. A high setting advances many simulation turns per displayed frame and can make the wheel appear stationary or turn backwards.

Pressure is a relative reading for demonstration. The model starts charged, opens relief at 90% and begins reseating at 74%. The valve spring compresses through 3 mm. The heat source, admission and exhaust terms use exhibit time. While paused only the pressure, valve, gauge and discharge can continue changing. The short and long sliders inspect mechanical time. Seeking across a checkpoint can restore the charged supply. A full snapshot retains the actual supply state.

Step, Turbo and headless replay use ideal metered pulses with no elapsed boiler time. They require pressure and an intact drive. They use the same tooth stops and register transitions. The continuous runner uses the regulator and an imposed speed. The simulation assumes adequate pressure at the selected speed once the drive has positive effort. It does not integrate inertia, traction limits, real steam flow or the work required by the entire machine. This is an educational animation and kinematic solver. It cannot predict safe boiler operation.

## Checks and remaining work

The [crank control train](train.md) extends the common shaft beyond the front bearing. A latched trip closes a separate valve in the vertical supply pipe. Its cam, cable and valve checks span both assemblies and are recorded in `train.json`. The [barring gear and release pin](rear.md) have a separate recovery sweep.

Run `npm run audit:steam` for [drive inspection](../audit/steam.js), or `npm run audit:integrated` for the full set of reports. [Fault and regression tests](../test/steam.test.js) also run with `npm test`.

| Measurement | Result |
| --- | ---: |
| Plant solids excluding vapour | 250 |
| Poses from 0° to 360° at 0.5° | 721 |
| Wrist and big-end registrations | 1,442 |
| Minimum piston to end cover | 5 mm |
| Minimum tyre to engine bed | 6 mm |

The inspection checks attachment to the foundation by bounding-box reachability at assembly. It measures bearing axes, piston travel, cone geometry and spindle alignment. Moving bodies are checked against their neighbours, allowing designated joints. The drive occupies a separate space below and forward of the upper assembly. The audit checks that partition and the plinth bore at the interface. The transmission audit covers the upper assembly separately. These tests can find a detached regulator or a displaced rod. They cannot prove every surface touches correctly or certify continuous clearance.

Detailed steam passages, a physical brake, the intermittent coupling internals, downstream takeoffs for all Store and Mill controls and the programme reader linkages remain open. The [handover](progress.md) distinguishes the input drive from the decisions still supplied by the sequencer.
