# Countdown wheels

A division counts down three times: the decade of the divisor, the row of the divisor under test, and the place that the comparator looks at. These counts used to be numbers in the solver. Three ratchet wheels over the reader shaft now hold them. The design is **[CONCEIVED]**.

Choose **Countdown wheels** in the Note G view list. **Next count** stops where a pawl has moved its wheel by a tooth. **Wheel goes home** stops where a raised click has let a wheel run back.

| Wheel | Starts at | Teeth | Steps | Goes home |
| --- | ---: | ---: | --- | --- |
| Decade | 17 | 18 | *Down* | *Top* |
| Row | 15 | 16 | *Divisor*, when the row holds a zero | *Signs* |
| Place | 31 | 36 | *Compare* | After an unequal pair, or at the end of a scan |

## One turn of a wheel

1. **A cam lifts a tappet once in every turn.** Two slides stand over it, one for the pawl and one for the click. On its own, the tappet reaches neither.
2. **A spacer couples one of them.** The command rails push the spacers in by [sheathed lines](supervisor.md#command-rails). A spring draws each one out again.
3. **The pawl turns the wheel by one tooth.** The click holds it there while the tappet goes down.
4. **Or the click lets go.** A spring in the drum then turns the wheel back to its first tooth.

Each wheel has a cam of its own, because each answer comes at its own time. The decade wheel moves from 6° to 240°, the row wheel from 250° and the place wheel from 274°.

## What decides

- **A digit in the divisor** moves a blade of the [counters](counters.md). Its wire stops a small rocker, which keeps the row spacer out. A buffer spring in the line of the plunger gives way.
- **An unequal pair** throws the magnitude dog of the [clutches](routing.md) to one side. A notched plate on the dog raises a pin for either answer. The pin tips a second rocker, which pulls one spacer out and pushes the other in.
- **The end of a scan** is a pin on the place wheel. There are three, for the last place, the lowest place of I and the width test. Each pushes a feeler. The feelers of I and of the width test stand aside until their command rail moves them in.

The third countdown has replaced the rule by which the comparator knew its last place.

## Where the counts go

A cord winds on a drum behind each wheel. It runs through a sheath to a pin beside the mechanism that needs the count: one for the [decade comb](decade.md), one for the head of J and four for the heads of the [comparator](comparator.md). A cord can only pull, so a spring draws each pin down.

The heads must also know where the decade comb stands. A cord from the comb turns a large drum, and a drum of one eighth its size beside it moves three more cords.

**Not drawn yet:** the levers from the pins to the comb and heads. A pin moves by half a millimetre or one millimetre for each place, and the comb by 8 mm. The solver sets the comb and heads by the height of the pin.

## If a part is missing

All 89 parts are missed through their motion, and none by its name. Three examples:

- **Without its click**, a wheel runs home after every step, and the division never ends.
- **Without a cord**, the pin drops to zero, and the comb or head goes to the wrong place.
- **Without the spring of the finger**, a scan reaches its end, but nothing sends the wheel home.

The row's digit wire matters only when the first figure of the divisor stands in the very lowest row. Note G never divides by such a number, so a two-card deck does.

## Checks

[`audit/countdown.js`](../audit/countdown.js) follows 13 strokes, one for each task of a wheel, and every other kind of stroke at nine angles. It measures the drawing itself:

- every knife stands on its cam
- the drawn plungers, blade, dog and pins put in the same spacers as the solver
- a spacer under load fills the gap between tappet and slide
- the pawl bears on a tooth
- each pin of a cord shows the count
- every wire ends on the solid that moves it

It found faults in the first design:

- The place wheel had 32 teeth. At rest its last pin stood inside its own feeler. It now has 36.
- The pin at the end of a scan comes while the tappet holds both spacers, so the rocker could not have tipped. Its finger is now a separate lever with a spring.
- The place cam had flanks of 46°. It now starts earlier and has 30°.
- Two clicks rubbed on their teeth as they rose, because they stood too far round the wheel.
- Seven springs did nothing, because another spring already sent the same wire home. They are gone.
