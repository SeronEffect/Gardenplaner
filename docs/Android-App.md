# Android-App

Die App ist eine schlanke Hülle um die Weboberfläche deiner eigenen Instanz (Android 8 oder neuer). Dazu kommen
der Bildschirm zum Verbinden, ein Widget und Benachrichtigungen.

## Verbinden

**Mit QR-Code:** Am Rechner auf der **Übersicht** unten **Android-App koppeln** wählen, die Adresse prüfen und den
QR-Code anzeigen. In der App **QR-Code scannen**. Der Code gilt 10 Minuten und für ein Gerät.

Steht in der Adresse `localhost`, trage stattdessen die Adresse des Rechners im Heimnetz ein, z. B.
`http://192.168.178.20:3000`. Der Port muss im Heimnetz erreichbar sein: `selbst-hosten/docker-compose.yml` macht das
so, die `docker-compose.yml` für die Entwicklung lauscht nur auf dem Rechner selbst.

**Ohne QR-Code:** Adresse in der App eingeben und einmal mit dem Passwort anmelden.

Ohne Verschlüsselung (`http://`) verbindet sich die App nur mit Adressen im Heimnetz oder über Tailscale. Alles andere
braucht `https://`, siehe [Selbst-hosten.md](Selbst-hosten.md#zugriff-von-unterwegs-und-https).

## Gekoppelte Geräte

Dieselbe Seite listet alle gekoppelten Handys. **Widerrufen** sperrt ein Gerät sofort aus, zum Beispiel ein verlorenes.
**Abmelden** in der App beendet die Kopplung ebenfalls. `reset-password` auf dem Server entkoppelt alle Geräte.

## Offline

Seiten, die du schon geöffnet hast, bleiben ohne Verbindung lesbar. Oben steht dann ein Hinweis. Änderungen werden
offline nicht gespeichert.

## Widget „Heute fällig“

Lange auf den Startbildschirm drücken, **Widgets** wählen und **Gardenplaner** suchen. Das Widget zeigt, wie viele
Aufgaben überfällig oder gerade offen sind, die Aufgaben selbst und bei Gefahr eine Frostwarnung. Klein gezogen bleiben
Anzahl und Frostwarnung. Antippen öffnet **Heute**, abhaken kannst du dort.

## Benachrichtigungen

- **Aufgaben des Tages**, ab 7 Uhr: was heute beginnt oder endet
- **Frostwarnung**, ab 17 Uhr: wenn in den nächsten Nächten Frost droht und Empfindliches draußen steht

Jede kommt höchstens einmal am Tag. Einzeln abschalten kannst du sie in den Android-Einstellungen der App unter
**Benachrichtigungen**.

Die App fragt den Server etwa stündlich und merkt sich die nächsten 7 Tage. Deshalb klappt beides auch, wenn der Server
gerade nicht erreichbar ist. Sind die Daten älter als einen Tag, steht „Stand: …“ dabei. Android bestimmt den genauen
Zeitpunkt selbst, eine Meldung kann also später kommen. Bleibt sie ganz aus, hilft es meist, in den
Android-Einstellungen den Akkuverbrauch der App auf **Nicht eingeschränkt** zu stellen.

**Neu koppeln** im Widget heißt: Das Gerät wurde widerrufen oder abgemeldet.

---

## Für Entwickler

```bash
cd android
./gradlew testDebugUnitTest lintDebug assembleDebug     # braucht JDK 21 und das Android-SDK (ANDROID_HOME)
./gradlew connectedDebugAndroidTest                     # Emulator + Server auf Port 3000, siehe Job „Android app“ in ci.yml
```

Jeder Pull Request baut eine Test-APK (Artefakt `gardenplaner-debug-apk`). Sie heißt intern `….debug` und lässt sich
neben der richtigen App installieren. Alle Test-APKs haben denselben öffentlichen Test-Schlüssel
(`android/app/debug.keystore`), eine neuere lässt sich also einfach darüber installieren.

- `src/lib/api-level.ts` und `API_LEVEL` in `Server.kt` zählen die gemeinsame Schnittstelle. Bei Abweichung zeigt die
  App einen Hinweis. Nur `MIN_APP_LEVEL` sperrt zu alte Apps.
- Offline-Lesen: Mit HTTPS antwortet der Service-Worker der Weboberfläche. Über `http://` gibt es in Browsern keinen
  Service-Worker, dort nutzt die App den HTTP-Speicher der WebView. Der Server erlaubt das nur für die App
  (`src/hooks.server.ts`).

- Widget und Benachrichtigungen: `Reminders.kt` holt `GET /api/heute` (`src/lib/server/today.ts`), `Today.kt` rechnet
  daraus den jeweiligen Tag. Der Emulator-Test legt Bilder von Widget und Meldung als Artefakt `android-screenshots` ab.

## Signierschlüssel anlegen (einmalig)

Android nimmt Updates nur an, wenn sie mit demselben Schlüssel signiert sind. **Geht er verloren, muss jeder die App
neu installieren.** Den Schlüssel legt nur der Besitzer des Repos an, auf dem eigenen Rechner.

1. Schlüssel erzeugen. `keytool` gehört zu jedem Java. Ohne Java geht es mit Docker (Linux):

   ```bash
   docker run --rm -it --user "$(id -u):$(id -g)" -v "$PWD:/out" -w /out eclipse-temurin:21 \
     keytool -genkeypair -keystore gardenplaner.jks -alias gardenplaner \
     -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Gardenplaner"
   ```

   Es fragt nach einem Passwort. Nimm ein langes aus dem Passwort-Manager.
2. `gardenplaner.jks` **und** das Passwort im Passwort-Manager speichern.
3. Auf GitHub unter **Settings → Secrets and variables → Actions** zwei Secrets anlegen:
   - `ANDROID_KEYSTORE_BASE64`: Ausgabe von `base64 -w0 gardenplaner.jks`
   - `ANDROID_KEYSTORE_PASSWORD`: das Passwort
4. Die Datei vom Rechner löschen. Sie gehört nie ins Repo (`android/.gitignore` schließt `*.jks` aus).

Ab dann baut jeder Tag `vX.Y.Z` die signierte APK und hängt sie an das GitHub-Release.
