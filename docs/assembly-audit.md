# Six-digit prototype · whole-assembly audit

**Disposition**  The current six-deck fixture passes the specified kinematic checks. The larger Note G exhibit remains a separate model. Replicating the decks or changing the transmission geometry requires a new run.

## Scope and results

The audit instantiates the actual Three.js carriage in Node. Only the lettering material is replaced. Both gear configurations are built from scratch. Every visible mesh becomes an obstacle or a member of a named moving body.

| Inventory | Addition | Subtraction |
|---|---:|---:|
| Visible meshes | 1,272 | 1,291 |
| Fixed obstacles | 424 | 431 |
| Assigned to mechanisms | 848 | 860 |
| Observed to change transform or spring length | 836 | 848 |
| Fixed occupied space on a mechanism | 12 | 12 |

A mesh is a rendering element. One physical component may include several meshes. The 12 remaining entries in each configuration have fixed envelopes for specific reasons.

- The two arcs and two straight runs of the belt occupy a fixed path while belt material circulates.
- The units sector turns about a concentric cylindrical trunnion. The journal volume stays fixed.
- No digit below the units can send in a carry. The units carrier, latch pin, socket, jaw, key, stem and return spring stay parked. Other decks exercise these linkages.

The run checked **20,272 poses and 20,248 intervening intervals**. There were **zero reported overlaps and zero unresolved pairs**. The separate headless check at 0.1° covered 43,404 poses and 11,853,010 contact and registration checks. Counts describe different checks on overlapping cases and should not be added together.

| Stroke | Expected register or stop | What it exercises |
|---|---|---|
| 099999 + 000001 | 100000 | Five simultaneous carries |
| 100000 − 000001 | 099999 | Five simultaneous borrows |
| 009090 + 001010 | 010100 | Separate warnings |
| 123456 + 234321 | 357777 | Different rack pickup times |
| 000000 + 999999 | 999999 | Maximum forward stroke |
| 999999 − 999999 | 000000 | Maximum reversing stroke |
| 099999 + 111111 | 211110 | Five direct warnings |
| 600000 − 111111 | 488889 | Five direct borrow warnings |
| 999999 + 000001 | Overflow | Propagated top carry |
| 000000 − 000001 | Underflow | Propagated top borrow |
| 900000 + 100000 | Overflow | Direct top carry |
| 000000 − 100000 | Underflow | Direct top borrow |

Each runs with clearing and restoration. The **16 successful strokes** include 0° and 360°, with final register and lock checks. The **eight limit cases** inspect the last legal approach to 314.9999° and require the solver to signal a limit at 315°. There is no normal return stroke after a limit fault. Deliberate missing-part and jam experiments are tested separately.

## What changed

| Finding | Correction |
|---|---|
| The upper shaft passed through solid caps, uprights and crossbars | Bored journals and relieved frame ends |
| Clutch pushrods crossed the descending rods | Offset descending rods with a clear path around the moving pushrods |
| Solid crossheads occupied the same space as their transverse pins | Open, opposed clevis cheeks with room for the minor displacement of each arc |
| The warning rocker swept through both its followers | Separate rocker plane below the slides and two perpendicular pin slots |
| Spring ends extended into their seats | Spring lengths measured between seat faces and a bored warning-slide bush |
| Detent and trip guides intruded into the moving slides | Open ways, adjusted limits and a supported trip heel |
| Bridge retainers caught the rods and probe assembly | Relieved jaw edges, a bored probe guide and a fork around the driving rod |
| The warning catch descended while its collar was still passing | The catch seats at the latched position and lifts clear on release |

## How to reproduce

Run from the repository root with Node 22.14 or newer and dependencies installed.

```sh
npm test
npm run audit:bench
npm run audit:assembly
npm run build
```

The whole-assembly command produces `test-results/assembly.json` with the run matrix, counters and any offending pair and interval, and `test-results/assembly.csv` with one line per mesh per configuration. These generated files are ignored by Git. For a finer interval grid use `node scripts/assembly.js 0.1` followed by `node scripts/inventory.js`. Rerun the default command to reproduce the counts above.

## How the checks work

1. **Inventory.** [Scene traversal](../audit/scene.js) records the home transform of every visible leaf. Unregistered movement, changed visibility and motion within a nominally rigid group cause a failure. The spring length and telescoping link are explicit deformations. Round pins can turn about their own axes. Faces within a single rigid assembly and pairs of fixed frame fittings are excluded from relative-motion testing.
2. **Intervals.** [The sweep](../audit/sweep.js) splits motion at a maximum spacing of 0.5°, with additional boundaries at dwell ends, exact tooth stops, half-pitch sensor peaks, crank extrema and either side of snap events. It combines endpoint bounds for monotone slides and expands rotating boxes for the arc outside the chord. Swept annuli account for bore space. The model uses a numerical tolerance of 0.00001 mm.
3. **Potential collisions.** [Contact rules](../audit/contacts.js) check co-moving faces on specified axes, disk followers against their radial contact equation, and working gear and cam pairs against their prescribed positions. An overlapping swept envelope that cannot be resolved by a rule fails the audit, even if both endpoints are clear.
4. **Profiles.** [Gear tests](../test/gears.test.js) compare opposing tooth edges through a pitch, including the reversing pair, sector entry and withdrawal. [Cam tests](../test/cams.test.js) independently check all nine cut variants at 0.05° against the roller and crosshead. These tests are required alongside the assembly sweep.
5. **Negative controls.** [Assembly regressions](../test/whole-assembly.test.js) deliberately move an unregistered fitting, disturb a rigid mounting, fill a bearing bore, introduce a thin obstacle between two clear endpoints and perturb a coupled pair. Other tests remove drive parts, block a rack and displace individual contacts.

## Limits of the result

This is an engineering check of the proposed [CONCEIVED] mechanism under ideal kinematic constraints. It relies on the stated motion laws, analytic contact models, numerical tolerances and sampled tooth and cam profiles. It is not a formal proof of continuous triangle-level clearance or a manufacturing sign-off. It does not establish a positive machining allowance at every contact, spring fatigue life, elastic deformation, belt slip, friction, inertia or required handwheel torque. The tested configurations do not exhaust all six-digit operand pairs.
