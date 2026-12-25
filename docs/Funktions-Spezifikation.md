# Gardenplaner – Funktions-Spezifikation (Frontend)

Stand: 16.12.2026 · Basis: `main` (inkl. Reihen-Lineal aus PR #21).
Beschreibt nur, was der Nutzer sieht und tun kann. Keine Backend-Logik (DB, Server, Regeln intern).

---

## 1. Grundlagen

| Thema | Verhalten |
|---|---|
| Sprache | Komplette Oberfläche auf Deutsch, Datumsformat `TT.MM.JJJJ`, Maße in m/cm |
| Nutzer | Ein Nutzer, ein Passwort, kein Konto/Profil |
| Geräte | Desktop = Planen; Handy = Gartenmodus, Abhaken, Notizen. Kein Touch-Drag auf der Karte |
| Design | Dunkle „Gewächshaus-Konsole“, Hintergrundbild „Gewächshaus in der Dämmerung“, auch am Handy dunkel |
| Saison-Parameter | Fast alle Planungsseiten merken das Jahr in der URL (`?jahr=2027`) |

### 1.1 Kopfzeile & Navigation
- Logo „gardenplaner_“ (blinkender Cursor) → Übersicht.
- Hauptnavigation: Übersicht · Gartenmodus · Saison · Gartenplan · Saisonplanung · Kalender · Pflanzen · Tagebuch · Sensoren.
- Aktiver Menüpunkt hervorgehoben. Noch nicht gebaute Phasen (Sensoren, P7) erscheinen ausgegraut mit Hinweis „Kommt in Phase 7“.
- „Abmelden“-Button rechts (nur wenn Passwort aktiv).

**Handy (bis 800 px Breite, Material 3)** – statt der Kopfzeile:
- **Obere Leiste:** Seitentitel (z. B. „Heute · KW 19“, auf Unterseiten der Name von Beet, Reihe oder Pflanze mit Zurück-Pfeil) und **⋮-Menü** mit Übersicht · Saison · Saisonplanung · Einkaufsliste · Abmelden. Die Seite selbst zeigt keine zweite Überschrift.
- **Untere Leiste:** Heute (Gartenmodus) · Kalender · Beete (Gartenplan) · Pflanzen · Tagebuch.
- **Plus-Knopf:** Notiz (→ Heute) · Ernte eintragen (→ Tagebuch) · Eigene Aufgabe (→ Kalender); öffnet jeweils das vorhandene Formular.
- Karte und Saison-Zeitachse nur zum Ansehen: Beet antippen öffnet das Beet, Balken öffnen nichts. Reihen und Beete lassen sich über ihre Formulare bearbeiten.
- Feste Farben, immer dunkel. Der Ausdruck nutzt die Desktop-Ansicht.

### 1.2 Globale Hinweise (oben im Inhalt)
- **Offline-Banner:** „Offline – du siehst den zuletzt geladenen Stand. Änderungen werden nicht gespeichert.“
- **Kein Passwort gesetzt:** Warnung, dass jeder mit Zugriff die App nutzen kann (+ Hinweis auf `pnpm passwort`).

---

## 2. Anmeldung (`/anmelden`, `/abmelden`)
- Schlichte Karte ohne Navigation: Feld „Passwort“, Button „Anmelden“.
- Falsches Passwort → „Falsches Passwort.“; wiederholte Fehlversuche verzögern die Antwort spürbar (1–30 s).
- Nach Login Weiterleitung zur ursprünglich aufgerufenen Seite (nur interne Ziele).
- Sitzung hält 30 Tage. Passwortwechsel meldet alle Geräte ab.
- Ist bereits angemeldet oder kein Passwort gesetzt → Seite leitet direkt weiter.
- Abmelden löscht zusätzlich die offline gespeicherten Seiten.

---

## 3. Übersicht (`/`) – Dashboard der Woche
**Kopf:** heutiges Datum, Saison + Status, Titel „Übersicht · KW n“ mit Wochenspanne, Button „Kalender“.

| Bereich | Inhalt / Aktion |
|---|---|
| Überfällig-Alarm | Leiste „n Aufgaben überfällig“ mit bis zu 3 Titeln, Sprung zur Überfällig-Liste |
| Beet-Karten | Je Beet: Status-Punkt, Name, Typ-Badge, aktuelle Kulturen (oder „frei“), Größe, offene/überfällige Aufgaben der Woche, Sensor „ab P7“. Klick → Beet-Detail |
| Saison auf einen Blick | Kompakte Saison-Zeitachse (§12.1), Anzahl Reihen, belegte Beete, Link „Zeitachse öffnen →“ |
| Aufgaben KW | Offene Aufgaben (ohne Ernte) gruppiert nach Ort, „Fensterbank“ zuerst, dann Beete alphabetisch. Leer: Hinweis, im Gartenplan Reihen zu planen |
| Überfällig | Liste aller überfälligen Aufgaben |
| Erntereif | Ernte-Aufgaben, die bereits fällig sind, mit Ort |
| Nächste Woche | Bis zu 8 Aufgabentitel der Folgewoche |
| + Eigene Aufgabe | Aufklappbares Formular (§12.5) |
| Standort ändern | Aufklappbar: Ort/PLZ oder Koordinaten für Wetter und Frostwarnung |

---

## 4. Gartenmodus (`/garten`) – Handy im Beet
Startseite der installierten App. Große, einfache Liste.

- Kopf: „Garten · KW n“ (am Handy „Heute · KW n“ in der oberen Leiste), Datum, Anzahl offen.
- Abschnitte (nur wenn befüllt): **Überfällig** · **Jetzt fällig** · **Später diese Woche** – jede Aufgabe mit Ort.
- Bei Ernte-Aufgaben: aufklappbar **„Ernte eintragen“** – Menge + Einheit (kg / Stück / Bund) → „✓ Im Tagebuch gespeichert.“ (ohne Seitenwechsel).
- **Notiz:** Textfeld (max. 1000 Zeichen), optional Beet → speichert ins Tagebuch.
- Link „Zum Tagebuch“.
- Aufklappbar: „Erledigt diese Woche · n“.
- Nichts offen: „Diese Woche ist nichts mehr offen. 🌱“

---

## 5. Saison (`/saison`) – Zeitachse
- Kopf: „Saison JJJJ · Status“, Jahres-Reiter zum Umschalten, Button „Gartenplan“.
- **Volle Saison-Zeitachse** (§12.1) je Beet und Reihe; Klick auf Balken → Reihe bearbeiten (nicht am Handy).
- Seitenleiste:
  - **Überblick:** Anzahl Reihen, belegte Beete. Hinweis: Termine ändern sich im Reihenformular, nicht durch Ziehen.
  - **Lücken für Gründüngung** (nicht bei Historien-Saison): Beet, Vorkultur, frei ab, passende Gründüngung – oder „✓ Keine Lücken ≥ 6 Wochen“.
  - **Sensoren:** Platzhalter für P7.
- Ohne Saison: Hinweis, im Gartenplan eine anzulegen.

---

## 6. Gartenplan (`/gartenplan`) – Lageplan + Beete
Zweispaltig: links Karte, rechts Panel (Beetliste / Beet-Detail / Formulare).

### 6.1 Kopfleiste
- Saison-Umschalter `‹ 2027 in Planung ›` (Links auf `?jahr=`).
- **„+ Saison JJJJ“** legt die nächste Saison an.
- Neue Beete entstehen nur auf der Karte („Beet zeichnen“); danach öffnet sich das Beet-Detail mit aufgeklapptem „Beet bearbeiten“.

### 6.2 Datums-Schieberegler „Stand“
- Wählt einen Tag der Saison (Standard: heute, wenn März–Oktober im aktuellen Jahr, sonst 15. Juni).
- Karte zeigt nur Reihen, die an diesem Tag im Beet stehen; Anzeige „n Reihe(n) belegt“.

### 6.3 Lageplan (GardenMap)
Darstellung:
- Raster, 1 Kästchen = 1 m. Beete als Rechtecke mit Name, Richtungspfeil der Reihen, Gewächshaus farblich abgesetzt, gewähltes Beet hervorgehoben.
- Pflanzungen als durchgehende Farbflächen je Pflanzenart, Name in der Fläche (bei senkrechten Beeten gedreht), Tooltip mit Zeitraum. Ohne eingetragene Länge reicht die Fläche bis zum Beetende, auch bei fester Pflanzenanzahl.

Bedienung (nur Maus/Tastatur, nicht am Handy; dort größere Beschriftung und keine Werkzeuge):

| Aktion | Maus | Tastatur |
|---|---|---|
| Beet öffnen | Klick | – |
| Beet verschieben | Ziehen | Pfeiltasten 10 cm, Umschalt+Pfeil 1 m |
| Größe ändern | Grüne Ecke unten rechts ziehen (Maßanzeige live) | – |
| Beet zeichnen | Button „Beet zeichnen“, Rechteck aufziehen | `B` |
| Reihenrichtung drehen | Button | `R` |
| Rückgängig / Wiederholen | Buttons ↶ ↷ | `Strg+Z` / `Strg+Y` |
| Modus abbrechen | – | `Esc` |

Regeln, die der Nutzer sieht:
- Beete dürfen sich nicht überlappen (rot markiert, Meldung, wird nicht gespeichert).
- Mindestgröße 50 × 50 cm („Zu klein …“).
- Statuszeile: „Speichere …“, Fehler, „Keine Verbindung – nicht gespeichert.“

**Reihen-Lineal:**
- **Pflanzen-Palette** über der Karte: Suchfeld + Chips je Art, nach Familie gruppiert, Farbpunkt = Reihenfarbe. Klick wählt die Art fürs Lineal (erneuter Klick oder `Esc` hebt auf), optional eigener **Reihenabstand** (5–300 cm, Standard aus Pflanze).
- **Chip aufs Beet ziehen:** legt eine Reihe über die ganze Beetlänge an der Ablagestelle an (Vorschau und Überschneidungsprüfung während des Ziehens).
- Im Beet eine Fläche aufziehen: Belegt wird genau die markierte Fläche (Raster längs 10 cm, quer 5 cm, am Beetrand rastet sie ein), unabhängig von Reihenabstand und Pflanzenzahl. Gerade Linie = eine Reihe, Klick = eine Pflanze. Live-Label: Länge × Breite · ca. Pflanzen (aus den Abständen berechnet).
- Beim Loslassen wird die Reihe angelegt, Termine aus dem Standard-Anbauweg (kein Dialog). Meldung „Tomate gesetzt: 3 m × 0,6 m · ca. 6 Pflanzen, im Beet … – …“.
- Bestehende Reihen per Ziehen verschieben.
- Überschneidung mit anderer Reihe im selben Zeitraum → „Nicht gesetzt / Geht nicht: überschneidet sich mit …“.
- Anlegen und Verschieben sind rückgängig machbar. `Esc` beendet das Lineal.

### 6.4 Beetliste (Panel, Standard)
- „Beete JJJJ“: Name, Typ, Maße, geplante Kulturen oder „noch nichts geplant“. Klick → Beet-Detail.

### 6.5 Beet-Detail (`/gartenplan/beet/[id]`)
- Kopf: Name, Typ, Maße, Sonne, Fruchtfolge-Modus, Notizen; Link „← Alle Beete“.
- **Reihen JJJJ:** je Reihe Farbfeld, Art, Reihenanzahl, Menge (Pflanzen oder Länge), Lage (cm vom Rand, ab cm längs), Anbauweg, Satz x/y, Zeitraum, Status, Notiz. Buttons „Bearbeiten“, „Löschen“.
- **Gründüngung möglich:** freie Lücken nach einer Kultur (Lage, ab Datum, Dauer „n Wochen frei“ / „bis zum Winter frei“) mit je einem Button „<Art> einplanen“.
- Hinweis: neue Reihen werden auf der Karte angelegt (Palette, Lineal oder Ziehen); kein Formular zum Anlegen.
- **Historie:** alle Reihen nach Jahr, mit Familie, Nährstoffbedarf und Zeitraum (Grundlage der Fruchtfolge).
- **Beet bearbeiten** (aufklappbar, nach dem Zeichnen offen): Beet-Formular + **Beet löschen** (erst nach Bestätigungs-Haken „mit allen Reihen und der Historie löschen“).

### 6.6 Reihe bearbeiten (`/gartenplan/beet/[id]/reihe/[pid]`)
- Reihen-Formular vorbefüllt (Art fest); Hinweis „Geplant in Saison JJJJ“.
- Einzelne Reihe (noch keine Satzfolge): kann in eine **Satzfolge** umgewandelt werden; die Reihe wird Satz 1 (behält Tagebuch-Bezüge), weitere Sätze werden angelegt.
- Bei Satzfolgen: Änderung nur für diesen Satz oder für diesen und alle folgenden (Verschiebung um dieselben Tage).
- „Reihe löschen“ bzw. „Mit allen folgenden Sätzen löschen (n)“.

---

## 7. Saisonplanung (`/saisonplanung`)
- Kopf mit Saison-Umschalter. Ohne Saison in Planung: Button „+ Saison JJJJ anlegen“.
- Reiter: **Vorschläge** · **Einkaufsliste**.

### 7.1 Vorschläge
- **Wunschliste** (links): Kulturen anhaken → „Vorschläge zeigen“; nichts angehakt = alle. Gilt nur für die Ansicht, „Alle“ setzt zurück.
- Je Beet und **freiem Platz** (ab x cm) eine Rangliste passender Kulturen:
  - Rang, Art, Punktwert (+/−, farbig), Zeitraum.
  - Begründungen (Fruchtfolge, Nährstofffolge, Nachbarn, Höhe) mit Warnstufe.
  - Anzahl Reihen per Stepper − n + (mit Breite) + **„Übernehmen“** → Banner „✓ … ist eingeplant. Reihe bearbeiten“.
  - „n weitere Kulturen passen hier.“
- Gewächshaus wird nicht vorgeschlagen. Fehler beim Übernehmen → Banner „Nicht übernommen: …“.

### 7.2 Einkaufsliste (`/saisonplanung/einkaufsliste`)
- Automatisch aus allen geplanten Reihen der Saison, ohne Vorrat. Gruppen: Saatgut · Pflanzgut · Jungpflanzen · Gründüngung · Eigene Einträge.
- Je Eintrag: Abhaken = gekauft (sofort gespeichert), Menge + Einheit, Detail.
- Planänderung aktualisiert die Liste; Haken und eigene Einträge bleiben. Nicht mehr benötigte Posten: Chip „nicht mehr im Plan“ + „Entfernen“.
- **Eigenen Eintrag hinzufügen:** Was, Menge, Einheit.
- Zähler „n von m offen“.

---

## 8. Kalender (`/kalender`) – Wochenansicht
- Kopf: „Kalender · KW n“, Spanne, offene Anzahl; Navigation ‹ · Heute · ›.
- **Filter-Chips** nach Art: Säen · Pflanzen · Pflege · Düngen · Ernte · Nachsorge · Eigene (farbcodiert, an/aus) + „Erledigte zeigen“.
- Raster Mo–So, heutiger Tag markiert. Zeilen gruppiert nach Ort (Fensterbank zuerst). Jede Aufgabe mit Balken über ihre Fälligkeitstage; Pfeil-Anschnitt, wenn sie vor/nach der Woche weiterläuft; erledigte blass.
- **+ Eigene Aufgabe** (§12.5).

---

## 9. Pflanzen (`/pflanzen`, `/pflanzen/[slug]`)
- **Liste:** Kacheln mit Bild (oder Anfangsbuchstabe), Name, lateinischer Name, Nährstoffbedarf.
- **Filter:** Freitextsuche (Name, lateinisch, Familie); Chips für Nährstoffbedarf und Familie (mit Anzahl).
- Rechts bzw. am Handy statt Liste: **Pflanzenkarte**:
  - Foto mit Urheber + Lizenzlink (fehlt es: Platzhalter).
  - Name, lateinisch, Chips: Familie, Lebenszyklus (+ Standjahre), Freiland, Gewächshaus, Gründüngung.
  - Fakten: Höhe, Abstand (Reihe × in Reihe), Nährstoffbedarf, Keimtemperatur, Bezug, Fruchtfolge-Pause.
  - Giftigkeits-Warnung („Vorsicht“ / „Giftig“).
  - **Jahresverlauf** (§12.2) bezogen auf letzten/ersten Frost.
  - **Nachbarn:** ✓ gute / ✕ schlechte, jeweils verlinkt.
  - Pflege, **Lagerung**.
  - **Anbauwege & Termine:** je Weg (Standard offen) Schritte mit Zeitraum, Wiederholung, Ort.
  - Quellen (verlinkt).
- Kein Formular zum Anlegen von Pflanzen (bewusst, siehe decisions).

---

## 10. Tagebuch (`/tagebuch`)
- Filter-Chips: Jahr, Beet (sofort wirksam).
- **Neuer Eintrag:** Art Ernte/Notiz, Datum, Beet (Chips) → Reihe dieses Beets (Chips, optional; ohne Reihe: Kultur per Suchfeld mit Vorschlägen), bei Ernte Menge + Einheit (kg/Stück/Bund), Notiz. Nach Speichern bleiben Art, Datum, Reihe stehen. Direktlink aus Ernte-Aufgaben füllt die Reihe vor.
- **Ernte JJJJ:** Tabelle Kultur · Menge · Anzahl Ernten (je Beet filterbar).
- **Einträge:** Datum, Chip Ernte/Notiz, Kultur, Menge, Beet, Text, „Löschen“.

---

## 11. PWA & Offline
- Installierbar als App „Garten“, Start auf **Gartenmodus**, Vollbild, dunkles Theme, eigene Icons.
- App-Dateien sofort aus dem Cache; Seiten erst aus dem Netz, sonst letzter gespeicherter Stand → Wochenaufgaben bleiben im Garten ohne Netz lesbar.
- Auch die zuerst geladene Seite wird gespeichert.
- Nie gesehene Seite offline → Ersatzseite „Offline … Zum Gartenmodus“.
- Offline: nur lesen (Banner §1.2), Speichern schlägt fehl.
- Login-Seite wird nie gecacht; Abmelden löscht den Cache.
- Voraussetzung: HTTPS oder localhost.

---

## 12. Wiederkehrende Komponenten

### 12.1 SeasonTimeline (Gantt)
- Monatsachse, Linien für **heute** und **Frost-Anker ❄** (letzter/erster Frost).
- Balken-Typen: Vorkultur · im Beet · Ernte · Gründüngung · Gründüngung möglich (Legende).
- **Kompakt** (Übersicht): eine Zeile je Beet mit Status-Punkt, leer = „frei“.
- **Voll** (Saison): Beet-Kopfzeile (verlinkt) + Zeile je Reihe (Art, ×Anzahl Sätze, cm-Lage); Balken klickbar → Reihe (nicht am Handy); nur lesend.

### 12.2 YearStrip
- 12 Monate in Halbmonats-Zellen, Zeilen je Kategorie: Fensterbank · Gewächshaus · Direktsaat · Auspflanzen · Ernte, farbig belegt.

### 12.3 Beet-Formular (BedForm)
Nur zum Bearbeiten (Beete werden auf der Karte gezeichnet). Name · Typ (Chips: Flachbeet / Hochbeet / Gewächshaus / Töpfe-Kübel) · Maße nur als Text („Lage und Größe änderst du auf der Karte“) · Reihenrichtung, Fruchtfolge (Streng / Warnen / Aus), Sonne als Segmented Buttons · Boden · Notizen. Fehler als Liste oben.

### 12.4 Reihen-Formular (PlantingForm)
- Nur zum Bearbeiten, Art fest. Anbauweg als Chips (Termine werden daraus vorgeschlagen).
- Menge: ganze Reihe (mit berechneter Pflanzenzahl) oder Anzahl Pflanzen.
- Lage quer: Position vom Rand, Anzahl Reihen ↔ Breite gesamt (gekoppelt über Reihenabstand), Button „Restliche Breite füllen“, Anzeige „n Reihen à x cm · y cm frei“.
- Lage längs: Start (cm), Länge (leer = bis Beetende), eigener Reihenabstand.
- Zeitraum im Beet (von/bis), Bezug (Chips), Status (Segmented: geplant / wächst / abgeräumt), Notiz (z. B. Sorte).
- **Satzfolge** (für Reihen, die noch zu keiner Satzfolge gehören): Anzahl Sätze (2–12), Abstand (7–60 Tage), Vorschau je Satz mit Lage oder „kein Platz im Beet“.
- Live-Prüfung zu Platz, Fruchtfolge und Nachbarn; bei Konflikt (Überschneidung, strenge Fruchtfolge) ist Speichern gesperrt mit Hinweis „anderen Platz wählen oder auf ‚nur Warnung‘ stellen“.
- Historien-Saison: Fruchtfolge-Sperren werden nur als Warnung gezeigt (Erfassung 2026).
- Speichern-Button: „Reihe speichern“ bzw. „n Sätze anlegen“.

### 12.5 Eigene Aufgabe (ManualTaskForm)
Aufgabe · fällig ab · bis (optional) · Beet (Chips, „keins“) · Notiz.

### 12.6 Aufgaben-Zeile (TaskItem)
- Kreis-Button: erledigt ↔ wieder öffnen (✓ / – für übersprungen).
- Titel mit Farbpunkt der Art, Kategorie (farbig), Fälligkeit, Notiz, „übersprungen“.
- Bei Ernte: Link „Ernte eintragen“ → Tagebuch.
- Button „Überspringen“ für offene Aufgaben.
- Speichert ohne Seitenneuladen.

---

## 13. Fehlerseiten
- **Datenbank nicht erreichbar:** 3-Schritte-Anleitung (Docker starten, `docker compose up -d db`, neu laden).
- **404:** „Seite nicht gefunden“. Sonst „Fehler <Code>“. Jeweils Link „Zur Übersicht“.

---

## 14. Noch nicht umgesetzt (sichtbar als Platzhalter / geplant)
- **Sensoren (P7):** Menüpunkt gesperrt, Beet-Karten „Sensor ab P7“, Saison-Seitenpanel. Geplant: Bodentemperatur/-feuchte je Beet, Freigabe von Direktsaaten.
- **Gartenplan M5:** Live-Hinweise zu Nachbarn/Fruchtfolge beim Ziehen, Entf-Taste zum Löschen, Zoom, Einrasten an Nachbarreihen, Vorschlag für freien Versatz bei kurzen Reihen.

---

## Auswahl-Muster (statt Dropdowns, Stand 12/2026)
Die App nutzt keine `<select>` mehr. Gemeinsame Komponenten:
- **Choice** (`Choice.svelte`): Radio-Gruppe als Segmented Buttons (wenige, exklusive Optionen) oder Chips (Filter, längere Listen; am Handy eine wischbare Zeile). Funktioniert ohne JS, gleiche Feldnamen wie früher.
- **SeasonSwitch**: `‹ Jahr Status ›` in Gartenplan und Saisonplanung.
- **Stepper** `− n +`: Anzahl Reihen in der Saisonplanung.
- **Pflanzen-Palette** im Gartenplan (§6.3); im Tagebuch wird eine Kultur ohne Reihe per Suchfeld mit Vorschlägen gewählt.
