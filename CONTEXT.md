# Gardenplaner

Planung und Pflege eines Gemüsegartens. Jede Instanz gehört einer Person und hat genau ein Passwort.

## Android-App

**Kopplung**:
Die einmalige Verbindung eines Handys mit einer Instanz, per QR-Code oder durch Anmelden mit dem Passwort.
_Avoid_: Pairing, Registrierung, Geräte-Login

**Einmal-Code**:
Das kurzlebige Geheimnis im QR-Code, mit dem genau ein Handy gekoppelt werden kann.
_Avoid_: PIN, Pairing-Code

**App-Token**:
Der dauerhafte Ausweis eines gekoppelten Geräts gegenüber seiner Instanz. Gilt, bis er widerrufen wird.
_Avoid_: API-Key, Session

**Gekoppeltes Gerät**:
Ein Handy mit gültigem App-Token. Widerrufen, Abmelden in der App oder das Zurücksetzen des Passworts beendet die Kopplung.
_Avoid_: Client, Handy-Abo (das sind die Push-Benachrichtigungen im Browser)

## Aufgaben

**Heute fällig**:
Alles Überfällige und alles, was gerade offen ist. Aufgaben, die erst später beginnen, gehören nicht dazu.
_Avoid_: Tagesaufgaben, Heute-Liste
