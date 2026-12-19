---
title: Atlas
summary: A 3D listening room that runs in the browser. Click the crate, take the record, set it on the platter and lower the stylus to play real previews.
year: 2026
stack: ['React 19', 'Three.js', 'React Three Fiber', 'Zustand', 'Vite']
status: live
repo: https://github.com/ariez-md/ATLAS
demo: https://atlas-azure-one-35.vercel.app
featured: true
order: 2
---

ATLAS is one album in one room, rendered in 3D, with the room doing the work a
player interface usually does. There are no panels to learn: the crate sits on
the desk, the sleeve stands in it, and the turntable is the only way to make a
sound. Four cameras share the same scene, so moving between the overview, the
crate, the sleeve and the deck is one eased move rather than a cut.

## The record is a real object

The disc is lifted out of its sleeve, carried to the deck, set on the platter
and played. Motor, stylus and audio are three separate pieces of state: a
spinning platter with a raised arm is silent, and a lowered stylus on a stopped
motor is rejected with a reason. Dragging the disc while it plays scratches,
seeking the real preview rather than faking the sound.

The catalogue is plain data and the turntable knows nothing about which album is
loaded. Adding another record means adding a row, not touching the hardware.

## Numbers that had to be true

The vinyl has to sit on the platter like a record, not like a sticker. Its
diameter is set at 97.5% of the platter and checked in code, the same way the
stylus position is computed from the groove radius so the arm cannot hover off
the disc.

On-demand rendering was the other measurement. The scene should draw nothing
while the room is still, and it kept requesting frames after the camera had
arrived. The easing refused to assign a field-of-view change smaller than
0.001, while the settle check kept treating the leftover 0.0046 as travel in
progress, so the camera never counted as settled. Snapping the last step fixed
it: zero frames while idle, a burst during a move, zero again after.

## Accessibility is not a fallback

Every drag has a button or slider equivalent, the tonearm has a keyboard
control, state changes are announced, and a WebGL failure shows a readable page
with the same transport. A low detail toggle and a narrow layout keep the room
usable on smaller screens and slower machines.
