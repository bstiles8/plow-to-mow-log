# Design: Plow-to-Mow Log

The route is a chain of signs, and the app always holds up the one for the next stop. Dark ground because it is used in a parked truck at night; one blue-green sign color (the owner's pick over the first yellow), used as whole bands, never as a glow or thin accent.

## Color
| Token | Value | Job |
|---|---|---|
| `--bg` | `#0d0f11` | Ground |
| `--panel` | `#191c20` | Inputs, notes |
| `--raise` | `#262a2f` | Secondary buttons, chips, dialog |
| `--line` | white at 13% | Hairline seams between rows |
| `--ink` | `#f6f4ee` | Text; fill of a picked chip |
| `--dim` | `#a9aeb3` | Secondary text |
| `--sign` | `#62b6cc` | The next stop band, the running visit bar, primary buttons, current tab |
| `--on` | `#0d0f11` | Text and buttons on the sign color |
| `--onDim` | `--on` at 80% | Secondary text on the sign color |
| `--green` | `#6fdc9a` | Done, and nothing else |
| `--red` | `#ff9488` | Destructive actions, outline only |

The sign color means "what to do next". Selection is ink on dark, not the sign color.

## Type
Atkinson Hyperlegible Next (variable, 200 to 800), embedded by `build.sh`. Sentence case everywhere. Body 17px at weight 500; labels 700; headings 28px at 800; stop number on the sign 76px; timer 44px. Tabular figures for numbers and clock times that update.

## Shape and depth
Bands 16px radius; buttons, inputs and chips 12px; number squares 8 to 10px. No card shadows: rows are divided by hairlines. Shadow only on things that float (toast, dialog).

## Components
- Sign band: stop number, name, address, then actions. On the sign color the primary button is solid `--on` and the secondary is a 2.5px `--on` outline.
- Bottom bar on the stop page: a sign-color band holding Start, or the timer and Done.
- Buttons off the band: `.big` sign-color primary, `.mid` raised secondary, `.slim` outline, `.red` destructive outline with space above it.
- Stop rows: number, name, address, then a chevron, "On site", or a green check with the time.
- Tabs: icon over label; the current tab's icon sits in a sign-color pill.
- Icons: Lucide, inlined by `build.sh` from `{{i:name}}` tokens, 2.2 stroke.

## Motion
Presses scale to 97% in 120ms. One authored move: the sign flaps down from its top edge when the next stop changes (420ms, ease-out). All motion is off under reduced motion.

## Limits
Touch targets 48px or more, primary actions 64px. Everything is embedded; nothing loads after the page opens.
