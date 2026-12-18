# Design

OpenTrenerino is a training coach that people install at home: a plan and a calendar, a workout log with a timer, exercises, running statistics and health data from Garmin, Strava and Withings. The coach is any AI model the person connects over MCP; the app has no chat. Someone who opens it for the first time understands every screen without reading explanations. When two rules disagree, the one that leaves less on the screen wins.

## Content

- As few words as possible. A sentence the screen is clear without goes. No hints under fields, no subtitle that repeats the title.
- What a person needs once (where to find a Strava key, what HRV is, how to connect the coach) hides behind **Jak to zrobić?** (`HowTo`), a window with short steps and a small drawing.
- Plain, friendly words: "bieg spokojny", "seria", "ciężar", not "sesja aerobowa" or "wolumen". No slogans, no unexplained abbreviations, no counters that do not say what they count. HRV, VO2max and RPE are shown with their meaning a tap away.
- Status labels only for exceptions: "Opuszczony" yes, "Zrobiony" on every row no. A missing thing (no Withings) is a small quiet line, not an alarm.
- Polish and English from the start; the language comes from the browser and is changed in the profile. Sentence case everywhere, never capitals in group headings. Addresses and the whole repository are in English.
- Numbers as people say them: `42,6 km`, `5:36 /km`, `3:58 h`, `8 × 60 kg`, `52 ud./min`. Whole kilograms of body weight with one decimal; no seconds on a workout's length longer than an hour.
- Only invented data in pictures and tests.

## Visual foundations

- **Calm.** White cards (`card`) on `page`, thin visible borders (`line`), moderate corners (`radius` for cards, `radius-s` for controls, `radius-xs` inside them: the inner radius is always smaller than the outer one), almost no shadows: only windows and the chart readout get `shadow-window`. Depth comes from two or three light grounds (`page`, `card`, `sunk`, `menu`), never from pale gradients. `tint` (lavender) marks at most one card a screen, never one around a table or a chart.
- **Dark buttons.** The one main button of a view is `action` with white text; the others have a `field` border on `card`.
- **Neon, rarely and boldly.** The neon gradient (`neon-1` to `neon-5`, with `neon-light` rising from the lower left corner) and light text (`on-neon`, `on-neon-2`) only on: the top band, the side of the sign-in page, the avatar's corner and the line of the logo's O.
- **Three sections**, each with its colour on its menu icon, its chart lines and its pale fill: **Trening** `training` (plan, calendar, workout log, exercises), **Bieganie** `running` (activities, statistics, records), **Zdrowie** `health` (sleep, HRV, readiness, weight). Everything else is `neutral`. Section colours never fill a background behind text.
- **Type.** One family, Geist (`sans`), weights 400 and 500 only. Text is `ink`, second lines `ink-2`; never faded text. Sizes from the Text group: `title` on the band, `card-title`, `stat`, `body-m` in tables and buttons, `big-number` once a view.
- **One big number a view**, with its change as a small plaque (`ot-change`) beside it, never four equal amounts.
- **Spacing.** Tight inside a group (`space-2`), looser between groups (`gap`, `space-8`). Icon and text on one line; the edges of the title, the cards and the tables on the same verticals.
- **Status** labels are small rectangles (`radius-xs`), never pills. Good and bad always come with a word: green `good` and red `bad` differ in lightness as well.
- **Glass** only on the phone's bottom menu.
- **Focus** is a 2px `focus` ring on every control, never hidden under the bottom menu.
- **Motion** is short (120–240ms) and stops with reduced motion. The logo's O draws itself once, in 1.2s.
- **Don't:** coloured stripes on the side of cards, glass anywhere else, decorative panels in the menu, candy colours, 3D pictures, emoji.

## Layout

- **Computer:** all navigation on the left (`Menu`), under the 64px neon band (`TopBand`) that runs over the whole width. The band holds only the menu icon, the logo centred over the menu and the title with its path ("Trening / Kalendarz"). Actions stand in the row under the band, on the page, always with their names. At the foot of the menu the person: account, household, settings, sign out; at the foot of the page a small "github.com/open-trenerino/open-trenerino @ 0.1.0".
- **Menu:** Dziś on top; the three sections without indent, each in a neutral frame (`#d3ddeb` 1px) with its icon in the section colour; only the open one unfolds; subpages without icons on a thin tree; the views of a page hang under it only while it is open. Three states: icons with names (248px), icons only (70px, same places), hidden, switched by one icon left of the logo that never moves. Fits a laptop 800px high.
- **Each section's last subpage is Ustawienia** with everything about it (zones and the Garmin profile under Zdrowie, the weekly goal and timer under Trening). The app's own settings switch sections on; the profile holds the language and the person's own MCP connection.
- **Phone:** designed on its own. The band scrolls away and the title may take two lines; the bottom glass menu (`PhoneMenu`) holds Dziś, the three sections and a round button for the rest. Smaller page margins (`space-4`), things under each other rather than squeezed side by side. 320 to 1280px with no sideways scroll; touch targets at least `tap` (44px).
- **States:** every screen has an empty state (`EmptyState`, one sentence and one button), an error and a success. Loading shows one skeleton and nothing jumps.

## Components

`Button`, `Field`, `Segmented`, `Status`, `BigNumber`, `Table`, `Chart`, `Window`, `EmptyState`, `HowTo`, `TopBand`, `Menu`, `PhoneMenu`, and two of the coach's own: `Week` (the week at a glance) and `SetRow` (one set of the workout log with its tick). Build every screen from these: one table, one calendar, one window, one icon set, one page layout. No new variant while an existing one does.

- Tables: one value a cell, every column sorts, dates and amounts never break, a "Razem" row counted from the whole filtered list, the whole row opens the details.
- Windows: a fixed head and foot with the buttons, the page behind blurred, never a window in a window.
- Charts: a clear line in the section's colour, a calm grid, a short readout of that day only; a click pins it larger and an icon closes it.
- Anything that can be added can be removed. A saving button blocks a second click, and an error shows only when saving really failed.

## Iconography

One hand-drawn family (`assets/Icons`): a 24px square, one 1.75px stroke with round ends, lines gently bent, drawn in one colour (`ink`, or the section colour on a menu icon). No tiles, squares or frames under an icon, no fill over the drawing, no emoji. Add an icon by drawing it in the same way, never from a library.

## The penguin

The mascot is a penguin with a dumbbell (`assets/Mascot`). It appears in empty states, on the sign-in page and on the 404 page, never inside working screens or next to numbers.
