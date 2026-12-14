# Nexora RP Website

## Enthalten
- Startseite im animierten Schwarz-/Lila-/Neon-Design
- Regelwerke: Discord-Regelwerk und Ingame-Regelwerk
- Spiele: Tic Tac Toe, Schere-Stein-Papier, Vier Gewinnt, Snake und eine einfache Schachbrett-Demo
- Discord-Seite mit konfigurierbarem Einladungslink
- Registrierung/Login nur mit Name und Passwort (keine E-Mail, keine sichtbare Benutzer-ID)
- Namensfilter mit Normalisierung häufiger Zahlen-/Sonderzeichen-Varianten
- Serverseitige Passwort-Hashes (bcrypt), Sessions, Rate-Limit und SQLite-Session-Speicher

## Starten (lokal)
1. Node.js 20 oder neuer installieren.
2. Im Projektordner `npm install` ausführen.
3. `.env.example` in `.env` kopieren.
4. In `.env` einen langen, zufälligen `SESSION_SECRET` eintragen (mindestens 32 Zeichen).
5. `npm start` ausführen.
6. Im Browser `http://localhost:3000` öffnen.

## Hosting
Diese Website benötigt einen Node.js-Server. GitHub Pages allein reicht für Login/Registrierung nicht aus.
Auf einem Node-Hosting:
- Startdatei: `server.js`
- Startbefehl: `npm start`
- Node: 20+
- Umgebungsvariable `SESSION_SECRET` setzen
- Für Produktion `NODE_ENV=production` setzen
- Persistentes Dateisystem aktivieren, damit `data/users.json` und `data/sessions.sqlite` erhalten bleiben.

## Vor dem Veröffentlichen anpassen
- `public/config.js`: Dein Discord-Einladungslink ist bereits eingetragen: https://discord.gg/K9as9RujEE.
- `data/blocked-words.txt`: zusätzliche projektbezogene unzulässige Namen zeilenweise ergänzen.
- `SESSION_SECRET`: geheim halten und niemals veröffentlichen.

## Wichtige Hinweise
- Es gibt bewusst keine E-Mail-Adresse und keine sichtbare Benutzer-ID.
- Der eingegebene Name ist der öffentliche Community-Name und muss eindeutig sein.
- Passwörter werden nicht im Klartext gespeichert. Bei Verlust gibt es aktuell keine Passwort-zurücksetzen-Funktion, da keine E-Mail hinterlegt wird.
- Der Namensfilter ist eine technische Grundfilterung und kann nicht jede Schreibweise oder jeden beleidigenden Begriff zuverlässig erkennen. Er sollte gepflegt und moderiert werden.
- Die Schachansicht ist eine einfache Zug-Demo und keine vollständige Schach-Engine.
- Die Spiele sind Minispiele auf der Website und nicht mit einem FiveM-Spielserver verbunden.
- Die Regelwerktexte wurden aus deinen Angaben übernommen. Konkrete Zeiten, Limits oder sonstige fehlende Projektwerte wurden nicht erfunden.


## GitHub Pages + Supabase
Diese Ausgabe nutzt Supabase Auth im Browser. Trage `supabaseUrl` und `supabasePublishableKey` in `public/config.js` ein. Verwende ausschließlich den Publishable Key, niemals den service_role-/Secret-Key. Die Anmeldung benötigt eine E-Mail-Adresse; der Community-Name wird als Metadatum gespeichert. Siehe `SETUP.txt`.
