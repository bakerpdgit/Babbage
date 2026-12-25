# Programmes

**[CONCEIVED]** The Engine runs any deck of 2 to 63 cards on the same mechanisms as Note G. Nothing in the solver knows which programme is loaded.

The Programming Guide in the header teaches the notation step by step. This page is the short reference.

Choose a programme in the panel beside the Engine. The [library](../ui/programmes.js) holds eight short examples. Each prints what it finds:

| Programme | Prints | Turns |
| --- | --- | ---: |
| Count down from 10 | 10 to 0 | 351 |
| Fibonacci numbers | 1, 1, 2, 3 … 987 | 416 |
| Squares by differences | 1, 4, 9 … 400 | 963 |
| Primes from x² + x + 41 | 41, 43, 47 … 421 | 963 |
| Factorials | 1, 2, 6, 24, 120, 720 | 595 |
| Square root of 2 | Five better guesses, then the square of the last | 9,762 |
| The number e | The sum after each of fifteen terms | 13,178 |
| Money at 5 per cent | What 100 grows to in each of ten years | 896 |

## Writing one

**Edit text** opens the writing desk. A programme is plain text:

```text
Name: Count down from 10

Numbers
V1 = 1
V2 = 10

Cards
V2c + V3 → V2 ; repeat from here, print   # V3 is empty, so this only prints V2
V2c − V1 → V2 ; repeat unless zero        # One less
V2 + V3 → V4  ; print, stop               # Zero at last
```

- **Each number** makes one number card. It has up to three figures before the point and thirteen after it. A remark after `#` can say what the column is for.
- **Each line under Cards** makes one operation card and one variable card. The signs are `+ − × ÷`, or `+ - * /`. The arrow may be typed `->`.
- **A `c` clears the column as it is read.** Without it the column keeps its number. A column must be clear before it receives a result, or the Engine stops.
- **Orders follow a semicolon.** Each is a hole in the variable card.

| Order | What the Engine does after the card |
| --- | --- |
| `print` | Prints the result |
| `repeat from here`, `repeat unless zero` | Goes back from the second to the first while the result is not zero |
| `skip if zero`, `skips land here` | Goes ahead from the first to the second when the result is zero |
| `stop` | Shuts off steam |
| `clear working columns` | Clears V6, V7 and V11, and returns V22+k to V22 |
| `stop unless V3 is 1-4` | Shuts off steam when V3 shows any other figure |

The panel draws the [punched cards](../ui/punched.js) from the same table of holes which the feelers meet. On a number card a nine and a minus have no hole, because the [slides](number.md) stop there by themselves.

**The rehearsal is not the Engine.** While you type, `rehearse` obeys the cards one by one with `walk` and works the programme out in whole-number arithmetic. It warns about a full column, a division by zero, a result over 999 or a programme that never stops. It never drives the machine. The [test](../test/programmes.test.js) runs every example both ways and compares each printed line.

## Keeping one

This browser remembers your last twelve programmes. **Save** makes a `.txt` file and **Open** reads one. **Forget** removes the present programme from the browser. A change to an example goes to a copy, so the example stays as it is.

The Engine stops after 1,000 cards. That limit is a safeguard in the page, not a mechanism.
