# Gardenplaner selbst hosten

Jeder betreibt seine eigene Instanz. Es gibt keinen zentralen Server und keinen Austausch zwischen Instanzen.
Abgefragt werden nur das Wetter (Open-Meteo) für deinen Standort, bei der Einrichtung einmal die Ortssuche und die
Pflanzenbilder: Der Server sucht sie bei Wikipedia und Wikimedia Commons, dein Browser lädt sie direkt von
`wikimedia.org` (Wikimedia sieht dabei deine IP-Adresse).

## Was du brauchst

- einen Rechner, der dauerhaft läuft (Mini-PC, NAS, Raspberry Pi 4/5 mit 64 bit, VPS) mit **Docker** und **Docker Compose**
- etwa 500 MB Speicher

## Installation

```bash
mkdir gardenplaner && cd gardenplaner
curl -fsSLO https://raw.githubusercontent.com/SeronEffect/gardenplaner/main/selbst-hosten/docker-compose.yml
curl -fsSL -o .env https://raw.githubusercontent.com/SeronEffect/gardenplaner/main/selbst-hosten/.env.example
# .env öffnen und POSTGRES_PASSWORD auf ein langes Zufallspasswort setzen (z. B. `openssl rand -hex 24`)
docker compose up -d
```

Dann im Browser `http://<Adresse-des-Rechners>:3000` öffnen. Die **Einrichtung** fragt:

1. **Passwort** (mindestens 10 Zeichen). Es gibt genau ein Passwort pro Instanz.
2. **Standort** (Ort oder Postleitzahl, alternativ Breite/Länge) für Wetter und Frostwarnung.
3. **Kartenpaket**: unsere fertigen Pflanzenkarten installieren oder leer starten und eigene Pflanzen importieren.
   Die Bilder lädt Gardenplaner danach im Hintergrund, das dauert etwa eine Minute. Ohne Internet versucht er es beim
   nächsten Start erneut.

> Wer die Seite zuerst öffnet, legt das Passwort fest. Die Einrichtung deshalb direkt nach dem Start abschließen,
> bevor die Instanz aus dem Internet erreichbar ist.

Wie es danach in der App weitergeht: [Erste-Schritte.md](Erste-Schritte.md).

## Updates

```bash
docker compose pull && docker compose up -d
```

`GARDENPLANER_VERSION` in `.env` legt die Version fest (`latest` oder z. B. `1.0.0`). Bringt ein Update Änderungen
an der Datenbank mit, sichert der Container sie vorher automatisch nach `./backups/vor-update-<Datum>.dump`.
Schlägt die Sicherung fehl, startet das Update nicht. Alte Sicherungen löschst du selbst.

## Sicherung und Wiederherstellung

```bash
# Sicherung
docker compose exec db pg_dump -U garden -d garden -Fc > gardenplaner-$(date +%F).dump
# Wiederherstellen (ersetzt alle Daten!)
docker compose stop app
docker compose exec -T db pg_restore -U garden -d garden --clean --if-exists < gardenplaner-2027-01-01.dump
docker compose start app
```

## Passwort vergessen

```bash
docker compose exec app reset-password
```

Fragt zweimal nach dem neuen Passwort. Alle angemeldeten Geräte werden abgemeldet, Handys mit der Android-App müssen neu
gekoppelt werden ([Android-App.md](Android-App.md)).

## Zugriff von unterwegs und HTTPS

Gardenplaner spricht selbst nur HTTP auf Port 3000. Wie du ihn erreichst, entscheidest du. Zwei Beispiele:

- **Tailscale** (empfohlen, keine offenen Ports): Tailscale auf Server und Handy installieren, dann
  `tailscale serve --bg 3000` auf dem Server. Die App ist unter `https://<rechner>.<tailnet>.ts.net` erreichbar.
- **Eigene Domain mit Reverse Proxy** (z. B. Caddy, nginx, Traefik): Proxy mit HTTPS vor Port 3000 setzen und
  Port 3000 nicht mehr nach außen freigeben. Caddy-Beispiel: `garten.example.de { reverse_proxy localhost:3000 }`.

Die Adresse erkennt Gardenplaner selbst (auch hinter Proxys, die `X-Forwarded-Proto` senden). Nur wenn Anmelden
oder Speichern mit „Cross-site POST form submissions are forbidden“ scheitert, `ORIGIN=https://deine-adresse`
in `.env` setzen und `docker compose up -d` ausführen.

Push-Benachrichtigungen im Browser funktionieren nur über HTTPS (oder `localhost`).

## Eigene Pflanzen

Unter **Pflanzen → Pflanzen importieren** lädst du Pflanzenpakete als JSON hoch. Das Format ist offen
beschrieben: [Pflanzenformat.md](Pflanzenformat.md).

## Lizenz

Code: AGPL-3.0. Kartenpaket: CC BY-NC-SA 4.0 (nicht kommerziell).
