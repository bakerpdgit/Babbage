# Operation-card reader and Mill selector

**[CONCEIVED]** The operation prism has a dedicated ten-pin head. Six short pins check that the operation and [variable](variable.md) cards are in step. Four long pins can press the addition, subtraction, multiplication and division keys. The dimensions and coding describe this exhibit.

## Try the mechanism

1. Open **Note G → Operation card** and choose **Read card 04**. The left column reads the card number with weights 1, 2, 4, 8, 16 and 32 from the top. A single punch beneath ÷ selects division.
2. Choose **Operation keys**. Scrub from 210° to 255°. Follow the long pin at the right. Its cap presses the little brass wing on the division slide. The other three pins stop at the paper.
3. Continue to 270°. The red locking bar has descended behind the division dog. Choose **Withdraw** to inspect the selector at 330°. The pin has left the sheet. The selected key is still 2.80 mm forward.
4. Switch between **Published** and **Corrected** and read again. Both versions divide. Only the two addresses on the variable card change.
5. To test the other train, edit operation 4 in the table, choose ×, save and read it again. The punch and the selected slide move one place left. Reset the deck to restore Note G.

The **Operation card** view hides the press to expose the perforations. **Operation keys** hides neighbouring sheets and upper guides and makes the press plates translucent. **Card prisms** shows the installed assembly.

## From paper to arithmetic

The [common press](../core/variable.js) solves pin travel against the same holes used to cut the [visible sheet](../geometry/variable.js). The two reader heads share the indexing interval. Each has its own detent, perforated prism, extraction plate, return springs, guides and interlocks.

The operation head is centred on X = 221 mm. Its [four slides](../geometry/operation.js) run parallel to the long pins. The front of a long pin cap starts at Z = 63.50 mm relative to the upper spindle. The wing is at Z = 55 mm. A paper stop permits 7.87 mm of travel, leaving 0.63 mm of clearance. A hole permits 11.30 mm and drives the key through the last 2.80 mm. A dog on that key moves from Z = 60–61 mm to Z = 57.20–58.20 mm. The locking bar descends into the gap at Z = 58.20–59.60 mm.

| Shaft phase | Selector action |
| --- | --- |
| 0–30° | Raise the locking bar clear of the previous dog |
| 30–45° | Return the previously selected key with the common comb |
| 30–60° | Withdraw the locating pins, then the comb |
| 60–180° | Turn both prisms with the feelers clear |
| 180–210° | Seat the locating pins |
| 210–255° | Advance the sensing pins and prove that exactly one key has reached its stop |
| 255–270° | Lower the locking bar and compare the card numbers |
| 270–285° | Hold the reading |
| 285–330° | Retract the feelers with the key still held |
| 330–360° | Verify the output, then admit the first Store transfer |

The [selector](../core/operation.js) reads the seated key from its displacement. The output rod meets an entry lug on the [programme barrel](barrel.md). Its seated comb selects the sign treatment and arithmetic sequence. The [machine](../core/machine.js) also uses the selected track to choose the working registers to reset. It checks the held selection before each subsequent mechanical stop. The next index stroke releases the dog. A valid but wrongly punched operator executes the wrong arithmetic. A blank or double punch arrests the machine.

## Verification

Run `node --test test/operation.test.js`, `npm run audit:operation` or `npm run audit:integrated`. The [tests](../test/operation.test.js) keep the published division in the deck and change only the punch pattern on the fourth operation sheet. They check that V11 receives 16, 2, 63 or 1.2857142857143 for 9 and 7. Other cases cover card mismatch, blocked or trapped pins, loss of individual linkages, displaced meshes, loss of selection during a transfer and replay across withdrawal and reset.

The [installed sweep](../audit/operation.js) checks all 120 card strokes of the published bootstrap, and the first Store pose after each. In 84 of them the card is executed. In the other 36 it only passes on the way to a landing card. It samples the first turn for each operator and both types of backing move every half degree. Other turns use the 22 press events. It inspects 6,954 poses, 69,540 pin positions, 27,816 key positions and 1,968 locked contacts. The 120 cards comprise 34 additions, 36 subtractions, 26 multiplications and 24 divisions. The retained selection is also checked on 14,602 other strokes.

The first sweep found the short card-number pins had been given the same reach as the operator pins. The fourth number pin fouled the front guide. Number pins now end at 26 mm and only the four operator pins extend to 38 mm. The sweep measures both lengths and checks the actual stems and caps against the selector solids. It also checks the installed head and chain envelopes against the neighbouring assemblies.

## Limits

Four cranked rods transmit the key settings to the drum. The internal decoder and remote Mill drives use ideal constraints. The [rear shaft takeoff](barrel.md#power-from-the-common-crank) drives the drum. The cams for the press, latch and reset comb and the conditional card backing remain open. The [number reader](number.md) now supplies the starting values. The eight visible links on each train represent a longer deck. The sampled checks cannot establish continuous clearance, tolerances, wear, spring forces or paper strength.
