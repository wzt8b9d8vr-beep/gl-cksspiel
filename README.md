# Spielgeld-Casino

Eine Website mit den **50 bekanntesten Glücksspielen**, die man nur mit **fiktivem Spielgeld** spielt. Es gibt keinen echten Einsatz, keine Einzahlung und keine Auszahlung.

## Starten
Kein Build nötig. Öffne einfach `index.html` im Browser oder starte einen lokalen Server:

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

## Bank (Spielgeld)
Über **🏦 Bank** oben rechts (oder per Klick auf den Kontostand) kannst du dir unbegrenzt Spielgeld gutschreiben:
feste Beträge, ein eigener Betrag, Verdoppeln, auf einen Betrag setzen oder alles zurücksetzen. Kontostand und Statistik bleiben im Browser gespeichert (localStorage).

## Spiele
**Party-Modus:** Busfahren (Trinkspiel, ohne Spielgeld) mit Spielerliste und Schluck-Zähler, dazu ein digitales Kartendeck (52/36/32 Karten, optional Joker) für jedes andere Kartenspiel.

Roulette (Europäisch, Amerikanisch, Französisch, Mini), Blackjack, Baccarat, Video Poker (Jacks or Better, Deuces Wild),
Three Card Poker, Caribbean Stud, Casino Hold'em, Ultimate Texas Hold'em, Let It Ride, Teen Patti, Casino War, Dragon Tiger,
Hi-Lo, Red Dog, Andar Bahar, Rot oder Schwarz, 5 Spielautomaten (inkl. progressivem Jackpot), Glücksrad, Keno, Lotto 6 aus 49,
Eurojackpot, Bingo, Rubbellos, Crash, Mines, Plinko, Limbo, Tower, Dice, Münzwurf, Two-Up, Fan Tan, Hütchenspiel,
Craps, Sic Bo, Chuck-a-Luck, Crown & Anchor, Unter/Über 7, Würfelpoker, Pferderennen, Hunderennen und Sportwetten (Fußball).

## Aufbau
- `index.html`: Seite, Kopfzeile, Bank-Menü
- `css/style.css`: Design
- `js/core.js`: Wallet, Bank, Einsatz-Bausteine, Karten, Würfel, Rad
- `js/app.js`: Startseite und Navigation
- `js/games/*.js`: die Spiele, nach Kategorien

> Echtes Glücksspiel kann süchtig machen. Hilfe: BZgA 0800 1 37 27 00 (kostenlos und anonym).
