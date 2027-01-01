# Changelog

## 1.4.3 - 2027-01-01

### Fixes
- **`animations: false`** stops everything that moves in the card: its transitions too, and what still moved outside the illustrated header. Its states and its buttons stay.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.4.2 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.
- When a value changes, the card is updated in place instead of being written again: hover, focus, scroll and animations are kept.

## 1.4.1 - 2026-12-26

### Fixes
- The dashboard no longer jumps back up when the card is drawn again.

## 1.4.0 - 2026-12-25

### Features
- **Real power state**: the console's own state, apart from the PSN account's (#34). The switch of the [PS5 Remote Play](https://github.com/iharosi/ha-ps5-remoteplay) integration is found on its own; `power_state` takes any other switch, sensor, binary sensor or media player that asks the console on the local network. The card says *On*, *For 35 min*, even when no account reports a game; a console that is off no longer shows the game an account still reports.
- **Time on**: the session under way, today and the last seven days, with a bar a day, counted from the history of that real state, apart from the play time. A day without data is dashed. `show_power_history: false` hides it.
- **Several PSN accounts**: `accounts` lists the media players of the other accounts of the console: the one playing is shown, with its name, and all count in the play time of the day.

## 1.3.0 - 2026-12-24

### Features
- **Retro consoles**: the consoles of the [Retro Consoles](https://github.com/AudricSan/ha-retro-consoles) integration (NES, SNES, Mega Drive, Game Boy and the like) are found without any configuration: the state, the game being played, the play time of the day, the games, the finished ones, the year and the power switch. The header draws them in a corner of their own, with a tube TV and a shelf of cartridges, each kind of console and handheld having its drawing. Contributed by @AudricSan.
- **Collection**: the games of a retro console are listed in the card with their tags, filters by tag and a mark on the one being played; a tap on a game plays or stops it. *Manage* opens the changes: add, rename or delete a game, set its tags. `show_collection: false` hides it, `show_controls: false` leaves it read-only.

## 1.2.4 - 2026-12-12

### Fixes
- **The cards no longer stay in English on the first opening of the app**: only English ships in the bundle, every other language is fetched when a card first needs it, and the cards are redrawn once it is in. That redraw only reached the cards attached to the page, while Home Assistant builds a view's cards and gives them their state before attaching them (one by one in the masonry view, and a cached view keeps them detached): a card drawn in English meanwhile kept English until the page was reloaded. Every card and visual editor configured so far is now redrawn, attached or not; the visual editor sets its fields and lists again once the translations are in; the language picked in Home Assistant's profile is fetched at start-up even when the page does not show it yet; and a language file that fails to load (a cold start, a network hiccup) is fetched again a few times, with a growing delay.
- **Outline buttons, as on the other ha-* cards**: the console's controls, the screen time steppers and the bonus choices have a thin outline on a see-through face (no filled face any more); the main action and a pressed toggle have an accent outline and icon, a hovered button a light accent face. Text buttons use the 13 px text and 18 px radius of the other cards' buttons and keep their height; the reading tiles have the 10 px tile radius.

## 1.2.3 - 2026-12-10

### Fixes
- Status pill: placed again whenever the card's width changes, even by a fraction of a pixel. The width was rounded, so a card crossing a CSS breakpoint by a quarter of a pixel kept the old placement, the title cut beside the label.
- Status pill: a title or a label cut by less than a pixel is now seen — their whole widths are measured from their text (fractional), not from the whole-pixel scroll and client widths.

## 1.2.2 - 2026-12-03

### Fixes
- **Child devices** (Home Assistant 2026.12 splits multi-outlet and multi-channel devices of Matter, ZHA, HomeKit and UniFi into child devices): an entity whose child device has no area of its own takes the area of its parent device in the room filter, so it no longer drops out of its room.

## 1.2.1 - 2026-11-27

### Fixes
- Tiles have the 10 px corner radius shared by the ha-* cards.

## 1.2.0 - 2026-11-25

### Features

- Switch: tapping the screen time ring opens a panel to set today's limit (− / + in 15-minute steps, *No limit*), on the `max_screentime` number found by the discovery or set in `entities` (#17)
- Switch: `bonus_minutes` takes a list, offered as bonus choices in that panel, the first one on the bonus button (#16)

## 1.1.4 - 2026-11-24

### Maintenance
- The card source is split into ES modules: `src/console-card/` (entry `src/console-card/index.js`), `src/shared/` (entry `src/shared/index.js`), cut at its sections, with the translations in one file per language (`i18n/<lang>.js`). `scripts/bundle.mjs` concatenates them back, in their original order, into the same single file and per-language files as before; the tests evaluate that bundle.

## 1.1.3 - 2026-11-22

### Performance
- Card picker: the previews are back (`preview: true`), and light. Each card's preview is drawn only once it scrolls into view of Home Assistant's card picker, which otherwise builds the preview of every card at once: until then it holds Home Assistant's state (no render, no history request, no animation). On a dashboard or in the card editor the card is drawn as before.

## 1.1.2 - 2026-11-22

### Performance
- Card picker: the cards no longer ask Home Assistant for a live preview (`preview: false` in `window.customCards`). The picker drew every card at once (history requests, animations), which made the list slow to open; it now shows each card's description instead.

## 1.1.1 - 2026-11-20

### Fixes
- The mini card's detail button keeps its frosted glass on older Safari / iOS (`-webkit-backdrop-filter`).

### Performance
- The PS5-MQTT console is looked for among the MQTT entities only, not every entity of Home Assistant, on each state change.
- The console's entities (and its PSN / Xbox account) are found again only when what that search reads of the states changes (an entity of its device, integration or MQTT appearing or going, the title an Xbox plays), not on every state change of Home Assistant.
- About 425 lines of the shared base that this card never used are gone: the bundle shrinks from 229 KB to 207 KB (139 KB to 118 KB with the translations split).

## 1.1.0 - 2026-11-18

### Features
- **Play time today**: a *Played today* tile, counted from Home Assistant's history since midnight for PlayStation (PSN and PS5-MQTT, counted once) and Xbox, or read from a sensor with the new `play_time` option (a `history_stats` sensor, in its unit); `show_play_time: false` hides it ([#4](https://github.com/juju35/ha-console-card/issues/4)).

## 1.0.0 - 2026-11-18

### Features
- **Console card** (`custom:console-card`) for the PlayStation Network, PS5-MQTT, Xbox and Nintendo Switch Parental Controls integrations ([ha-media-card#20](https://github.com/juju35/ha-media-card/issues/20)).
- **Illustrated header**: the TV and the console on a TV stand, each model drawn (PS5, PS4, Xbox Series X, Series S, One, Switch, Switch 2); the game's cover on the TV while it plays, its light breathing on the wall and a gleam crossing the screen; the home screen when online, a dark screen in standby; day and night following the Home Assistant theme (`illustration_theme` forces it).
- **What is on screen**: the cover, the game, the session's length, the Xbox genre and achievements; the app in use; the last time the console was seen; a Switch's ring of screen time (used of today's limit, time left, no limit, time's up).
- **Tiles**: trophy level and PlayStation Plus; Gamerscore, party, friends, storage and Game Pass; bedtime, restriction mode, software and bonus time. **Trophies** by grade for a PlayStation account.
- **Controls**: power (PS5-MQTT switch, Xbox remote or `power`), Home on Xbox, bonus time (`bonus_minutes`) and suspend / resume on a Switch.
- **Mini card** (`custom:console-mini-card`): the banner with the state as the pill and the game and the session (or the screen time) as chips, a zoom to the full card.
- Discovery by the integrations' translation keys (else by entity ID and name), across the console's device, its PlayStation account's device and the Xbox account playing what it shows; `entities` overrides any role.
- Visual editor for every option; 22 languages, loaded on demand.
