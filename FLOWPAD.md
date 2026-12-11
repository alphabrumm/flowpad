# FlowPad – Beschreibung für Lehrkräfte und Entwickler

## Oberfläche

| Bereich | Inhalt |
|---|---|
| oben links | Tabelle: Zelle antippen, in der Eingabezeile schreiben, ✓. Der gelbe Knopf **fx** öffnet das Handbuch aller Funktionen (kleines Beispiel in der Liste, angetippt ein größeres mit Tabelle; Ergebnisse rechnet FlowPad live aus, „einfügen“ schreibt den Funktionsnamen in die Formel). Beim Schreiben einer Formel fügt das Antippen einer Zelle ihre Adresse ein. Tasten `= $ ; : ( ) + - * / " < >`, Kopieren/Einfügen (Bezüge verschieben sich), ↓/→ Ausfüllen, Formeln zeigen. **Autovervollständigung:** Ab zwei Buchstaben einer Funktion (z. B. `=we`) erscheinen unter der Tastenleiste passende Funktionen (antippen, Tab oder Enter übernimmt den ersten Vorschlag, z. B. `WENN(`; `zae` findet ZÄHLENWENN); innerhalb der Klammern steht die Parameterzeile, der aktuelle Parameter ist hervorgehoben. **Enter in einer Funktion** springt zum nächsten Parameter (setzt bzw. überspringt `;`); nach dem letzten Pflicht-Parameter schließt Enter die Klammer – in verschachtelten Funktionen geht es außen weiter, ist keine Funktion mehr offen, übernimmt Enter die Formel wie gewohnt (optionale und weitere Parameter bei SUMME & Co. mit `;` selbst tippen). Die Liste kommt aus dem Funktionskatalog `DFD.F`. Steht irgendwo eine Zufallsformel (ZUFALLSZAHL, ZUFALLSBEREICH), erscheint vorne in der Werkzeugleiste der **Würfel** 🎲: Er würfelt alle Zufallszahlen neu, ohne die Tabelle zu ändern (kein Speichern, kein Rückgängig). |
| unten links | Datenflussdiagramm **der gewählten Zelle**. Jede Zelle hat ihr eigenes Diagramm (kleines Dreieck in der Zelle). |
| links bzw. rechts | Lernpfad (nur, wenn das Projekt einen hat). Standard (Rechtshänder): Lernpfad **links**, Tabelle und Diagramm rechts. **Lefty** (Menü → Darstellung, Schalter „Gespiegelt für Bedienung mit links“, gemerkt in `flowpad.lefty`): Lernpfad rechts wie früher. Die Breite des Lernpfads stellt der **Griff** in der Lücke ein (wie Split View, vgl. JPad; gemerkt als Anteil in `flowpad.lpW`, mind. 300 px, Tabelle mind. 380 px, Doppeltippen = Standardbreite 38 %). |
| unten (iPad hochkant, Handy) | Umschalten zwischen Lernpfad, Tabelle und Diagramm. |

Trennlinie zwischen Tabelle und Diagramm lässt sich ziehen (wird gemerkt). **Ansichten-Schalter** (oben links neben ↶): Tabelle, Diagramm und Lernpfad lassen sich einzeln ein- und ausblenden (gefüllt = sichtbar, eine Ansicht bleibt immer). Hochkant am iPad gibt es die Schalter für Tabelle und Diagramm; den Lernpfad erreicht man dort über die Leiste unten. Ist der Lernpfad ausgeblendet, steht das Diagramm rechts neben der Tabelle; die senkrechte Trennlinie wird ebenfalls gemerkt.

**Reiter:** Ein Projekt kann mehrere Tabellen haben – jede mit ihren eigenen Diagrammen. Die Reiter stehen oben in der Menüleiste;
„+“ legt eine neue Tabelle an, Antippen des aktiven Reiters öffnet Umbenennen, Löschen und (bei Tabellen aus dem Lernpfad) „Neu aus dem Lernpfad laden“.
Lädt der Lernpfad eine Tabelle, bekommt sie einen eigenen Reiter; ein zweites Laden wechselt nur dorthin, der Stand bleibt erhalten.

**Zelle leeren:** ✕ links neben ✓. **Doppeltippen** oder **erneutes Antippen** der gewählten (pulsierenden) Zelle öffnet die Eingabe mit Schreibmarke (Bildschirmtastatur).

**Tastatur wie in Desktop-Tabellen** (Hardware-Tastatur): Zelle gewählt → einfach lostippen (ersetzt den Inhalt), Enter oder F2 bearbeitet den vorhandenen Inhalt, Entf/Rücktaste leert die Zelle, Pfeiltasten und Tab/Umschalt+Tab wandern von Zelle zu Zelle, Enter übernimmt und geht nach unten, Tab nach rechts, Esc verwirft. Nach Enter, Tab oder einem Zellwechsel ersetzt das nächste Zeichen den Inhalt; Pfeiltasten wandern, bis man tippt. Nicht, solange Menü, Dialog, Handbuch oder ein Eingabefeld (auch im Lernpfad) den Fokus hat, und nicht in „nur ansehen“.

### Schulnotation im Diagramm
Eingaben und Ausgabe in Rechtecken, Funktionen **und Rechenzeichen** in Ellipsen, Konstanten als reine Zahl,
Verteiler als gefüllter Punkt. Aus jedem Baustein geht nur ein Pfeil; mehrfach gebrauchte Daten gehen über einen Verteiler.
Eingaben heißen „Name (Zelle)“, z. B. **Preis (B2)**: Der Name kommt aus dem Spaltenkopf (lückenlos darüber) oder,
wenn es keinen gibt, aus der Beschriftung links in derselben Zeile. `$`-Bezüge bleiben erhalten (`Satz ($B$6)`).

### Knöpfe im Diagramm
* **fx → DFD** – zeichnet das Diagramm zur Formel der Zelle (gleiche Teilausdrücke werden nur einmal berechnet und verteilt).
* **DFD → Zelle** – schreibt die Formel des Diagramms in die Ausgabezelle und rechnet. Die Ausgabezelle lässt sich am Ausgabe-Baustein ändern („Ausgabe in“: Zelle eintippen oder ▦ und antippen) – das Diagramm zieht dann in diese Zelle um. Stand vorher eine andere Formel in der Zelle,
  vergleicht FlowPad beide und meldet, ob sie gleich rechnen (Rückgängig mit ↶).
* **Ablauf** – die Werte aus der Tabelle fließen Schritt für Schritt durch das Diagramm: Eingaben leuchten mit ihrem Wert auf, Wertschildchen laufen
  die Pfeile entlang, unter jeder Ellipse dreht sich kurz ein Zahnrad, dann kommt das Zwischenergebnis heraus; am Ende pulsiert das Ergebnis an der Ausgabe.
  Langsamer/schneller, „Schritt“ (eine Ebene pro Tipp, gut am Beamer), Stopp. Ein Fehler wie #DIV/0! wird rot, die Ellipse, an der er entsteht, ist markiert.
* **Prüfen** – Regeln der Notation (fehlende Pfeile, Verteiler mit nur einem Ausgang, doppelte Eingaben, doppelt berechnete Funktionen),
  dann Vergleich mit der Aufgabe bzw. mit der Formel in der Zelle.

Verglichen wird mit mehreren Testbelegungen: zuerst die Werte der Tabelle, dann andere Zahlen in den Eingabezellen und die Konstanten
der Formeln selbst (Grenzfälle wie `>=100` gegen `>100`). Bei vertauschten Eingängen gibt es einen Tipp.

Bausteine: Eingabe (danach Zelle oben antippen; für einen Bereich kurz halten und ziehen), Konstante, Funktion (Auswahl im selben Handbuch wie bei fx, Rubriken zugeklappt, mit Beispielen; Katalog mit allen Funktionen der
DFD-Werkstatt und Rechenzeichen), Verteiler, Ausgabe. Verbinden: Baustein antippen, am orangen Pfeil zum Ziel ziehen oder den Pfeil
antippen und dann das Ziel. Ausgewählte Bausteine und Pfeile werden in der gelben Leiste bearbeitet und gelöscht.

## Hilfe per langem Drücken

Finger etwa eine Sekunde auf einen Knopf legen: Statt ihn auszulösen, erscheint eine Erklärung (bei den Rechenzeichen über der Tabelle mit Beispiel). Die Glühbirne oben links neben „Sichern“ weist darauf hin. Texte in `js/tips.js`.

### Aufgaben aus dem Lernpfad
Bei Formel-Aufgaben (`mode: "formel"`) ist die Zeile „Formel des Diagramms“ unter dem Diagramm ausgeblendet, bis die Aufgabe gelöst ist – sonst stünde bei „Diagramm gegeben, Formel gesucht“ die Lösung schon da.
Hat die gewählte Zelle eine Aufgabe aus dem Lernpfad, erscheint der Arbeitsauftrag auf einer schwebenden goldenen Karte (schmal, hochkant) rechts oben in der passenden Ansicht – bei Formel-Aufgaben in der Tabelle, sonst im Diagramm. Am Griff oben (oder am Titel) lässt sie sich frei im Fenster verschieben, ▴ klappt sie auf den Titel zusammen. Nach dem Lösen wird sie grün mit „✓ geschafft“ und bekommt ein ✕ zum Schließen (gelbe, ungelöste Karten lassen sich nicht schließen). Schickt der Lernpfad die Aufgabe erneut, erscheint die Karte wieder. Die Meldezeile unter dem Diagramm zeigt nur Rückmeldungen.

## Projekte und Dateien

* Projekte liegen in der IndexedDB dieses Browsers (automatisch gespeichert). **Sichern** lädt `Name.flowpad.json` herunter.
* Menü → Tabelle: **Als Excel-Datei (.xlsx) sichern** (Formeln werden ins englische Excel-Format übersetzt, Excel/Numbers rechnen neu)
  und **Excel-Datei übernehmen** (erstes Tabellenblatt, Formeln werden zurück übersetzt).
* Auf dem Home-Bildschirm installiert läuft FlowPad offline (Service Worker) und Safari löscht die Projekte nicht.

### Projektdatei (`.flowpad.json`)
```json
{
  "format": "flowpad", "version": 1, "name": "Pausenverkauf",
  "sheet": { "rows": 20, "cols": 8, "cells": { "A1": "Preis", "B2": "0,9", "D2": "=B2*C2" },
             "widths": { "A": 110 }, "fmt": { "B2:B4": "eur" }, "styles": { "A1:E1": "head" }, "edit": ["B2:D9"] },
  "dfds": { "D2": { "nodes": [], "edges": [] } },
  "tasks": { "E2": { "target": "=D2-D2*$B$6", "title": "Endpreis", "prompt": "…", "mode": "diagramm" } },
  "lernpfadHtml": "<!doctype html>…", "lernpfadState": "{}"
}
```
`fmt`: `eur`, `pct`, `d1`, `d2`, `int`. `styles`: `head`, `inp`, `out`. `edit` (optional): nur diese Bereiche sind beschreibbar.
Eine Projektdatei kann also auch Aufgaben und einen Lernpfad mitbringen.

## Lernpfade

Menü → **Lernpfad einbetten** (HTML-Seite oder ZIP mit `index.html` und Bildern; Bilder werden eingebettet) oder per Link:

* `…/?lernpfad=learn/9/Datei.html` (HTML, ZIP oder Projektdatei), `…/?projekt=learn/9/Datei.flowpad.json`, `…/?code=H7K2Q`
* Beim ersten Aufruf entsteht ein neues Projekt, derselbe Link öffnet später das eigene Projekt mit Stand.

Der Lernpfad läuft abgeschottet (kein Zugriff auf FlowPad). Sein `localStorage` (z. B. abgehakte Stationen) wird im Projekt gespeichert.

### Lernpfad-Schnittstelle
Ohne eigenes Skript: Knöpfe mit `data-flowpad` (JSON).

```html
<button data-flowpad='{"action":"sheet","title":"Pausenverkauf","cells":{"A1":"Preis","B2":"0,9"},"select":"B2"}'>Tabelle laden</button>
<button data-flowpad='{"action":"task","cell":"E2","target":"=D2-D2*$B$6","title":"Endpreis","prompt":"…","mode":"diagramm","dfd":"leer"}'>Aufgabe öffnen</button>
<button data-flowpad='{"action":"dfd","cell":"B8","term":"=RUNDEN(SUMME(E2:E4);1)"}'>Diagramm zeigen</button>
<button data-flowpad='{"action":"select","cell":"D2"}'>Zu D2</button>
<div data-flowpad-cell="E2">… bekommt die Klasse flowpad-ok / flowpad-bad, sobald FlowPad ein Ergebnis meldet …</div>
```

| Aktion | Felder |
|---|---|
| `sheet` | `cells`, optional `rows`, `cols`, `widths`, `fmt`, `styles`, `edit`, `title`, `select`. Ersetzt die Tabelle (fragt nach, wenn schon etwas drinsteht). |
| `task` | `cell`, `target` (Musterformel), `title`, `prompt` (HTML), `mode` (`diagramm`, `formel` oder leer = beides), `dfd: "leer"` (vorhandenes Diagramm entfernen), `tests` (eigene Testbelegungen, z. B. `[{"B2":"Fatima"}]`), optional `cells` usw. wie bei `sheet`. |
| `dfd` | `cell`, `term` – zeigt das Diagramm zu einer Formel (zum Lesen). |
| `select` | `cell` |
| `ansichten` | `tabelle`, `diagramm`, `lernpfad` (true/false) – blendet Ansichten ein/aus, damit sich Schüler auf eine Aufgabe konzentrieren. Auch als Feld `ansichten` bei `task` und `sheet`. „DFD → Zelle“ blendet die Tabelle immer wieder ein. |
| `xlsx` | `name`, `data` (Base64 einer .xlsx) – lädt eine Excel-Vorlage in die Tabelle (bei mehreren Blättern das mit den meisten Zahlen/Formeln). |
| `say` | `text`, `ok` (true/false) – kurze Rückmeldung links in FlowPad. |
| `getSheet` | nur per Skript: `FlowPad.getSheet().then(s => …)` liefert `{ id, cells, rows, cols }`, damit der Lernpfad selbst prüfen kann. |

**Weiter erst nach richtiger Formel:** Elemente mit `data-flowpad-nach="D2"` (auch mehrere Zellen oder eine Aufgaben-id) sind gesperrt und zeigen „🔒 Geht weiter, sobald die Formel in D2 stimmt“, bis FlowPad die Aufgabe als gelöst meldet. Der Stand wird im Projekt gemerkt. Bei falscher Formel steht auf der Auftragskarte ein Tipp, welches Ergebnis herauskommen soll.

Mit Skript: `FlowPad.sheet({...})`, `FlowPad.task({...})`, `FlowPad.select("D2")`, `FlowPad.send(action, {...})` und
`FlowPad.onResult(r => …)`. Ergebnis: `{ type: "flowpad-result", cell, ok, how: "diagramm" | "formel", formula }` –
gemeldet bei **Prüfen**, **DFD → Zelle** und wenn eine Formel direkt in eine Aufgabenzelle geschrieben wird.

## FlowPad als probe-App (probe: Lernpfade, Challenges, Prüfungen)

probe (probe.pandapy.de) bindet FlowPad als **probe-App mit eigener Adresse** ein (Protokoll „probe-app“, PathFinder `docs/PROBE-APPS.md`):
probe öffnet `…/?probeapp=1` links neben einem Lernpfad bzw. bildschirmfüllend in einer Prüfung. Code: `js/probeapp.js`.

- **Steckbrief** `probe-app.json` (Ereignisse, Vorlagen, Prüfungen, Design, **Demo-Lernpfad**). probe lädt ihn von der App (per CORS,
  GitHub Pages erlaubt das); eine Kopie liegt in probe unter `apps/flowpad.json` – nach Änderungen dorthin kopieren.
- **Ohne eigenen Speicher:** keine Projektliste, keine Dateien, keine Lernpfade – probe hält den Stand (Reiter mit Tabellen, Diagrammen, Aufgaben).
- **Ereignisse:** `formel`, `funktion`, `wenn`, `absolut`, `fx-dfd`, `dfd-zelle`, `diagramm-ok`, `ablauf`.
- **Vorlage** (Text): Tabelle ab A1 als Zeilen `| Artikel | Preis |`, einzelne Zellen `B6: 10%`, `Tabelle: Name`, `Format: B2:B4 eur; B6 pct`,
  `Stil: A1:E1 kopf`, `Breite: A 110`, `Bearbeitbar: D2:E4`, für die Aufgabe `Zelle: D2`, `Modus: formel | diagramm`,
  `Diagramm: leer | =Formel`, `Ansichten: tabelle, diagramm` – oder JSON wie die Lernpfad-Aktion `task`. Gleiche Tabelle = gleicher Reiter (Stand bleibt).
- **Prüfung** (mit ` && ` verbunden, Teilpunkte): `D2: =B2*C2` (Formel oder Diagramm rechnet wie die Musterformel, mit Testwerten),
  Zusatz `(formel)` bzw. `(diagramm)` (Diagramm muss die Regeln der Schulnotation einhalten). Im Lernpfad wird daraus die bekannte
  Aufgabenkarte mit Rückmeldung; in Prüfungen (`exam`) gibt es keine Musterformel auf dem Gerät und keine Rückmeldung, bewertet wird
  bei der Lehrkraft mit `check`.

## Lehrkraft-Modus

`…/flowpad/?lehrkraft` zeigt beim Start alle Lernpfade unter `learn/9` … `learn/13` mit FlowCode, kopierbarem Link und „Öffnen“ (frische Kopie).
Gilt für diesen Tab: Im Menü steht dann „Lehrkraft: alle Lernpfade“, und neben dem Projektnamen steht der FlowCode des geöffneten Lernpfads. Schüler sehen davon nichts.
Bei PathFinder-Lernpfaden steht dort zusätzlich **⇩ SCORM** (siehe nächster Abschnitt).

## FlowPad als SCORM-Lernpaket (ByCS-Lernplattform / Moodle)

Jeder PathFinder-Lernpfad unter `learn/` wird beim Bauen zusätzlich als SCORM-1.2-Lernpaket gepackt:
`dist/scorm/<Name>_FlowPad_SCORM.zip` (auf GitHub Pages z. B. `…/flowpad/scorm/C1-2_Challenge_Bezugs-Hacks-PathFinder_FlowPad_SCORM.zip`,
im Lehrkraft-Modus über „⇩ SCORM“). Von Hand: `node tools/scorm-paket.mjs learn/9/<Lernpfad>.html [ziel.zip]`.

- **Inhalt:** die ganze App (index.html, css, js, Schriften, Icons, ca. 1,3 MB) plus der Lernpfad – ohne Lernpfad-Editor,
  andere Lernpfade und Service Worker. Moodle startet `scorm.html`, das öffnet `index.html?scorm&lernpfad=…`.
  FlowPad zeigt dann nur diese Challenge: Menüpunkte für andere Projekte, FlowCodes, Lernpfade und Lehrkraft-Werkzeuge sind ausgeblendet.
- **Ergebnisse:** FlowPad sucht das SCORM-API der Lernplattform (`js/scorm.js`). Der Lernpfad steckt in einem abgeschotteten
  iframe und bekommt einen Stellvertreter (`window.API`), dessen Änderungen FlowPad per postMessage ins echte API schreibt.
  Gemeldet werden Punkte in % (bei Challenges nach XP gewichtet), Status (`passed` ab der Bestehensgrenze des Lernpfads, sonst
  `incomplete`/`failed`), je gelöster Aufgabe eine Interaktion und der Fortschritt (`cmi.suspend_data`, höchstens 4096 Zeichen).
  Dadurch ist der Fortschritt im Lernpfad auch auf einem anderen iPad wieder da; die Tabellen selbst bleiben im Browser des Geräts
  (lassen sich aber jederzeit aus dem Lernpfad neu laden).
- **Datenschutz:** Es gehen keine Daten an andere Server als die Lernplattform selbst.
- **Moodle-Einstellungen:** Aktivität „Lernpaket“, Paketdatei hochladen. *Darstellung → Anzeigen:* „Neues Fenster“, Breite und Höhe
  100 %, Navigation und Inhaltsverzeichnis ausblenden. *Bewertung:* Bewertungsmethode „Höchste Bewertung“, Maximale Bewertung 100,
  Bewertung der Versuche „Höchster Versuch“. *Versuchsverwaltung:* Versuche unbegrenzt, „Neuen Versuch erzwingen“: Nein (sonst
  beginnt jeder Start bei null). Abschluss z. B. „Bewertung erforderlich“ oder Status „bestanden“.
- **Nach Änderungen an FlowPad oder am Lernpfad** muss das Paket neu hochgeladen werden (es enthält eine feste Fassung der App).
- Lernpfade im Originaldesign (umgewandelte HTML-Seiten) melden keine Ergebnisse und werden nicht gepackt.

## Cheat Sheet Tabellenkalkulation

`hilfe/CheatSheet-Tabellenkalkulation.html` – Spickzettel mit 12 bunten Kacheln (Formeln, Bezüge, $, gemischte Bezüge,
Funktionen, RUNDEN, Datenflussdiagramme, Vergleiche, WENN, verschachteltes WENN, Logische Funktionen NICHT/UND/ODER/XODER),
Lupen-Fenster mit Details, Fehlermeldungen, Tipps und Fachbegriffen. Zu jeder Kachel zwei Musterbeispiele (einfach/schwer)
in `hilfe/beispiele/*.flowpad.json` sowie FlowCode-Links zu den passenden Lernpfaden/Challenges.

- **In FlowPad:** Glühbirne → „» Cheat Sheet «“ oder Menü → „Cheat Sheet Tabellenkalkulation“ (Overlay; in SCORM-Paketen
  und Prüfungen ausgeblendet). Musterbeispiele/Lernpfade öffnen sich direkt im laufenden FlowPad (postMessage `flowpad-cheat`).
- **Eigenständig** (Link auf der Lernplattform): `https://flowpad.pandapy.de/hilfe/CheatSheet-Tabellenkalkulation.html` –
  Beispiele öffnen sich in einem neuen Tab über `?projekt=…`, Lernpfade über `?code=…`.
- **Ändern:** Inhalte in `tools/cheatsheet.mjs`, Layout in `tools/cheatsheet-vorlage.html`, dann `node tools/cheatsheet.mjs`.
  Der Generator rechnet alle Formeln mit der FlowPad-Engine nach (bricht bei Fehlern/falschen Erwartungswerten ab) und
  zeichnet die Diagramme aus `DFD.fromTerm`.

## FlowCodes

Wie JCodes: 5 Zeichen aus `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`, berechnet aus dem Pfad unter `learn/`
(z. B. `9/FlowPad-Willkommen.html` → `B3JKZ`; FNV-1a 32 Bit, untere 25 Bit). Dateien in `learn/9` … `learn/13`
bekommen ihren Code automatisch. Aufgelöst wird über `learn/flowcode.php` (Webspace mit PHP; ohne Parameter zeigt sie der
Lehrkraft alle Codes mit Links, doppelte rot) oder die beim Bauen erzeugte `learn/flowcodes.json` (GitHub Pages).
`tools/build.mjs` listet die Codes beim Bauen auf.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `index.html`, `css/style.css` | Oberfläche, Themes (Werkstatt mit Gold, Standard, Hacker; hell/dunkel) |
| `js/engine.js` | MiniCalc: Tabellenkalkulation mit deutschen Funktionen (aus der DFD-Werkstatt) |
| `js/dfd.js` | DFD: Katalog, Formel ↔ Diagramm, Layout, Regeln, Vergleich, Zeichenfläche |
| `js/handbuch.js` | Handbuch der Funktionen (fx-Knopf) mit Beispielen |
| `js/grid.js` | Tabellenblatt (Touch, Zeigen, Ausfüllen, Zellen für das Diagramm wählen) |
| `js/main.js` | App: Projekte, Rückgängig, Aufgaben, Lernpfad-Schnittstelle, Menü, Layout |
| `js/store.js` | Projekte in IndexedDB, Projektdatei |
| `js/lernpfad.js` | Lernpfade einlesen (HTML/ZIP/Link), Brücke ins abgeschottete iframe |
| `js/flowcode.js`, `learn/flowcode.php` | FlowCodes |
| `js/zip.js` | ZIP lesen/schreiben, xlsx sichern und öffnen |
| `tools/build.mjs`, `tools/test.mjs` | Bauen, Selbsttests |

## Informatik-9-Lernpfade in FlowPad

`learn/9/LP1-1_Zellen_und_Formeln.html` (FlowCode **4VBM7**), `LP1-3_Funktionen_und_Datenfluesse.html` (**F2K55**) und
`LP1-4_Die_WENN-Funktion.html` (**D5BBB**) sind die Lernpfade aus dem Moodle-Kurs mit eingesetztem FlowPad-Adapter:

* In FlowPad werden die eingebauten Mini-Tabellen zu Karten mit **Tabelle links in FlowPad laden** und **Prüfen**
  (geprüft wird mit den Regeln des Lernpfads), die DFD-Baukästen zu **Diagramm links in FlowPad bauen**
  (FlowPad legt dazu eine kleine Tabelle mit Beispielwerten an; nach zwei Fehlversuchen gibt es **Lösung zeigen**).
  Excel-Vorlagen haben zusätzlich **In FlowPad öffnen**. Gelöste Aufgaben merkt sich der Lernpfad.
* Außerhalb von FlowPad (als Datei in Moodle) verhalten sich die Seiten wie bisher. Nur die Schriften kommen in diesen Kopien
  aus `fonts/` statt von Google Fonts, damit FlowPad keine fremden Server anfragt.
* Neue oder geänderte Lernpfade: `node tools/adapt-lernpfad.mjs Lernpfad.html learn/9/Lernpfad.html` (der Adapter steht in
  `tools/lernpfad-adapter.js`; mehrfaches Ausführen ersetzt ihn).

### Hacker-Challenges (Übungen ohne Hilfen)

Zu jedem Level gibt es einen kniffeligen Übungs-Lernpfad: `C1-1_Challenge_Formel-Hacks.html` (**3TSRD**),
`C1-2_Challenge_Bezugs-Hacks.html` (**DZB5R**), `C1-3_Challenge_Funktions-Hacks.html` (**PXJTT**), `C1-4_Challenge_WENN-Hacks.html` (**5J6P9**).
Aufgabentypen: Formel in eine Zelle schreiben, Diagramm bauen (nur im Diagramm lösbar), Diagramm lesen (Bild im Lernpfad → Formel),
Ausfüllen (eine Formel, ausgefüllt; der Lernpfad holt sich die Tabelle mit `getSheet`, prüft, dass alle Zellen aus derselben Formel stammen,
und rechnet mit MiniCalc und acht anderen Testbelegungen nach) und Kopf-Hacks ohne FlowPad. Fortschritt und XP merkt sich der Lernpfad.
Alle vier gibt es zusätzlich im Stil „Hack the Grid“ als PathFinder-Lernpfad mit SCORM-Paket (Punkte an Moodle):
`C1-1_…-PathFinder.html` (**KPJ6Y**), `C1-2_…` (**V7QVL**), `C1-3_…` (**FVY6W**), `C1-4_…` (**5TAG7**); Quelle `editor/beispiele/c1-*.json`,
exportiert mit „für FlowPad“ (`api.buildForApp()`), SCORM-Pakete entstehen beim Bauen unter `dist/scorm/`.
Die Seiten werden aus einer Aufgabenliste erzeugt; dabei werden alle Musterlösungen und typische falsche Lösungen mit FlowPads Engine gegengeprüft.

**Endgegner: Tabellenkalkulation** (`C1-5_Endgegner_Tabellenkalkulation.html`, **BX3X8**): Abschluss-Challenge zu Abschnitt 1, fünf Phasen
gegen TABULOX (Grundlagen, Formeln und Datenflüsse, Bezüge, Funktionen, WENN). Von der Lehrkraft in PathFinder gebaut (Quelle
`editor/beispiele/c1-5.json`, Export „für FlowPad“ unverändert übernommen); SCORM-Paket `scorm/C1-5_Endgegner_Tabellenkalkulation_FlowPad_SCORM.zip`.

## Mathematik 10: Zufall im Rechenblatt (M10 2)

`learn/10/M10-2_Zufall_im_Rechenblatt.html` (FlowCode **8AP8L**) – Lernpfad zu stochastischen Simulationen und zur
Monte-Carlo-Methode (LehrplanPLUS M10 2): Würfelmaschine (WENN, Anteil der Sechsen, ZUFALLSBEREICH), Pasch mit Pfadregel und
Simulation, π aus Zufallspunkten mit einem gegebenen Datenflussdiagramm zum Lesen und Abspielen (▶ Ablauf), Rückblick.
Würfel und Pasch blenden das Diagramm aus (`Ansichten: tabelle`) – gedacht auch für Lehrkräfte ohne Informatik.

- **Eine Quelle, zwei Fassungen:** `tools/lernpfade/m10-zufall/text.mjs` (PathFinder-Textformat mit `### App-Aufgabe`, `App: flowpad`)
  ergibt mit `node tools/lernpfade/m10-zufall/gen-html.mjs` den Text für probe (`M10-2_Zufall_im_Rechenblatt_probe.txt`, in probe über
  „Fertigen Lernpfad laden“) und die eigenständige Seite unter `learn/10/` (spricht FlowPad über `window.FlowPad` an, Vorlagen
  werden mit `parseVorlage` aus `js/probeapp.js` übersetzt). Braucht einen aktuellen PathFinder-Stand (`PATHFINDER`, Standard `../pathfinder`).
- **Lehrkraft-Fassung:** `learn/lehrkraft/M10-2_Zufall_im_Rechenblatt_Lehrkraft.html` (bewusst ohne FlowCode, nicht in der Lernpfad-Liste;
  öffnen mit `?lernpfad=learn/lehrkraft/M10-2_Zufall_im_Rechenblatt_Lehrkraft.html`) – alles ausgefüllt: Antworten, Quiz, alle Tipps,
  Musterformeln; „▶ Lösung in FlowPad zeigen“ legt je App-Aufgabe einen Reiter „✓ …“ mit der fertigen Tabelle an. Quelle sind die
  ```` ```loesung ````-Blöcke im Text (Stand am Ende jeder Station) – dieselben zeigt probe in der Lösungsansicht („✓ Lösung“).
- **Zufall und Prüfen:** Formeln, die auf Zufallszellen verweisen, lassen sich nicht prüfen (jede Testbelegung würfelt neu).
  Deshalb steht in Zeile 2 zuerst ein fester Probewurf bzw. Testpunkt; erst nach der richtigen Formel ersetzen die Schüler ihn durch
  Zufallszahlen. Ereignis-Aufgaben (▶ Ablauf) haken die Schüler in der eigenständigen Fassung selbst ab.
- **Ablauf mit Zufall:** Der Ablauf rechnet mit den Zufallszahlen, die gerade in der Tabelle stehen (`cellsNow` in `js/main.js`),
  nicht mit neu gewürfelten; Wertschildchen zeigen höchstens 4 Nachkommastellen bzw. das Zahlenformat der Zelle.

## Lernpfad-Editor (PathFinder)

Der Lernpfad-Editor ist jetzt **PathFinder** (eigenes Repo `alphabrumm/pathfinder`), hier als Git-Submodul unter
`vendor/pathfinder` eingebunden (`git submodule update --init`; neuen Stand holen: `git -C vendor/pathfinder pull origin main`
und den Submodul-Stand committen). FlowPad steuert nur seine eigenen Bausteine bei – `editor/flowpad-plugin.js`:
Rechenblatt mit Prüfregeln, Formel-/Diagramm-Aufgabe, Aktionsknopf, DFD-Legende. `editor/entwurf.html` zeigt den Editor
neben einer FlowPad-Attrappe (`editor/mock.js`, rechnet mit der echten Engine); im fertigen Einbau übernimmt FlowPad selbst die Rolle des „host“.

**Einbau in FlowPad:** Menü → „Lernpfad-Editor (PathFinder)“ öffnet `editor/entwurf.html?in=flowpad` im Lernpfad-Bereich
(gleiche Herkunft, kein Sandbox-iframe). Dann ersetzt `createBridgeHost()` die Attrappe und spricht über die bekannte
Nachrichten-Schnittstelle (`sheet`, `task`, `getSheet` – Antwort jetzt mit `name` und `sel` –, `dfd`, `views`, `xlsx`) mit FlowPad.
Zusätzliche Nachrichten: `pf-editor-ready` (FlowPad schickt darauf `pf-open` mit dem PathFinder-Dokument des eingebetteten
Lernpfads), `pf-editor-close`, `flowpad-set-lernpfad` (Export „für FlowPad“ wird Lernpfad des Projekts).

**Export „für FlowPad“:** eine HTML-Datei, die zusätzlich `flowpad-plugin.js` und `js/engine.js` enthält (`#pf-mods`, werden
als Blob-Module geladen) und beide Fassungen des Dokuments (`#pf-doc-app` mit FlowPad-Bausteinen, `#pf-doc` umgewandelt).
In FlowPad (`window.FlowPad.inside`) prüft FlowPad selbst; im normalen Browser läuft die Selbstkontroll-Fassung.

`python3 tools/lp2json.py` wandelt bestehende Lernpfade (FlowPad-Demo, LP1-1, LP1-3, LP1-4, Challenges C1-1 bis C1-4) ins
PathFinder-Format um (`editor/beispiele/`); im Editor über 📂 Öffnen → „Umgewandelte Lernpfade“. Ausfüll-Aufgaben der
Challenges werden zur Prüfregel „ausgefüllt wie Formel“ (`fuell`: jede Zelle des Bereichs rechnet wie die verschobene Formel).
