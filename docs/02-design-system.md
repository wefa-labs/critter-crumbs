# Critter Crumbs — Design System

**Document 2 of 4** · Status: draft for review · 2026-09-01
Upstream: `01-prd.md` (vocabulary §3, rules §5, flows §7). Downstream: `03-game-design.md`, `04-technical-spec.md`.

> **Status, 10 November 2026.** Kept up to date as the app changes; dates in it are from when each part was written. The [README](../README.md#current-status) says where the project stands.

**Licence scope, 2026-10-28.** Functional frontend software is MIT. WEFA reserves the critter generator, portrait and mesh artwork implementations, art and branding identified in [LICENSE-WEFA](../LICENSE-WEFA). Their description in this specification does not grant reuse rights to that material. Third-party fonts retain their existing licences. See the [licence overview](../LICENSE).

**How to read this document.** Written for coding agents, with a human reviewing.

- Token values are normative. Change a token, not a component.
- **Decision (D#)** marks a design decision made here that the brief left open. Implement as written unless overruled; collected in §14.
- **Open (DQ#)** marks something the reviewer must confirm; collected in §14.
- Numbers for motion curves, growth, and every sound token belong to the Game Design document. Rendering architecture, bundle splitting, and the canvas–DOM sync mechanism belong to the Technical Spec; this document states the contract they must satisfy.
- All UI copy in this document is canonical (§10). Add strings there, never inline in components.

---

## 1. Direction

**The world.** A burrow: warm earth, sunlight coming in from the entrance, small soft creatures, bread crumbs. Everything visual should be describable with the same six words (§2); the sound has had its own brief since October 2026 (Game Design §5.1). This is a tool adults use to move real money, so the charm is in materials and motion, never in cuteness of copy or cartoon UI.

**Palette.** Six named colours carry the identity: **Oat** ground, **Burrow** ink, **Honey** crumbs, **Moss** for done and alive, **Clay** only for errors, **Dusk** only for sleep. Honey is reserved for crumbs, except the gold primary action adopted on 2026-10-06 (D14). The primary action uses ink text and an ink outline.

**Type.** The device’s system sans throughout, with bold headings and one 12, 14, 16, 20 and 28 px scale (D14). The wordmark alone has a face of its own, Grandstander Black (D25): one self-hosted file that holds only the wordmark’s letters.

**Layout.** Mobile-first, one column of content with a grid of critters standing on a shared ground; the pile of crumbs sits under the thumb. Desktop widens the grid and moves the pile to a side rail. Nothing is a shrunken desktop app.

**Signature.** The pile is not a progress bar. It is a **heap** — an actual mound of crumb glyphs in the sticky bar that visibly dwindles as you scatter, with a crumb hopping from the heap to the critter on every tap. It is drawn in SVG in the DOM, so it costs nothing, works in the 2D fallback, and is the one thing people remember.

**Deliberately avoided.** The default "warm cream page, high-contrast serif, terracotta accent" look. Our ground is sand-coloured with a directional light, the display face is low-contrast and soft, terracotta appears only on errors, and the working accents are honey and moss. If a screen starts to look like a generic warm landing page, the honey is being used for something that is not a crumb.

## 2. Shared palette words — materials, light, and sound

The Game Design document must use exactly these words when describing sound. They are the contract that makes the 3D layer and the audio feel like one world.

**Sound, from 8 October 2026.** The sound no longer follows the last column of this table. Afolabi set a new direction, bright, bouncy and melodic with music (`docs/decisions.md`), and Game Design §5.1 is its brief. The column stays as the record of the first brief. Materials and light still follow the six words.

| Word | In materials and light | In sound |
|---|---|---|
| **Warm** | Oat, honey, and clay hues; key light at ~3200 K (`#FFE2B8`); no cool tints except Dusk for sleep | Low-mids emphasised; nothing bright above ~6 kHz; no metallic partials |
| **Soft** | Roughness ≥ 0.9 on every body surface; only the eyes carry a catchlight; blob shadows, no hard-edged shadows | Attacks of 5–20 ms, no clicks; rounded envelopes; nothing digital |
| **Matte** | No environment reflections, no bloom, no post-processing; key-to-fill ratio around 3:1 | Dry — a short, small room; no shimmer reverb, no long tails |
| **Wooden** | Ground and props in Burrow and Bark tones; every radius rounded, nothing sharp | Marimba and woodblock-like tones; plucked strings; soft thumps |
| **Organic** | Hash-driven asymmetry in every critter; a slow idle wobble; nothing perfectly still or perfectly regular | Micro-variation on every trigger (the Game Design document sets the amounts: ± 25 cents on ticks, ± 10 cents on plucks, ± 8 % gain, ± 10 ms timing); no two crumbs identical |
| **Quiet** | Small motion amplitudes; nothing blinks; the feast is the only big movement | Everything except the feast under 200 ms and low in the mix; restraint is what makes the feast land |

## 3. Tokens

Tokens are CSS custom properties on `:root`, prefixed `--cc-`. The same values are mirrored in a `tokens.ts` module for the canvas layer (§4) and the 2D critter renderer (§5.7); one source, generated in the build (mechanism: Technical Spec). There are two looks, light and dark (**D26**, §14): the dark look gives new values to some of the same tokens (`tokens.dark.json`) and adds none. The values in the tables below are the light look’s.

### 3.1 Colour

All values are sRGB hex. Contrast ratios are against Oat unless stated; see §12.2 for the full matrix.

| Token | Value | Use | Contrast on Oat |
|---|---|---|---|
| `--cc-oat` | `#F1E7D6` | Page ground. The DOM background behind the transparent canvas | — |
| `--cc-surface` | `#FBF6EC` | Cards, sheets, statement panels | — |
| `--cc-sunken` | `#E6D9C3` | Recessed areas: the pile bar, number fields, table header | — |
| `--cc-burrow` | `#2A211A` | Primary text; primary button fill; focus ring | 12.9 : 1 |
| `--cc-soil` | `#5A4B3C` | Secondary text; labels | 6.8 : 1 |
| `--cc-bark` | `#6F6055` | Tertiary text: captions, counters, timestamps. Never on `--cc-sunken` (4.3 : 1 there) | 4.9 : 1 |
| `--cc-line` | `#D6C7AD` | Hairlines and dividers (decorative only) | 1.4 : 1 |
| `--cc-line-strong` | `#857463` | Input borders, switch tracks, anything whose edge carries meaning | 3.7 : 1 |
| `--cc-honey` | `#D89A2E` | Crumbs, the heap, crumb glyphs. Decorative fill only; never text, never a button | 2.0 : 1 |
| `--cc-crust` | `#A86B14` | Crumb outlines; the heap's stroke; any honey element whose edge must read | 3.6 : 1 (non-text) |
| `--cc-honey-tint` | `#F5E6C4` | Highlight background behind a crumb count while pouring | — |
| `--cc-moss` | `#6B7F4A` | "Scattered" and "alive" fills; switch on-state | 3.6 : 1 (non-text) |
| `--cc-moss-ink` | `#43552B` | Text on `--cc-moss-tint`; success text on Oat | 6.7 : 1 |
| `--cc-moss-tint` | `#DDE5CC` | Success chip background | — |
| `--cc-clay` | `#C2563C` | Error fills and icons | 3.9 : 1 (non-text) |
| `--cc-clay-ink` | `#973A26` | Error text | 5.8 : 1 |
| `--cc-clay-tint` | `#F3D9D0` | Error banner background | — |
| `--cc-dusk` | `#7C7A94` | Asleep badge, the "z" glyphs, dusk lighting tint. Decorative | — |
| `--cc-focus` | `var(--cc-burrow)` | Focus ring colour (§12.5) | 12.9 : 1 |

Semantic aliases (components use these, not the raw names):

| Alias | Value |
|---|---|
| `--cc-text` / `--cc-text-2` / `--cc-text-3` | burrow / soil / bark |
| `--cc-bg` / `--cc-bg-raised` / `--cc-bg-sunken` | oat / surface / sunken |
| `--cc-action` / `--cc-action-text` | burrow / oat |
| `--cc-ok` / `--cc-ok-text` / `--cc-ok-bg` | moss / moss-ink / moss-tint |
| `--cc-error` / `--cc-error-text` / `--cc-error-bg` | clay / clay-ink / clay-tint |
| `--cc-crumb` / `--cc-crumb-edge` | honey / crust |

Rules:

- Text is always Burrow, Soil, Bark, Moss-ink, or Clay-ink. Nothing else is ever text.
- Honey and Crust appear only on crumbs and the heap (**D5**). The "crumb" is the only thing in the app that is gold.
- `@media (prefers-contrast: more)`: `--cc-line` → `--cc-line-strong`, `--cc-bark` → `--cc-soil`, and the heap's stroke width doubles.
- `color-scheme` is declared on `:root` with the look in use, so native controls and scrollbars match (**D26**).

### 3.2 Type

| Role | Family | Weight | Where |
|---|---|---|---|
| Display | `"Young Serif", "Iowan Old Style", "Palatino", Georgia, serif` | 400 (the face has one weight) | Burrow name, feast title, section titles, critter names in the grid, the big numbers at the feast |
| Body / UI | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif` | 400 / 600 | Everything else, including statements |
| Data | `ui-monospace, "SF Mono", Menlo, Consolas, monospace` | 400 | Addresses, attestation UIDs, the CSV preview |

**D2** — one self-hosted font file (Young Serif, Latin subset, WOFF2, ~30 KB), `font-display: swap`, with `font-size-adjust: from-font` on display elements so the serif fallback occupies the same space while it loads (no layout shift). The body face is the device's own: zero payload, best hinting on every phone, and it keeps the chrome quiet under the display face. Young Serif is chosen for its soft, carved, low-contrast letterforms — the "wooden" word made into type. It is swappable through one token (`--cc-font-display`); confirm the choice, **DQ1**.

Scale (rem; base 16 px; `cqi` is the content container's inline size):

| Token | Size | Line height | Use |
|---|---|---|---|
| `--cc-text-xs` | 0.75rem (12) | 1.4 | Counters, timestamps, table captions |
| `--cc-text-sm` | 0.875rem (14) | 1.45 | Secondary UI, helper text, chips |
| `--cc-text-md` | 1rem (16) | 1.5 | Default UI, form controls, buttons |
| `--cc-text-lg` | 1.125rem (18) | 1.6 | Statement text in the read pass |
| `--cc-text-xl` | 1.375rem (22) | 1.2 | Section titles (display face) |
| `--cc-text-2xl` | `clamp(1.75rem, 5cqi, 2.5rem)` | 1.1 | Feast and burrow titles (display) |
| `--cc-text-3xl` | `clamp(2.5rem, 9cqi, 4rem)` | 1.0 | The big number at the feast (display) |

Rules:

- Statement measure: `max-inline-size: 62ch` at `--cc-text-lg`. Headings use `text-wrap: balance`; statement paragraphs use `text-wrap: pretty` (progressive enhancement).
- Every count, total, and share uses `font-variant-numeric: tabular-nums` so numbers don't jitter while pouring.
- Never all-caps for emphasis, never justified text, never text below 12 px.
- Fluid sizes stay within 2.5× of their minimum (zoom safety).

### 3.3 Spacing

`--cc-space-1` … `--cc-space-10` = 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px (declared in rem). Component internals use 1–4; layout gaps use 4–7; section rhythm uses 7–10.

### 3.4 Radius

| Token | Value | Use |
|---|---|---|
| `--cc-radius-sm` | 8 px | Inputs, chips, table cells' selection |
| `--cc-radius-md` | 14 px | Buttons, cards |
| `--cc-radius-lg` | 22 px | Sheets, the pile bar's top corners, statement cards |
| `--cc-radius-pill` | 999 px | Toggles, count badges, the participation line's chips |

Nothing in the DOM has a square corner. This is the "wooden" word again: everything is worn smooth.

### 3.5 Elevation and borders

Shadows are tinted with Burrow, never black.

| Token | Value | Use |
|---|---|---|
| `--cc-shadow-1` | `0 1px 2px rgb(42 33 26 / .10), 0 2px 6px rgb(42 33 26 / .06)` | Cards at rest |
| `--cc-shadow-2` | `0 6px 16px rgb(42 33 26 / .14)` | Raised: an expanded statement, a hovered card on desktop |
| `--cc-shadow-3` | `0 16px 40px rgb(42 33 26 / .22)` | Sheets and dialogs |
| `--cc-shadow-up` | `0 -4px 16px rgb(42 33 26 / .10)` | The sticky pile bar |
| `--cc-border` | `1px solid var(--cc-line)` | Decorative separation |
| `--cc-border-strong` | `1.5px solid var(--cc-line-strong)` | Inputs, anything that must meet 3 : 1 |

The DOM ground carries one light: a soft radial glow at the top-left of the page (`--cc-ground-glow: radial-gradient(120% 60% at 15% -10%, #FBF4E6 0%, transparent 60%)`) over Oat. The 3D key light comes from the same direction (§4.2), and DOM shadows fall bottom-right. One light source for the whole page.

### 3.6 Motion tokens (DOM)

| Token | Value | Use |
|---|---|---|
| `--cc-dur-1` | 120 ms | State changes: hover, press, chip swap |
| `--cc-dur-2` | 200 ms | Enter/exit of small elements; the crumb's hop from heap to critter |
| `--cc-dur-3` | 320 ms | Layout changes: a statement expanding in place |
| `--cc-dur-4` | 600 ms | Designed moments in the DOM: the statement reveal stagger |
| `--cc-ease-out` | `cubic-bezier(.2, .8, .2, 1)` | Default for anything arriving |
| `--cc-ease-in-out` | `cubic-bezier(.6, 0, .2, 1)` | Layout changes |
| `--cc-ease-hop` | `cubic-bezier(.3, 1.4, .5, 1)` | The crumb's hop only |

Under `prefers-reduced-motion: reduce` and the **Still critters** setting (§12.7): every duration above becomes 0 ms except opacity crossfades, which cap at `--cc-dur-1`. The specific critter wake and growth transitions in Game Design §3.5 use 200 ms and 320 ms opacity crossfades in both SVG and 3D. Those exceptions preserve the frozen feel constants; they introduce no spatial motion. Other DOM opacity transitions retain the 120 ms cap.

### 3.7 Layers

| Token | z-index | What |
|---|---|---|
| `--cc-z-canvas` | 0 | The WebGL canvas (fixed, full viewport, `pointer-events: none`) |
| `--cc-z-content` | 1 | All page content |
| `--cc-z-sticky` | 10 | The pile bar, the top bar |
| `--cc-z-sheet` | 20 | Non-modal sheets (settings on desktop) |
| top layer | — | Native `<dialog>` and popovers; never z-indexed by hand |

### 3.8 Iconography

No icon library (**D4**). One inline SVG sprite, 24 × 24 viewBox, 1.75 px stroke, round caps and joins, Burrow by default. The full set for v0:

`crumb`, `plus`, `minus`, `clock`, `link`, `copy`, `check`, `warning`, `sound-on`, `sound-off`, `ambience` (a leaf), `still` (a pause bar), `simple-view` (a flat critter outline), `replay`, `download`, `chevron-left`, `chevron-right`, `chevron-down`, `external`, `sleep` (a small "z"), `chain` (for the on-chain record), `leave`.

Every icon-only button has a visible tooltip on desktop hover and an accessible name (§12.6). Decorative icons are `aria-hidden="true"`.

**The crumb glyph** (`crumb`) is the app's one piece of iconography with character: an irregular six-sided lump, Honey fill, Crust 1 px edge, a lighter fleck at the top-left (the page's light). It appears at 12 px beside counts, at 16 px in buttons, and at 14–20 px in the heap (§7.4) with randomised rotation per instance.

## 4. The 3D layer palette

Only critters live in the canvas. The canvas is transparent (`alpha: true`), fixed to the viewport, behind all DOM content, so the DOM's Oat ground and light glow are the scene's background in both 3D and 2D.

### 4.1 Materials

| Element | Material | Roughness | Metalness | Colour |
|---|---|---|---|---|
| Body, head, ears, limbs, tail | `MeshStandardMaterial` | 0.92 | 0 | Critter base colour (§5.4) |
| Belly patch, ear inner, cheeks | same | 0.92 | 0 | Critter accent colour (§5.4) |
| Eye white | same | 0.55 | 0 | `#FBF6EC` (Surface) |
| Pupil | same | 0.35 | 0 | `#2A211A` (Burrow) — the only glossy point on a critter, so it reads as alive |
| Crumb (flying, and in the mouth) | same | 0.8 | 0 | Honey `#D89A2E` with vertex-colour variation ±6 % lightness |
| Ground blob shadow | Sprite, radial gradient | — | — | Burrow at 0.22 → 0 alpha; scales with the critter's footprint |

No environment maps, no bloom, no SSAO, no post-processing of any kind (performance budget: Game Design). `dithering: true` on body materials to avoid banding on the soft gradients. Colour management on; colours are authored in sRGB and converted by Three.js.

### 4.2 Lighting presets

Three presets, three lights each. The Game Design document sequences transitions between them (dusk → feast is a beat of the feast).

| Preset | Hemisphere (sky / ground / intensity) | Directional (colour / intensity / position) | Ambient (colour / intensity) | When |
|---|---|---|---|---|
| `day` | `#FFF4E3` / `#C7A67C` / 0.9 | `#FFE2B8` / 1.5 / `[3, 6, 4]` | `#F1E7D6` / 0.2 | Scattering, results, the burrow home |
| `dusk` | `#E9E2F0` / `#8C7C90` / 0.6 | `#C8BFE0` / 0.7 / `[-2, 5, 3]` | `#D9D2E3` / 0.25 | Arrival (critters asleep), gathering, waiting for the feast |
| `feast` | `#FFF1D6` / `#D9A860` / 1.1 | `#FFD590` / 2.0 / `[2, 7, 3]` | `#F1E7D6` / 0.25 | The feast sequence, then easing back to `day` |

The directional light is the page's one light (§3.5): it comes from the upper left, matching the DOM glow. No shadow maps on any device — blob sprites only. Tone mapping `ACESFilmic`, exposure 1.0, sRGB output.

### 4.3 Camera and staging

Each critter is staged in its own DOM stage rect (§6.3). Camera per stage: perspective, 28° vertical FOV, positioned so a scale-1.0 critter fills ~70 % of the stage height with its feet at the lower third. The critter faces the camera with a 12° turn to its left so the ear silhouette reads. The Technical Spec chooses the mechanism that renders one canvas into many DOM-tracked rects (drei `View` is the candidate, **D7**); this document only fixes the framing.

### 4.4 Critter colour space

Critter colours are drawn in OKLCH so every hue sits at the same perceptual weight against Oat:

| Channel | Range | Note |
|---|---|---|
| Lightness (L) | 0.58 – 0.76 | Never lighter, or the critter melts into Oat; never darker, or it reads as a silhouette |
| Chroma (C) | 0.06 – 0.13 | Muted: felt and clay, not plastic |
| Hue (H) | 0 – 360 | Uniform; every hue is allowed, the L/C box keeps them in the same world |
| Accent | H + 15° … + 45°, L + 0.12 | Belly, ear inner, cheeks |

Converted to sRGB at generation time; clipped in-gamut by reducing C.

### 4.5 Crumbs in 3D

A crumb is a low-poly irregular lump (a 6–8 face polyhedron, ≤ 20 triangles), Honey with vertex jitter. Crumbs exist in the canvas only while flying (tap: one crumb hops from the critter's stage edge to its mouth; hold: a stream), and briefly at the mouth. They are instanced (one geometry, one material). The count is never conveyed by crumbs on screen — the DOM number is the count; crumbs are the feeling.

## 5. Critter generation

### 5.1 Inputs and determinism

```
seed      = cyrb53( lowercase(address) + ":" + variant + ":" + GEN_VERSION )
rng       = mulberry32(seed)           // 32-bit integer maths only; identical on every platform
params    = draw(rng)                  // fixed draw order below
```

- `address` — the owner's address for a person; the derived identifier for an option (Technical Spec).
- `variant` — 0 by default; incremented by re-rolls, up to 4 (PRD F2); stored per address (PRD P10).
- `GEN_VERSION` — `"1"`. Any change to the draw order, ranges, or composition rules that alters output for an existing seed requires a new version and a migration decision; the generator is frozen before the September rehearsal (**D8**).
- No dependencies: cyrb53 and mulberry32 are ~15 lines each, public-domain, and shared by the 3D and 2D renderers so a critter is the same critter everywhere.

### 5.2 Parameter space

Drawn in this order. "choice" draws use the listed weights; "uniform" draws are linear in the range.

| # | Parameter | Draw | Range / options (weights) | Affects |
|---|---|---|---|---|
| 1 | `bodyShape` | choice | egg 35, bean 25, capsule 25, round 15 | Body primitive |
| 2 | `bodyHeight` | uniform | 0.85 – 1.25 | Body scale Y (units) |
| 3 | `bodyWidth` | uniform | 0.75 – 1.15 | Body scale X/Z |
| 4 | `belly` | uniform | 0 – 0.30 | Forward bulge of the lower body |
| 5 | `headShape` | choice | round 45, egg 30, squarish 25 | Head primitive |
| 6 | `headSize` | uniform | 0.50 – 0.72 × bodyHeight | Head diameter |
| 7 | `headTilt` | uniform | −8° – +8° | Resting head roll |
| 8 | `earType` | choice | round, pointed, long, floppy, tufts, none (equal) | Ear geometry |
| 9 | `earSize` | uniform | 0.18 – 0.50 × headSize | Ear length |
| 10 | `earSpread` | uniform | 35° – 75° | Angle from vertical |
| 11 | `eyeStyle` | choice | round 50, oval 30, half-lid 20 | Eye shape |
| 12 | `eyeSize` | uniform | 0.10 – 0.20 × head diameter | Eye diameter (tuned up from 0.06–0.13 after rendering: smaller eyes read as beads at grid size) |
| 13 | `eyeSpacing` | uniform | 0.32 – 0.62 × head width | Distance between eyes |
| 14 | `eyeHeight` | uniform | 0.45 – 0.62 × head height | Vertical placement (from the chin) |
| 15 | `pupilSize` | uniform | 0.45 – 0.70 × eyeSize | Pupil diameter |
| 16 | `snout` | choice | none 40, button 35, muzzle 25 | Small nose/muzzle primitive |
| 17 | `cheeks` | boolean | 30 % true | Two accent discs |
| 18 | `armType` | choice | stubs 50, paws 30, none 20 | Arm primitives |
| 19 | `legLength` | uniform | 0.15 – 0.35 × bodyHeight | Stubby legs, always present |
| 20 | `tailType` | choice | none 30, puff 25, curl 25, stub 20 | Tail primitive |
| 21 | `markings` | choice | none 55, belly patch 25, spots 20 | Accent-colour regions |
| 22 | `hue` | uniform | 0 – 360 | Base colour H |
| 23 | `chroma` | uniform | 0.06 – 0.13 | Base colour C |
| 24 | `lightness` | uniform | 0.58 – 0.76 | Base colour L |
| 25 | `accentShift` | uniform | +15° – +45° | Accent hue offset |
| 26 | `idlePhase` | uniform | 0 – 1 | Phase offset for the idle wobble; not part of identity |

Silhouette diversity is guaranteed by discrete draws alone: 4 bodies × 3 heads × 6 ears × 3 snouts × 3 arms × 4 tails = 2,592 distinct silhouettes before any continuous parameter or colour. Colour is never the only difference between two critters in a burrow of ten; if a collision on the discrete draws does occur, the continuous parameters still separate them. No uniqueness check is performed (a re-roll is the user's tool).

### 5.3 Composition rules (3D)

**Garden Spirits (16 December 2026).** Every build opens with the eight sculpted species. The following primitive table describes the original version 1 look. The critters share a rig and have species-specific surfaces. The same version 2 address and variant select the species, coat, markings, proportions and idle phase on every screen. Similar critters can share a coat. Names and positions still identify the recipients.

Use the tree entrance outside a burrow. When no element is selected, use the Harvest and Moonlit clearings without assigning an element. Give solo critters and small groups more space while keeping the denser arrangements for larger groups.

Show the individual portrait before 3D loads. The second artwork set keeps each species, coat index and marking. The twilight coat uses a distinct hue for each family. The paired WebP holds two square views of the same model, awake above and asleep below. Anchor both to the same feet and crop the face using that species’ camera. If the image cannot load, draw the corresponding painted SVG. Simple view keeps the paired portraits. Use `?critters=garden` for the earlier painted look or `?critters=1` for version 1.

Primitives only, low segment counts, no subdivision:

| Part | Geometry | Segments | Notes |
|---|---|---|---|
| Body | Sphere / capsule (`CapsuleGeometry`) scaled to shape | 16 × 12 | `bean` = sphere with a slight forward shear; `egg` = sphere scaled 1 : 1.25 : 1 |
| Head | Sphere / rounded box (drei `RoundedBox`) | 16 × 12 / 4 | Sits on the body with 12 % overlap so the join is hidden |
| Ears | Cone, flattened sphere, or capsule per type | 8 – 12 | `tufts` = three tiny cones; `floppy` = capsule rotated outward and down |
| Eyes | Sphere (white) + sphere (pupil) | 10 × 8 | Pupils offset toward the camera by 30 % of eye radius; `half-lid` adds a body-colour cap |
| Snout | Small sphere / capsule | 8 | Accent colour for `button`; body colour for `muzzle` |
| Arms, legs | Capsules | 8 | Legs half-sunk in the ground plane so feet are implied, not modelled |
| Tail | Sphere (puff), torus segment (curl), capsule (stub) | 8 – 12 | Behind and slightly to the camera's right |
| Cheeks, spots, belly patch | Flattened spheres, sunk 70 % into the body | 8 | Accent colour |
| Mouth | Torus segment, ≤ 40 triangles, Burrow at 60 % opacity | 8 × 6 | Added by Game Design G5; hidden below mood 0.35; curvature follows mood (Game Design §3.4). In 2D, a stroked arc |

Budget: **≤ 3,000 triangles per critter**, ≤ 12 draw calls per critter (parts sharing a material are merged at generation time). Ten critters ≤ 30,000 triangles. The whole-scene budget, frame rate target, and device floor are the Game Design document's.

### 5.4 Runtime state (not identity)

The generator produces the critter's *identity*. Its *state* is a small vector the scene applies every frame; the Game Design document defines the curves that drive it.

| State | Range | Visual meaning |
|---|---|---|
| `asleep` | 0 – 1 | Eyes closed (lids from the top), ears drooped 40 %, slow 4 s breathing, the `sleep` glyph in the DOM label |
| `awake` transition | — | Eyes open, ears lift, one small stretch — the wake moment |
| `fed` | 0 – 1 | Share of crumbs received (compressed curve in Game Design): scale 1.0 → 1.35 max, cheeks fuller, posture more upright |
| `mood` | 0 – 1 | Eye openness, mouth curve, ear lift. Mostly follows `fed`; the feast pushes it |
| `bump` | impulse | The squash-and-stretch on receiving a crumb |
| `isOwn` | boolean | The viewer's own critter: `asleep` held at 1, no feeding controls |

### 5.5 Names

- Name = ENS reverse record, else the display name typed at first connect (PRD F2). Options are named by the creator.
- A display name or an option name is 1 to 16 characters on every new save, counted in code points as the server counts them; its field counts to 16 and stops there (**D35**). Names saved before the limit stay as they are.
- Display: display face in the grid; body face in tables and lists. Truncate at 24 characters with an ellipsis; the full name is the element's `title` and accessible name.
- Addresses are never a critter's visible name except as a fallback for a member who has neither ENS nor a display name yet: `0x1234…abcd` (6 + 4), in the data face.

### 5.6 Where 3D is used, and where 2D is used

**3D where feeding happens; 2D everywhere else** (**D6**). The 3D critter appears only in the scatter pass grid and the feast/results grid. Everywhere else — home, burrow member list, read pass cards, results table rows, the participation line, dialogs — the critter is its 2D portrait (§5.7). This keeps the read pass free of WebGL entirely: the 3D bundle and context warm up in the background while the member reads, and the grid appears with portraits first, crossfading to 3D when it is ready (§11).

### 5.7 The 2D portrait

An SVG in a 120 × 150 viewBox, drawn from the same parameters by a pure function shared with the fallback (§11). Both renderers consume one shared **layout** step, so the 2D portrait and the 3D mesh have the same proportions by construction:

```
yF      = { egg: 1.25, bean: 1.10, capsule: 1.15, round: 1.00 }[bodyShape]
bh      = 0.5 × bodyHeight × yF          // body half-height (units)
bw      = 0.5 × bodyWidth                // body half-width
leg     = legLength × bodyHeight
bodyC   = 0.6 × leg + bh                 // body centre above the feet
hr      = 0.5 × headSize × bodyHeight    // head radius
headC   = bodyC + bh + 0.76 × hr         // head overlaps the body by 12 % of its diameter
earLen  = earSize × 2 × hr × 1.8
```

The 2D portrait maps units to pixels at **46 px per unit**, feet on the line y = 140, centred at x = 60:

| Part | Mapping |
|---|---|
| Legs | Two rounded rects, 0.2 units wide, from the feet to `leg`, drawn before the body |
| Body | Ellipse at (60, 140 − bodyC·46), rx = bw·46, ry = bh·46; `bean` skews the ellipse 5°; `belly` adds a lower ellipse |
| Head | Circle r = hr·46 at (60, 140 − headC·46); `egg` stretches 1.15 vertically; `squarish` is a rounded rect 1.1 × 0.92; tilted by `headTilt` |
| Ears | Paths per type at the head rim, mirrored, rotated by `earSpread` (+70° for `floppy`, +25° when asleep); inner accent shape |
| Eyes | White circle r = eyeSize·hr·46 (oval 0.85 × 1.15; half-lid adds a body-colour cap); pupil r = pupilSize × eye radius, offset 15 % of the radius toward the viewer's right (the 12° turn); one Surface catchlight; asleep = a stroked arc |
| Snout, cheeks, markings, tail, arms | Simple shapes in accent colour; the tail is drawn behind the body |
| Shadow | Ellipse under the feet, Burrow at 0.18 alpha, scaling with `fed` |
| Growth | The whole figure scales about the feet by 1 + 0.35·fed |
| Sizes | 40 px (lists), 64 px (read pass), 96 px (dialogs), fills the stage in Simple view |

Portraits are `role="img"` with the critter's name as `<title>` when they stand alone; decorative (`aria-hidden`) when next to the name.

## 6. Layout: breakpoints and the grid

### 6.1 Breakpoints

| Name | Min width | Critter columns | Pile placement | Content column |
|---|---|---|---|---|
| `xs` | 0 | 1 | Sticky bottom bar | 100 % − 32 px |
| `base` | 360 px | 2 | Sticky bottom bar | 100 % − 32 px |
| `md` | 600 px | 3 | Sticky bottom bar | max 640 px, centred |
| `lg` | 960 px | 4 | Side rail, 280 px, sticky | max 640 px in text screens; grid max 1,120 px |
| `xl` | 1,280 px | 4 | Side rail, 280 px | Grid max 1,120 px, centred |

`xs` exists for 200 % zoom on small phones and for very narrow windows; it is the 2-column layout collapsed, not a separate design. Nothing scrolls horizontally except the read pass carousel and wide tables inside their own `overflow-x: auto` containers.

### 6.2 Page shell

```
┌─────────────────────────────────────────┐
│ ◆ Burrow name                   (face) │  <header>  burrow line, title, your critter's face (D31)
├─────────────────────────────────────────┤
│                                         │  <main>    content column / critter grid
│                                         │
│                                         │
├─────────────────────────────────────────┤
│ [heap]  37 to go             [Scatter]  │  <aside>   pile bar (scatter pass only); safe-area aware
└─────────────────────────────────────────┘
```

- `<header>` on a screen with a floor is the frame's (D31): the burrow line over the title, and your critter's face. While gathering, a feast's phase and both closes are the first row of its sheet, their absolute times a tap away (§8, `Closes`); the game's screens carry the scattering close in their header and dock.
- `<main id="content" tabindex="-1">` receives focus on every route change. A skip link precedes the header. A screen drawn over the rest (the first meeting, your critter's profile, D33 and D34) stands outside `<main>`, which is inert beneath it with the header and the skip link, and takes the focus itself; closing the profile returns the focus to the face that opened it.
- The pile bar is `position: sticky; bottom: 0` on `xs`–`md`, height 64 px + `env(safe-area-inset-bottom)`, with `--cc-shadow-up`; on `lg`+ it becomes a `position: sticky; top: var(--cc-space-6)` rail to the right of the grid.
- Viewport height uses `dvh` where it matters (the feast's centred layout), never `vh`.
- On desktop a screen's words stand in a side panel 400 to 480 px wide (a quarter of the window), at the phone's type sizes. The first steps' panel is the exception from 1,280 px (`xl`): 480 to 620 px (40 % of the window), with its words a size up, 28 px over 20 px and 16 px for its secondary lines, so a line keeps 45 to 60 characters (D36).

### 6.3 The critter grid and the stage contract

Every critter occupies a **cell**. The cell is DOM; the critter inside it is drawn by the canvas (3D) or the portrait SVG (2D) into the cell's **stage**.

```
┌────────────────┐
│                │
│     stage      │   aspect 4 : 5; critter fills ~70 % of its height, feet at the lower third
│                │
├────────────────┤
│ Fern       · 12│   name (display face) · count (tabular) with the crumb glyph
│ Ran the … ▾    │   statement collapsed to one line; expands in place (<details>)
│ [ − ] [ 12 ][+]│   controls row, scatter pass only: 44 × 44 targets, number field between
└────────────────┘
```

The stage contract the Technical Spec must satisfy:

1. The DOM owns layout. The stage is an empty element with a known rect; the canvas draws the critter inside that rect and nowhere else.
2. Scrolling, resizing, and column changes move critters with their cells with no visible lag beyond one frame.
3. The stage's background is transparent; Oat and the page glow show through in both modes.
4. Each stage carries `data-critter-id`; the canvas never guesses positions from indices.
5. Pointer events on the stage pass to the DOM cell (the canvas is `pointer-events: none`); tapping a critter's stage is equivalent to tapping its `+` control (**D3** of the interaction model: the whole stage is a target, the controls row is the precise target).

Gaps: 12 px (`base`), 16 px (`md`), 24 px (`lg`+). Cells sit on a shared **ground line**: a 2 px Bark-tinted hairline at 4 % alpha runs behind each row at the feet height, so the critters stand on something.

### 6.4 The read pass

A horizontally scrolling list of statement cards, one per critter in the same order as the grid:

- `<ul role="list">` with `scroll-snap-type: x mandatory`; each `<li>` `scroll-snap-align: center`, width 100 % (`base`) or 640 px (`md`+), `scroll-snap-stop: always`.
- A position line ("3 of 8") and Previous / Next buttons above the list; the current index is tracked with an `IntersectionObserver` (the CSS `scroll-state()` query is Chrome-only and not used for anything that matters).
- The card: the 64 px portrait, the name, the statement at `--cc-text-lg` with `62ch` measure, links underlined. A card with no statement shows `read.noStatement`.
- The last card's footer carries **Start scattering**; the top bar always carries **Go to scattering**, so reading is encouraged but never a gate.
- Keyboard: Left/Right and Home/End when the list has focus; the buttons work everywhere. Focus never moves because of a snap.

### 6.5 Results

The settled critter grid (fed states applied, static) above a real `<table>`: Critter · Crumbs · Share, sorted by crumbs descending, ties sharing their line (`results.tie`). Below: the participation line, the did-not-scatter line, the CSV button(s), and — for public feasts — the on-chain record (PRD F9). The giver matrix, when individual scatters are open, is a second table in its own `overflow-x: auto` container with sticky first column. The container is a stop in the Tab order, a region named `results.givers.title`, and the arrows scroll it sideways rather than turning the circle; a statement's scrolling box in its bubble or panel is a named stop too, and takes focus as a phone statement opens, so every engine, Safari's included, can scroll both from the keyboard (QA accessibility-06).

## 7. Component inventory

States use the same names everywhere: `default`, `hover` (pointer devices only), `focus-visible`, `active`, `disabled` (removed from tab order — only for controls that cannot apply at all), `aria-disabled` (focusable, explains why), `loading`, `error`, `done`.

### 7.1 DOM components

| Component | Purpose | Anatomy | States | Accessibility notes |
|---|---|---|---|---|
| `AppShell` | Page frame | skip link, `<header>`, `<main>`, `<aside>` (pile), announcers | — | Two live regions: `#announce` (polite) and `#alert` (assertive), atomic |
| `ScreenHeader` | Where you are | back chevron where there is a parent, the burrow line over the title (or the wordmark), the beta chip, your critter's face | — | `<header>`; the burrow line is a link, not a heading; the title is the screen's `<h1>` (D31) |
| `PhaseChip` | Current phase | text chip | draft / gathering / scattering / feast | Text, not colour alone |
| `Closes` | Both deadlines while gathering, in the first row of the sheet beside the `PhaseChip` | the gathering close over the scattering close, each relative | upcoming / closing-soon (< 6 h) / closed; open shows each absolute time under it | One `<button aria-expanded>`; relative time refreshes every minute, silently (`aria-live="off"`) |
| `ConnectButton` | Enter the app | primary button | default / loading; after connecting, the shared critter-face control opens profile navigation | Label is "Connect", never mentions a wallet (PRD §3) |
| `CritterCell` | A critter in the grid | stage, name row, statement line, controls row | asleep / awake / own / done (viewer has submitted) / fed levels (results) | The cell is a `<li>`; the stage is `aria-hidden`; the name row carries the accessible summary (§12.6) |
| `ScatterControls` | Give and take crumbs | `−` button, `NumberField`, `+` button | default / at-zero-remaining (`+` aria-disabled) / at-zero-here (`−` aria-disabled) / pouring | 44 × 44 targets; tap-and-hold on both; accessible names "Give a crumb to Fern" / "Take a crumb back from Fern" |
| `NumberField` | Exact amount | `<input type="text" inputmode="numeric" pattern="[0-9]*">` | default / invalid (out of range, clamps on blur) | Label "Crumbs for Fern"; Up/Down ±1, Shift ±10; commits on Enter/blur |
| `StatementLine` | Collapsed statement in a cell | `<details><summary>` one line + chevron | collapsed / expanded | Summary text is the first line of the statement; heading-free |
| `PileBar` | The pile, remaining count, the submit | `Heap`, count, `SubmitScatter`, participation line (rail only) | remaining / empty / saving / done | `<aside aria-label="Your crumbs">`; count text is the source of truth, updated `aria-live="off"`; announcements happen on release (§12.6) |
| `Heap` | The signature (§7.4) | SVG mound of crumb glyphs | full → empty (24 → 0 visible crumbs) | `aria-hidden`; the count carries the meaning |
| `SubmitScatter` | Finalise | primary button | aria-disabled until the pile is empty / loading (signing, saving) / done | Helper text explains why it is not yet available |
| `ParticipationLine` | Who has (not) scattered / written | count + names | live | Text list; portraits decorative; refreshes politely at most once a minute |
| `StatementEditor` | Write your statement | heading, the prompt above the field, `<textarea>`, the counter and the saved state on one line, save; an option's is a card | empty / editing / saved / over-limit (blocked at 2,000) | `field-sizing: content` with `min-block-size: 6lh; max-block-size: 24lh` (your own starts at 200 px, an option's card at three lines, as the flow page draws them), fixed width; counter is `aria-live="off"` text; over-limit announced politely once |
| `StatementCard` | Read pass card | portrait, name, statement, links | default / empty | `<article aria-labelledby>`; links `rel="noopener nofollow ugc"`, same tab |
| `StatementText` | Plain text renderer | paragraphs from line breaks, URLs → links | — | Never injects HTML; auto-link only `http(s)://`; visible URL truncated at 48 chars, full in `title` |
| `Carousel` | Read pass container | list, position, prev/next | — | §6.4 |
| `ResultsTable` | Totals and shares | `<table>` with `<caption>` | default / tie rows | `<th scope="col">`; numbers tabular; share as percentage to one decimal in the UI (CSV carries full precision) |
| `GiverMatrix` | Who gave what | table, sticky first column | — | Only when individual scatters are open; caption states that |
| `CsvButton` | Export | secondary button with `download` icon | default / loading | Filename `feast-{slug}-results.csv` |
| `PrivacyControls` | Two choices | the result (Public, or Burrow only) and who gave what (Closed, or Open to the burrow after the feast), each a `SegmentedControl` of two cards | the two are independent; every combination is valid (PRD P14) | No forced or disabled state; each card says what it means, so no explainer follows them |
| `Switch` | On/off | `<button role="switch" aria-checked>` | on / off | Track `--cc-line-strong` off, `--cc-moss` on, thumb Surface; 3 : 1 in both states |
| `SegmentedControl` | One of two/three | `<fieldset>` of radios, each drawn as a card side by side; the feast type's two carry a line under their name | checked (Sunken, hard shadow) / focus-visible on the card | Native radios, unseen, each covering its card; visible legend; the card's name names its radio and its line describes it; arrow keys move the choice |
| `DeadlinePicker` | Pick a time | on Start a feast, the absolute time (§8, "Wed 7 Oct, 18:00 (PDT)") in the field, over an `<input type="datetime-local">`, and the time-zone line under the pair; the extend dialog keeps the bare native picker, with the zone by its IANA id, until it moves to the frame | default / focused (the platform's own text) / invalid (order violated) | Native picker, whose own text shows while it has the focus, and alone in forced colours; on Start a feast the time-zone line names the viewer's zone and its short form when scattering closes ("Pacific Time (PDT)") |
| `CrumbStepper` | Crumbs per critter at setup | `−` button, number field, `+` button, the help line | default / at 10 (`−` aria-disabled) / at 1,000 (`+` aria-disabled) | The game's 44 px icon buttons, "Fewer crumbs" and "More crumbs", move to the next ten and announce it (`setup.crumbs.announce`), and do nothing at their bound; the field is a native `<input type="number">` (10 to 1,000) named by its label, described by the help line, and drawn as the bold count until it has the focus |
| `Button` | Primary / secondary / quiet | `<button>` | all | Primary: Burrow on Oat; secondary: Surface with strong border; quiet: text-only Soil, underlined on hover/focus |
| `Chip` | Small status | text + optional icon | ok / neutral / error | Never colour alone; ok chips carry the `check` icon |
| `Notice` | Inline message | icon, text, optional action | info / error / offline | Errors use `role="alert"` only when they block the current action; otherwise polite |
| `ScreenNotices` | Notices that stand on a screen (`app/notices.tsx`) | at the head of each framed screen's sheet and the invite's, the flow page's stack (screen 53): the device's clock (cloud), then ENS names not looked up (cloud); over the top of the game's floor, only the game's own (the simple view, leaf, with Try 3D again) | clock / names / simple view | Each is said once through the polite announcer as it arrives; the stack itself is not a live region. A development server's own clock move does not count as the device's clock being off |
| `Sheet` / `Dialog` | Confirmations, connection | native `<dialog>` opened with `showModal()`; stable header, scrolling body, reserved feedback area, and action footer | loading / choices / waiting / error retain their outer frame | No hand-rolled focus trap; Esc closes unless busy; focus returns to the opener. Bottom sheet on phone; centred card on desktop. One way out (decision of 2026-11-03): the foot's Cancel, or Back where the dialog's action is itself a cancellation, as a text button left of the primary action; the heading carries a Close only where the foot has no way out |
| `ProfileNavigation` | Identity and settings | the same 44 px critter-face button in page and game headers opens your critter's profile, a screen with its own address drawn over the one the face was pressed on (D34) | the profile | Copy address, the settings as switches, How it works, Disconnect; its back chevron, Escape and the browser's Back return to the screen beneath, with the focus on the face |
| `Notification` | Confirm discrete actions | leaf, outcome text, dismiss control; inside the active dialog when one is open | success / dismissed | One polite announcement; no focus theft. Visible for six seconds, paused while hovered/focused; repeated actions replace the message and restart its lifetime. Errors stay visible; scatter-count announcements do not become toasts |
| `SoundControls` | Two toggles | effects switch, music switch, still-critters switch, and the simple-view switch while some critter has a 3D mesh (D34), on your critter's profile | — | Sounds and Music both default on (decision of 2026-10-08); each persisted |
| `RerollControl` | Meet your critter | big portrait, re-roll button with remaining count, keep button | 4 → 0 re-rolls left / locked | The portrait swap is announced: "New critter. 3 re-rolls left." |
| `MemberList` | Burrow critters | list of portrait + name + address | — | `role="list"` restored when styled (Safari) |
| `BurrowList` | Home | list of burrows with critter counts and the next deadline | empty | Each complete card is one semantic link, including its metadata and padding; visible keyboard focus |
| `FeastList` | Past and current feasts | list with phase chips and dates | empty | Cancelled feasts are listed, labelled |
| `EmptyState` | Nothing here yet | portrait (asleep), title, body, one action | — | §9 |
| `Skeleton` | Loading | Oat/Sunken shimmer blocks | — | `aria-hidden`; not announced |
| `OfflineNotice` | Network state | the flow page's ink band under the 64 px header (screen 52), over the top of the screen; light in the dark look, as the game's toast | offline / back | Assertive on offline, polite on return; the band shows it, so the alert is read and not shown a second time |
| `FallbackNotice` | Simple view is on | one line + retry link, on the `ScreenNotices` stack over the game's floor | initial / mid-session | §11 |

### 7.2 Canvas components

| Component | Purpose | States | DOM counterpart |
|---|---|---|---|
| `CritterMesh` | One critter from its parameters | `asleep`, `awake`, `fed`, `mood`, `bump`, `isOwn` (§5.4) | Its `CritterCell` — the cell's name row states asleep/own/fed in text |
| `CrumbStream` | Crumbs flying on tap and hold | idle / tapping / pouring | The DOM crumb hop (§7.4) plays too on tap; on hold only the canvas stream runs |
| `GroundBlob` | Soft shadow under each critter | scales with `fed` | The 2D shadow ellipse |
| `StageLights` | The preset lights (§4.2) | `day` / `dusk` / `feast` | The DOM glow is constant |
| `FeastDirector` | Runs the feast sequence (Game Design) | idle / playing / settled | The results heading gains focus when settled; "Skip to results" is DOM |
| `Wakeup` | The asleep → awake transition | — | Cell label loses the `sleep` glyph |

### 7.3 Fallback (2D) components

| Component | Replaces | How |
|---|---|---|
| `CritterPortrait` (stage size) | `CritterMesh` | The §5.7 SVG, scaled to the stage; state applied via CSS: `asleep` closes lids (a path swap), `fed` scales 1.0 → 1.35, `bump` is a 120 ms `scale(1.06, 0.94)` transform |
| CSS crumb hop | `CrumbStream` | The DOM hop (§7.4) plays on every tap; on hold, the count highlight pulses instead of a stream |
| Staggered reveal | `FeastDirector` | Critters scale to their fed size one by one, 240 ms apart, Oat → `feast` warm tint on the page glow, then settle (Game Design specifies; this is the floor) |

### 7.4 The heap and the hop

The `Heap` is an SVG 96 × 56 (bar) or 200 × 120 (rail) of up to 24 crumb glyphs arranged in a mound (three rows: 11 / 8 / 5). Visible crumbs = `ceil(remaining ÷ issued × 24)`; crumbs disappear from the top row first. Each glyph has a per-index rotation (−25° to +25°) and ±10 % size jitter from a fixed table, so the mound looks hand-piled but identical for everyone.

The **hop**: on every tap of `+`, one crumb glyph leaves the heap (a clone, absolutely positioned) and travels a quadratic arc to the tapped cell's count over `--cc-dur-2` with `--cc-ease-hop`, then fades. On `−`, the arc reverses. During a hold, the DOM plays no hops (the canvas stream carries it; in Simple view the count highlight pulses); on release, one hop plays. Under reduced motion or Still critters, no hop; the count simply changes and the heap updates.

At zero, the heap shows three faint crumb outlines (`--cc-crust` at 30 %) and the pile bar's count becomes the `pile.empty` chip in Moss-tint with the `check` icon.

## 8. Time and deadlines

- Relative first, absolute one tap away: "Gathering closes in 2 days" · tap → "Tue 14 Oct, 18:00 (BST)". Relative strings come from `Intl.RelativeTimeFormat`; absolute from `Intl.DateTimeFormat` with `timeZoneName: "short"` in the viewer's zone.
- While gathering, the sheet's first row carries the phase chip and both closes, the next one first, their absolute times a tap away, and the header only the burrow line, the title and your face (the November UI audit's X1); the saved draft lists both closes as rows, and the invite both deadlines. While scattering, the game's header and dock carry the scattering close. A past deadline reads "closed {relative}". A cancelled or void feast shows neither.
- "Closing soon" (< 6 h) replaces the next deadline's line with `deadline.soon`, said once rather than beside it; the later deadline keeps its own line so the two stay apart. It adds the `clock` icon; never colour alone.
- Countdown text refreshes every minute with `aria-live="off"`; deadlines are never announced spontaneously.
- All times come from the trusted timestamp (PRD R13). If the device clock disagrees by more than 5 minutes, `err.clockSkew` shows once per session as a polite notice.

## 9. Screens, empty states, and first-run states

| Screen / state | What shows | Copy (§10) |
|---|---|---|
| Launcher (the app opened on its own, not connected) | The glowing tree entrance as a title screen with the doorway centered at both widths. It shows the wordmark, the tagline and the beta line on a plate (D32), four critters dozing around a heap of crumbs, Connect, How it works, and the Music toggle. No header, no Settings. Trouble connecting is said in the sheet, above Connect | `app.name`, `app.tagline`, `app.environment.*`, `action.connect`, `launch.learn` |
| Arrive by a link, not connected | Header with the burrow line, the beta chip and the feast title; the feast’s critters asleep in a ring on the window plate the game stands its circle on, raised as the game raises it so they stand on the floor (the November UI audit, screen 2), with `arrive.asleep` under them; a sheet with the context, both deadlines, one explainer, the one connect button and, under it, How it works, whose steps return here | `arrive.*`, `launch.learn` |
| Choosing how to connect | With a Reown project ID, Connect and Connect to join open AppKit directly. Its phone sheet and desktop dialog list browser extensions alongside other apps. AppKit handles phone links and the desktop pairing code. Without a project ID, the local sheet lists the apps the browser offers. After the choice, the sheet asks the member to confirm and switch back. | `connect.*` |
| Nothing to connect with and no Reown project ID (a phone's own browser, a chat app's, a computer with no app added) | The same sheet: one cloud notice that says so and what to do, open this page in the app you connect with, on the phone or on a computer; Copy link under it, which puts the page's address on the clipboard and says so in the sheet; then Cancel. If the browser refuses the clipboard, the sheet says so and the page's address shows under the notice, where one press selects all of it to copy by hand; Cancel takes both away with the sheet (`docs/decisions.md`, 2026-11-09). How it works stays under Connect on the screen behind. If looking for a way to connect fails, the sheet closes and the screen behind says something went wrong (QA production-build-07) | `connect.empty`, `connect.link.*`, `err.copy`, `err.generic` |
| First steps (How it works) | Five short screens that can be skipped, open from the launcher, the invite screen, your critter's profile and home with no burrows: the same handful, ten practice crumbs to give, the week (three phases and two deadlines, every statement open in a thought bubble beside each head), where they go stays private, and a worked feast result. Skip and Got it return to the screen the steps were opened from, else the launcher (D30). The private step and the result carry Why nobody can peek at the foot of their words, and the week its deadlines line, so the sheet has a top, a middle and a foot; the page comes back to the same step. From 1,280 px the desktop panel is wider and a size up, 28 px over 20 px (§6.2, D36). The room scale and sheet action positions stay consistent; only the content scrolls on a short display | `learn.*`, `phase.*`, `why.title` |
| Why nobody can peek (the page behind the link) | One column at `/how-it-works/why`, about 34 em wide, under the wordmark, the beta chip and the Music toggle, scrolling over Got it pinned at its foot: the closed seed pod of the private step, the title, What you are promised (five lines, each led by its promise in bold), One thing we will not pretend, The words (burrow, critters, scatter, feast), What runs where in the secondary colour (the one place Shutter, EAS, Gnosis Chain and Base are named, and, during the beta, the test networks they stand for), and The source, the one section that links out, to the code and the technical spec on GitHub. Got it goes back where the page was opened from, through the browser’s history, or to the launcher when it was opened by its address. It opens only from its links (D36) | `why.*`, `learn.done` |
| Meet your critter (first connect) | A whole screen (D33): the wordmark and the beta chip in the header; the critter large on the painted floor; in the sheet the title with the element chip, the line, the name field with its 16-character counter when there is no ENS name (the ENS name otherwise), and Re-roll and Keep this one pinned at the foot, with Disconnect as a quiet link under them. No Close: Keep is the way past it, and saves the name and the lock in one update; Disconnect signs out as the profile does and leaves the member where a signed-out visitor would be, on the launcher or, from a feast's link, its invite. Rerolls keep the draft name; the fourth locks on the server and the screen stays until Keep. The page the member connected on, a feast from its link, comes after | `critter.*`, `name.*`, `action.disconnect` |
| A kept critter with no name (no ENS) | The same screen asking only for the name: the critter smaller and asleep, `name.title`, `name.help`, the field with its counter, Save name, and the same Disconnect under it | `name.*`, `action.disconnect` |
| Your critter (the profile) | One screen in place of the profile and Settings dialogs (D34), over the screen whose face was pressed, which stays as it was beneath it: a back chevron and “Your critter” in the header; the critter on the floor under its element chip; the name and `critter.locked`; the short address with Copy address; Settings as switches (Sounds, Music, Still critters, Dark mode; Simple view only while some critter has a 3D mesh); How it works and Disconnect at the foot. The chevron, Escape and the browser’s Back return to the screen beneath | `profile.*`, `settings.title`, `sound.*`, `motion.*`, `view.*`, `critter.locked`, `launch.learn`, `action.disconnect` |
| Home (your burrows) | On the frame (D31), with the wordmark: your critter at the burrow's entrance; each burrow a card that opens it, with three of its critters' faces, its name, how many critters with the phase of its feast under way, and when that closes in words ("Scattering closes in 2 days"), or `home.noDeadline`; Start a burrow at the foot | `home.*`, `phase.*`, `deadline.*` |
| Home, no burrows | Your critter asleep at the entrance, a "z" over its head; the title, the line, and Start a burrow as the one action, with How it works as a quiet line under it, as on the launcher, never a dialog (D36) | `home.empty.*`, `launch.learn` |
| Start a burrow | A back chevron leads home. The name field and four illustrated radio buttons sit above Cancel and Create burrow. Water starts selected. The floor previews the chosen home around your critter. | `burrow.create.*`, `burrow.name.label`, `burrow.home.*`, `element.*`, `action.cancel` |
| Joining a burrow (added, not yet joined) | A back chevron home and the burrow's name; its critters on the floor, those not yet joined asleep; Ready to join; faces and how many; one gold Join this burrow. The flow page's line naming who added you waits for the burrow's view to say who did | `burrow.preAdded`, `burrow.join`, `home.critterCount` |
| A burrow | A back chevron home and the burrow's name; its critters on its floor, you at their right (its entrance until its first feast, the room after, drafts not counting); each feast under way as a card, the one closing next first: its title and phase, its close line, who has done this phase's part with their faces (PRD R5 and P3), and one action for the phase, gold on the card that closes next (Scatter crumbs for those taking part; your statement, or the option statements for an options feast's creator); the other feasts as rows with their day and a chip; a Critters card; Copy burrow link and Start a feast at the foot, Start a feast gold when no feast is under way | `burrow.*`, `phase.*`, `deadline.line`, `scatter.participation`, `gathering.participation`, `scatter.title`, `gathering.yours.title`, `gathering.options.title` |
| Who has scattered | While scattering, the count on the feast's card opens a sheet: the count as its title, those who have scattered by name with you marked, those who have not yet with their faces dimmed in one line, and Close | `scatter.participation`, `scatter.notYet`, `burrow.members.you`, `action.close` |
| Burrow, only you | Your critter at the entrance; the title and the line; the add field, focused; Copy burrow link; the empty card, whose Start a feast is soft until more critters join | `burrow.empty.*`, `burrow.add.*` |
| Burrow, no feasts | The empty card holds the gold Start a feast; the Critters card; Copy burrow link at the foot | `burrow.feasts.empty.*` |
| Burrow settings | A creator-only link on the burrow page opens the shared home picker. The floor shows the burrow’s critters in the selected light. Save home stays disabled until an element differs from the saved home. | `burrow.settings`, `burrow.home.*`, `burrow.preview.*`, `action.cancel` |
| The burrow's critters | A screen of its own behind the Critters card, with a back chevron to the burrow: the add field; each member's face, name and short address (§5.5), you first and marked, Ready to join under a member not yet joined; Remove as a quiet link, for the creator only; the past members; the membership history; Leave this burrow last; Copy burrow link at the foot. Removing and leaving each ask first, with Cancel as the way out | `burrow.*`, `burrow.removals.*` |
| Start a feast (creator) | On the frame (D31): a back chevron and the burrow's line over the title; a strip of the room with you awake in the middle and two of the burrow either side; in the sheet the "Draft — only you can see this" chip, the title, the line for the invite, the type as two cards, for options a card for each (the name with its 16-character counter, the line, Remove option) and Add an option, crumbs per critter as a stepper, both deadlines with the absolute time in the field and the time-zone line, and the result and who gave what as two-card choices; Cancel and Save draft pinned at the foot, with a refused save's reason beside them | `setup.*` |
| Start a feast, too few critters | A people feast in a burrow of fewer than three: Save draft is held, with the reason beside it (PRD R6); the pair face each other on the floor. An options feast saves | `setup.min.people` |
| Feast draft (creator) | On the frame (the November UI audit's screen 26): a back chevron, the burrow line and the title; a strip of floor with your critter between two of the feast's; the "Draft — only you can see this" chip, `setup.saved` as a leaf notice, every detail as a row with both closes, `setup.saved.help`, and Cancel this feast beside Open the feast at the foot. An options draft's statements follow the rows. Once the draft's gathering deadline has passed, `setup.open.late` takes the place of `setup.saved` and Open is left out | `setup.draft.chip`, `setup.saved`, `setup.saved.help`, `setup.open.*` |
| Gathering (people) | On the frame (screens 28 and 29): the burrow line, the title and your face in the header, nothing else; the burrow's critters in two rows on the floor, those who have written awake and the rest asleep; the sheet's first row the phase chip and both closes, their absolute times a tap away; Your statement with the prompt above the field, the counter (0 / 2,000 when empty) and `gathering.saved` on one line, `gathering.hidden` once as a leaf notice, and the gold Save; the notes card with Copy prompt; how many have written, with faces and `gathering.notYet`; the creator's Extend and Cancel as quiet links. Your critter smiles and nods when your statement saves, and only smiles under Still critters | `gathering.*`, `phase.gathering`, `deadline.*` |
| Gathering, options feast (creator) | Each option a card with its field, its counter and `gathering.saved`, or Save until it is saved; one help line above the cards and `gathering.hidden` once under them; the options' critters asleep on the floor (screen 30) | `gathering.options.title`, `setup.type.options.help` |
| Gathering, member view of others | No statements: how many are written, with faces and who has not yet. A member of an options feast, who writes nothing, gets no notes card (QA lifecycle-10) | `gathering.hidden`, `gathering.participation`, `gathering.notYet` |
| Scattering opens (first visit) | The reveal moment (Game Design), then `reveal.*` and the read pass | `reveal.*` |
| Reading a statement on the phone | A thought bubble across the top of the floor, as tall as its text up to 378 px, past which the text scrolls inside it; a short statement leaves more of the floor in view, and the trail of puffs rises to the bubble's foot (audit decision D8). On a window too short for 378 px the bubble ends 12 px above the dock, so the end of a long statement can always be scrolled into view, and the trail is drawn only where it rises to the bubble (QA accessibility-08) | `read.*` |
| Read pass, critter without statement | Card with portrait and `read.noStatement` | `read.noStatement` |
| Scatter pass, nobody has scattered | Participation "0 of 8 have scattered" | `scatter.participation` |
| Scatter pass, own critter | Cell asleep with `scatter.own.*` instead of controls | `scatter.own.*` |
| After scattering | The done line in the pile bar; controls stay live | `scatter.done.*` |
| Scattering closed, feast not yet computed | Waiting screen with critters asleep in `dusk`; the sheet counts who has scattered (“7 of 8 have scattered”) while the feast is laid out and while the key is not out. Both lead to Why nobody can peek: under the line while the feast is laid out, on a sheet of 290 px on the phone, and under the reason while the key is not out, on 330 px with the count and Try again (D36) | `feast.waiting.*`, `feast.keyNotYet`, `scatter.participation`, `why.title` |
| The feast | Sequence, then results | `feast.*` |
| Results, the summary and the fingerprint | Under who scattered, Why nobody can peek, over the ranked critters; at the end of the list, for a member, the result’s fingerprint, a disclosure that says what to do with it. Coming back to the results from the page, or by the browser’s Back, opens them settled; the feast plays when the results are opened afresh, and Replay Feast plays it again (D36) | `results.summary`, `why.title`, `results.verification.*` |
| Results on the phone | The card grown out of the dock, its list scrolling; Replay Feast and Download pinned at its foot under the list (who gave what: its download), never below a long list (audit decision D9). A phone shorter than the design's keeps the card tall enough for two rows (424 px) while 48 px of floor is left above it, the huddle standing smaller on that floor; on a phone on its side, where pinned heading and actions would leave no row to read, they scroll with the list (QA accessibility-08) | `feast.replay`, `results.export.*` |
| Results, nobody scattered | Grid unchanged, table empty, `results.nobody` | `results.nobody` |
| Results, no scatter could be read | Scatters were saved but not one could be opened at the feast: the nobody-scattered sheet, 80 px taller on the phone, with `results.unreadable.all` naming whose crumbs could not be read as a cloud notice in place of `results.nobody`, and said aloud as the feast settles (QA copy-01). Under the line, the result’s fingerprint as the results show it, folded, so members can compare theirs and tell one browser failing to open the scatters from everyone’s failing. A scatter of your own missing from the published set shows `err.uidMissing` on either sheet | `results.unreadable.all`, `results.verification.*`, `err.uidMissing` |
| Results, one scatterer | Normal results plus `results.one` | `results.one` |
| Results, tie | Tied rows share a line under the table | `results.tie` |
| Results, public, not yet recorded | The record button, creator sees it first | `results.attest.*` |
| Simple view (fallback or chosen) | Portraits in stages; one notice line, a leaf with Try 3D again over the top of the game's floor (`ScreenNotices`). Its switch is on your critter's profile only while some critter has a 3D mesh (D34) | `fallback.*` |
| Offline | The ink band under the header (flow page, screen 52); controls stay usable; submit shows why it waits | `err.offline` |
| A screen that did not arrive (a tab opened before a deployment, or a request lost on a poor connection) | In the screen's place, under the header, the outage notice's title with its own line and Reload; over your critter's profile, Back as well, to the screen beneath. A lost request is asked for once more before it shows; nothing reloads by itself, and never a blank page (Technical Spec §15 E29, QA production-build-06) | `app.unavailable`, `err.screenLoad`, `action.reload`, `action.back` |
| The device's clock is off, or ENS names could not be looked up | Cloud notices at the head of the screen's sheet, the clock first (flow page, screen 53), each said once: the clock line for the rest of the session, as the clock is checked once a session; the names line while the profile carries the warning | `err.clockSkew`, `err.ensUnavailable` |
| A link to no burrow (the store has no such burrow, or the link was cut short in copying) | Your critter asleep at the entrance, as on an empty home; the heading, the check-the-link line and Back; no Try again, since trying again cannot help | `burrow.missing.*` |
| Not in the burrow | The burrow's name in the header; you at its entrance; the ask-a-member line; your short address with Copy your address, the one thing to do next; Back. From a feast's link, the same frame with the burrow's name as the title and your critter on the floor (screen 22) | `burrow.unknown.*`, `profile.address.copy` |
| A link to no feast (the store has no such feast, or the link was cut short in copying) | The frame with the wordmark in the header and a critter asleep on the floor, yours once you have connected; the heading, the check-the-link line and Back; no Try again, since trying again cannot help | `feast.missing.*` |
| Feast cancelled | A row under the burrow's feasts with a "Cancelled" chip; its own page is the frame with its critters asleep, the chip, what the feast was for, and Back | `feast.cancelled` |
| People feast below three critters at scattering open | Feast ends; its row on the burrow carries the line as a leaf notice, under its "Ended before scattering" chip; its own page is the frame with its critters asleep and `feast.tooFew` as a leaf notice, with no deadline left to count down (QA edge-states-15) | `feast.tooFew`, `phase.void` |
| Joined too late (added after scattering opened) | The frame with the feast's critters in their ring and yours at the edge of the floor; `err.notParticipant` as a leaf notice before anything invites reading or scattering (screen 33, QA edge-states-07); how many have scattered, with their faces; Back to the burrow | `err.notParticipant`, `scatter.participation` |

First-run guidance is in-place copy: the explainer on arrival, the prompt in the editor, the one-line instruction above the scatter grid. The one tour is the first steps (D27, D30), and it is never shown unasked: it opens from How it works on the launcher, on the invite screen, on your critter's profile and on home with no burrows. The page behind Why nobody can peek is not a tour either: it opens only from its links (D36). Nothing pops up unasked except the two confirmations (open the feast, leave the burrow) and the signing step.

## 10. UX copy

### 10.1 Voice

- Plain, warm, short. Second person, present tense. Sentence case everywhere.
- The vocabulary is the interface (PRD §3): critter, burrow, feast, gathering, scattering, crumbs, scatter. Never seal, round, cache, vote, ballot. Say "connect", never "connect your wallet"; avoid the word "wallet" entirely so v1 needs no rewrite.
- A control says what happens: "Open the feast" → the chip says "Gathering". "Scatter these" → "Scattered." Keep “Scattered.” visible even with the statement card open. Editing the allocation brings back the remaining count or “Scatter These” until the next save. The name of an action never changes mid-flow.
- Numbers are numerals ("3 of 8", "37 to go"). Deadlines are relative with the absolute a tap away (§8).
- Errors say what happened and what to do, and never apologise or blame. Every error that could make someone fear loss says explicitly what was not lost.
- No exclamation marks. The feast gets one designed sentence, not enthusiasm.
- Empty states invite one action; they do not explain the product. Home with no burrows adds How it works as a quiet line under its action (D36).

### 10.2 Strings

IDs are stable; `{}` marks interpolation. Plural forms use `Intl.PluralRules`; the table shows the "other" form and notes "one" forms where they differ.

**Global**

| ID | Text |
|---|---|
| `app.name` | Critter Crumbs |
| `app.environment.label` | Development status (the name of the header chip and of the launcher's beta line) |
| `app.environment.badge` | Beta · Testnet (the line on the launcher's plate; with `app.environment.help`, what the chip reads to a screen reader) |
| `app.environment.mainnet` | Beta · Mainnet rehearsal (Base Preview) |
| `app.environment.live` | Live · Mainnet (Base production, without rehearsal help) |
| `app.environment.liveChip` | Live (Base production header) |
| `why.runs.live` | This feast uses Gnosis Chain and Base mainnet. Scattering is free. The burrow handles payments separately. |
| `app.environment.help` | Still in development. Rehearsal only. |
| `app.environment.chip` | Beta (the chip beside the burrow line in every header, D32) |
| `app.tagline` | Everyone gets a handful of crumbs to share. |
| `seo.home.title` | The browser and sharing title for the homepage |
| `seo.home.description` / `seo.learn.description` / `seo.why.description` | Descriptions for search results and shared links |
| `seo.imageAlt` | The Critter Crumbs wordmark above four critters and a pile of golden crumbs. |
| `app.unavailable` | Can't open this right now (the title over the store being out of reach, `err.storeUnreachable`, and over a screen that did not arrive, `err.screenLoad`) |
| `action.connect` | Connect |
| `action.disconnect` | Disconnect |
| `action.back` | Back |
| `action.cancel` | Cancel |
| `action.reload` | Reload (loads the page again, when a screen's code did not arrive) |
| `action.settings` | Settings |
| `phase.draft` / `phase.gathering` / `phase.scattering` / `phase.feast` | Draft / Gathering / Scattering / Feast |
| `deadline.gathering` | Gathering closes {relative} |
| `deadline.scattering` | Scattering closes {relative} |
| `deadline.closed` | {phase} closed {relative} |
| `deadline.soon` | Closing soon — {relative} |
| `deadline.absolute` | {weekday} {day} {month}, {time} ({tz}) |
| `deadline.line` | {deadline} · {date} (the closing line and its absolute time, on one line) |
| `skip.content` | Skip to content |

**Arrive (F1)**

| ID | Text |
|---|---|
| `arrive.burrow` | {burrowName} · {n} critters |
| `arrive.explainer` | Everyone here gets the same handful of crumbs to share out. Where they go stays private until the feast. |
| `arrive.asleep` | The critters are asleep until you connect. |
| `arrive.cta` | Connect to join |
| `launch.learn` | How it works |
| `learn.step` | Step {i} of {n} (the name of the progress dots) |
| `learn.next` | Next |
| `learn.skip` | Skip |
| `learn.done` | Got it |
| `learn.handful.title` | Everyone gets the same handful |
| `learn.handful.body` | A feast is how a group shares something out. Everyone gets the same crumbs, and gives all of them away. |
| `learn.tap.body` | Try it: give these ten crumbs away. They are only practice. (The step’s title is `scatter.instruction`.) |
| `learn.tap.give` | Give a practice crumb (the name of each practice critter’s button) |
| `learn.phases.title` | Three phases, two deadlines |
| `learn.phases.gathering` | Everyone writes what they did. Nobody else in the burrow can read it yet. (Each phase’s line follows its name, `phase.gathering`, `phase.scattering`, `phase.feast`, in bold.) |
| `learn.phases.scattering` | Every statement opens at once. Read them, then scatter your crumbs. You can change your mind until the deadline. |
| `learn.phases.feast` | Everything opens, and the numbers are there. |
| `learn.phases.deadlines` | Both deadlines stay on screen, in your time zone. |
| `learn.private.title` | Where they go stays private |
| `learn.private.body` | Nobody sees where anyone’s crumbs went until the feast, not even us. The key that opens every scatter is released at the deadline, and not before. |
| `why.title` | Why nobody can peek (the page’s name, and every link to it: the private step, the result step, the waiting screen and the results) |

The page behind Why nobody can peek keeps its own lines in `packages/shared/src/copy-why.ts`, beside `copy.ts`, so the shell does not carry them (D36). Every claim on it is one PRD §8 and the pitch already make.

| ID | Text |
|---|---|
| `why.promises.title` | What you are promised |
| `why.promise.read.lead` | No one can read what you gave until the feast. (each promise’s lead is bold, and its line follows it) |
| `why.promise.read.body` | Your crumbs are locked to a time, not to a person: independent key holders release the key when the deadline passes, and there is nobody to ask for it early. |
| `why.promise.forge.lead` | We cannot make one up. |
| `why.promise.forge.body` | Yours is signed by you, and one we made up would not carry your signature. |
| `why.promise.drop.lead` | We cannot quietly lose one. |
| `why.promise.drop.body` | The full list is published the moment scattering closes, and you can check that yours is on it. |
| `why.promise.same.lead` | Everyone gets the same numbers. |
| `why.promise.same.body` | The count runs on your own device, so there is no server answer for anyone to argue with. |
| `why.promise.measure.lead` | Nothing about you is measured. |
| `why.promise.measure.body` | No analytics and no telemetry: the app makes the network requests it needs to do its job, and nothing else. |
| `why.limit.title` | One thing we will not pretend |
| `why.limit.body` | Before the feast, nobody can read your scatter, because nobody has the key: not us, not the creator. After the feast the key exists, so anyone in the burrow could work out who gave what. Keeping that private is a rule we enforce, not something the lock does for us. |
| `why.words.title` | The words |
| `why.words.burrow.lead` | Burrow (each word in bold, then its line) |
| `why.words.burrow.body` | Your group. It stays together from one feast to the next. |
| `why.words.critters.lead` | Critters |
| `why.words.critters.body` | The people or budget options the crumbs are shared between. |
| `why.words.scatter.lead` | Scatter |
| `why.words.scatter.body` | What you give: all your crumbs, shared out as you choose. You can change it until scattering closes. |
| `why.words.feast.lead` | Feast |
| `why.words.feast.body` | The whole event, and the moment at its end when every scatter opens at once. |
| `why.runs.title` | What runs where (the section is set in the secondary colour) |
| `why.runs.connect` | You connect with the account app you already use. Signing is free. |
| `why.runs.device.lead` | Your device (each place in bold, then its line) |
| `why.runs.device.body` | Locks your scatter and signs it, then opens every scatter at the feast and adds them up. |
| `why.runs.store.lead` | Critter Crumbs |
| `why.runs.store.body` | Keeps the locked scatters, which it cannot open before the deadline, posts a receipt for each, and hands them all back at the deadline. |
| `why.runs.gnosis.lead` | Gnosis Chain |
| `why.runs.gnosis.body` | Shutter’s key holders release the key at the deadline. It is split between them, so none of them can open a feast alone, and Shutter covers the fee. |
| `why.runs.base.lead` | Base |
| `why.runs.base.body` | Each scatter is signed as an EAS attestation and kept off the chain. |
| `why.runs.mainnet` | This rehearsal uses Gnosis Chain and Base mainnet. Connecting and scattering cost nothing. |
| `why.runs.ethereum.lead` | Ethereum |
| `why.runs.ethereum.body` | Names, looked up once and only ever read. |
| `why.source.title` | The source |
| `why.source.body` | The software is open source under the MIT licence; the critter generator, the art, the sounds and the name are WEFA’s own. |
| `why.source.code` | Read the code on GitHub (to https://github.com/wefa-labs/critter-crumbs) |
| `why.source.spec` | Read the technical spec on GitHub (to `docs/04-technical-spec.md` on GitHub) |

**Connect and critter (F2)**

| ID | Text |
|---|---|
| `connect.empty` | No connection is available in this browser yet. Copy this page's link and open it in the app you connect with, on your phone or on a computer. (the connect sheet when the browser offers nothing) |
| `connect.link.copy` | Copy link (the page's own address; if the browser refuses the clipboard, the address shows under the notice, with `err.copy`) |
| `connect.link.copied` | Link copied. |
| `connect.injected` | This browser (the connect choice offered when the browser has a provider that does not announce itself, as some phone apps' built-in browsers do) |
| `connect.walletConnect` | Connect with Reown |
| `connect.walletConnect.credit` | Portions © 2025 Reown, Inc. All Rights Reserved |
| `connect.walletConnect.license` | WalletConnect licence |
| `connect.appKit.license` | AppKit licence |
| `connect.switchBack` | Confirm in the app you connected with, then switch back to Critter Crumbs. |
| `connect.waiting` | Confirm in {name} |
| `connect.sign.body` | You'll be asked to sign. It costs nothing and nothing goes on-chain. |
| `name.title` | What should the burrow call you? |
| `name.help` | There's no ENS name on this address, so pick a name. |
| `name.label` | Display name |
| `name.save` | Save name |
| `name.counter` | {n} / {max} (the name field's counter; `max` is 16) |
| `name.limit` | Pick a name, up to 16 characters. |
| `critter.meet.title` | Meet your critter |
| `critter.meet.body` | Made from your address. Re-roll up to {max} times, then it's yours. |
| `critter.reroll` | Re-roll ({remaining} left) |
| `critter.reroll.last` | Re-roll (last one) |
| `critter.reroll.announce` | New critter. {remaining} re-rolls left. |
| `critter.keep` | Keep this one |
| `critter.locked` | This one's yours. |

**Home and burrow (F3, F10)**

| ID | Text |
|---|---|
| `home.title` | Your burrows |
| `home.empty.title` | No burrows yet |
| `home.empty.body` | Start one, or ask a friend to add you to theirs. |
| `home.empty.cta` | Start a burrow |
| `burrow.create.title` | Start a burrow |
| `burrow.name.label` | Burrow name |
| `burrow.settings` | Burrow settings |
| `burrow.home.preview` | Preview lighting |
| `burrow.preview.day` | Day |
| `burrow.preview.night` | Night |
| `burrow.preview.feast` | Feast |
| `burrow.home.current` | Your burrow uses {home}. Only you see this preview until you save. |
| `burrow.home.choose` | Choose a home to preview. Saving changes it for everyone in this burrow. |
| `burrow.home.save` | Save home |
| `burrow.home.saved` | Your burrow now uses {home}. |
| `burrow.home.label` | Elemental home |
| `burrow.home.authority` | Only the burrow creator can change its home. |
| `burrow.home.invalid` | Choose Water, Earth, Fire or Air. |
| `burrow.create.cta` | Create burrow |
| `burrow.create.help` | Then add critters by address or ENS name, and share the burrow link. |
| `burrow.members.title` | Critters |
| `burrow.members.you` | {name} (you) |
| `burrow.empty.title` | Just you so far |
| `burrow.empty.body` | Add critters by address or ENS name. They get in with the burrow link. |
| `burrow.add.label` | Address or ENS name |
| `burrow.add.placeholder` | sorrel.eth |
| `burrow.add.cta` | Add |
| `burrow.add.done` | {name} added. |
| `burrow.link.copy` | Copy burrow link |
| `burrow.link.copied` | Link copied. |
| `burrow.feasts.title` | Feasts |
| `burrow.feasts.empty.title` | No feasts yet |
| `burrow.feasts.empty.body` | Start one when the burrow is ready. |
| `burrow.feasts.new` | Start a feast |
| `burrow.leave` | Leave this burrow |
| `burrow.leave.title` | Leave {burrowName}? |
| `burrow.leave.body` | Your critter leaves future feasts. Past feasts stay as they were. |
| `burrow.leave.cta` | Leave burrow |
| `burrow.unknown.title` | This burrow doesn't know you yet |
| `burrow.unknown.body` | Ask someone in {burrowName} to add {shortAddress}. |
| `burrow.unknown.copy` | Copy your address |
| `burrow.missing.title` | There's no burrow at this link |
| `burrow.missing.body` | Check the link with whoever sent it. |
| `feast.cancelled` | Cancelled |
| `feast.tooFew` | {feastTitle} ended before scattering: a people feast needs at least 3 critters. Start a new one when the burrow is ready. |
| `feast.missing.title` | There's no feast at this link |
| `feast.missing.body` | Check the link with whoever sent it. |

**Feast setup (F4)**

| ID | Text |
|---|---|
| `setup.title` | Start a feast |
| `setup.draft.chip` | Draft — only you can see this |
| `setup.field.title` | Feast title |
| `setup.field.context` | What is this feast for? |
| `setup.field.context.help` | One line. It shows on the invite. |
| `setup.field.type` | Where do the crumbs go? |
| `setup.type.people` | To people |
| `setup.type.people.help` | Recognising contribution. Everyone writes what they did. |
| `setup.type.options` | To options |
| `setup.type.options.help` | Splitting a budget. You write a line for each option. |
| `setup.options.title` | Options |
| `setup.options.add` | Add an option |
| `setup.option.name` | Option name |
| `setup.option.statement` | What this option is |
| `setup.field.crumbs` | Crumbs per critter |
| `setup.crumbs.help` | 100 keeps the maths simple. Anything from 10 to 1,000. |
| `setup.crumbs.fewer` | Fewer crumbs (the stepper's −, ten fewer) |
| `setup.crumbs.more` | More crumbs (the stepper's +, ten more) |
| `setup.crumbs.announce` | {n} crumbs per critter (said politely after each − or +) |
| `setup.field.gathering` | Gathering closes |
| `setup.field.scattering` | Scattering closes |
| `setup.deadline.help` | Everyone sees these in their own time zone. Yours is {tz}. |
| `setup.deadline.zone` | {zone} ({tz}) (the time zone in `setup.deadline.help`: its name and short form, "Pacific Time (PDT)") |
| `setup.deadline.order` | Scattering has to close after gathering. |
| `setup.deadline.past` | That gathering deadline has already passed. Choose a later time. |
| `setup.title.missing` | The feast needs a title, up to 80 characters. |
| `setup.option.unnamed` | Every option needs a name, up to 16 characters. |
| `setup.option.duplicate` | Two options have the same name. Give each one its own. |
| `setup.privacy.title` | Who sees the result? |
| `setup.privacy.aggregate.label` | The result |
| `setup.privacy.aggregate.public` | Public — anyone with the link, and recorded on-chain |
| `setup.privacy.aggregate.burrow` | Burrow only |
| `setup.privacy.individual.label` | Who gave what |
| `setup.privacy.individual.closed` | Closed — nobody sees individual scatters |
| `setup.privacy.individual.open` | Open to the burrow after the feast |
| `setup.min.people` | A people feast needs at least 3 critters. This burrow has {n}. |
| `setup.save` | Save draft |
| `setup.open` | Open the feast |
| `setup.open.title` | Open {feastTitle}? |
| `setup.open.body` | Gathering starts once the feast time is confirmed and closes {gatheringDeadline}. You can extend that once. |
| `setup.open.cta` | Open the feast |
| `setup.open.preparing` | Setting the table |
| `setup.open.explain` | We’re making sure every scatter stays private until the feast. This can take a few minutes. |
| `setup.open.checking` | Checking the feast time… |
| `setup.open.waiting` | We’ll check again automatically. Gathering starts as soon as we’re ready. |
| `setup.open.next` | Next check in {n}s |
| `setup.open.back` | Back pauses these checks. |
| `setup.open.paused` | This is taking longer than usual. Your draft is safe. Keep checking or come back later. |
| `setup.open.resume` | Keep checking |
| `setup.open.late` | This draft's gathering deadline has passed, so it can't open. Cancel it and start a new feast with later times. (In place of Open on a draft past its gathering deadline.) |

**Gathering (F5)**

| ID | Text |
|---|---|
| `gathering.yours.title` | Your statement |
| `gathering.prompt` | What did you do this time? Draw on your notes, commits, calendar — anything that helps. Links are welcome. |
| `gathering.counter` | {n} / 2,000 |
| `gathering.limit` | That's the limit — 2,000 characters. |
| `gathering.save` | Save statement |
| `gathering.saved` | Saved. |
| `gathering.closed` | Gathering closed before your latest words were saved. Anything you saved earlier still stands. (A statement saved too late, and words left unsaved when gathering closes.) |
| `gathering.hidden` | Nobody else in the burrow sees this until scattering opens. (Statements are not secret from the host, Technical Spec §2.) |
| `gathering.participation` | {written} of {total} statements written |
| `gathering.notYet` | Not yet: {names} |
| `gathering.options.title` | Option statements |
| `gathering.extend` | Extend gathering (once) |
| `gathering.extend.title` | Extend gathering |
| `gathering.extend.body` | Pick a new close time before scattering closes ({scatteringDeadline}). This is the only extension. |
| `gathering.extend.cta` | Extend |
| `gathering.extended` | Gathering now closes {relative}. |
| `gathering.cancel` | Cancel this feast |
| `gathering.cancel.title` | Cancel {feastTitle}? |
| `gathering.cancel.body` | The feast ends now. This can't be undone. |
| `gathering.cancel.cta` | Cancel the feast |

**Scattering (F6, F7)**

| ID | Text |
|---|---|
| `reveal.title` | Statements are open |
| `reveal.body` | Read them first, then scatter your {crumbs} crumbs. |
| `reveal.cta` | Start reading |
| `reveal.announce` | Statements are open. {n} statements to read. |
| `read.position` | {i} of {n} |
| `read.prev` / `read.next` | Previous / Next |
| `read.skip` | Go to scattering |
| `read.done` | Start scattering |
| `read.noStatement` | {name} didn't write a statement. |
| `read.option.noStatement` | No description for this option. |
| `scatter.instruction` | Tap to give a crumb. Hold to pour. |
| `scatter.add` | Give a crumb to {name} |
| `scatter.remove` | Take a crumb back from {name} |
| `scatter.count.label` | Crumbs for {name} |
| `scatter.count.announce` | {n} for {name}. {remaining} to go. |
| `game.critter.crumbs` | {name}, {n} crumbs (one: {name}, 1 crumb). A name tag's name, the whole name with the count it shows, and what turning the circle says of the critter now in focus (§12.6) |
| `scatter.own.label` | Your critter |
| `element.earth` / `.water` / `.fire` / `.air` | Earth / Water / Fire / Air (a version 2 critter's element chip) |
| `scatter.own.body` | Asleep, eating what the others give it. |
| `scatter.statement.show` / `.hide` | Show statement / Hide statement |
| `scatter.none.left` | No crumbs left. Take some back to move them. |
| `pile.remaining` | {n} to go (one: 1 to go) |
| `pile.remaining.words` | to go (beside the number in the bar) |
| `pile.empty` | All scattered |
| `pile.empty.announce` | All scattered. Scatter these when you're ready. |
| `scatter.submit` | Scatter these |
| `scatter.submit.help` | Scatter all {n} first. |
| `scatter.sign.title` | Confirm your scatter |
| `scatter.sign.body` | You'll be asked to sign. It costs nothing and nothing goes on-chain. |
| `scatter.sign.summary` | Your crumbs: {amounts}. (The confirmation's first line, and with `scatter.sign.body` its description, read as it opens: what is being scattered, in the burrow's order, leaving out critters given nothing) |
| `scatter.sign.amount` | {n} to {name} (one part of `scatter.sign.summary`, joined as "24 to Moss, 20 to Fern and 56 to Clover") |
| `scatter.sign.rejected` | Not confirmed. Your crumbs are still here — try again when you're ready. |
| `scatter.sign.locked` | Your account app is locked. Your crumbs are still here — unlock it, then try again. |
| `scatter.sign.otherAccount` | Your account app is on another account. Your crumbs are still here — switch back, then try again. |
| `scatter.sign.expired` | That confirmation is too old to save. Your crumbs are still here — try again. |
| `scatter.saving` | Saving… |
| `scatter.done.title` | Scattered. |
| `scatter.done.body` | You can change this until {scatteringDeadline}. |
| `scatter.done.change` | Change my scatter |
| `scatter.participation` | {done} of {total} have scattered |
| `scatter.notYet` | Not yet: {names} |
| `scatter.closed` | Scattering has closed. The feast is on its way. |

**The feast and results (F8, F9)**

| ID | Text |
|---|---|
| `feast.waiting.title` | The feast is being laid out |
| `feast.waiting.body` | Fetching the key and opening every scatter. This takes a moment. |
| `feast.keyNotYet` | The key isn't out yet. Try again in a few minutes. |
| `feast.replay` | Replay the feast |
| `feast.skip` | Skip to results |
| `feast.sequence` | Everyone wakes, then each critter eats and grows in turn. |
| `feast.announce` | Results are ready. {topName} received the most crumbs. |
| `results.title` | Results |
| `results.caption` | Crumbs received in {feastTitle} |
| `results.col.critter` / `.crumbs` / `.share` | Critter / Crumbs / Share |
| `results.summary` | {scatterers} of {total} scattered · {totalCrumbs} crumbs in all |
| `results.didNotScatter` | {names} didn't scatter. |
| `results.everyone` | Everyone scattered. |
| `results.one` | Only {name} scattered. |
| `results.nobody` | Nobody scattered, so there's nothing to share out. |
| `results.tie` | {names} tied. |
| `results.givers.title` | Who gave what |
| `results.givers.caption` | Individual scatters are open to the burrow for this feast. |
| `results.col.giver` | Giver |
| `results.giver.you` | {name} (you) |
| `results.givers.none` | — |
| `results.export` | Download CSV |
| `results.export.givers` | Download CSV (who gave what) |
| `results.private` | Only the burrow can see these results. |
| `results.public` | Anyone with the link can see these results. |
| `results.attest.cta` | Record the result on-chain |
| `results.attest.help` | Anyone in the burrow can do this. It costs a little gas. |
| `results.attest.done` | Recorded on-chain by {name}. |
| `results.attest.view` | View the record |
| `results.verification` | Result fingerprint (a disclosure at the end of a member’s results, and on the sheet when no scatter could be read) |
| `results.verification.help` | Compare it with another member’s. The same fingerprint means the same result. (the first line inside it, over the hash) |

**Settings**

| ID | Text |
|---|---|
| `settings.title` | Settings (the heading over the switches on your critter's profile) |
| `sound.effects.label` | Sounds |
| `sound.effects.help` | Little crumb noises. |
| `sound.music.label` | Music |
| `sound.music.help` | Tunes in the background. |
| `motion.still.label` | Still critters |
| `motion.still.help` | No wobbling or bouncing. |
| `view.simple.label` | Simple view |
| `view.simple.help` | Flat critters. Easier on the battery. |
| `view.dark.label` | Dark mode |
| `view.dark.help` | Easier on the eyes at night. |

**Simple view and errors**

| ID | Text |
|---|---|
| `fallback.initial` | Showing the simple view — 3D isn't available in this browser right now. |
| `fallback.midSession` | The 3D view stopped, so this is the simple view. Nothing else has changed. |
| `fallback.retry` | Try 3D again |
| `err.offline` | You're offline. Your crumbs are safe on this screen until you're back. |
| `err.online` | Back online. |
| `err.saveFailed` | Couldn't save your scatter. Check your connection and try again — nothing was lost. |
| `err.saveUnverified` | Saved, but not confirmed yet. Keep this open a moment. |
| `err.saveVerified` | Your scatter is in. |
| `err.clockSkew` | Your device clock is off by about {duration}. Deadlines here use the feast's clock, not yours. |
| `err.uidMissing` | Your scatter isn't in the published set. Keep this: {uid}. Tell the burrow. |
| `err.ensUnavailable` | Couldn't look up ENS names right now, so addresses are shown instead. |
| `err.storeUnreachable` | Can't reach the burrow right now. Try again in a moment. |
| `err.keyUnreachable` | Can't fetch the key right now. Nothing is lost — try again in a few minutes. |
| `err.generic` | Something went wrong. Nothing you did was lost. |
| `err.screenLoad` | This screen didn't load. Reload to try again — nothing you saved is lost. (under `app.unavailable`, when a screen's code did not arrive) |
| `err.notParticipant` | This feast started before you joined the burrow. You'll be in the next one. |
| `results.unreadable` | {names} scattered, but their crumbs couldn't be read, so they count as not having scattered. |
| `results.unreadable.all` | {names} scattered, but their crumbs couldn't be read, so there's nothing to share out. (when not one scatter saved could be read) |

The Technical Spec's edge-state table references these IDs and may add `err.*` strings here; it must not invent inline copy.

## 11. The no-WebGL fallback: Simple view

Simple view is a first-class mode, not an error page. It is the same app with the §5.7 portraits in the stages instead of meshes.

**Two ways in.** (1) Automatic: WebGL is unavailable, context creation fails, the 3D module fails to load, or the context is lost and not restored within 2 seconds. (2) Chosen: the **Simple view** switch in settings (**D9**), persisted; useful on low-end devices and for anyone who prefers it. The switch is on your critter's profile only while some critter has a 3D mesh, since with none it would change nothing (**D34**).

**Progressive, not defensive.** Every stage renders its portrait first. In 3D-capable browsers, the 3D module lazy-loads, creates the context, and crossfades each critter from portrait to mesh over `--cc-dur-3` when ready. If any step fails, nothing happens: the portraits are already there. This is the whole fallback strategy — there is no separate error path to design, and the arrival and read screens never load 3D at all (**D6**).

**Mid-session loss.** On `webglcontextlost` without restore, the canvas hides, portraits show (they were never removed from the DOM, only visually covered), `fallback.midSession` appears once as a polite notice, and every control keeps working because the controls never lived in the canvas. Scatter state is untouched.

**On the game screens.** The notice occupies a strip below the header. While offline, the offline band uses that space and the retry strip moves below the game. The circle fits the remaining floor so that every critter and the retry button stay reachable. Both development and production builds use the sculpted renderer by default. Check context loss and retry on a normal game link and on the original version 1 path (`?critters=1`).

| Aspect | 3D | Simple view |
|---|---|---|
| Identity | Mesh from parameters | Portrait from the same parameters |
| Asleep / awake | Lids, ears, breathing | Lid path swap; no breathing under reduced motion |
| Tap feedback | Squash-and-stretch, crumb flies in the canvas | 120 ms `scale(1.06, .94)` on the portrait; DOM hop from the heap |
| Hold feedback | Crumb stream, pitch rising (sound) | Count highlight pulses in `--cc-honey-tint`; same sound |
| Growth (results) | Scale 1.0 → 1.35, posture, cheeks | Scale 1.0 → 1.35 via CSS transform; cheeks appear at `fed` ≥ 0.5 |
| The feast | The Game Design sequence | Staggered reveal (§7.3), readable within 3 s of the end |
| Everything in the DOM | Identical | Identical |

The retry link re-attempts 3D once per session; on failure it disappears for the session.

## 12. Accessibility

Target: **WCAG 2.2 AA** across the whole app, including the feast. The canvas is decorative by definition here — every fact it shows is also in the DOM.

### 12.1 Structure

- Landmarks: `<header>` (top bar), `<main id="content" tabindex="-1">`, `<aside aria-label="Your crumbs">` (pile bar), `<footer>` on the home. One `<h1>` per screen; heading levels never skip.
- Critter grids, member lists, feast lists, and the read pass are real lists with `role="list"` restored where CSS strips it (Safari).
- Skip link to `#content`; `<title>` is "{screen} · {burrow} · Critter Crumbs" and updates on every route change, then `#content` receives focus, or a screen drawn over the rest receives it (§6.2).
- `<html lang="en">`.

### 12.2 Contrast

| Pair | Ratio | Passes |
|---|---|---|
| Burrow text on Oat / Surface / Sunken | 12.9 / 14.7 / 11.3 | AA, AAA |
| Soil text on Oat / Surface / Sunken | 6.8 / 7.8 / 6.0 | AA, AAA |
| Bark text on Oat / Surface | 4.9 / 5.6 | AA — never on Sunken (4.3) |
| Moss-ink on Oat / Moss-tint | 6.7 / 6.3 | AA, AAA |
| Clay-ink on Oat / Clay-tint | 5.8 / 5.3 | AA, AAA |
| Oat text on Burrow (primary button) | 12.9 | AA, AAA |
| Line-strong on Oat / Surface (input edges, switch track) | 3.7 / 4.2 | 1.4.11 |
| Crust on Oat (crumb edges, heap stroke) | 3.6 | 1.4.11 |
| Moss on Oat (switch on-state) | 3.6 | 1.4.11 |
| Focus ring (Burrow) on any surface | ≥ 11 | 1.4.11 |
| Honey on Oat (decorative crumb fill) | 2.0 | not required — decorative, edged in Crust |

### 12.3 Targets and spacing

- `+`, `−`, prev/next, the submit, and every list-row action: **44 × 44 CSS px** minimum, 8 px apart.
- Everything else interactive: 24 × 24 minimum (WCAG 2.2 2.5.8), inline text links excepted.
- The whole critter stage is a tap target for `+` (§6.3); it does not replace the button.
- Hold gestures have a non-gesture equivalent (the number field) and a keyboard equivalent (§12.4). No drag anywhere (2.5.7 satisfied by design).

### 12.4 Keyboard

| Where | Keys | Behaviour |
|---|---|---|
| Everywhere | Tab / Shift+Tab | Visual order: header → main → pile bar. Never a positive `tabindex` |
| `+` / `−` buttons | Enter, Space | One crumb. Holding the key pours with the same curve as pointer hold: start on `keydown` (ignoring repeats), stop on `keyup` |
| `NumberField` | Digits; ↑/↓ ±1; Shift+↑/↓ ±10; Enter commits; Esc reverts | Clamped to `[0, current + remaining]` |
| `CrumbStepper` (setup) | Enter, Space on `−` / `+`; digits and ↑/↓ in the field | The buttons move to the next ten; the field takes any whole number from 10 to 1,000 and steps by one |
| `StatementLine` (`<details>`) | Enter, Space on the summary | Expand / collapse in place |
| Read pass list | ←/→, Home/End; Tab reaches links inside the card | Snap position follows; focus does not move on snap |
| A statement's box (bubble or panel) | ↑/↓, Page Up/Down, Space, Home/End | Scroll its words; ←/→ still step through the circle. Opening a statement on the phone puts focus in its box |
| Who gave what | ←/→ with its box focused | Scroll the table sideways; the circle stays where it is |
| Dialogs | Esc | Closes; focus returns to the opener (native `<dialog>`) |
| Deadline items | Enter, Space | Toggles the absolute time (`aria-expanded`) |
| Feast | Enter on **Skip to results** | Ends the sequence; results heading focused |

### 12.5 Focus

- `:focus-visible` on everything interactive: `outline: 3px solid var(--cc-focus); outline-offset: 2px`, plus a 2 px Oat inner ring on filled buttons (`box-shadow: 0 0 0 2px var(--cc-oat)` inside the outline) so the ring reads on Burrow too. A box that scrolls inside a card or panel that would clip the ring (who gave what, the desktop statement panel) draws it inside itself, `outline-offset: -3px` (QA accessibility-06).
- Focus management: route change → `#content`, or the screen drawn over the rest (the first meeting, your critter's profile), whose closing returns focus to the opener; statement reveal → **Start reading**; a statement opened on the phone → its words, the box that scrolls, so the keys scroll it; scatter saved → the done line (`tabindex="-1"`); dialog close → opener; feast settled (or skipped, or reduced motion) → results `<h1>`.
- Nothing steals focus while typing or pouring.
- A critter's ring is the same ring, round its stage, so it reads over the painting's light and dark alike; the first steps' practice critter takes it too. An `aria-disabled` control (`+` with nothing left to give, `−` with nothing given) stays a tab stop with its ring whole: in focus its face is dimmed by a veil of the dock's colour, not by opacity, which would fade the ring with it. While a statement is open over the circle on the phone, the circle's critters are not tab stops, so nothing hidden under the statement takes focus (WCAG 2.4.11): a press on one would only close the statement, as Close and Escape do, and a tap still does.

### 12.6 Screen readers over a canvas

- The `<canvas>` is `aria-hidden="true"` and `inert`. Nothing in it is focusable; no HTML-in-canvas (the API is not shipped in any browser — checked against current guidance, and not needed here).
- Each `CritterCell` exposes, in DOM order: name, state in words ("asleep", "your critter", "fed 4 of 10" on results), the collapsed statement, then the controls. The count is an `<output for="…">` bound to the field.
- Two announcers only (`#announce` polite, `#alert` assertive), both `aria-atomic="true"`; nothing else is live.
- On the circle, a name tag is named by what it shows, the whole name and its count (`game.critter.crumbs`), and your own tag by its "You"; the count on every tag is reachable without turning to each critter. The confirmation is described by what it scatters (`scatter.sign.summary`) and `scatter.sign.body`, so both are read with its name as it opens.

| Event | Region | Text | Timing |
|---|---|---|---|
| Crumb given/taken by tap or key | polite | `scatter.count.announce` | On release, debounced 250 ms — never per crumb during a pour |
| Pile reaches zero | polite | `pile.empty.announce` | Immediately |
| Scatter saved | polite | `scatter.done.title` + `scatter.done.body` | On confirmation |
| Save failed / offline | assertive | `err.saveFailed` / `err.offline` | Immediately |
| Statements revealed (screen opens) | polite | `reveal.announce` | After focus lands |
| Feast settled | polite | `feast.announce` | After the sequence, or immediately with reduced motion |
| Phase closed while on screen | polite | `scatter.closed` | Once |
| Circle turned (‹ ›, ←/→, a swipe, a name tag, a press on a critter that does not give) | polite | `game.critter.crumbs` of the critter now in focus; your own sleeping critter `scatter.own.label`; where no tags show, its name | On the turn; the feast's own turns say nothing |
| Your own sleeping critter pressed | polite | `scatter.own.body` | Each press; the stir and its z's are drawn only |
| Simple view engaged mid-session | polite | `fallback.midSession` | Once |
| Re-roll | polite | `critter.reroll.announce` | Each re-roll |
| Crumbs per critter stepped at setup | polite | `setup.crumbs.announce` | Each press of − or + that moves it |
| Loading, saving, countdown ticks | none | — | Never announced |

- Results are a `<table>` with `<caption>`; the feast is summarised in one sentence. Sound never carries state alone (PRD §9): every cue in the Game Design document maps to one of the DOM states above.

### 12.7 Motion, contrast, and forced colours

- `prefers-reduced-motion: reduce` → DOM durations per §3.6; canvas per the Game Design document's reduced-motion rules (near-static: no idle wobble, no bounce, crossfades only); the crumb hop and the crumb stream are off; audio effects are damped (Game Design defines the gain and flattens the pour). The feast becomes the staggered reveal (§7.3) with no scale overshoot.
- **Still critters** (**D10**) is a visible setting that applies the same rules regardless of the OS preference. It exists because idle critter motion runs longer than five seconds alongside other content, which WCAG 2.2.2 says must be pausable.
- `prefers-contrast: more` → §3.1 rules.
- `forced-colors: active` → components rely on system colours (`ButtonText`, `CanvasText`, `Highlight`); focus uses `outline` (preserved); the crumb glyph and heap keep their fills with `forced-color-adjust: none` because the count text next to them carries the meaning; the canvas is unaffected and remains decorative.
- Text zoom to 200 % and reflow at 320 px: the grid drops to `xs` (one column); no fixed heights on text containers; the collapsed statement line clamps with `text-overflow`, and the expanded state has no cap.

### 12.8 Accessibility review of this design

Reviewed against WCAG 2.2 AA and the current accessibility guidance in this session, manually (no automated review tooling was available in this session). Findings and their resolutions in the design above:

| # | Finding | Severity | Resolution |
|---|---|---|---|
| A1 | Tap-and-hold has no non-pointer equivalent | Blocker | Number field per critter; keyboard hold on the buttons (§12.4) |
| A2 | Honey on Oat fails text and boundary contrast, so honey buttons would fail | Blocker | Honey is never a button or text; primary action is Burrow on Oat; crumb edges use Crust at 3.6 : 1 (§3.1) |
| A3 | Announcing every crumb during a pour floods a screen reader | Major | Announce on release only, debounced (§12.6); counts are `aria-live="off"` |
| A4 | Canvas content could receive focus or be read as garbage | Major | `aria-hidden` + `inert`; all state mirrored in the cell (§12.6) |
| A5 | Own critter's missing controls could look like a bug | Minor | Text state "Your critter — asleep, eating what the others give it" replaces the controls |
| A6 | Participation and "closing soon" conveyed by colour | Major | Text and icons; chips never colour-only (§8, `Chip`) |
| A7 | Carousel snap could fight keyboard focus | Major | Focus never moves on snap; buttons and arrow keys drive it; scroll-state CSS not relied on (§6.4) |
| A8 | Idle critter animation runs indefinitely | Major | Still critters setting + reduced motion (§12.7) |
| A9 | Autoplaying music | Major | On by default by decision (2026-10-08). It starts only after the first interaction, sits low in the mix, stops while the tab is hidden, and the Music toggle in Settings turns it off and stays off |
| A10 | Forced-disabling the individual-scatters switch silently | Minor | `aria-disabled` with the visible reason (`PrivacyControls`) |
| A11 | Hand-rolled focus traps in sheets | Minor | Native `<dialog>` + `showModal()` only |
| A12 | Bark text on Sunken misses 4.5 : 1 | Minor | Forbidden pairing; Soil on Sunken instead (§3.1) |
| A13 | The feast sequence blocks results for vestibular users | Major | Skip to results always present; reduced motion goes straight to the settled state |
| A14 | Statement links open new tabs unexpectedly | Minor | Same tab, `rel="noopener nofollow ugc"`, underlined |
| A15 | Time zones ambiguous across four continents | Major | Relative + absolute with explicit zone; the zone named in setup (§8) |
| A16 | Sound-only feedback during hold | Major | Count highlight and stream/pulse are the visual counterparts (§11) |

Still required in implementation, not resolvable in a document: axe-core in CI on every screen; a full keyboard-only pass of the feast lifecycle in the mock Shutter mode; VoiceOver on iOS Safari and TalkBack on Chrome for Android over the scatter pass; a 200 % zoom pass on a 375 px viewport.

## 13. Sound in the design system

The Game Design document owns every sound token. This document fixes what is shared:

- The character brief is Game Design §5.1: bright, bouncy, melodic and playful, grounded in the burrow. It replaced the six palette words for sound on 8 October 2026.
- Two toggles, in this order in settings on your critter's profile: **Sounds** (effects, stings and the feast cue, default on) and **Music** (the loops, default on), followed by **Still critters**, **Simple view** while some critter has a 3D mesh (D34), and **Dark mode** (D26). Each persists per browser.
- Each toggle is a labelled switch (a checkbox with the switch role) with one sentence of help; neither is a bare speaker icon.
- Every sound token maps to exactly one DOM state or announcement in §12.6; the Game Design table must carry that column.
- Under reduced motion or Still critters, effects are damped, never disabled — the user's own toggle is the only thing that disables them.

## 14. Decisions and open questions

### Decisions made here

| # | Decision | Why |
|---|---|---|
| D1 | Superseded by D26: a light look and a dark one | Afolabi asked for a dark mode on 11 October 2026 |
| D2 | Superseded by D14: system sans throughout | October review chose Inked daylight |
| D3 | Amended by D14: primary actions are gold with ink text and ink outline; honey otherwise belongs to crumbs | October review adopts the gold button; text and meaningful edges retain contrast |
| D4 | No icon library; one inline SVG sprite of 22 icons | A dependency for 22 shapes is not justified |
| D5 | The heap is the signature element; it lives in the DOM | Zero cost, works in Simple view, memorable |
| D6 | 3D only where feeding happens; portraits everywhere else; portraits render first and crossfade to 3D | Reading never waits for WebGL; the fallback is the default path, not an error path |
| D7 | One canvas rendered into DOM-tracked stage rects; drei `View` is the candidate mechanism | The DOM owns layout; the Technical Spec confirms the mechanism against the performance budget |
| D8 | cyrb53 + mulberry32, fixed draw order, `GEN_VERSION`, frozen before the rehearsal | Zero dependencies; identical output on every device; identity never changes under a code update |
| D9 | Simple view is also a user setting (amended by D34: offered while some critter has a 3D mesh) | Low-end devices and preference, not only failure |
| D10 | A visible Still critters setting in addition to reduced-motion detection | WCAG 2.2.2 pause requirement for persistent motion |
| D11 | `xs` breakpoint (< 360 px) collapses the grid to one column | 200 % zoom on small phones must reflow without horizontal scroll |
| D12 | Statement links open in the same tab with `rel="noopener nofollow ugc"` | Predictable; user-generated links are never endorsed |
| D13 | Auto-link only `http(s)://` URLs; visible text truncated at 48 characters | No sanitisation surface beyond one regex; long URLs don't break cells |
| D14 | Inked daylight; gold primary action; system sans, bold headings, 12/14/16/20/28 px | Answers DQ1, replaces D2 and amends D3/§1; generated semantic tokens own values |
| D15 | Exact heaps and piles, one drawn crumb per crumb; Proportional is one per four | Answers DQ4 with one shared feel setting |
| D16 | Version 2 element draw and October portrait beside frozen v1; dev/demo v2, production v1; v2 portraits only | Partly answers DQ5; exception to D6 only for v2 until mesh/style and shipping are decided |
| D17 | Circle with one critter in focus in place of the core game grid | Adopts the review’s §6.2/§6.3 departure |
| D18 | Focus row and bar combined as a dock | Giving controls remain fixed under the scene |
| D19 | Crumb heap in the middle of the circle, remaining count in the bar | Same arrangement on phone and desktop |
| D20 | Piles beside every critter’s feet | Amounts become visible in the scene |
| D21 | Centred above-head tags; whole names where they fit, ten-character short form otherwise; desktop focus tag carries its name | Preserves identity, avoids tag collisions and retains 44 px hit areas |
| D22 | Thought bubble opens fixed-height scrolling statement; phone top, desktop side panel; outside tap/Escape closes | Reading preserves the circle and dock |
| D23 | Own tag says You; own tap stirs without changing focus or giving | Own critter stays asleep and cannot receive own crumbs |
| D24 | Phone results grow from dock with playing huddle; desktop results/action bar beside it | Results remain connected to the scene |
| D25 | The wordmark is set in Grandstander Black (900): on the launcher’s plate at 31 px on the phone and 44 px on desktop, in headers at 22 px, tracking −0.01 em. One self-hosted WOFF2 file holds only the wordmark’s letters; the system’s heaviest sans stands in until it arrives | Afolabi’s pick on the wordmark canvas; amends D14’s "system sans throughout" for the wordmark only, and nothing else downloads a font |
| D26 | Two looks. Dark follows the device (`prefers-color-scheme`) until someone chooses in Settings; the choice is kept (`cc.view.dark`) and overrides the device either way. Dark gives new values to the page, text, outline, shadow and scene tokens, dims the paintings under a violet wash, and leaves the critters, the crumbs and the drawing ink (`--cc-ink`) as they are | "So it can be used at night easily" (Afolabi, 11 October 2026); answers DQ2. The 3D lighting presets are unchanged for now |
| D27 | The app opens on a launcher, a title screen with one Connect and How it works; a feast opened from a link shows the invite screen with one Connect to join. Neither shows Settings or a second connect button. How it works opens the first steps, the one tour (§9) | Afolabi’s review of 11 October 2026; the flow page’s launcher, invite and first steps (`docs/explorations/app-screens`) |
| D28 | Where there is no Settings to open (the launcher, the first steps, a visitor’s header) a Music toggle sits at the top right. It shows music as on only once it can be heard, because a browser lets none play before the first press, and a press that starts the sound leaves the setting on | "Once we add music there should be a toggle" (Afolabi, 11 October 2026) |
| D29 | The Window and Dusk scenes are painted plates, one for the phone and one for desktop: the room seen from above, its wall arching around the circle and its floor filling the rest, under the look’s wash and grain. The app raises a plate until its wall ends 8 px above the circle’s back row, so no critter stands on a wall at any screen size. Entrance is still drawn from crops | "Better background images for the gameplay that has more of a floor and wall" (Afolabi, 11 October 2026): the painted floor plate the decision of 5 October waited for. How they were painted and the rule a new one follows are in `docs/explorations/floor-plates` |
| D30 | The first steps are five screens: the handful, the practice tap, the week (three phases and two deadlines, every statement open in a bubble beside each head), the private pods and the worked result. They open from the launcher, the invite screen and Settings, and Skip and Got it return to the screen that opened them, else the launcher | Afolabi’s review request of 3 November 2026 against *Don’t Make Me Think* and *Refactoring UI* (`docs/reviews/first-steps-2026-11`); amends D27’s four screens |
| D31 | The connected screens are built on one frame (`PlaceScreen`, `app/place-screen.tsx`): the 64 px header with a back chevron where there is a parent, the burrow's line over the screen's title (or the wordmark where a screen has no place yet), the beta chip and your critter's face; the painted floor with critters standing on it; one sheet on the phone and the side panel on desktop, its words scrolling above actions pinned at its foot. Its kit holds a ring of critters, each awake or asleep, and a row of faces with a count and a Not yet line. The header is the game's own | Decision D1 of the November UI audit (`docs/reviews/ui-audit-2026-11`), accepted by Afolabi on 3 November 2026: the flow page's anatomy, "a header with your critter's face, the painted floor with critters on it, and one surface for the content" (design pass §23) |
| D32 | The beta banner over every screen becomes a chip, “Beta”, beside the burrow line in every header (beside the title or the wordmark where there is none), and a line, “Beta · Testnet”, under the tagline on the launcher's plate. Both are named “Development status” and read the whole status to a screen reader | Audit decision D2: honest without taking the floor's 36 px or the place a game puts its title |
| D33 | The first meeting is a whole screen, not a dialog: the critter large on the floor with its element chip, the line, the name with its counter, Re-roll and Keep this one pinned, no Close, and a quiet Disconnect under them that leaves the member signed out where a visitor would be. It stands over nothing; the page the member connected on comes after Keep | Audit decision D6: the one close-up a member gets of their own critter (Schell's lenses 45 and 75); the flow page's screens 7 and 8 |
| D34 | Your critter's profile is one screen, in place of the profile and Settings dialogs, with its own address (`/your-critter`) and drawn over the screen whose face was pressed, which stays as it was beneath it; the settings are switches. Simple view is available for sculpted spirits and version 1 | The flow page's screen 51 and audit decision D7, updated by the sculpted default decision of 16 December 2026. Amends D9. Why the screen beneath stays: `docs/decisions.md`, 2026-11-03 |
| D35 | Names are 1 to 16 characters on every new save, display names and option names alike, and their fields count to 16 | Audit decision D10, carrying out the decision of 5 October 2026 (`docs/decisions.md`); 16 is what the circle's tags and the dock were designed around |
| D36 | The page behind Why nobody can peek (`/how-it-works/why`, its own chunk, its lines in `copy-why.ts`): what you are promised, the one thing we will not pretend, the words, what runs where and the source, the one section that links out, to the code and the technical spec on GitHub. The private and result steps, both waiting sheets and the results lead to it, and Got it goes back where it was opened from; the results opened again at the same place in the history do not play the feast again. Home with no burrows offers How it works as a line under Start a burrow. From 1,280 px the first steps' panel is 480 to 620 px wide and its words a size up, 28 px over 20 px (§6.2) | The first-steps review, F4, F8 and F10; Afolabi answered its D2 to D4 on 9 November 2026: the name, links out in the last section only, and the line on home, each as the review recommended; and, the panel being already at the review's 20/16, chose a wider panel a size up for F7 |

**October adoption (2026-10-06).** D14–D24 override the earlier grid, type, control, heap and reading descriptions in §1, §3, §6 and §7 for core game screens. The generated token source is normative for Inked daylight values. Other screens inherit these tokens and keep their existing layouts.

**Before connecting (2026-10-11).** D25–D28 bring the flow page’s screens for someone who has not connected into the app: the launcher, arriving by a link, choosing how to connect and the first steps. The screens a connected member sees outside the core game (first name and critter, home, a burrow and its members, setup, gathering, the profile) still keep their earlier layouts and wait for the same treatment.

**Painted floors (2026-10-11).** D29 replaces the cropped, mirrored floor of the core game screens with painted plates for the two scenes the game shows. The launcher’s critters are drawn about 1.4 times the flow page’s, at the height of the painting’s table (`docs/decisions.md`, 2026-10-11).

**Five first steps (2026-11-03).** D30 adds the week to the first steps and a way into them from the invite screen, which is most members’ first screen (PRD F1). The first screen now defines a feast before using the word, the private screen says who cannot peek and why, and the result screen says what its table cannot: that every device adds the scatters up and that shares come from the crumbs actually given. The review’s build order 4 to 7 followed on 9 November (D36): the page behind "Why nobody can peek", the links to it, the fingerprint’s sentence, the foot of the steps’ sheet and How it works on home with no burrows. The review read its 16/14 off a capture taken at about 80% zoom, and the panel already set 20/16; Afolabi chose to go a size further, so from 1,280 px the panel is wider and sets 28 px over 20 px (§6.2). Captions for the foot of steps 1 and 2 stay open, as new words would be his (`docs/decisions.md`, 2026-11-09).

**The connected frame (2026-11-03).** D31 to D35 begin the treatment the connected screens were waiting for (*Before connecting*, above). The first meeting and your critter's profile are built on the frame; home, a burrow and its members, starting a burrow and a feast, the saved draft and gathering follow on it (`docs/reviews/ui-audit-2026-11/README.md`, build order 4 to 8), and keep their earlier layouts until then, with the beta chip beside the wordmark in their header.

### Open — confirm before implementation

| # | Question |
|---|---|
| DQ3 | The signing step's wording avoids "wallet" entirely (`scatter.sign.body`). Confirm this reads clearly to the October council, who all use wallets |
| DQ5 | When does v2 ship to production, and will it receive a v2 mesh and 3D render style? D16 answers its present definition and development use; future species/flying critters remain undecided |

## 15. What the other documents own

| Document | From here, it must |
|---|---|
| **03 Game Design** | Use the §2 words for every sound (superseded for sound on 8 October 2026; Game Design §5.1 is the brief); give every sound token the DOM state it pairs with (§12.6); define the tap/hold curve, the `fed` compression curve, `bump`, `mood`, the wake moment, the feast sequence from `dusk` to `feast` to `day`, reduced-motion rules at least as strict as §3.6, and the whole-scene performance budget that §5.3's per-critter budget rolls up into |
| **04 Technical Spec** | Generate `tokens.css` and `tokens.ts` from one source; satisfy the stage contract (§6.3) and confirm the render mechanism (D7); lazy-load the 3D module behind portraits (§11); ship the generator (§5) as a pure, versioned, dependency-free module shared by 3D, 2D, and tests; self-host the display font; wire the two announcers and focus management (§12); reference §10 string IDs from the edge-state table and add `err.*` strings here rather than inline |

### Phase 3 additions to §10

The shared copy table adds screen/burrow document titles, burrow card counts and next deadlines, visible saved-draft guidance, creator-removal/history wording, scatter receipt/unsaved-edit explanations, and accessible names for the heap and symbol buttons. The exact strings remain in `packages/shared/src/copy.ts`. A saved scatter in another tab is identified as the latest; the current screen's in-memory edits are kept, and the next save replaces the accepted scatter. No plaintext allocation is restored from the server before the feast.

### Shared shell copy additions (15 October 2026)

| ID | Copy |
|---|---|
| `profile.title` | Your critter |
| `profile.address.copy` | Copy address |
| `profile.address.copied` | Address copied. |
| `notification.label` | Update |
| `notification.dismiss` | Dismiss notification |
| `err.copy` | Couldn't copy. Try again, or select the text and copy it yourself. (on the connect sheet the text is the page's address, shown under the notice once the clipboard is refused) |
| `burrow.remove` | Remove |

The removal row's accessible label still names the member and burrow context.


### First meeting and results tutorial 16 October 2026

The first meeting combines the critter and name in the existing stable dialog. No new generator, migration, identity rule, or API contract is introduced. Keeping a choice saves its name and lock in one profile update. Existing ENS names need no replacement name; a locked critter that lacks a name gets the name-only completion. The existing fourth-reroll auto-lock remains. The tutorial uses painting coordinates for consistent depth, constrains drawings on very short floors, and keeps actions outside its scroll region.

| ID | Text |
|---|---|
| `learn.results.title` | When the feast opens |
| `learn.results.body` | Every scatter opens at once, and your own device adds them up. Here, four critters had 100 crumbs each and three of them scattered. |
| `learn.results.table` | Practice feast results |
| `learn.results.critter` | Critter |
| `learn.results.crumbs` | Crumbs |
| `learn.results.share` | Share |
| `learn.results.explain` | Shares come from the crumbs actually given, {total} in all, so {name}’s {crumbs} is {share}. |
| `learn.results.absent` | Fern didn’t scatter and still receives a share. |
| `learn.example.moss` | Moss |
| `learn.example.clover` | Clover |
| `learn.example.juniper` | Juniper |
| `learn.example.fern` | Fern |
