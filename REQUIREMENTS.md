# Stackd — Requirements

## What it is

Stackd turns one phone into the poker chips. You bring real cards and friends; the phone sits in the middle of the table and handles blinds, turns, betting, pots, and payouts. No internet, no accounts, no chips, no math arguments.

## Research notes

- **Chips of Fury** (market leader's "Chips Only" mode): loved for "no math" and its in-app hand-ranking cheat sheet ("helped when we ran into disputes"). But it's one-phone-per-player, needs internet even at a live table, freezes during all-in settlements, has no undo, and features keep moving behind a Pro subscription. A top App Store review explicitly asks for an "all players from the same device" mode — that request is Stackd.
- **EasyPoker**: fast PIN joining, but frequent crashes and ads that literally cover the betting buttons; rebuy is locked behind a subscription.
- **Chip Runner / Chipless** (small apps with a single-phone mode): prove the mode works. Ideas worth keeping: undo any action, automatic side pots, end-of-night settlement screen. Neither is polished or premium.

**Takeaway:** the winning formula is offline + one phone + correct pot math + undo + zero ads. Nobody owns "premium minimal" in this niche.

## Core decisions

1. **Table mode, not pass-the-phone.** The phone lies flat in the middle — where the pot would be. Chip counts are public in real poker, so there is nothing to hide, and passing a phone 10–20 times per hand would kill the pace. Each player leans in and taps their own action on their turn.
2. **Players declare the winner.** The app never knows the cards. At showdown it presents each pot with its eligible players; one tap awards it, multi-select splits it.
3. **Undo instead of confirmations.** Confirmation dialogs slow every action; a persistent undo (reverse the last action, repeatable) fixes accidental taps after the fact. The #1 missing feature in competitor reviews.
4. **100% offline, no accounts, no ads — ever.** Game state autosaves after every action; killing the app or a dead battery never loses the game.
5. **Chips are the unit; money is optional.** Play in chips. Optionally set a chip-to-cash rate at setup to get real-money settlement at the end.

## MVP features

**Setup (under 60 seconds)**
- 2–9 players, short names (or auto P1…P9), listed in physical seat order
- Starting stack and small/big blind, with sane defaults (1000 and 5/10)
- Optional chip-to-money rate for settlement
- Random or manual first dealer

**Betting flow (the core)**
- Auto-post blinds; button rotates clockwise. Heads-up: button posts the small blind, acts first pre-flop, last after
- Four betting rounds; between rounds the app prompts "deal the flop / turn / river"
- Active player highlighted large; actions: Check / Call n / Raise / Fold / All-in — only legal actions shown
- Raise entry: presets (Min / Pot / All-in) + stepper in big-blind increments + tap the amount to type; illegal raises impossible to enter
- Everyone folds → instant pot award, no showdown. Everyone all-in → straight to "run out the cards"
- Undo available at all times

**Rules the engine must get right** (unit-tested, this is where competitors have bugs)
- Min bet = big blind; min raise = size of the previous bet or raise increment
- An all-in below a full raise does not reopen betting for players who already acted
- Side pots layered automatically for any number of all-ins, each with its eligible players
- A player who can't cover a blind is simply all-in for less (must never stall the game)
- Split pots: odd chip goes to the first player left of the button

**Pot & showdown**
- Pots awarded one at a time (side pots first): tap the winner, multi-select to split
- Chips animate to the winner with a haptic; one tap starts the next hand

**Hand rankings — one tap from anywhere**
- Persistent ♠ button opens the chart as an overlay; game state untouched
- All 10 hands, Royal Flush at the top down to High Card
- Sketch-style: hand-drawn card illustrations with the relevant cards inked/highlighted, one 3–5 word descriptor each ("five in a row, suited") — settles "what beats what" in under 5 seconds

**Rebuy & bookkeeping**
- Busted player sits out; rebuy between hands (default = starting stack); buy-ins counted per player
- Add a player or cash someone out mid-game

**End game**
- Final stack vs total buy-ins → net chips per player
- If a money rate was set: net cash per player + a minimal "who pays whom" list

## Game flow

1. Setup: players → stack → blinds → first dealer
2. App posts blinds and points at the first to act; humans deal real cards
3. Players tap their actions in turn; the app enforces amounts and builds pots
4. Betting round closes → "deal the flop/turn/river" → next round
5. Showdown: players compare cards, tap the winner for each pot; app pays out
6. Button moves, next hand — repeat until someone taps End Game
7. Summary and settlement

## UI / design direction

- **The table screen is the app.** Player tiles in a ring like real seats, the pot in the center, an action bar at the bottom for whoever's turn it is
- Dark and felt-inspired: near-black canvas, muted green accent, gold reserved for the pot and wins
- Numbers are the typography: big tabular numerals for stacks and pot; names small; almost no other text
- The sketch aesthetic lives in the rankings chart (ink-on-dark illustration) — like the rule sheet scribbled at a home game
- Haptic tick on every action; chips slide to the pot and to winners; numbers count up
- Screen stays awake during a game; portrait only

## Tech stack

**React Native + Expo (TypeScript).** The 2026 default for a solo dev shipping a fast, offline, mobile-only app: quickest path to TestFlight/Play Store, first-class haptics and keep-awake modules, no backend needed, best AI-tooling support. (Flutter's edge is multi-platform pixel-consistency; a PWA can't do reliable haptics on iOS — both irrelevant here.)

- Rules engine as a pure TypeScript module, zero UI imports, exhaustive unit tests (side pots and min-raise edges are where others break)
- State: Zustand + MMKV persistence for autosave/resume
- Animation: Reanimated; haptics and keep-awake via Expo modules

## Out of scope / maybe later

**Never:** dealing or knowing cards, online play, accounts, ads.
**Later, only if the table asks:** blind escalation timer, antes/straddles, other variants (Omaha…), session history/stats, sounds, tablet layout, per-seat rotated labels, settlement export.

## Build order

1. **Rules engine** — pure TS + tests: betting rounds, min-raise, all-ins, side pots
2. **Table screen** — static ring, pot, action bar, raise control
3. **The loop** — setup → hands → showdown → next hand
4. **Safety** — undo, autosave/resume, rebuy, blind-shortfall cases
5. **Rankings chart** — sketch assets + overlay
6. **Endgame** — summary + settlement
7. **Polish** — haptics, chip animations, app icon

Shippable after 5–6; step 7 is the premium coat of paint.
