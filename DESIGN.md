---
name: KidsGo
description: Shared school runs between families of the same school, read like an infant-class turn board.
colors:
  tinta: "#1d2a44"
  tinta-suave: "#54607a"
  fondo: "#ffffff"
  marco: "#eef1f6"
  linea: "rgb(29 42 68 / 0.12)"
  accion: "#2358c4"
  accion-oscuro: "#1a419a"
  accion-suave: "#e6eefc"
  gomet-rojo: "#d6362d"
  gomet-amarillo: "#ffc531"
  gomet-azul: "#2f6fdf"
  gomet-verde: "#2fa86a"
  gomet-naranja: "#f27a24"
  gomet-morado: "#8a56d6"
  ok: "#17703f"
  ok-suave: "#e3f5ea"
  aviso-texto: "#7a5600"
  aviso-suave: "#fff4d1"
  error: "#b4281f"
  error-suave: "#fdeceb"
typography:
  headline:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.35
  body:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.35
  label:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.accion}"
    textColor: "{colors.fondo}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.accion-oscuro}"
  button-secondary:
    backgroundColor: "{colors.fondo}"
    textColor: "{colors.accion-oscuro}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.accion-suave}"
  button-danger:
    backgroundColor: "{colors.fondo}"
    textColor: "{colors.error}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "48px"
  button-text:
    textColor: "{colors.accion-oscuro}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "48px"
  card:
    backgroundColor: "{colors.fondo}"
    rounded: "{rounded.xl}"
    padding: "16px"
  input:
    backgroundColor: "{colors.fondo}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "48px"
  top-bar:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.fondo}"
    height: "56px"
  tab-bar-item-active:
    backgroundColor: "{colors.accion-suave}"
    textColor: "{colors.accion-oscuro}"
    rounded: "{rounded.lg}"
  segmented-tab-active:
    backgroundColor: "{colors.fondo}"
    textColor: "{colors.accion-oscuro}"
    rounded: "{rounded.md}"
    height: "48px"
  gomet-sm:
    size: "28px"
    rounded: "{rounded.full}"
    typography: "{typography.label}"
  gomet-md:
    size: "40px"
    rounded: "{rounded.full}"
  gomet-lg:
    size: "56px"
    rounded: "{rounded.full}"
  badge-count:
    backgroundColor: "{colors.gomet-amarillo}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.full}"
    padding: "0 4px"
---

# Design System: KidsGo

## Overview

**Creative North Star: "Tablero de gomets"**

KidsGo is the turn board on an infant-class wall: white card stock pinned to a pale blue-grey frame, a navy marker for the words, and flat round stickers (gomets) that say who does what. Every family is one sticker of one stable color, marked with its initials; the week reads as a grid of days by trip leg with one sticker per driver. When a child is picked up, the family's sticker gets a green tick and is "stuck on" with a short bounce. That is the only animated moment in the product.

The system is quiet so the stickers can speak. Surfaces are white on a light frame, text is navy, the single interactive color is a mid blue, and the six sticker colors appear only where they mean a family or a state. Density is mobile-first and generous: one column, 48px touch targets, 2px borders, 16px card corners. On desktop the whole app sits inside a 390x844 phone frame centered on the frame color, because the product is used one-handed and presented in short demos.

The world rejects the generic mobility app of grey cards with one accent blue: here identity is carried by color stickers, not by photos, avatars or illustration.

**Key Characteristics:**
- Families are flat colored circles with initials; color is stable per family id.
- The week is a day × leg board with today framed in blue.
- One rounded family (Rubik), a fixed 1.2 scale, bold headings.
- Navy top bar, white bottom tab bar, white cards with 2px faint navy borders.
- One motion: the sticker "pegar" bounce when a stop is done.

## Colors

A navy-on-white classroom palette with one action blue and six flat sticker colors reserved for families and states.

### Primary
- **Marker Blue** (`accion`): every interactive fill and focus ring: primary buttons, the today column of the board, the 3px focus outline, the caret. Its dark step **Pressed Blue** (`accion-oscuro`) is the hover fill and the text color of secondary/text buttons and active tabs; its pale step **Wash Blue** (`accion-suave`) is the hover fill of outlined buttons, the today column fill, the active tab pill and text selection.

### Secondary: the gomets
- **Sticker Red** (`gomet-rojo`), **Sticker Yellow** (`gomet-amarillo`), **Sticker Blue** (`gomet-azul`), **Sticker Green** (`gomet-verde`), **Sticker Orange** (`gomet-naranja`), **Sticker Purple** (`gomet-morado`): one per family, chosen by a stable FNV-1a hash of the family id. Each fill carries its own AA text color: white on red, blue and purple; navy on yellow, green and orange. Sticker Yellow also fills count badges (bell, tabs) and the logo sticker.

### Tertiary: states
- **Done Green** (`ok`) with **Done Wash** (`ok-suave`): arrival, "Viaje completado", the tick on a done sticker.
- **Pending Amber** (`aviso-texto`) with **Pending Wash** (`aviso-suave`): "Solicitud en revisión", Maps limits, waiting states.
- **Stop Red** (`error`) with **Stop Wash** (`error-suave`): no access, destructive buttons, errors.

### Neutral
- **Navy Ink** (`tinta`): all body text, the top bar, the school stop marker, toasts, dialog backdrops at 50%.
- **Soft Ink** (`tinta-suave`): secondary text, row labels, inactive tabs, the dashed empty sticker (6.3:1 on white).
- **Card Stock** (`fondo`): cards, the app surface inside the phone frame, the bottom bar.
- **Board Frame** (`marco`): the page behind the phone frame, segmented-tab track, quiet info notes.
- **Faint Line** (`linea`): 2px borders on cards, inputs and dialogs; 1px dividers.

### Named Rules
**The Sticker Means Someone Rule.** The six gomet colors mark a family or a state, never decoration. If a color does not answer "who?" or "what state?", it is Marker Blue, Navy Ink or a neutral.

**The Stable Sticker Rule.** A family's color comes from `colorGomet(id)` and never changes between screens; never pick a gomet color by hand for a family.

## Typography

**Display Font:** Rubik (with ui-sans-serif, system-ui, Segoe UI, Roboto)
**Body Font:** Rubik
**Label/Mono Font:** Rubik, with tabular figures on `time` and `.cifras`

**Character:** One rounded sans in weights 400 to 700. The soft terminals echo the round stickers; bold headings do the hierarchy, not size jumps.

### Hierarchy
- **Headline** (700, 1.75rem, 1.2, balanced): every screen's h1 ("Hola, Sergio", "Los Valles - mañanas"). The welcome hero uses the same size.
- **Title** (700, 1.1875rem, 1.35, balanced): card and section headings ("Hoy", "Esta semana", "Reparto de viajes"). The back-header h1 steps up to 1.4375rem.
- **Body** (400, 1rem, 1.5): descriptions and list text; names in lists at 500.
- **Body small** (400, 0.875rem, 1.35): meta lines, notes, hints in Soft Ink.
- **Label** (600 to 700, 0.75rem, 1.25): tab bar labels, board row labels ("Ida", "Vuelta"), day numbers, badges, sticker initials at small size.

### Named Rules
**The Fixed Ramp Rule.** Sizes come only from the 1.2 scale (12 / 14 / 16 / 19 / 23 / 28 px, fixed rem, no fluid type). There is no size above 28px.

**The Counting Figures Rule.** Tabular figures only where numbers are compared: times, dates, trip counts.

## Layout

A single column inside a phone frame. On mobile the frame is the full viewport (`h-dvh`); from 768px it is a 390 × 844 rounded frame (32px radius, 2px Faint Line border, float shadow) centered on Board Frame. Structure is fixed: a 56px navy top bar (logo, school name, bell), a scrolling main area with 20px padding, and a white bottom tab bar of 4 to 5 items at 64px height. Full-height conversations drop the top bar and padding.

Spacing follows a 4px base: 4 and 8px inside rows and between stickers, 12px between list items and inside notes, 16px inside cards and between cards, 20px page padding. Dialogs are centered, at most 22rem wide with 16px side margin, and on desktop only the phone frame darkens behind them.

**The Two-Taps Rule.** Every touch target is at least 48px tall (map zoom controls at least 44px); the bell, chat and today's trip are reachable from any tab screen.

## Elevation & Depth

Mostly flat card stock with a soft offset shadow. Depth is conveyed first by the 2px Faint Line border and the white-on-frame contrast; shadows are soft and navy-tinted, never hard.

### Shadow Vocabulary
- **Soft** (`box-shadow: 0 2px 6px rgb(29 42 68 / 0.08)`): resting cards and the active segmented tab.
- **Float** (`box-shadow: 0 6px 18px rgb(29 42 68 / 0.16)`): dialogs, live toasts and the desktop phone frame.

### Named Rules
**The Two Shadows Rule.** Only Soft and Float exist. Anything resting is Soft; anything over other content is Float.

## Shapes

Round and soft. Stickers are full circles; empty slots are dashed 2px circles in Soft Ink (with a "+" when tappable). Cards and dialogs use 16px corners, buttons, inputs, notes and the board's today frame 12px, segmented tabs 8px, chips and badges full pills. Borders are 2px everywhere they define a shape (cards, inputs, outlined buttons, today frame, tick ring); 1px only for dividers and the bottom bar edge.

**The No Nesting Rule.** A card never contains another card; inner groups use a divider or a Board Frame note.

## Components

### Buttons
Tactile and plain: solid, 48px, semibold, an icon may lead.
- **Shape:** gently rounded (12px).
- **Primary:** Marker Blue fill, white text, 16px side padding; hover Pressed Blue.
- **Secondary:** white with 2px Marker Blue border and Pressed Blue text; hover Wash Blue.
- **Danger:** white with 2px Stop Red border and Stop Red text; hover Stop Wash.
- **Text:** Pressed Blue text, 12px padding; hover Wash Blue and underline.
- **Disabled:** 40% opacity, not-allowed cursor (also for `aria-disabled`).
- **Focus:** 3px Marker Blue outline at 2px offset, shared by every interactive element.

### Chips
- **Style:** full pill, 12px bold text: "Tú" in Wash Blue / Pressed Blue; status chips ("Ha llegado") in Done Wash / Done Green with a leading icon; counts in Sticker Yellow / Navy Ink.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** Card Stock.
- **Shadow Strategy:** Soft.
- **Border:** 2px Faint Line.
- **Internal Padding:** 16px, set per use.
- **State notes:** status cards ("Solicitud en revisión", "Viaje completado") swap the fill for the matching wash and keep icon + title + next step.

### Inputs / Fields
- **Style:** 48px, white, 2px Faint Line border, 12px radius, Soft Ink placeholder.
- **Focus:** border turns Marker Blue plus the 3px outline at 0 offset.

### Navigation
- **Top bar:** Navy Ink, 56px, logo sticker + "KidsGo", school name at 85% white, 48px bell with a Sticker Yellow count.
- **Bottom tab bar:** white, 1px top line, icon over 12px label; active item in Pressed Blue with a Wash Blue pill behind the icon; inactive in Soft Ink; counts as yellow pills with a white ring.
- **Segmented tabs** ("Semana", "Ruta", "Familias"): Board Frame track, 4px inset; active tab white with Soft shadow and Pressed Blue text; arrow keys move selection.

### Gomet (signature)
The family sticker: a flat circle in the family's color with up to two bold initials, at 28, 40 or 56px. Done adds a Done Green tick disc with a 2px white ring at the bottom right; a change to done plays "pegar" (scale 0.6 to 1.08 to 1, 220ms ease-out), skipped under reduced motion and when already done on load. Beside a visible name it is hidden from assistive tech; alone it announces the name. The empty slot is a dashed circle.

### Tablero (signature)
The week board: a fixed table, Monday to Friday columns (letter + date number), rows "Ida" and "Vuelta" with optional time, one sticker per cell, 56px rows. Today's column is framed in a 2px Marker Blue border on a Wash Blue fill with 12px rounded ends. Inactive days show an en dash in Soft Ink. The same board heads the welcome screen, the home "Esta semana" card and the group "Semana" tab.

### Stop list
Route and trip progress: a vertical list of stops, each led by the family's sticker, ending at the school as a Navy Ink disc with a school icon. Picked-up stops show the tick and a Done Green line ("Recogido a las 08:32").

## Do's and Don'ts

### Do:
- **Do** show a family as its `Gomet`, colored by `colorGomet(id)`, wherever a family appears next to a trip.
- **Do** use the `boton`, `boton-secundario`, `boton-peligro`, `boton-texto`, `tarjeta` and `campo` utilities rather than restyling buttons, cards or fields.
- **Do** keep every target at least 48px and every focus ring at 3px Marker Blue.
- **Do** pair every state color with an icon and words ("Ha llegado", "Solicitud en revisión"); never color alone.
- **Do** keep "pegar" as the single animation, and keep its reduced-motion opt-out.

### Don't:
- **Don't** use gomet colors for decoration, section accents or illustration.
- **Don't** add a third shadow, a hard offset shadow, or a heading size above 28px.
- **Don't** nest cards or add a second accent color beside Marker Blue.
- **Don't** add uppercase eyebrows or kickers above headings; the bold title carries the section.
- **Don't** replace stickers with photos or avatars.
