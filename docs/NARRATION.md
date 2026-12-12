# Narration

Generated from `src/film/cues.json`. 725 words in 4:59.8. The times are measured from the recording, so each line is shown and heard at the time given here.

## 1. Everything begins with time

| Time | Cue | |
|---|---|---|
| 0:02.8 – 0:05.4 | `s1.silence` | Before there is data, there is silence on a wire. |
| 0:06.4 – 0:09.1 | `s1.instant` | Then, at one precise instant, the voltage moves. |
| 0:10.2 – 0:14.7 | `s1.held` | It rises. It holds. It falls. And the meaning can live in how long it held. |
| 0:15.4 – 0:20.5 | `s1.promises` | Every digital protocol is a list of events, and a set of promises about the time between them. |
| 0:21.1 – 0:29.1 | `s1.gaps` | Write each event down as a moment. Subtract neighbours, and what remains is a sequence of gaps, each one bound to fall inside a window. |

## 2. The problem with fixed hardware

| Time | Cue | |
|---|---|---|
| 0:31.0 – 0:40.6 | `s2.rhythm` | Each protocol has its own rhythm. A serial port frames its bytes. SPI brings its own clock. An LED strip hides bits in the width of a pulse. |
| 0:41.1 – 0:46.0 | `s2.fixed` | The classic answer is one controller for each: fast, but fluent in one language. |
| 0:46.5 – 0:53.5 | `s2.software` | The opposite answer is a processor, moving pins in software. Flexible, but exact timing is harder to guarantee. |
| 0:54.0 – 1:04.8 | `s2.middle` | In between, programmable I/O engines already exist, and they work well. MORPH joins them with a narrower question: how much can you prove about time, if the machine is small enough? |

## 3. What if the protocol were a program?

| Time | Cue | |
|---|---|---|
| 1:06.6 – 1:10.3 | `s3.events` | So take the events themselves, and turn each one into an instruction. |
| 1:10.6 – 1:13.5 | `s3.drive` | Drive the pin high. Wait. Drive it low. Wait. |
| 1:14.0 – 1:19.4 | `s3.words` | Each instruction is one sixteen-bit word. Sixty-four words are the whole program memory. |
| 1:20.8 – 1:23.5 | `s3.morph` | This is MORPH. Here, the protocol is the program. |

## 4. Inside MORPH

| Time | Cue | |
|---|---|---|
| 1:28.1 – 1:31.9 | `s4.layers` | Open it up. This is the real layout, pulled apart layer by layer. |
| 1:32.5 – 1:40.9 | `s4.fetch` | The program sits in one thousand and twenty-four flip-flops. A counter selects one word. One clock cycle fetches it. The next executes it. |
| 1:41.4 – 1:49.4 | `s4.cost` | Wait loads a counter, and the machine counts down. A wait of n costs exactly n plus two cycles. Almost everything else costs two. |
| 1:49.9 – 2:01.2 | `s4.edge` | The exception is Edge, which waits for the outside world. Two flip-flops synchronize the input, and exactly four clock edges after a new level is first sampled, the next instruction runs. |

## 5. The mathematics of time

| Time | Cue | |
|---|---|---|
| 2:03.0 – 2:08.9 | `s5.ticks` | Real time is continuous. A clock cuts it into equal steps: here, twenty nanoseconds each. |
| 2:09.3 – 2:22.0 | `s5.window` | A datasheet speaks in windows. This pulse may last from two hundred fifty to five hundred fifty nanoseconds. Count in cycles, round inward, and the window becomes whole numbers: thirteen to twenty-seven. |
| 2:22.5 – 2:28.4 | `s5.affine` | Every instruction has an exact cost, so the pulse has an exact length: four, plus the wait we choose. |
| 2:28.9 – 2:34.5 | `s5.lattice` | One LED bit needs three such waits, so every candidate program is a point in space. |
| 2:34.8 – 2:46.1 | `s5.cut` | Each timing window is a pair of parallel planes. Cut once. Cut again. Of more than sixteen million combinations, two thousand and thirty survive, and every one obeys the datasheet. |
| 2:46.5 – 2:49.3 | `s5.optimum` | None of them comes closer to the ideal than this one. |
| 2:50.4 – 3:02.1 | `s5.empty` | And sometimes, nothing survives. Ten-megabit Manchester wants a half-bit of fifty nanoseconds, within five percent. At fifty megahertz, no whole number of cycles fits, and the tools say so. |

## 6. One chip, many protocols

| Time | Cue | |
|---|---|---|
| 3:03.9 – 3:10.6 | `s6.frozen` | Here is the experiment that matters. The layout was signed off, and frozen. Only then were five new programs written. |
| 3:11.1 – 3:15.5 | `s6.ws` | WS2812: coloured light, encoded in the width of a pulse. |
| 3:16.3 – 3:20.0 | `s6.dmx` | DMX512, for stage lighting, at logic level. |
| 3:21.2 – 3:26.0 | `s6.wire` | 1-Wire: one shared line, where the chip speaks, lets go, and listens for an answer. |
| 3:26.6 – 3:31.3 | `s6.man` | And Manchester, twice: once exact, and once as a compact loop, one cycle off. |
| 3:32.2 – 3:35.3 | `s6.same` | Not one gate moved. Only the words in memory changed. |

## 7. Capture, and replay

| Time | Cue | |
|---|---|---|
| 3:37.1 – 3:43.7 | `s7.listen` | The same clock can listen. When an input changes, MORPH stores a small record: which pin, what level, and when. |
| 3:44.2 – 3:47.3 | `s7.compile` | On a host computer, those moments become instructions again. |
| 3:48.2 – 3:52.9 | `s7.overlay` | Play it back, lay it over the original, and the gaps agree: six cycles, and six. |
| 3:53.5 – 3:57.0 | `s7.honest` | It does not understand the protocol. It reproduces the timing. |

## 8. Mathematics meets silicon

| Time | Cue | |
|---|---|---|
| 3:58.6 – 4:00.2 | `s8.believe` | But why believe these numbers? |
| 4:00.7 – 4:11.0 | `s8.induct` | Five timing properties are proved on the hardware description itself. They hold from reset. And whenever they have held for a few steps, they hold for the next. So they hold forever. |
| 4:11.5 – 4:14.2 | `s8.controls` | Seven deliberately false versions were refuted. |
| 4:14.5 – 4:25.6 | `s8.agree` | Then, the five programs ran on the model, on the hardware description, and on the signed-off netlist. Pin for pin, they agreed, for one hundred fifty-four thousand and sixty-five cycles. |
| 4:26.2 – 4:33.9 | `s8.silicon` | And this is where the mathematics lands: nine thousand cells, a third of a kilometre of wire, timing closed at fifty megahertz. |
| 4:34.4 – 4:39.2 | `s8.honesty` | It has not been fabricated. These are properties of a design, not measurements of silicon. |

## 9. One architecture

| Time | Cue | |
|---|---|---|
| 4:41.4 – 4:44.3 | `s9.return` | So, return to the quiet wire, and the single pulse. |
| 4:45.2 – 4:49.9 | `s9.number` | It was never only a voltage. It was a number, inside a window, inside a program. |
| 4:51.5 – 4:53.8 | `s9.one` | One architecture. Many protocols. |
