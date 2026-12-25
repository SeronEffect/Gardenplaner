# Pflanzenformat (Pflanzenpaket, Format 1)

Gardenplaner liest Pflanzen aus **Pflanzenpaketen**: eine JSON-Datei mit Familien, Pflanzen und Nachbarschaften.
Unser eigenes Kartenpaket ([`pflanzen/gardenplaner-karten.json`](../pflanzen/gardenplaner-karten.json)) nutzt
dasselbe Format und ist die beste Vorlage. Das maschinenlesbare Schema:
[`pflanzen/pflanzenpaket.schema.json`](../pflanzen/pflanzenpaket.schema.json) (JSON Schema 2020-12). Editoren wie
VS Code prüfen die Datei beim Schreiben, wenn oben `"$schema"` auf diese Datei zeigt.

Import: in der App unter **Pflanzen → Pflanzen importieren**. Pflanzen und Familien mit gleichem `slug`
werden überschrieben, alles andere bleibt. Unser Kartenpaket wird bei jedem Start neu geschrieben, eigene
Pflanzen sollten deshalb eigene `slug`s haben (z. B. `tomate-ochsenherz` statt `tomate`).

## Aufbau

```json
{
  "$schema": "https://raw.githubusercontent.com/SeronEffect/gardenplaner/main/pflanzen/pflanzenpaket.schema.json",
  "format": 1,
  "name": "Meine Pflanzen",
  "version": "2027.1",
  "license": "CC-BY-4.0",
  "families": [ … ],
  "species": [ … ],
  "companions": [ … ]
}
```

Ein Paket ist **in sich vollständig**: Jede Familie, auf die eine Pflanze verweist, und jede Pflanze in
`companions` muss im selben Paket stehen (Familien aus unserem Paket einfach mitkopieren).

## Familie

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `slug` | ja | Kürzel, nur `a-z`, `0-9`, `-` |
| `nameDe`, `nameLat` | ja | Name deutsch / botanisch |
| `rotationPauseYears` | ja | Jahre Anbaupause auf demselben Beet (Fruchtfolge) |
| `sourceRef` | | Quelle |

## Pflanze (`species`)

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `slug`, `nameDe`, `nameLat` | ja | wie oben |
| `family` | ja | `slug` der Familie |
| `feedingType` | ja | Nährstoffbedarf: `HEAVY`, `MEDIUM`, `LIGHT`, `NONE` |
| `lifecycle` | ja | `ANNUAL` (einjährig) oder `PERENNIAL` (mehrjährig), dazu optional `lifespanYears` |
| `wikiTitle` | ja | Artikel der deutschen Wikipedia, daraus kommt das Bild (sonst aus dem englischen Artikel zu `nameLat`) |
| `sourceRef` | ja | Quelle(n), mehrere mit Komma |
| `routes` | ja | Kulturwege, mindestens einer (siehe unten) |
| `rowSpacingCm`, `inRowSpacingCm` | | Reihenabstand / Abstand in der Reihe |
| `heightMinCm`, `heightMaxCm` | | Wuchshöhe (hohe Pflanzen an die Nordseite) |
| `careDe`, `storageDe`, `toxicityDe` | | Texte für die Pflanzenkarte |
| `toxicityLevel` | | `NONE`, `CAUTION`, `TOXIC` |
| `defaultSourcing` | | Einkauf als `SEED`, `SEEDLING`, `SETS` (Steckzwiebeln/Pflanzkartoffeln), `EXISTING` |
| `setWeightG` | | Gewicht je Pflanzgut-Stück, für die Einkaufsliste |
| `outdoor`, `greenhouse`, `isGreenManure` | | Freiland / Gewächshaus / Gründüngung |
| `germTempMinC`, `germTempMaxC`, `minSoilTempSowC` | | Keim- und Bodentemperatur |
| `minTempC` | | niedrigste verträgliche Temperatur; über 0 = frostempfindlich (Frostwarnung) |

## Kulturweg (`routes`) und Schritte (`steps`)

Ein Kulturweg ist eine Anbauart, z. B. „Vorkultur“ oder „Direktsaat“. Genau einer hat `"isDefault": true`.
Jeder Weg hat Schritte. Genau ein Schritt hat `"isPlantingStart": true` (ab hier steht die Pflanze im Beet),
der letzte Schritt im Beet meist `"isPlantingEnd": true`.

| Feld | Bedeutung |
|---|---|
| `type` | `PRESOW` Vorziehen, `PRICK_OUT` Pikieren, `PRESPROUT` Vorkeimen, `HARDEN_OFF` Abhärten, `DIRECT_SOW` Direktsaat, `PLANT_OUT` Auspflanzen, `CARE` Pflege, `FERTILIZE` Düngen, `PRUNE` Schnitt, `HARVEST` Ernte, `CLEAR` Abräumen |
| `location` | `WINDOWSILL`, `GREENHOUSE`, `BED` |
| `anchor` | Bezugspunkt des Zeitfensters (siehe unten) |
| `offsetStartDays`, `offsetEndDays` | Beginn und Ende des Fensters in Tagen ab dem Bezugspunkt (negativ = davor) |
| `fixedMmdd` | nur bei `FIXED_MMDD`: Startdatum `MM-TT` |
| `repeatEveryDays` | Schritt wiederholt sich (z. B. Düngen alle 14 Tage) |
| `labelDe` | Text der Aufgabe im Kalender |

**Bezugspunkte:** `LAST_FROST` letzter Frost (Standard 15.05.), `FIRST_FROST` erster Frost (15.10.),
`PLANTING_START` Pflanzbeginn der Reihe, `PREV_STEP` Ende des vorigen Schritts, `FIXED_MMDD` festes Datum
(für Mehrjährige). Weil die Frosttermine einstellbar sind, wandern die Fenster mit.

Beispiel: Aussaat 15.02.–15.08. bei letztem Frost am 15.05. → `"anchor": "LAST_FROST", "offsetStartDays": -89,
"offsetEndDays": 92`.

## Nachbarschaft (`companions`)

```json
{ "a": "tomate", "b": "basilikum", "relation": "GOOD", "sourceRef": "BUND" }
```

`relation` ist `GOOD` oder `BAD`. Jedes Paar nur einmal.

## Lizenz

Das Format und das Schema sind frei nutzbar (AGPL-3.0 wie der Code). Für eigene Pakete wählst du die Lizenz
selbst (Feld `license`). Unser Kartenpaket steht unter CC BY-NC-SA 4.0.
