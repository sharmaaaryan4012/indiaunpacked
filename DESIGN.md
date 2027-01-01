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

- Text has its own solid column. Nothing is laid over the scene except building names.
- Opening a building puts its panel in that same column, so the scene is never covered.
- One strip of controls sits under the scene: which buildings, go to a building, map and key, zoom.
- At rest only a few places are named, and each Kartavya Bhavan carries its number on its roof. More names appear on hover and as you get closer.
- The map and key open on hover, or on a tap.
- On phones the order is text, scene, controls, panel.

## Controls

44px high, 6px corners, one border colour, Manrope 600. The chosen state is a fill, never only a border.

## Loading and failure

Skeleton blocks in the shape of the plan while the scene loads. If it cannot load, the message says so and every building stays reachable from the list.
