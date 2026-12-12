# Accuracy

What the film claims, where each claim comes from, and what is only picture. Items marked **test** are checked by `npm test` against the data in this repository.

The data come from the MORPH project: the recorded runs, programs, certificates and proof files at commit `958614b4`, and the signed-off layout of commit `1290ce4` (20 November 2026), which is the chip drawn in the film. The engineering site links each of them to its source: https://vlastimir0500.github.io/MORPH/

## Claims

| Scene | Claim | Source |
|---|---|---|
| 1 | The signal in the sky is a recorded WS2812B run, not a drawing of one | `programs.json`, run `ws2812b_2led` **test** |
| 2 | RP2040 PIO, TI PRU and NXP FlexIO are existing programmable I/O engines. MORPH is not presented as the first or the best | Public vendor documentation. The axis they stand on is a sketch, not a measurement |
| 2 | Exact timing from software on a processor is harder to guarantee | General statement about interrupts, caches and shared buses. It does not say impossible |
| 3 | 64 words of 16 bits are the whole program memory | `morph_engine_v2.sv` |
| 4 | 1,405 flip-flops, 1,024 of them program memory | `registers.json`, from the layout **test** |
| 4 | WAIT *n* costs *n* + 2 cycles; everything except EDGE and HALT costs 2 | Proved (T1), and read from every recorded run **test** |
| 4 | An instruction after EDGE executes four clock edges after the edge that first sampled the new level | Proved (T4) and simulated **test** |
| 5 | WS2812B T0H 250 to 550 ns is 13 to 27 cycles at 50 MHz | Datasheet window of the certificate: ⌈12.5⌉ = 13, ⌊27.5⌋ = 27 |
| 5 | 2,030 of 256³ = 16,777,216 candidates meet all windows | Counted **test** |
| 5 | No candidate comes closer to the ideal than (16, 15, 16) | The optimum of the timing certificate **test** |
| 5 | Manchester at 10 Mb/s with 5 % tolerance has no solution at 50 MHz | 47.5 to 52.5 ns is 2.375 to 2.625 cycles **test** |
| 6 | Five programs were written after the layout was signed off and frozen | Commit history of the project |
| 6 | 1-Wire command 0x33, family code 0x28 | Decoded from the recorded run **test** |
| 6 | Manchester: half-bits of exactly 25 cycles, or in the compact program seven of 24 and then one of 26 | Recorded runs **test** |
| 7 | Captured at ticks 7, 13, 19; replayed gaps 6 and 6 | `replay.json` **test** |
| 8 | Five timing properties proved (11 assertions, 18 supporting lemmas), seven false variants refuted | `formal.json` **test** |
| 8 | Five programs agree pin for pin on model, RTL and netlist for 154,065 cycles | Sum of the five runs **test** |
| 8 | 9,409 cells, 346.9 mm of wire, setup slack 6.6 ns in the slowest corner at 50 MHz, no DRC or LVS errors | `qualification.json` **test** |

## Limits the film states

- **No chip has been fabricated or measured.** "Timing closed" means static timing analysis of the layout. The film says so in words and draws the die outline dashed.
- **Replay** was checked on the model only. It handles one output pin and at most eight events, and it reproduces timing, not meaning.
- **DMX512** is shown at logic level; a real RS-485 bus needs a transceiver.
- The **LEDs, lamps and the 1-Wire slave** are simulated receivers.
- The proofs cover timing properties of the engine. They are not a proof that every program, or the whole chip, is correct.
- A later commit of the project has a newer layout (9,382 cells, 372.2 mm of wire). The film uses the frozen one, because that is the layout the five programs were tested on.

## What is illustration

- Sky, sea, clouds, weather, sunrise, the figure and the reflections.
- The height of the cells and the gaps between separated layers. Positions on the die are real; heights are not.
- Colours. Real silicon has none of these.
- Speed. Nanoseconds are stretched to seconds, and differently from scene to scene.
- The lattice shows candidates with waits up to 32 so the points can be seen; all solutions lie inside that range **test**. The count on screen is for the full range of 256.
- The chain of states in scene 8 stands for the induction argument. It is not a trace.
- Which flip-flop lights up is real: word *a*, bit *b* of the program is drawn at the place of its own flip-flop.

## Sound

The narrator is a synthetic voice (Kokoro-82M, voice `af_heart`, Apache-2.0). No person was recorded or imitated. The music is original and rendered by `scripts/score.py`.
