# Theme shuffle

Paints a random animated backdrop behind the Claude Code desktop window and switches it every few minutes. Every session in every project shows the same backdrop and switches together, so no session needs to stay open to drive it.

The 38 scenes, their glass and their sounds are copied from the `theme-examples` plugin (Apache-2.0, see LICENSE).

It also has themes of its own, in `hooks/custom-themes.ts`:

- **Snowdrift**: night snowfall where the snow piles up as the session's context window fills, burying the pines and the cabin. A robin in a winter hat sits on a wooden sign that shows the context percentage, plus the 5-hour limit when it's known; the numbers turn a warning color past 80%. A snowman appears at 35% and gets a top hat at 65%. Each time the context grows, a skier swoops across the snow once. Each session shows its own level.
- **Pixel Meadow**: an original sunny retro platformer scene. Puffy pixel clouds drift over green hills, a windmill turns, brick ledges float with golden star blocks that bump and send up a sparkle now and then, pink gems turn in the air, a snapping flower peeks out of a hollow stump every so often, and Pip the seed sprout hops along the grass. Click a star block and a little Clawd pops out of it (Clawd pet, if installed, gets a fright: an O mouth and a jump, then his eyes follow the little Clawd until he walks off); click the flower while it is out and it ducks back in. It has a light chiptune-flavoured ambience.
- **Neon Coast**: an original late-night city by the sea. A striped synthwave sun sets between the towers, windows and a neon sign flicker, palms sway along the coast road, people stroll and cycle along the sidewalk, beachgoers in swimwear walk the sand, a helicopter sweeps its searchlight and an airliner blinks high overhead, and mixed traffic cruises both ways: sports cars, motorcycles (sport and cruiser), a van, a pickup and a hatchback, headlights on. A warm synth pad with distant traffic and waves.

## Mouse

Over the bare backdrop (not over the chat), each theme gets a standard cursor shape to suit it: a crosshair for the star and drafting themes, a hand for the water themes, a cell cursor for the pixel themes. Custom-drawn cursors aren't possible, because the app doesn't let a backdrop carry the image links a custom cursor needs. A soft glow that follows the mouse is drawn only over scenes that don't animate: the app shows a scene under a shader as a still picture, so the glow would freeze a moving scene. The themes with their own shader react to the mouse in their own way. `/theme-shuffle cursor off` turns off only these mouse effects, in every session; `cursor on` brings them back.

## Sound

Every theme has a soft ambient sound to match it: surf for the lagoons, a still pond with drips, wind over the dunes, a fire's crackle for Ember, crickets in the night gardens, bells in the snow, a slow pad under the stars. Sending a message, Claude finishing and Claude asking play quiet cues on the theme's own chord, and an error plays a low, soft thud. Koi Pond and Falling Sand keep their own sounds from theme-examples; the rest are in `hooks/ambient.ts`. Turn sound on or off with the speaker button at the top of the window.

## Use

- `/theme-shuffle`: what it's doing now, and about when the next switch is.
- `/theme-shuffle list`: opens a panel beside the chat with every theme. **Preview** shows one behind this chat for 20 seconds; the card counts down, and **Stop preview** (or Close) goes back early. **Apply** puts it up in every session and lets the shuffle carry on. **Hold** puts it up in every session and keeps it there. The card also has Shuffle now and Start/Stop shuffle.
- `/theme-shuffle now`: switch right away.
- `/theme-shuffle hold`: keep the theme that's up now everywhere (even when shuffle was off); `on` starts shuffling again.
- `/theme-shuffle 10`: switch every 10 minutes (default 5).
- `/theme-shuffle light` / `dark` / `all`: only themes made for that kind of window.
- `/theme-shuffle aurora`: jump to one theme by name; the shuffle carries on from there. The start of a name works when only one theme matches (`aur`); otherwise it suggests the closest few.
- `/theme-shuffle off` / `on`: stop or start. Off keeps the current backdrop.
- `/theme-shuffle cursor off` / `cursor on`: turn only the mouse glow and cursor shapes off or on.
- `/theme-shuffle van ACME`: put a badge with your own text (up to 10 letters or digits) on Neon Coast's van, which turns dark with a red stripe. The text is kept on your computer, not in the mod. `van off` goes back to the plain white van.

## Backdrops not moving, or only a colour?

The Claude app draws backdrops without their animation when your system asks apps for less motion. On Windows, turn on **Settings > Accessibility > Visual effects > Animation effects**; on macOS, turn off **Reduce motion** in Accessibility settings.

If you see only the theme's background colour and no picture at all, your system has transparency turned off. The app then draws the frosted glass behind the chat as solid, which covers the picture. On Windows, turn on **Transparency effects** (in the same Visual effects page, or Settings > Personalization > Colors); on macOS, turn off **Reduce transparency** in Accessibility settings.

Then restart Claude, quitting it from the system tray. theme-shuffle shows this tip once, the first time it runs, and in `/theme-shuffle` help.

## With theme-examples

Both can be installed. Running `/custom-theme` (the card or a theme name) turns shuffle off everywhere so your pick works; `/theme-shuffle on` starts it again. While shuffle is on, theme-examples can't change the backdrop by itself, so the two never fight.

## Install

In a Claude Code session, type:

```
/plugin install theme-shuffle --marketplace HaHa-B0t/theme-shuffle
```

Answer `y` to add the marketplace, pick a scope, then restart the Claude app. The backdrops draw in the desktop app.
