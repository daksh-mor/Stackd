# Stackd

One phone, lying flat in the middle of the table, is the poker chips. Bring real cards and friends; Stackd handles blinds, turns, betting, side pots, and the end-of-night settlement. 100% offline — no accounts, no ads, no networking.

See `REQUIREMENTS.md` for the full product spec.

## Structure

- `src/engine/` — pure TypeScript Texas Hold'em betting engine (no React imports):
  hand state machine, legal-action computation, min-raise tracking, short all-in
  (no reopen) rules, layered side pots, heads-up rules, blind shortfalls,
  odd-chip splits, button rotation, rebuy/cash-out, settlement.
- `src/engine/__tests__/` — vitest suite (50 tests incl. a chip-conservation fuzz).
- `src/store/` — Zustand store: snapshot-based undo + autosave to AsyncStorage
  after every action; cold-start resume.
- `src/screens/` — Home (resume), Setup, Table (ring layout, action bar, raise
  panel, showdown awarding, between-hands), Summary (nets + who-pays-whom).
- `src/components/` — player tiles, chip-fly animation, raise panel + numpad,
  sketch-style hand-rankings overlay (react-native-svg).

## Commands

```bash
npm install            # deps
npm test               # engine tests (vitest)
npm run typecheck      # tsc --noEmit
npx expo start         # dev server

# Release APK (debug-signed, sideloadable)
export JAVA_HOME=/opt/homebrew/opt/openjdk@17
export ANDROID_HOME=$HOME/Library/Android/sdk
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# -> android/app/build/outputs/apk/release/app-release.apk
```

## Install on a phone

Copy `Stackd.apk` to the device and open it. Android will ask you to allow
installs from unknown sources ("Install unknown apps") for the file manager or
browser you open it with — enable it once, install, and play. The screen stays
awake during a game; everything autosaves after every tap.
