// Lernpfad „Zufall im Rechenblatt“ (Mathematik 10, LehrplanPLUS M10 2) – Quelle im PathFinder-Textformat.
// Die Vorlagen mit 100 Zeilen und die SVG-Bilder werden hier erzeugt; heraus kommt reiner Text für probe.

const rows = (n, first) => Array.from({ length: n }, (_, i) => i === 0 ? `| 1 | ${first} |` : `| ${i + 1} |`).join('\n');

// ---------- Vorlagen ----------
const wuerfel = `Tabelle: Würfelmaschine
| Wurf | Augenzahl | Sechs? |
${rows(100, '6 | ')}
E2: Anteil der Sechsen
Format: E3 pct
Stil: A1:C1 kopf; E2 kopf; E3 ausgabe
Breite: A 50; B 100; C 80; D 30; E 170
Ansichten: tabelle`;

const pasch = `Tabelle: Pasch-Maschine
| Wurf | Würfel 1 | Würfel 2 | Pasch? |
${rows(100, '4 | 4 | ')}
E2: Anteil der Päsche
Format: E3 pct
Stil: A1:D1 kopf; E2 kopf; E3 ausgabe
Breite: A 50; B 80; C 80; D 70; E 150
Ansichten: tabelle`;

const pi = `Tabelle: Pi-Regen
| Punkt | x | y | Treffer |
${rows(100, '0,6 | 0,7 | ')}
E2: Schätzwert für π
E5: Deine Schätzwerte
E11: Mittelwert
Format: B2:C101 d2; E3 d2; E6:E12 d2
Stil: A1:D1 kopf; E2 kopf; E3 ausgabe; E5 kopf; E11 kopf
Breite: A 70; B 70; C 70; D 80; E 170`;

const piDfd = `${pi}
Zelle: D2
Modus: formel
Diagramm: =WENN(B2^2+C2^2<=1;1;0)
Ansichten: tabelle, diagramm`;


// ---------- Musterlösungen (```loesung: eine Zeile je Zelle wie die Prüfung; „(diagramm)“ zeichnet das Diagramm) ----------
// Stand am Ende der Station: Zufallsspalten, ausgefüllte Formeln, Auswertung – für die Lösungsansicht in probe und die Lehrkraft-Fassung.
const col = (c, f, from = 2, to = 101) => Array.from({ length: to - from + 1 }, (_, i) => `${c}${from + i}: ${f.replaceAll('{r}', from + i)}`);
const loesung = lines => '```loesung\n' + lines.join('\n') + '\n```';
const L_WUERFEL = loesung([...col('B', '=ZUFALLSBEREICH(1;6)'), ...col('C', '=WENN(B{r}=6;1;0)'), 'E3: =SUMME(C2:C101)/100']);
const L_PASCH = loesung([...col('B', '=ZUFALLSBEREICH(1;6)'), ...col('C', '=ZUFALLSBEREICH(1;6)'), ...col('D', '=WENN(B{r}=C{r};1;0)'), 'E3: =SUMME(D2:D101)/100']);
const L_PI = loesung([...col('B', '=ZUFALLSZAHL()'), ...col('C', '=ZUFALLSZAHL()'), ...col('D', '=WENN(B{r}^2+C{r}^2<=1;1;0)', 3), 'E3: =4*SUMME(D2:D101)/100', 'D2: =WENN(B2^2+C2^2<=1;1;0) (diagramm)']);

const vorlage = (v, extra) => '```vorlage\n' + v + (extra ? '\n' + extra : '') + '\n```';

// ---------- Bilder (hell und dunkel lesbar: eigene helle Fläche) ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function piSvg() {
  const R = mulberry(20261211), S = 220, X0 = 40, Y0 = 250; let dots = '', inn = 0;
  for (let i = 0; i < 60; i++) {
    const x = R(), y = R(), hit = x * x + y * y <= 1; if (hit) inn++;
    dots += `<circle cx="${(X0 + x * S).toFixed(1)}" cy="${(Y0 - y * S).toFixed(1)}" r="4.2" fill="${hit ? '#1f8a45' : '#ff8f3f'}" stroke="#ffffff" stroke-width="1"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 470 290" font-family="sans-serif">
<rect x="0" y="0" width="470" height="290" rx="14" fill="#ffffff"/>
<rect x="${X0}" y="${Y0 - S}" width="${S}" height="${S}" fill="#ffffff" stroke="#142235" stroke-width="2"/>
<path d="M${X0} ${Y0 - S} A${S} ${S} 0 0 1 ${X0 + S} ${Y0} L${X0} ${Y0} Z" fill="#e7ddff" stroke="#6a3fd1" stroke-width="2.5"/>
${dots}
<text x="${X0 - 14}" y="${Y0 + 18}" font-size="14" fill="#142235">0</text>
<text x="${X0 + S - 4}" y="${Y0 + 20}" font-size="14" fill="#142235">1</text>
<text x="${X0 - 18}" y="${Y0 - S + 5}" font-size="14" fill="#142235">1</text>
<text x="${X0 + S / 2 - 4}" y="${Y0 + 22}" font-size="15" font-style="italic" fill="#142235">x</text>
<text x="${X0 - 26}" y="${Y0 - S / 2 + 4}" font-size="15" font-style="italic" fill="#142235">y</text>
<g font-size="14" fill="#142235">
<circle cx="300" cy="70" r="6" fill="#1f8a45"/><text x="314" y="75">Treffer: im Viertelkreis</text>
<circle cx="300" cy="100" r="6" fill="#ff8f3f"/><text x="314" y="105">daneben</text>
<text x="292" y="150">Quadrat: Fläche 1</text>
<text x="292" y="175">Viertelkreis: Fläche π/4</text>
<text x="292" y="215" font-weight="bold">Anteil der Treffer ≈ π/4</text>
<text x="292" y="240" font-weight="bold" fill="#6a3fd1">π ≈ 4 · Anteil</text>
</g>
</svg>`;
}
function baumSvg() {
  // zweistufiges Baumdiagramm (ausgedünnt): 1. Würfel, darunter für „1“ und „6“ der 2. Würfel
  const top = [70, 130, 190, 250, 310, 370], y1 = 80, y2 = 190;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 240" font-family="sans-serif">
<rect x="0" y="0" width="520" height="240" rx="14" fill="#ffffff"/>
<circle cx="220" cy="22" r="6" fill="#142235"/>`;
  top.forEach((x, i) => { s += `<line x1="220" y1="22" x2="${x}" y2="${y1 - 12}" stroke="#7a8aa3" stroke-width="1.6"/><text x="${x}" y="${y1 + 5}" font-size="16" text-anchor="middle" fill="#142235" font-weight="bold">${i + 1}</text>`; });
  s += `<text x="300" y="40" font-size="13" fill="#6a3fd1">je 1/6</text>`;
  const sub = (px, hi) => { let t = ''; for (let k = 0; k < 6; k++) { const x = px - 50 + k * 20; const on = k + 1 === hi; t += `<line x1="${px}" y1="${y1 + 12}" x2="${x}" y2="${y2 - 14}" stroke="${on ? '#1f8a45' : '#7a8aa3'}" stroke-width="${on ? 3 : 1.4}"/><text x="${x}" y="${y2}" font-size="14" text-anchor="middle" fill="${on ? '#1f8a45' : '#142235'}" font-weight="${on ? 'bold' : 'normal'}">${k + 1}</text>`; } return t; };
  s += sub(top[0], 1) + sub(top[5], 6);
  s += `<text x="220" y="${y2 - 2}" font-size="20" text-anchor="middle" fill="#7a8aa3">…</text>
<text x="260" y="228" font-size="13" text-anchor="middle" fill="#142235">Pasch (grün): Pfad 1 → 1 hat die Wahrscheinlichkeit 1/6 · 1/6 = 1/36</text>
<text x="470" y="${y1 + 5}" font-size="13" text-anchor="middle" fill="#142235">1. Würfel</text>
<text x="470" y="${y2}" font-size="13" text-anchor="middle" fill="#142235">2. Würfel</text>
</svg>`;
  return s;
}

export const TEXT = `# Zufall im Rechenblatt
Untertitel: Simulieren statt rechnen – Würfel, Pasch und π mit FlowPad
Kopfzeile: Mathematik · 10. Klasse
Art: Lernpfad
Farbe: Bonbon
Schrift: Handwriting
Ziele:
- Ich lasse ein Zufallsexperiment im Rechenblatt viele Male ablaufen.
- Ich bestimme relative Häufigkeiten mit Formeln.
- Ich vergleiche Simulation und Pfadregel.
- Ich schätze π mit der Monte-Carlo-Methode.

## Station: Der Computer würfelt | Zufallszahlen · WENN · relative Häufigkeit
Manche Wahrscheinlichkeiten kann man nur schwer ausrechnen. Dann hilft ein Trick: Man lässt das Zufallsexperiment **sehr oft** ablaufen und zählt aus. Die **relative Häufigkeit** ist dann ein Näherungswert für die Wahrscheinlichkeit. Das nennt man **Simulation**.

Von Hand würfelt niemand 100-mal. Das Rechenblatt schon – in Sekunden.

[Begriff: Simulation] Ein Zufallsexperiment wird nachgespielt (z. B. mit Zufallszahlen im Rechenblatt), statt es wirklich auszuführen. Aus vielen Durchgängen gewinnt man einen Näherungswert für eine Wahrscheinlichkeit.

Links siehst du **FlowPad**, ein Rechenblatt. Zelle antippen, oben in die Eingabezeile schreiben, mit ✓ übernehmen. Eine Formel beginnt mit \`=\`. Tippst du beim Schreiben eine Zelle an, kommt ihre Adresse in die Formel.

### App-Aufgabe: Ist es eine Sechs?
Öffne die Würfelmaschine. In **B2** steht schon ein Wurf: eine 6.
Schreibe in **C2** eine Formel, die **1** ausgibt, wenn in B2 eine Sechs steht, sonst **0**.
App: flowpad
${vorlage(wuerfel, 'Zelle: C2\nModus: formel')}
Prüfung: C2: =WENN(B2=6;1;0) (formel)
Tipp: Die Funktion WENN hat drei Teile: Bedingung; Wert wenn ja; Wert wenn nein.
Tipp: \`=WENN(B2=6;1;0)\`
XP: 20

### App-Aufgabe: Wie oft kam die Sechs?
Wähle **C2** und tippe auf **Nach unten ausfüllen** (Pfeil nach unten). Jetzt prüft jede Zeile ihren Wurf.
Schreibe dann in **E3** den **Anteil der Sechsen** an allen 100 Würfen.
Noch steht nur ein Wurf da – es kommt also 1 % heraus. Die Formel stimmt trotzdem schon.
App: flowpad
${vorlage(wuerfel, 'Zelle: E3\nModus: formel')}
Prüfung: E3: =ZÄHLENWENN(B2:B101;6)/100 (formel)
${L_WUERFEL}
Tipp: Fülle zuerst C2 bis C101 aus. Dann zählt \`SUMME(C2:C101)\` alle Sechsen.
Tipp: \`=SUMME(C2:C101)/100\`
XP: 20

[Überschrift 2] Jetzt würfelt der Zufall
Ersetze die 6 in **B2** durch die Formel \`=ZUFALLSBEREICH(1;6)\`. Sie liefert eine ganze Zufallszahl von 1 bis 6. Fülle B2 dann nach unten aus.

[Tipp] Sobald eine Zufallsformel in der Tabelle steht, erscheint über der Tabelle der **Würfel** 🎲. Ein Tipp darauf – schon liegen 100 neue Würfe auf dem Tisch. (Auch jede Änderung in der Tabelle würfelt neu.)

### Quiz
Würfle mehrmals neu und beobachte **E3**.
? Um welchen Wert schwankt der Anteil der Sechsen?
[ ] um 6 %
[x] um 17 % – also etwa 1/6
[ ] um 50 %
[ ] Er bleibt immer gleich.
? Der Anteil ist mal 11 %, mal 23 %. Was hilft, damit er weniger schwankt?
[x] mehr Würfe simulieren
[ ] öfter neu würfeln und den größten Wert nehmen
[ ] nur die erste Zeile auswerten
XP: 20

[Merke] Je öfter ein Zufallsexperiment durchgeführt wird, desto weniger schwankt die relative Häufigkeit. Sie stabilisiert sich bei der Wahrscheinlichkeit (Gesetz der großen Zahlen).

## Station: Pasch! | Pfadregel und Simulation im Vergleich
Du wirfst **zwei** Würfel. Zeigen beide dieselbe Augenzahl, ist es ein **Pasch**. Wie wahrscheinlich ist das?

![Zweistufiges Baumdiagramm (ausgedünnt)](anhang:baum)

Beim zweistufigen Zufallsexperiment hilft das Baumdiagramm: Jeder Pfad hat die Wahrscheinlichkeit 1/6 · 1/6 = 1/36 (**Produktregel**). Für ein Ereignis addiert man die Wahrscheinlichkeiten seiner Pfade (**Summenregel**).

### Aufgabe: Pasch mit der Pfadregel
Wie viele Pfade gehören zum Ereignis „Pasch“? Berechne damit die Wahrscheinlichkeit für einen Pasch. Gib sie als gekürzten Bruch an.
Antwort: 1/6
Eingabe: Bruch
Tipp: Pasch heißt: 1-1, 2-2, 3-3, 4-4, 5-5 oder 6-6.
Tipp: 6 Pfade mit je 1/36.
Lösung: 6 · 1/36 = 6/36 = 1/6
XP: 20

Jetzt prüfst du dein Ergebnis mit einer Simulation auf **Plausibilität**.

### App-Aufgabe: Pasch erkennen
Öffne die Pasch-Maschine. In Zeile 2 steht ein Probewurf: 4 und 4.
Schreibe in **D2** eine Formel, die bei einem Pasch **1** ausgibt, sonst **0**.
App: flowpad
${vorlage(pasch, 'Zelle: D2\nModus: formel')}
Prüfung: D2: =WENN(B2=C2;1;0) (formel)
Tipp: Ein Pasch heißt: Würfel 1 und Würfel 2 sind gleich.
Tipp: \`=WENN(B2=C2;1;0)\`
XP: 20

### App-Aufgabe: Anteil der Päsche
Fülle **D2** nach unten aus. Schreibe dann in **E3** den Anteil der Päsche an allen 100 Würfen.
Gerade kommen 100 % heraus: In den leeren Zeilen sind beide Würfel „leer“ – also gleich. Die Formel stimmt trotzdem.
App: flowpad
${vorlage(pasch, 'Zelle: E3\nModus: formel')}
Prüfung: E3: =SUMME(D2:D101)/100 (formel)
${L_PASCH}
Tipp: Erst D2 bis D101 ausfüllen, dann \`=SUMME(D2:D101)/100\`.
XP: 20

[Überschrift 2] Würfeln lassen
Ersetze **B2** und **C2** durch \`=ZUFALLSBEREICH(1;6)\` und fülle beide Spalten nach unten aus. Würfle ein paar Mal neu.

### Quiz
? Passt die Simulation zur Pfadregel?
[x] Ja: Der Anteil schwankt um 17 %, also um 1/6.
[ ] Nein: Der Anteil müsste immer genau 1/6 sein.
[ ] Nein: Bei zwei Würfeln müsste er bei 1/36 liegen.
XP: 10

## Station: π aus dem Zufall | Die Monte-Carlo-Methode
Lass es auf ein Quadrat mit der Seitenlänge 1 regnen: Jeder Tropfen landet an einem zufälligen Punkt (x | y). Ein Viertelkreis mit dem Radius 1 nimmt die Fläche π/4 ein. Also landet etwa der Anteil π/4 aller Tropfen im Viertelkreis.

![Zufallspunkte im Einheitsquadrat](anhang:pi)

Ein Punkt liegt im Viertelkreis, wenn sein Abstand zum Ursprung höchstens 1 ist – also wenn **x² + y² ≤ 1** gilt (Satz des Pythagoras).

### App-Aufgabe: Ein Punkt im Test
Öffne den Pi-Regen. In Zeile 2 steht der Testpunkt (0,6 | 0,7).
Unter der Tabelle siehst du, wie FlowPad entscheidet, ob er ein Treffer ist: In den Kästen stehen Zellen, in den Ovalen wird gerechnet.
Tippe dort auf **▶ (Ablauf)** und schau zu, wie die Werte von oben nach unten fließen.
App: flowpad
${vorlage(piDfd)}
Ereignis: ablauf
XP: 10

### App-Aufgabe: Vom Bild zur Formel
Schreibe die Rechnung aus dem Bild als Formel in **D2**. Hoch 2 schreibst du mit \`^2\`, „kleiner oder gleich“ mit \`<=\`.
App: flowpad
${vorlage(piDfd)}
Prüfung: D2: =WENN(B2^2+C2^2<=1;1;0) (formel)
Tipp: Ganz unten, direkt vor der Ausgabe, steht WENN – das ist die äußerste Funktion.
Tipp: \`=WENN(B2^2+C2^2<=1;1;0)\`
XP: 30

### App-Aufgabe: π schätzen
Fülle **D2** nach unten aus. Schreibe dann in **E3** den Schätzwert für π: 4 mal Anteil der Treffer.
Gerade kommt 4 heraus – alle leeren Zeilen zählen als Punkt (0 | 0), und der liegt im Viertelkreis.
App: flowpad
${vorlage(pi, 'Zelle: E3\nModus: formel')}
Prüfung: E3: =4*SUMME(D2:D101)/100 (formel)
${L_PI}
Tipp: Anteil der Treffer: \`SUMME(D2:D101)/100\`
Tipp: \`=4*SUMME(D2:D101)/100\`
XP: 20

[Überschrift 2] Es regnet!
Ersetze **B2** und **C2** durch \`=ZUFALLSZAHL()\`. Das ist eine Zufallszahl zwischen 0 und 1. Fülle beide Spalten nach unten aus.
Tippe dann **D2** an und spiele im Bild unten noch einmal **▶** ab: Jetzt fließt ein Zufallspunkt durch die Rechnung.

[Tipp] Notiere fünf Schätzwerte aus E3 untereinander in **E6** bis **E10** – nach jedem Eintrag regnet es neu (oder du tippst auf den Würfel 🎲). In **E12** berechnest du ihren Mittelwert.

### Quiz
? Was beobachtest du bei 100 Punkten?
[x] Die Schätzwerte liegen meist zwischen 2,8 und 3,5.
[ ] Es kommt immer genau 3,14 heraus.
[ ] Die Schätzwerte liegen meist zwischen 0 und 1.
? Warum ist der Mittelwert aus E6 bis E10 meist genauer als ein einzelner Schätzwert?
[x] Er beruht auf 500 statt auf 100 Punkten.
[ ] Weil der Mittelwert immer genau π ist.
[ ] Weil die späteren Punkte besser zielen.
XP: 20

## Station: Rückblick | Simulation oder Rechnung?
Die Monte-Carlo-Methode heißt nach dem Spielcasino von Monte Carlo. Man kann π auch **ohne Zufall** annähern, zum Beispiel mit der **Streifenmethode**: Man zerlegt den Viertelkreis in schmale Rechteckstreifen und addiert ihre Flächen.

### Quiz
? Was unterscheidet die Streifenmethode von der Monte-Carlo-Methode?
[x] Sie liefert bei gleicher Streifenzahl immer denselben Wert – die Monte-Carlo-Methode jedes Mal einen anderen.
[ ] Sie braucht Zufallszahlen, die Monte-Carlo-Methode nicht.
[ ] Sie liefert immer genau π.
? Wann lohnt sich eine Simulation besonders?
[x] wenn sich eine Wahrscheinlichkeit kaum direkt berechnen lässt (z. B. beim Geburtstagsproblem)
[ ] wenn man ein exaktes Ergebnis braucht
[ ] nur bei Würfeln
? Was liefert eine Simulation?
[ ] die exakte Wahrscheinlichkeit
[x] einen Näherungswert für die Wahrscheinlichkeit
[ ] eine absolute Häufigkeit von genau 1/6
XP: 30

[Abschluss] Du kannst jetzt Zufallsexperimente im Rechenblatt simulieren, relative Häufigkeiten mit Formeln auswerten, Simulationen mit der Pfadregel vergleichen und π mit dem Zufall schätzen.

## Anhang
baum: ${baumSvg()}
pi: ${piSvg()}
`;
