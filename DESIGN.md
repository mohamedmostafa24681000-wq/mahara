# مِهارة — visual identity spec

Internal. Every page and every future edit follows this. If a rule here conflicts with a page's local styling, the page is wrong.

## 1. Tokens (single source: `mhPalette()` in `app.js`)

One chosen accent hue derives the entire palette. Nothing hardcodes a colour.

| Token | Rule |
| --- | --- |
| `--mh-accent-base` | the accent exactly as picked |
| `--pri` | accent adjusted to at least 5.05:1 against the surface it sits on |
| `--pri2` | accent shifted 22% toward the theme endpoint, same guard |
| `--a1 / --a2 / --a3` | ramp: light, base, deep |
| `--btn1 / --btn2` | gradient stops for filled actions (5.05:1 against white) |
| `--onp / --onbtn` | text on accent / on filled action |
| `--bg` | page: hue at 30% saturation, L 4.4 (dark) / 97.2 (light) |
| `--sf` | surface: hue at 28% sat, L 8.8 (dark) / 100 (light) |
| `--sf2` | raised surface: L 12.8 (dark) / 94.4 (light) |
| `--ln` | border/divider: L 18.5 (dark) / 87.5 (light) |
| `--ink` | text: L 96 (dark) / 11 (light), lifted to 10.5:1 against `--sf` |
| `--mut` | secondary text: lifted to 4.7:1 against `--bg` |
| `--sh` | shadow tinted with the hue, never neutral grey |

Semantic colours (`--ok`, `--bad`, `--warn`) stay fixed and are never used for decoration.

## 2. Type

| Level | Size | Weight | Face |
| --- | --- | --- | --- |
| h1 | `clamp(1.75rem, 3.3vw, 2.5rem)` | 600 | display |
| hero h1 | `clamp(2.3rem, 5.1vw, 3.85rem)`, lh 1.16 | 700 | display |
| h2 | `clamp(1.28rem, 2vw, 1.55rem)`, lh 1.35 | 600 | display |
| h3 | `1.03rem`, lh 1.45 | 600 | body |
| body | `0.95rem`, lh 1.7 | 400 | body |
| secondary `.mut` | `0.9rem`, lh 1.75 | 400 | body |
| micro `.demo` | `0.8rem` | 400 | body |

Faces: body = IBM Plex Sans Arabic 400/600. Display = Amiri 400 for Arabic, Playfair Display 600 for Latin and numerals. No other family, no other weights. `display=swap` always.

## 3. Space, shape, elevation

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 56, 72. Sections: `clamp(34px, 4.6vw, 56px)` block padding.
- Radius scale: 4 (swatch), 8 (chip icon), 10 (input/button), 12 (small card), 14 (card), 16 (panel), 22 (hero visual). Nothing else.
- Cards: one shape, `1px` gradient border via `background-clip: padding-box, border-box`, top-stop accent at 22% (dark) / 9% (light), shadow `--sh`.
- Section header: title, then a 34px accent underline 9px below, then the supporting line. Same order and spacing everywhere.
- Grid: `repeat(auto-fill, minmax(252px, 1fr))`; 2- and 3-item grids centre at 680/1000 max width; nothing stretches an orphan.

## 4. Icons

- One family: 24×24 viewBox, `fill: none`, `stroke: currentColor`, `stroke-width: 1.7`, round caps and joins. Never mix in an emoji or a second icon set.
- Sizes: 14, 16, 18, 20, 24. Inline icons 16; nav 20; tile icons 21; nothing arbitrary.
- Tile: 42px (36 on phones), radius 12 (10 on phones), filled with `--btn1`→`--btn2`, icon in `--onbtn`.
- An icon id that has no path is a bug, not a blank tile: every `navI(id)` must resolve in `NAV_ICONS`.

## 5. Motion

| Use | Duration | Easing |
| --- | --- | --- |
| hover / press | 150–200ms | ease |
| entrance (`.rv`) | 450ms, 50ms stagger, max 4 steps | cubic-bezier(.2,.8,.2,1) |
| panel / palette open | 250ms | ease-out |
| ambient (hero glow) | 9–22s | ease-in-out alternate |

Everything above collapses under `prefers-reduced-motion: reduce`: no entrance offset, no ambient animation, no transition longer than a state change.

## 6. Imagery

- Every cover: WebP, 16/10, `object-fit: cover`, `object-position: center 52%`, bottom-up overlay `linear-gradient(0deg, bg 78%, bg 24%, transparent 74%)`, icon chip 26px at the inline-start bottom corner, `loading="lazy" decoding="async"` except the hero.
- How-it-works illustrations (the four step cards): inline SVG scenes, never raster and never a lone icon. Each one is a small composition of the thing the step does, drawn from the same parts every time: a surface panel, one accent-filled element, neutral outlines, and one floating accent badge. Accent only through `var(--pri)` with `fill-opacity` steps (.09/.16/.22/.45/.9), neutral outlines through `var(--ln)`, `viewBox="0 0 320 180"`, `preserveAspectRatio="xMidYMid meet"` so nothing is ever cropped, and `aria-hidden` because the heading carries the meaning. The art area is 16/9 at the top of the card (16/8.4 under 760px) with a soft accent wash behind it. Cost: about 1KB per scene, no requests, no raster weight.
- Hero art: a full-bleed background layer behind the hero copy, never a framed panel or a picture card. The art sits in `.mh-hero-bg` (absolute, inset 0), `object-fit: cover`, `object-position: center 50%` on desktop and `center 38%` under 760px so the crop stays sensible on a phone. A two-stop scrim over it (a radial of `--bg` from 26% to 100% plus a vertical `--bg` wash) keeps every line of the copy readable at any accent, and the art is faded out into `--bg` at the bottom so it hands over to the next section. It carries `fetchpriority="high" decoding="async"` and no lazy attribute, so it never delays first paint but is not deferred either.
- No image is used twice for two different meanings on the same screen.

## 7. Brand motif

The crystal above the open book, taken from the hero. It repeats as: the logo mark, the icon chip on every cover, the accent tile glow, and the section divider rule (a short 34px stroke, the same length everywhere). Nothing else carries it; one appearance per screen region.

## 8. Accent flow

Whatever hue is picked: icons (`--pri`), gradients (`--a1..--a3`, `--btn1/--btn2`), dividers and borders (`--ln` mixed with `--pri`), focus rings (`--pri`, 2px, offset 2), charts (`--a3`→`--a1`), image overlays (`--bg`, itself derived), and the hero background all move together. A page that keeps a fixed colour while the accent changes is a bug.

## 9. Assistant voice conversation

The smart assistant keeps one conversation, typed or spoken. Voice is a mode of the same panel, not a second screen:

- Entry: a primary `ابدأ محادثة صوتية` button (wave icon, the button gradient) in the empty state, and a wave icon button in the panel header that toggles the mode on and off. Both are 44px minimum targets.
- While the mode is on, one slim state strip sits above the input row: a 9px accent dot, a one-line state (`بسمعك… اتكلم عادي`, `بفكر في الرد…`, `برد عليك بصوت…`, `المحادثة واقفة`), and a single `إنهاء` button in `--bad` on a 10% `--bad` wash. The strip is the only place the conversation state lives; it never becomes a section or a card.
- The dot is the only motion: a 1.6s pulse, faster (0.85s) while speaking or thinking, still while paused, and none under `prefers-reduced-motion`.
- Turns chain without a tap: the reply is spoken, then the mic reopens 430ms later. The mic button in the input row stays as the barge-in control (stop the reply, listen now) and as pause/resume, and it keeps its existing red listening state.
- Spoken turns are one or two short sentences ending in a short question, plain text only (the server drops Markdown and lists when the request is a voice turn), so the reply sounds like a person and invites the next answer.
