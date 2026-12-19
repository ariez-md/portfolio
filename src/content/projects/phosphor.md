---
title: Phosphor
summary: A clock, countdown timer and stopwatch drawn as a dot-matrix display. One page, no backend.
year: 2026
stack: ['Vite', 'Canvas', 'Vanilla JS']
status: live
repo: https://github.com/ariez-md/Phosphor
demo: https://pixel-clock-zeta.vercel.app
featured: false
order: 2
---

Three time tools that all want the same thing on screen, so they share one
display instead of three separate layouts. Clock, timer and stopwatch are a
single canvas, and the tabs swap what is drawn into it.

## The font is the trick

There is no font file. `src/font.js` holds a 5x7 bitmap table for the eleven
characters a clock actually needs, each glyph seven rows of five bits. The
whole alphabet is under a kilobyte, it scales to any size without blurring, and
nothing has to be downloaded before the first frame.

`src/matrix.js` paints it: measure how many dot columns the string needs, pick a
dot size that fills the screen, then draw unlit dots first as a faint backdrop
and lit dots second with a shadow blur. The unlit layer is what makes it read as
a matrix rather than as loose shapes, and the blur is what makes the amber read
as phosphor.

## Honest timing

The timer stores the wall-clock moment it should hit zero rather than counting
down a variable, so a paused tab or a sleeping laptop does not drift it.
Formatting lives in `src/time.js` with no DOM access, which is what makes the
edge cases testable: midnight in 12-hour time, 60.4 seconds never rendering as
"60.40", hundredths on the stopwatch. Eighteen tests, no test framework.

## Accessibility

The canvas is decorative and hidden from assistive tech. The real value is a
sibling paragraph with the same text, plus a `role="status"` region that
announces starting, pausing, laps and completion. Controls are at least 44px
tall, focus rings are visible, and the finish flash is skipped under
`prefers-reduced-motion`.
