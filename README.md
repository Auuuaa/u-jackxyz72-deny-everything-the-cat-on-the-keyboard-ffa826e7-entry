# Deny Everything: The Cat on the Keyboard

[![make.fun](https://make.fun/badge/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7.svg)](https://make.fun/c/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7?utm_source=github&utm_medium=readme&utm_campaign=u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7) [![rank](https://make.fun/badge/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7/Auuuaa/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7-entry/rank.svg)](https://make.fun/c/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7) [![reward](https://make.fun/badge/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7/Auuuaa/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7-entry/reward.svg)](https://make.fun/c/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7?utm_source=github&utm_medium=readme&utm_campaign=u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7)

Caught. One paw is still planted on the keyboard, toes mashing the keys with little impact sparks, and the monitor behind glows with rows of chunky gibberish glyphs it just typed — plus a paw-print smudge on the screen and a blinking cursor. But look at that face: huge innocent green eyes locked on the viewer, raised eyebrows, a tiny "o" mouth, blush, sweat drops, a tilted halo, and the other paw held up in a full "wasn't me" gesture, toe beans and all. The denial is total. The evidence is also total.

A single-frame comedy beat built to read at thumbnail size: giant orange tabby head and body centre-frame, oversized foreground keyboard, glowing gibberish screen. No readable words anywhere — the screen text is abstract pseudo-letter bars, because the gibberish is the joke.

## How it works

`main.ts` is a fully procedural renderer using only the Node standard library. The scene is painted as anti-aliased signed-distance shapes (circles, ellipses, capsules, polygons, rounded rectangles) in painter layers — background glow, monitor with gibberish rows, desk, cat, keyboard, planted paw, spark bursts, vignette — then encoded as a 1024×1024 PNG with a hand-rolled CRC32 and `zlib` deflate. No image assets, no dependencies.

## Run

```sh
node main.ts
```

Writes `entry.png` (1024×1024) to `MAKEFUN_OUTPUT_DIR` if set, otherwise beside `main.ts`.

make.fun referral: j8zsssgk
