# bug-fix-005: Übersicht zählt Ernte-Aufgaben als „offen“

| | |
|---|---|
| Status | Fixed |
| Reported | 2026-12-16 |
| Branch / commit | main @ a2c4247 (nach #29) |
| Area | Übersicht (`/`), Abschnitt „Aufgaben KW n“ |

## Cause message
> Übersicht zeigt „Aufgaben KW 19 · 2 offen“, darunter „Diese Woche steht nichts an.“ (beim Bau der E2E-Tests aufgefallen)

## Verification (agent)
- Verdict: EXISTS
- Steps: frische DB, GARDEN_TODAY=2027-05-12, Salat-Reihe per Lineal in Beet 1, dann `/` öffnen.
- Observed: „Aufgaben KW 19 · 1 offen“ + „Diese Woche steht nichts an.“; die einzige Aufgabe ist „Salat ernten“ (steht unter „Erntereif“).

## Cause
`src/routes/+page.svelte:18`: `openCount` zählt alle offenen Aufgaben der Woche, die Liste darunter (`openTasks`, Zeile 11) lässt Ernte-Aufgaben laut Spezifikation §3 aber weg.

## Proposed fix
`openCount` aus `openTasks` zählen, also wie die Liste ohne Ernte. Ernte bleibt im eigenen Abschnitt „Erntereif“. Alternative (Ernte in der Liste zeigen) widerspricht der Spezifikation.

## Report
- Result: Successful – Zähler und Liste nutzen dieselbe Auswahl (ohne Ernte).
- Verified: E2E-Test in `e2e/planung.spec.ts` (erst rot mit „1 offen“, nach dem Fix grün); alle 27 E2E-Tests, `pnpm test` (176), `pnpm check` grün.
- PR: siehe PR „Übersicht: Ernte nicht als offene Aufgabe zählen“
- Open points: keine. Die Beet-Karten („Diese Woche n offen“) zählen Ernte weiter mit, das ist dort gewollt (Spezifikation §3).
