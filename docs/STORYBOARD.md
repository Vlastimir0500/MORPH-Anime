# Storyboard

One night, from darkness to sunrise, on one calm sea. The wire is the horizon line; the chip is a city on the water; mathematics is light drawn in the air. A small figure stands at the water in the first minute, almost unseen, and again at sunrise.

Colour has meaning throughout: cyan is the signal and the program memory, amber is a bound or an instruction, violet is waiting and capture, green is proved or allowed, red is refuted or impossible.

Times are minutes and seconds of the finished film.

| | Scene | Picture | Mathematics | Purpose |
|---|---|---|---|---|
| 1 | **Everything begins with time** 0:00–0:30 | Black. A quiet line over dark water. One pulse rises, holds and falls. The camera draws back: the pulse is part of a recorded LED-strip signal. Edges drop onto a time axis; windows open around them. | *t₁, t₂, …*, then Δᵢ = tᵢ₊₁ − tᵢ, then aᵢ ≤ Δᵢ ≤ bᵢ | A protocol is a set of constraints on gaps |
| 2 | **The problem with fixed hardware** 0:30–1:06 | Three rhythms side by side: UART, SPI, WS2812B. Each gets its own block. A processor takes their place and its edges blur. Then the ground between: RP2040 PIO, TI PRU, NXP FlexIO, and MORPH among them. | the promise of scene 1 returns as the question | Fair comparison. Programmable I/O is not a new idea; the question is how much can be proved |
| 3 | **What if the protocol were a program?** 1:06–1:28 | Each edge of the pulse turns into an instruction, each instruction into sixteen bits, the bits into a 64 × 16 grid, the grid into the chip. Title. | 64 × 16 bits | The central idea |
| 4 | **Inside MORPH** 1:28–2:02 | The real mask layers separate and close again. Program memory lights up; a counter selects a word; fetch, execute, wait. Then the two synchroniser flip-flops and a counted four-edge response. | Xᵢ₊₁ − Xᵢ = n + 2 | Time as a property of a state machine |
| 5 | **The mathematics of time** 2:02–3:03 | A continuous axis is cut into ticks. A window in nanoseconds becomes whole cycles. Waits become coordinates, programs become points in space, windows become slabs that cut the cloud down to the survivors. Then Manchester at 10 Mb/s: two bounds that pass each other, and an empty set. | rounding inward 250–550 ns to 13–27; affine gap lengths; lattice points in a polytope; optimum (16, 15, 16); ∅ | The centre of the film: timing is a question with an exact answer, and the answer can be no |
| 6 | **One chip, many protocols** 3:03–3:37 | The chip stays still. Above it WS2812B, DMX512, 1-Wire and two Manchester programs change places, each with what its receiver sees. | 25, 25, 25, … against 24, 24, 24, … | The frozen-design experiment |
| 7 | **Capture, and replay** 3:37–3:58 | An input edge lights capture flip-flops; records lift out, turn into instructions, and the replay slides over the original. | 13 − 7 = 6, 19 − 13 = 6 | Timing is reproduced, meaning is not understood |
| 8 | **Mathematics meets silicon** 3:58–4:40 | A chain of states runs to the horizon, each step implying the next. Five properties stand; seven false ones are struck out. Three traces run together. Dawn over the chip with the layout figures. The outline turns dashed: not yet a fabricated chip. | reset, induction step, always | Evidence, and its limits |
| 9 | **One architecture** 4:40–5:00 | Sunrise. The single pulse again, now with its number, window and program. The figure on the water. *MORPH. One architecture. Many protocols. Vlastimir.* | 13 ≤ 20 ≤ 27 | Return to the first image with new eyes |

## Sound

The voice leads, calm and even. The score is slow: soft sustained chords and bell tones in one key. A quiet rhythm enters as the program appears, the harmony darkens for the empty set, and three full arrivals mark the title, the silicon and the name. Small clicks and low hits follow what is seen: a tick for a clock edge, a hit for a cut. The music gives way whenever the voice speaks.
