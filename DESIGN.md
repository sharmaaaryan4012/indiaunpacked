# Design

Raisina at dusk: a dark slate page, sandstone and saffron, one real thing to look at per screen. On the home page that is the 3D Central Vista. Everything else steps back.

## Never use

- **Colour and effects:** harsh gradients, fades laid over the scene, pure white backgrounds, rainbow colouring, purple and black, neon, basic pastels, drop shadows or text shadows, glass or blur, radial orbs, dot grids, a coloured stripe down the left of a card.
- **Shape:** pills and soft, heavily rounded corners. Every control and panel uses `--radius` (6px).
- **Icons and type:** Lucide icons, emojis, sparkles, Inter, Geist, Space Grotesk.
- **Motion:** animated arrows, hover movement, the same entrance on every section.
- **Layout:** three cards in a row, bento grids, decorative terminals, checkmark lists, three pricing tiers, fake testimonials, fake mockups.
- **Copy:** em dashes, "It's not X, it's Y", copy about the site itself, defensive disclaimers, a small label above a heading that repeats it.

## Colour

| Token | Use |
| --- | --- |
| `--paper`, `--paper-2`, `--paper-3` | Slate surfaces, always solid |
| `--ink`, `--ink-2`, `--muted` | Text |
| `--red-sandstone` (saffron) | The one main action, and what is new in the Central Vista |
| `--sandstone` | Heritage buildings, and the chosen option in a control |
| `--navy` (teal) | Links and focus rings only |

Party colours appear only on seats and political offices.

Buildings are told apart by fill, so the key reads without relying on hue: solid sandstone is heritage, solid saffron is new and in use, half saffron is under construction, a dashed outline is announced, grey is another institution.

## Type

Bricolage Grotesque for headings, Manrope for everything else. JetBrains Mono is for Article numbers and legal citations only.

## The home screen

- "Who actually picks who runs India?" is the star. The headline, intro and buttons sit together as one block on the sky, top left. The camera sets the horizon just under the words, and the block steps aside when the ground rises behind it.
- The opening view stands behind Rashtrapati Bhavan and looks down Kartavya Path to India Gate. It is also the widest view.
- The sky is one plain colour and the far city fades into that same colour. No gradient, panel or shadow goes behind the text.
- The city is real out to the horizon: mapped buildings, roads, parks and forest. No bare ground, no cut edge, no invented buildings.
- Opening a building puts its panel in place of that block, in a solid column.
- Gestures follow a maps app, and each does one thing. Two fingers on a trackpad, or a drag with a mouse, move over the ground. Pinch or the wheel zooms to what is under the pointer, and pointing at a building takes you to it. Turning is separate: right-drag, or Shift with two fingers; on a phone, twist. Clicking or tapping a building or its name goes there.
- The page always wins at the edge. A swipe or scroll down that the map cannot follow moves on to the story, one finger up or down on a phone always scrolls the page, and the strip offers the story whenever the intro has stepped aside.
- A building with no part in who picks whom stays in the background: plain stone, no name, no panel, not in the list.
- One strip of controls sits under the scene: which buildings, go to a building, map and key, zoom.
- At rest only a few places are named, just above their roofs. Each Kartavya Bhavan keeps a flat number on its roof, and its name takes the same spot on hover. Numbers appear only once a roof is large enough to carry one. Rashtrapati Bhavan is named from below, so its dome stays clear.
- The map and key open on hover, or on a tap.
- On phones the order is text, scene, controls, panel.

## Controls

44px high, 6px corners, one border colour, Manrope 600. The chosen state is a fill, never only a border.

## Loading and failure

Skeleton blocks in the shape of the plan while the scene loads. If it cannot load, the message says so and every building stays reachable from the list.
