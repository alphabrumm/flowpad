// Cheat Sheet Tabellenkalkulation bauen: hilfe/CheatSheet-Tabellenkalkulation.html + Musterbeispiele hilfe/beispiele/*.flowpad.json
//
// Aufruf: node tools/cheatsheet.mjs        (prüft alle Formeln mit FlowPads Rechen-Engine; bricht bei Fehlern ab)
//
// Das Blatt (wie das Java Cheat Sheet von JPad): bunte Kacheln, die sich auf jeden Bildschirm einpassen; die Lupe öffnet ein
// verschiebbares Fenster mit Merke, Beispielen, typischen Fehlern, zwei Musterbeispielen (einfach / schwer) und Links zu den
// Lernpfaden. In FlowPad (Glühbirne bzw. Menü) öffnet ein Musterbeispiel direkt im selben FlowPad; als eigene Seite (z. B. auf der
// Lernplattform verlinkt) in https://flowpad.pandapy.de in einem neuen Tab. Alle Werte, Ergebnisse und Diagramme in Blatt und
// Beispielen rechnet FlowPads Engine (js/engine.js, js/dfd.js) – sie stimmen also mit FlowPad überein.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import E from '../js/engine.js';
import DFD from '../js/dfd.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'hilfe'), BSP = path.join(OUT, 'beispiele');
const SITE = 'https://flowpad.pandapy.de/';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let errors = 0;
const fail = m => { errors++; console.error('✗ ' + m); };

// ---------------- Formeln einfärben ----------------
const FN = /^[A-ZÄÖÜ][A-ZÄÖÜ0-9.]*$/;
function hlF(f) {
  let out = '', m; const re = /("(?:[^"]|"")*")|(\$?[A-Z]{1,2}\$?\d+(?::\$?[A-Z]{1,2}\$?\d+)?)(?![A-ZÄÖÜa-z(])|([A-ZÄÖÜ][A-ZÄÖÜ0-9.]*)(?=\()|(\d+(?:,\d+)?)|(WAHR|FALSCH)|(<=|>=|<>|[-+*/^&=<>;:()%])|(\s+)|([\s\S])/g;
  while ((m = re.exec(f))) {
    if (m[1]) out += `<span class="st">${esc(m[1])}</span>`;
    else if (m[2]) out += `<span class="rf">${esc(m[2]).replace(/\$/g, '<b class="dl">$</b>')}</span>`;
    else if (m[3]) out += `<span class="fn">${esc(m[3])}</span>`;
    else if (m[4]) out += `<span class="nu">${m[4]}</span>`;
    else if (m[5]) out += `<span class="bo">${m[5]}</span>`;
    else if (m[6]) out += `<span class="op">${esc(m[6])}</span>`;
    else out += esc(m[7] || m[8]);
  }
  return out;
}
const code = f => `<code class="f">${hlF(f)}</code>`;

// ---------------- Tabellen-Beispiele ----------------
// S(Titel, Zeilen ab A1, Optionen) – Zellen wie getippt (Zahlen mit Komma, Formeln mit =)
function S(title, rows, o = {}) {
  const cells = {};
  rows.forEach((row, r) => row.forEach((v, c) => { if (v !== null && v !== undefined && v !== '') cells[E.addr(r, c)] = String(v); }));
  for (const [a, f] of Object.entries(o.fill || {})) {                   // { 'D2:D5': '=B2*C2' } – Formel der ersten Zelle ausfüllen
    const refs = E.rangeCells(a), p0 = E.parseAddr(refs[0]);
    for (const x of refs) { const p = E.parseAddr(x); cells[x] = E.shiftFormula(f, p.r - p0.r, p.c - p0.c); }
  }
  const nr = Math.max(rows.length, ...Object.keys(cells).map(a => E.parseAddr(a).r + 1));
  const nc = Math.max(...rows.map(r => r.length), ...Object.keys(cells).map(a => E.parseAddr(a).c + 1));
  return { title, cells, rows: Math.max(nr + 4, 12), cols: Math.max(nc + 1, 6), used: { r: nr, c: nc }, widths: o.widths || {}, fmt: o.fmt || {}, styles: o.styles || {}, ...o };
}
const sheetOf = s => new E.Sheet(s.rows, s.cols, s.cells);
const fmtOf = (s, a) => { for (const [k, v] of Object.entries(s.fmt || {})) { try { if (k === a || (k.includes(':') && E.rangeCells(k).includes(a))) return v; } catch (e) { } } return undefined; };
const styleOf = (s, a) => { for (const [k, v] of Object.entries(s.styles || {})) { try { if (k === a || (k.includes(':') && E.rangeCells(k).includes(a))) return v; } catch (e) { } } return undefined; };
const show = (s, a) => E.display(sheetOf(s).value(a), fmtOf(s, a));

// Alle Formeln prüfen; erwartete Werte (o.expect) vergleichen
function check(s, where) {
  const sh = sheetOf(s);
  for (const [a, raw] of Object.entries(s.cells)) if (raw.startsWith('=')) {
    const v = sh.value(a);
    if (E.isErr(v)) fail(`${where}: ${a} ${raw} → ${E.display(v)}`);
  }
  for (const [a, want] of Object.entries(s.expect || {})) { const got = show(s, a); if (got !== want) fail(`${where}: ${a} ${s.cells[a]} = ${got}, erwartet ${want}`); }
}

// Mini-Tabelle: Spaltenbuchstaben, Zeilennummern; formulas: Formeln statt Werten zeigen; mark: hervorgehobene Zellen; r/c: Ausschnitt
function tab(s, o = {}) {
  const r0 = o.r0 || 0, c0 = o.c0 || 0, r1 = o.r1 ?? s.used.r - 1, c1 = o.c1 ?? s.used.c - 1, mark = new Set(o.mark || []), F = new Set(o.formulas === true ? Object.keys(s.cells) : o.formulas || []);
  let h = `<table class="tk${o.small ? ' sm' : ''}"><tr><th></th>`;
  for (let c = c0; c <= c1; c++) h += `<th>${E.colName(c)}</th>`;
  h += '</tr>';
  for (let r = r0; r <= r1; r++) {
    h += `<tr><th>${r + 1}</th>`;
    for (let c = c0; c <= c1; c++) {
      const a = E.addr(r, c), raw = s.cells[a], isF = raw && raw.startsWith('='), v = raw === undefined ? '' : show(s, a);
      const num = raw !== undefined && typeof sheetOf(s).value(a) === 'number';
      const cls = [styleOf(s, a) === 'head' ? 'hd' : '', mark.has(a) ? 'mk' : '', num ? 'nm' : '', isF && F.has(a) ? 'fx' : ''].filter(Boolean).join(' ');
      h += `<td${cls ? ` class="${cls}"` : ''}>${isF && F.has(a) ? hlF(raw) : esc(v)}</td>`;
    }
    h += '</tr>';
  }
  return h + '</table>';
}

// ---------------- Datenflussdiagramme (Schulnotation) ----------------
function labelOf(s, ref) {
  const first = String(ref).replace(/\$/g, '').split(':')[0], p = E.parseAddr(first); if (!p) return '';
  const sh = sheetOf(s), isText = a => { const v = sh.value(a); return typeof v === 'string' && v.trim() !== '' && !sh.isFormula(a); };
  const clean = x => String(x).trim().replace(/\s+/g, ' ').slice(0, 24);
  for (let r = p.r - 1; r >= 0; r--) { const a = E.addr(r, p.c); if (sh.get(a) === undefined) break; if (isText(a)) return clean(sh.value(a)); }
  for (let c = p.c - 1; c >= 0; c--) { const a = E.addr(p.r, c); if (isText(a)) return clean(sh.value(a)); }
  return '';
}
const dfdModel = (s, cell) => DFD.fromTerm(s.cells[cell], { labelOf: r => labelOf(s, r), outRef: cell, output: labelOf(s, cell) });
const SYM = {};   // Zeichen in den Ellipsen wie in FlowPad (*, /, -, <= …)
function dfdSvg(s, cell, o = {}) {
  const m = dfdModel(s, cell), tw = t => String(t).length * 7.2 + 18;
  const box = n => n.kind === 'in' || n.kind === 'out' ? { w: Math.max(64, tw(n.label)), h: 32 } : n.kind === 'fn' ? { w: Math.max(52, tw(SYM[n.fn] || n.fn) + 6), h: 36 } : n.kind === 'split' ? { w: 12, h: 12 } : { w: tw(n.label), h: 20 };
  const N = new Map(m.nodes.map(n => [n.id, { ...n, ...box(n) }]));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of N.values()) { x0 = Math.min(x0, n.x - n.w / 2); x1 = Math.max(x1, n.x + n.w / 2); y0 = Math.min(y0, n.y - n.h / 2); y1 = Math.max(y1, n.y + n.h / 2); }
  const pad = 8; let g = '';
  for (const e of m.edges) {
    const a = N.get(e.from), b = N.get(e.to); if (!a || !b) continue;
    const ax = a.x, ay = a.y + a.h / 2, bx = b.x, by = b.y - b.h / 2, len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len;
    const ex = bx - ux * 2, ey = by - uy * 2;
    g += `<line x1="${ax}" y1="${ay}" x2="${ex - ux * 7}" y2="${ey - uy * 7}" class="ed"/><polygon class="ah" points="${ex},${ey} ${ex - ux * 9 - uy * 4.5},${ey - uy * 9 + ux * 4.5} ${ex - ux * 9 + uy * 4.5},${ey - uy * 9 - ux * 4.5}"/>`;
  }
  for (const n of N.values()) {
    if (n.kind === 'in' || n.kind === 'out') g += `<rect class="${n.kind}" x="${n.x - n.w / 2}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}"/><text x="${n.x}" y="${n.y + 4.5}" class="t-${n.kind}">${esc(n.label)}</text>`;
    else if (n.kind === 'fn') g += `<ellipse cx="${n.x}" cy="${n.y}" rx="${n.w / 2}" ry="${n.h / 2}"/><text x="${n.x}" y="${n.y + (String(SYM[n.fn] || n.fn).length === 1 ? 7 : 5)}" class="t-fn${String(SYM[n.fn] || n.fn).length === 1 ? ' big' : ''}">${esc(SYM[n.fn] || n.fn)}</text>`;
    else if (n.kind === 'split') g += `<circle cx="${n.x}" cy="${n.y}" r="6" class="sp"/>`;
    else g += `<text x="${n.x}" y="${n.y + 5}" class="t-k">${esc(n.label)}</text>`;
  }
  const W = x1 - x0 + 2 * pad, H = y1 - y0 + 2 * pad;
  return `<svg class="dfd" viewBox="${x0 - pad} ${y0 - pad} ${W} ${H}" ${o.scale ? ` style="max-width:${Math.round(W * o.scale)}px"` : ''} role="img" aria-label="Datenflussdiagramm zu ${esc(s.cells[cell])}">${g}</svg>`;
}

// ---------------- Musterbeispiele als FlowPad-Projekte ----------------
function project(s, id) {
  const dfds = {}; for (const c of s.dfd || []) dfds[c] = dfdModel(s, c);
  // Erklärung zwei Zeilen unter der Tabelle (Text läuft in die leeren Zellen rechts daneben)
  const lines = []; let cur = '💡';
  for (const w of s.text.split(' ')) { if ((cur + ' ' + w).length > 72) { lines.push(cur); cur = '   ' + w; } else cur += ' ' + w; }
  lines.push(cur);
  const cells = { ...s.cells }, styles = { ...s.styles };
  lines.forEach((l, i) => { const a = E.addr(s.used.r + 1 + i, 0); cells[a] = l; styles[a] = 'note'; });
  const sheet = { rows: Math.max(s.rows, s.used.r + lines.length + 3), cols: s.cols, cells, widths: s.widths, fmt: s.fmt, styles };
  return { format: 'flowpad', version: 1, name: s.title, tabs: [{ name: s.tab || s.title.slice(0, 20), sheet, dfds, tasks: {} }], tab: 0, sheet, dfds, tasks: {}, cheatsheet: id };
}
const W = (o) => o;   // Spaltenbreiten lesbar notieren

// ---------------- Inhalte ----------------
// Jede Kachel: id, Icon, Titel, Farben [Hintergrund, Rand, Schrift], tile (Inhalt der Kachel), pop (Lupen-Fenster),
// ex: { einfach, schwer } (Tabellen-Beispiele mit Erklärung), lp: Lernpfade/Challenges [FlowCode, Titel]
const LP = {
  lp11: ['4VBM7', 'Lernpfad 1.1 · Zellen & Formeln'], lp13: ['F2K55', 'Lernpfad 1.3 · Funktionen & Datenflüsse'], lp14: ['D5BBB', 'Lernpfad 1.4 · Die WENN-Funktion'],
  c11: ['KPJ6Y', 'Challenge · Formel-Hacks'], c12: ['V7QVL', 'Challenge · Bezugs-Hacks'], c13: ['FVY6W', 'Challenge · Funktions-Hacks'], c14: ['5TAG7', 'Challenge · WENN-Hacks'],
  end: ['BX3X8', 'Endgegner · Tabellenkalkulation'],
};

const ex = {};
// 1 Formeln
ex.formeln = {
  einfach: S('Rechenregeln', [['Rechnung', 'Ergebnis'], ['plus', '=12+8'], ['minus', '=20-7'], ['mal', '=6*7'], ['geteilt', '=45/9'], ['hoch', '=2^5'], ['Punkt vor Strich', '=2+3*4'], ['Klammer zuerst', '=(2+3)*4']],
    { widths: W({ A: 170, B: 110 }), styles: { 'A1:B1': 'head' }, expect: { B7: '14', B8: '20' },
      text: 'Sieben Formeln mit Zahlen. Tippe eine Zelle in Spalte B an – oben in der Eingabezeile steht die Formel. Mit dem Auge-Knopf 👁 siehst du alle Formeln auf einmal.' }),
  schwer: S('Rechenregeln-Rätsel', [['Rechnung', 'Ergebnis'], ['Hoch vor Punkt vor Strich', '=3+4*2^2'], ['Klammer um die Summe', '=(3+4)*2^2'], ['doppelte Klammer', '=((3+4)*2)^2'], ['von links nach rechts', '=18/3/3'], ['Klammer im Nenner', '=18/(3/3)'], ['minus, minus', '=10-4-3'], ['minus mit Klammer', '=10-(4-3)']],
    { widths: W({ A: 220, B: 110 }), styles: { 'A1:B1': 'head' }, expect: { B2: '19', B3: '28', B4: '196', B5: '2', B6: '18', B7: '3', B8: '9' },
      text: 'Gleiche Zahlen, andere Klammern – andere Ergebnisse. Überlege erst im Kopf, dann tippe die Zelle an und vergleiche.' }),
};
// 2 Mit Zellen rechnen, ausfüllen
ex.bezug = {
  einfach: S('Einkaufsliste', [['Artikel', 'Preis', 'Anzahl', 'Kosten'], ['USB-Stick', '8,99', 3], ['Energy-Drink', '1,49', 6], ['Kabelbinder', '2,5', 4], ['Maus', '12,9', 1], ['Summe', '', '', '=D2+D3+D4+D5']],
    { fill: { 'D2:D5': '=B2*C2' }, widths: W({ A: 140, B: 90, C: 80, D: 100 }), fmt: { 'B2:B5': 'eur', 'D2:D6': 'eur' }, styles: { 'A1:D1': 'head' }, expect: { D2: '26,97 €', D6: '58,81 €' },
      text: 'In D2 steht =B2*C2. Nach unten ausgefüllt wird daraus =B3*C3, =B4*C4 … Ändere einen Preis – die Kosten rechnen sich neu.' }),
  schwer: S('Klassenfahrt', [['Posten', 'Preis', 'Menge', 'Personen', 'Kosten'], ['Jugendherberge (Nacht)', '32,5', 3, 26], ['Bus (pro Person)', '45', 1, 26], ['Museum (Eintritt)', '6', 1, 26], ['Mittagessen', '7,8', 4, 26], ['Gesamt', '', '', '', '=E2+E3+E4+E5'], ['pro Person', '', '', '', '=E6/D2']],
    { fill: { 'E2:E5': '=B2*C2*D2' }, widths: W({ A: 200, B: 80, C: 70, D: 90, E: 110 }), fmt: { B2: 'eur', 'B2:B5': 'eur', 'E2:E7': 'eur' }, styles: { 'A1:E1': 'head' }, expect: { E2: '2.535,00 €', E7: '179,70 €' },
      text: 'Kosten = Preis · Menge · Personen, einmal geschrieben und ausgefüllt. Unten: Gesamt und Kosten pro Person – alles hängt an den Zellen.' }),
};
// 3 Absolute Bezüge
ex.absolut = {
  einfach: S('Euro in Dollar', [['Kurs (1 € in $)', '1,08'], [], ['Euro', 'Dollar'], [5], [10], [20], [50], [100]],
    { fill: { 'B4:B8': '=A4*$B$1' }, widths: W({ A: 150, B: 100 }), fmt: { 'A4:A8': 'eur', B1: 'd2', 'B4:B8': 'd2' }, styles: { 'A3:B3': 'head', A1: 'head' }, expect: { B4: '5,40', B8: '108,00' },
      text: 'Der Kurs steht nur einmal in B1. In B4 steht =A4*$B$1 – beim Ausfüllen wandert A4 mit, $B$1 bleibt fest. Ändere den Kurs!' }),
  schwer: S('Mehrwertsteuer und Rabatt', [['MwSt.', '0,19'], ['Rabatt', '0,15'], [], ['Artikel', 'Netto', 'Brutto', 'Endpreis'], ['Kopfhörer', 42], ['Tastatur', '25,9'], ['Webcam', 59], ['Mauspad', '8,4']],
    { fill: { 'C5:C8': '=B5*(1+$B$1)', 'D5:D8': '=C5*(1-$B$2)' }, widths: W({ A: 130, B: 90, C: 100, D: 100 }), fmt: { 'B1:B2': 'pct', 'B5:D8': 'eur' }, styles: { 'A4:D4': 'head', 'A1:A2': 'head' }, expect: { C5: '49,98 €', D5: '42,48 €' },
      text: 'Zwei feste Zellen: MwSt. in $B$1 und Rabatt in $B$2. Brutto = Netto · (1 + MwSt.), Endpreis = Brutto · (1 − Rabatt).' }),
};
// 4 Gemischte Bezüge
const eins = [['·', 1, 2, 3, 4, 5, 6, 7, 8, 9]]; for (let i = 1; i <= 9; i++) eins.push([i]);
ex.gemischt = {
  einfach: S('Einmaleins', eins, { fill: { 'B2:J10': '=$A2*B$1' }, widths: Object.fromEntries('ABCDEFGHIJ'.split('').map(c => [c, 52])), styles: { 'A1:J1': 'head', 'A2:A10': 'head' }, expect: { B2: '1', J10: '81', E7: '24' },
    text: 'Eine einzige Formel in B2: =$A2*B$1, dann nach rechts und nach unten ausgefüllt. $A hält die Spalte fest (Zahl links), $1 die Zeile (Zahl oben).' }),
  schwer: S('Fahrtkosten', [['Preis pro km', '0,25'], [], ['Personen ↓  km →', 10, 25, 50, 100], [1], [2], [3], [4], [5]],
    { fill: { 'B4:E8': '=$A4*B$3*$B$1' }, widths: W({ A: 160, B: 90, C: 90, D: 90, E: 90 }), fmt: { B1: 'eur', 'B4:E8': 'eur' }, styles: { 'A3:E3': 'head', 'A4:A8': 'head', A1: 'head' }, expect: { B4: '2,50 €', E8: '125,00 €' },
      text: 'Alle drei Arten in einer Formel: $A4 (Spalte fest), B$3 (Zeile fest) und $B$1 (ganz fest). Probiere, was passiert, wenn ein $ fehlt.' }),
};
// 5 Funktionen
ex.funktionen = {
  einfach: S('Weitsprung', [['Name', 'Weite (m)'], ['Ali', '4,12'], ['Ben', '3,87'], ['Clara', '4,35'], ['Dana', '3,98'], ['Emil', '4,51'], ['Fiona', '4,05'], [], ['Summe', '=SUMME(B2:B7)'], ['Mittelwert', '=MITTELWERT(B2:B7)'], ['Weitester', '=MAX(B2:B7)'], ['Kürzester', '=MIN(B2:B7)'], ['Anzahl', '=ANZAHL(B2:B7)']],
    { widths: W({ A: 130, B: 110 }), fmt: { 'B2:B11': 'd2' }, styles: { 'A1:B1': 'head', 'A9:A13': 'head' }, expect: { B9: '24,88', B10: '4,15', B11: '4,51', B12: '3,87', B13: '6' },
      text: 'Fünf Funktionen über denselben Bereich B2:B7. Der Doppelpunkt heißt „bis“.' }),
  schwer: S('Wetterwoche', [['Stadt', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So', 'Höchste', 'Tiefste', 'Spanne', 'Schnitt', 'Messungen'], ['München', 4, 6, 3, 1, -2, 0, 5], ['Hamburg', 7, 8, '', 6, 5, 7, 9], ['Rom', 14, 15, 13, 16, 17, 15, 14]],
    { fill: { 'I2:I4': '=MAX(B2:H2)', 'J2:J4': '=MIN(B2:H2)', 'K2:K4': '=MAX(B2:H2)-MIN(B2:H2)', 'L2:L4': '=MITTELWERT(B2:H2)', 'M2:M4': '=ANZAHL(B2:H2)' },
      widths: { A: 100, ...Object.fromEntries('BCDEFGH'.split('').map(c => [c, 46])), I: 80, J: 72, K: 70, L: 74, M: 96 }, fmt: { 'L2:L4': 'd1' }, styles: { 'A1:M1': 'head' }, expect: { K2: '8', L3: '7,0', M3: '6' },
      text: 'Pro Stadt eine Zeile: höchste und tiefste Temperatur, Spanne (MAX − MIN), Schnitt und Anzahl der Messungen. In Hamburg fehlt der Mittwoch – ANZAHL zählt nur Zahlen, MITTELWERT lässt die Lücke aus.' }),
};
// 6 Runden & verschachteln
ex.runden = {
  einfach: S('Notenschnitt', [['Name', 'Note 1', 'Note 2', 'Note 3', 'Note 4', 'Schnitt'], ['Lena', 2, 3, 1, 2], ['Max', 4, 3, 3, 2], ['Sofia', 1, 2, 2, 1], ['Tim', 3, 5, 4, 3]],
    { fill: { 'F2:F5': '=RUNDEN(MITTELWERT(B2:E2);1)' }, widths: W({ A: 100, F: 90 }), fmt: { 'F2:F5': 'd1' }, styles: { 'A1:F1': 'head' }, expect: { F2: '2,0', F5: '3,8' },
      text: 'Innen MITTELWERT, außen RUNDEN: =RUNDEN(MITTELWERT(B2:E2);1). Das Ergebnis der inneren Funktion ist die Zahl für die äußere.' }),
  schwer: S('Turmspringen', [['Springerin', 'Richter 1', 'Richter 2', 'Richter 3', 'Richter 4', 'Richter 5', 'Wertung'], ['Ana', '7', '7,5', '6,5', '8', '7'], ['Bea', '8,5', '8', '9', '8', '7,5'], ['Cleo', '6', '6,5', '6', '9', '6,5']],
    { fill: { 'G2:G4': '=RUNDEN((SUMME(B2:F2)-MAX(B2:F2)-MIN(B2:F2))/3;2)' }, widths: W({ A: 110, G: 90 }), fmt: { 'G2:G4': 'd2' }, styles: { 'A1:G1': 'head' }, expect: { G2: '7,17', G3: '8,17', G4: '6,33' },
      text: 'Die beste und die schlechteste Wertung werden gestrichen, der Rest gemittelt und gerundet. Bei Cleo siehst du, warum: Die 9 eines Richters zählt nicht.' }),
};
// 7 Datenflussdiagramm
ex.dfd = {
  einfach: S('Rechteck-Umfang', [['Länge', 'Breite', 'Umfang'], [7, 4, '=(A2+B2)*2']], { widths: W({ A: 90, B: 90, C: 100 }), styles: { 'A1:C1': 'head' }, dfd: ['C2'], expect: { C2: '22' },
    text: 'Das Diagramm zu C2 ist schon gezeichnet: unten im Diagramm-Bereich. Eingaben oben, dann die Ellipsen, unten die Ausgabe. Mit ▶ (Ablauf) fließen die Werte hindurch.' }),
  schwer: S('Bilderrahmen', [['Breite', 'Höhe', 'Rahmen', 'Gesamtfläche'], [30, 20, 5, '=(A2+2*C2)*(B2+2*C2)']], { widths: W({ A: 90, B: 90, C: 90, D: 130 }), styles: { 'A1:D1': 'head' }, dfd: ['D2'], expect: { D2: '1200' },
    text: 'Die Rahmenbreite C2 wird zweimal gebraucht. Im Diagramm gibt es sie trotzdem nur einmal – ein Verteiler (gefüllter Punkt) schickt sie an beide Ellipsen.' }),
};
// 8 Funktionen im Diagramm
ex.dfdfn = {
  einfach: S('Tempo', [['Strecke (km)', 'Zeit (min)', 'km/h'], ['12,5', 37, '=RUNDEN(A2*60/B2;2)']], { widths: W({ A: 120, B: 110, C: 100 }), fmt: { C2: 'd2' }, styles: { 'A1:C1': 'head' }, dfd: ['C2'], expect: { C2: '20,27' },
    text: 'RUNDEN ist die letzte Ellipse vor der Ausgabe – sie wird zuletzt gerechnet. Ihr zweiter Eingang ist die Konstante 2 (Stellen).' }),
  schwer: S('Streichergebnis', [['Spieler', 'Spiel 1', 'Spiel 2', 'Spiel 3', 'Spiel 4', 'Wertung'], ['Jonas', 42, 57, 38, 61, '=SUMME(B2:E2)-MAX(B2:E2)-MIN(B2:E2)']],
    { widths: W({ A: 100, F: 100 }), styles: { 'A1:F1': 'head' }, dfd: ['F2'], expect: { F2: '99' },
      text: 'Der Bereich B2:E2 kommt dreimal in der Formel vor, im Diagramm aber nur einmal als Eingabe – ein Verteiler schickt ihn an SUMME, MAX und MIN.' }),
};
// 9 Vergleiche
ex.vergleich = {
  einfach: S('Volljährig?', [['Name', 'Alter', 'volljährig?'], ['Mia', 17], ['Noah', 18], ['Paul', 19], ['Romy', 15]], { fill: { 'C2:C5': '=B2>=18' }, widths: W({ A: 100, B: 80, C: 120 }), styles: { 'A1:C1': 'head' }, expect: { C2: 'FALSCH', C3: 'WAHR' },
    text: 'Ein Vergleich liefert WAHR oder FALSCH. Wichtig ist der Grenzfall: Noah ist genau 18 – mit >= zählt er mit.' }),
  schwer: S('Grenzfälle', [['Wert', 'mindestens 60', 'mehr als 60', 'höchstens 60', 'weniger als 60', 'genau 60', 'nicht 60'], [59], [60], [61]],
    { fill: { 'B2:B4': '=A2>=60', 'C2:C4': '=A2>60', 'D2:D4': '=A2<=60', 'E2:E4': '=A2<60', 'F2:F4': '=A2=60', 'G2:G4': '=A2<>60' }, widths: W({ A: 70, B: 120, C: 110, D: 120, E: 130, F: 90, G: 90 }), styles: { 'A1:G1': 'head' }, expect: { B3: 'WAHR', C3: 'FALSCH' },
      text: 'Sechs Vergleiche mit 59, 60 und 61. Schau vor allem auf die Zeile mit genau 60: Dort unterscheiden sich „mindestens“ und „mehr als“.' }),
};
// 10 WENN
ex.wenn = {
  einfach: S('Versandkosten', [['Bestellung', 'Warenwert', 'Versand', 'Gesamt'], ['Nr. 1', '23,5'], ['Nr. 2', '50'], ['Nr. 3', '72,9'], ['Nr. 4', '49,99']],
    { fill: { 'C2:C5': '=WENN(B2>=50;0;4,9)', 'D2:D5': '=B2+C2' }, widths: W({ A: 110, B: 100, C: 90, D: 100 }), fmt: { 'B2:D5': 'eur' }, styles: { 'A1:D1': 'head' }, expect: { C3: '0,00 €', C5: '4,90 €' },
      text: 'Ab 50 € ist der Versand gratis, sonst kostet er 4,90 €. Bestellung 2 liegt genau auf der Grenze.' }),
  schwer: S('Kino', [['Name', 'Alter', 'Tarif', 'Preis'], ['Ella', 12], ['Finn', 17], ['Greta', 18], ['Hugo', 35]],
    { fill: { 'C2:C5': '=WENN(B2<18;"ermäßigt";"normal")', 'D2:D5': '=WENN(C2="ermäßigt";6,5;9,5)' }, widths: W({ A: 100, B: 80, C: 110, D: 90 }), fmt: { 'D2:D5': 'eur' }, styles: { 'A1:D1': 'head' }, expect: { C4: 'normal', D3: '6,50 €' },
      text: 'Erst liefert WENN einen Text (Tarif), dann rechnet ein zweites WENN mit diesem Text weiter. Texte stehen in Anführungszeichen – auch im Vergleich C2="ermäßigt".' }),
};
// 11 Verschachteltes WENN
ex.wenn2 = {
  einfach: S('Escape-Room', [['Team', 'Minuten', 'Bewertung'], ['Rot', 38], ['Blau', 45], ['Grün', 60], ['Gelb', 61], ['Lila', 72]],
    { fill: { 'C2:C6': '=WENN(B2<45;"Legende";WENN(B2<=60;"geschafft";"Game over"))' }, widths: W({ A: 90, B: 90, C: 130 }), styles: { 'A1:C1': 'head' }, expect: { C3: 'geschafft', C4: 'geschafft', C5: 'Game over' },
      text: 'Drei Stufen, zwei WENN: Das zweite WENN steht im Sonst-Teil des ersten. Teste die Grenzen 45 und 60.' }),
  schwer: S('Notenschlüssel', [['Name', 'Prozent', 'Note'], ['Anna', 92], ['Bastian', 85], ['Cem', 70], ['Dila', '54,9'], ['Ede', 40], ['Fritzi', 19]],
    { fill: { 'C2:C7': '=WENN(B2>85;1;WENN(B2>=70;2;WENN(B2>=55;3;WENN(B2>=40;4;WENN(B2>=20;5;6)))))' }, widths: W({ A: 100, B: 90, C: 70 }), fmt: { 'B2:B7': 'd1' }, styles: { 'A1:C1': 'head' }, expect: { C2: '1', C3: '2', C5: '4', C7: '6' },
      text: 'Sechs Noten, fünf WENN – von oben nach unten geprüft: über 85 % eine 1, ab 70 % eine 2 … Bastian hat genau 85 %: noch keine 1.' }),
};
// 12 Logische Funktionen
ex.logik = {
  einfach: S('Achterbahn', [['Name', 'Größe (m)', 'Alter', 'darf fahren?', 'muss warten?'], ['Ida', '1,45', 12], ['Jan', '1,38', 11], ['Kim', '1,52', 9], ['Leo', '1,3', 8]],
    { fill: { 'D2:D5': '=UND(B2>=1,4;C2>=10)', 'E2:E5': '=NICHT(D2)' }, widths: W({ A: 90, B: 100, C: 70, D: 120, E: 120 }), fmt: { 'B2:B5': 'd2' }, styles: { 'A1:E1': 'head' }, expect: { D2: 'WAHR', D3: 'FALSCH', E3: 'WAHR' },
      text: 'Mitfahren darf nur, wer groß genug UND alt genug ist. NICHT dreht das Ergebnis um: Wer nicht fahren darf, muss warten.' }),
  schwer: S('Rabatt-Check', [['Kunde', 'Mitglied', 'Geburtstag', 'Einkauf', 'genau ein Bonus?', 'Rabatt'], ['Ali', 'ja', 'nein', '35'], ['Bea', 'ja', 'ja', '18'], ['Can', 'nein', 'ja', '42'], ['Dora', 'nein', 'nein', '60']],
    { fill: { 'E2:E5': '=XODER(B2="ja";C2="ja")', 'F2:F5': '=WENN(UND(D2>=20;ODER(B2="ja";C2="ja"));"10 %";"keiner")' }, widths: W({ A: 90, B: 90, C: 100, D: 90, E: 140, F: 90 }), fmt: { 'D2:D5': 'eur' }, styles: { 'A1:F1': 'head' }, expect: { E2: 'WAHR', E3: 'FALSCH', F2: '10 %', F3: 'keiner', F5: 'keiner' },
      text: 'XODER: entweder Mitglied oder Geburtstag – Bea hat beides, also FALSCH. Rabatt gibt es ab 20 € UND wenn mindestens ein Bonus (ODER) zutrifft – drei Funktionen ineinander.' }),
};

for (const [k, v] of Object.entries(ex)) for (const lvl of ['einfach', 'schwer']) check(v[lvl], `${k}/${lvl}`);
const exUrl = (k, lvl) => `hilfe/beispiele/${k}-${lvl}.flowpad.json`;
const exBtns = k => `<h4>Musterbeispiele in FlowPad</h4><div class="exs">${['einfach', 'schwer'].map(l => `<button class="exb ${l}" data-ex="${exUrl(k, l)}"><span class="lv">${l === 'einfach' ? '★ einfach' : '★★ schwer'}</span><b>${esc(ex[k][l].title)}</b><small>${esc(ex[k][l].text)}</small><span class="go">In FlowPad öffnen ↗</span></button>`).join('')}</div>`;
const links = L => `<h4>Hier hatten wir das</h4><div class="links">${L.map(k => `<a href="${SITE}?code=${LP[k][0]}" data-code="${LP[k][0]}" target="_blank" rel="noopener">📘 <b>${esc(LP[k][1])}</b><span>${LP[k][0]} ↗</span></a>`).join('')}</div>`;
const res = f => { const v = new E.Sheet(1, 1, { A1: f }).value('A1'); if (E.isErr(v)) fail(`Kachel-Formel ${f} → ${E.display(v)}`); return E.display(v); };
const fx = (f, r) => `<div class="fxl">${code(f)}<span class="r">${r ?? '→ ' + esc(res(f))}</span></div>`;
const fxs = (s, a, note) => `<div class="fxl">${code(s.cells[a])}<span class="r">→ ${esc(show(s, a))}${note ? ' ' + note : ''}</span></div>`;

const T = [
{ id: 'formeln', i: '🧮', t: 'Formeln & Rechenregeln', c: ['#fff3c9', '#f2c94c', '#8a5d00'],
  tile: `<p class="m">Eine Formel beginnt mit <b>=</b>. Es gilt <b>Klammer vor Hoch vor Punkt vor Strich</b>.</p>
${fx('=2+3*4')}${fx('=(2+3)*4')}${fx('=2^3')}<p class="m">Kommazahlen mit <b>Komma</b>: <code>4,5</code></p>`,
  pop: `<h4>Merke</h4>
<table class="pl"><tr><th>Zeichen</th><th>bedeutet</th><th>Beispiel</th></tr>
<tr><td><code>+ −</code></td><td>plus, minus</td><td>${fx('=12-7+3')}</td></tr><tr><td><code>* /</code></td><td>mal, geteilt</td><td>${fx('=6*7/2')}</td></tr>
<tr><td><code>^</code></td><td>hoch</td><td>${fx('=2^5')}</td></tr><tr><td><code>( )</code></td><td>zuerst rechnen</td><td>${fx('=(2+3)*4')}</td></tr></table>
<p>Reihenfolge: <b>Klammer → Hoch → Punkt (· :) → Strich (+ −)</b>. Gleichrangiges von links nach rechts: ${fx('=18/3/3')}</p>
<div class="warn">Ohne <code>=</code> am Anfang ist der Eintrag nur Text: <code>2+3</code> bleibt <code>2+3</code>. Kommazahlen schreibst du mit Komma (<code>4,5</code>), nicht mit Punkt.</div>
${exBtns('formeln')}${links(['lp11', 'c11'])}` },

{ id: 'bezug', i: '🔗', t: 'Mit Zellen rechnen', c: ['#e2f7ec', '#6cc897', '#17723f'],
  tile: `<p class="m">Rechne mit <b>Zellbezügen</b> statt mit Zahlen. Beim <b>Ausfüllen</b> wandern die Bezüge mit.</p>
${tab(ex.bezug.einfach, { r1: 3, c0: 1, c1: 3, formulas: ['D2', 'D3', 'D4'], small: true })}`,
  pop: `<h4>Merke</h4>
<p>Schreib <code>=B2*C2</code> statt <code>=8,99*3</code>: Ändert sich ein Preis, rechnet die Tabelle von selbst neu – und die Formel lässt sich <b>ausfüllen</b>.</p>
${tab(ex.bezug.einfach, { formulas: ['D2', 'D3', 'D4', 'D5', 'D6'], mark: ['D2'] })}
<p>Beim Ausfüllen nach unten wird aus <code>B2</code> → <code>B3</code> → <code>B4</code> (die Zeile zählt mit), nach rechts aus <code>B2</code> → <code>C2</code> (die Spalte zählt mit). Das heißt <b>relativer Bezug</b>.</p>
${tab(ex.bezug.einfach, { r1: 5, c1: 3 })}
<div class="warn">Nicht abtippen! Steht in D2 <code>=26,97</code>, stimmt die Zahl nur, bis sich ein Preis ändert. FlowPad prüft deine Formeln mit vielen anderen Zahlen.</div>
<div class="ok">FlowPad: Zelle mit der Formel antippen, dann <b>Nach unten ausfüllen</b> (oder nach rechts).</div>
${exBtns('bezug')}${links(['lp11', 'c12'])}` },

{ id: 'absolut', i: '🔒', t: 'Absolute Bezüge $', c: ['#e0f4ff', '#59b4e6', '#0b5d8c'],
  tile: `<p class="m">Das <b>$</b> hält fest: <code>$B$1</code> bleibt beim Ausfüllen immer <b>B1</b>.</p>
${tab(ex.absolut.einfach, { r0: 0, r1: 4, c1: 1, formulas: ['B4'], small: true })}<p class="m">→ in B5 steht <code>${hlF(ex.absolut.einfach.cells.B5)}</code></p>`,
  pop: `<h4>Merke</h4>
<p>Steht ein Wert nur <b>einmal</b> in der Tabelle (Kurs, Steuersatz, Rabatt) und brauchen ihn alle Zeilen, bekommt sein Bezug zwei <b>$</b>: <code>$B$1</code>. Dann wandert er beim Ausfüllen nicht mit.</p>
${tab(ex.absolut.einfach, { formulas: ['B4', 'B5', 'B6', 'B7', 'B8'], mark: ['B1'] })}
${tab(ex.absolut.einfach)}
<div class="warn">Ohne <code>$</code> würde aus <code>=A4*B1</code> in der nächsten Zeile <code>=A5*B2</code> – B2 ist leer, das Ergebnis 0. Ein falsches Ergebnis nach dem Ausfüllen? Erst an das $ denken!</div>
<div class="ok">FlowPad: Der Knopf <b>$</b> über der Tabelle fügt das Dollarzeichen ein.</div>
${exBtns('absolut')}${links(['c12'])}` },

{ id: 'gemischt', i: '🧭', t: 'Gemischte Bezüge', c: ['#efe6ff', '#a98be6', '#5b2fb0'],
  tile: `<p class="m">Ein <b>$</b> reicht oft: <code>$A2</code> hält die <b>Spalte</b>, <code>B$1</code> die <b>Zeile</b> fest.</p>
${tab(ex.gemischt.einfach, { r1: 3, c1: 3, mark: ['B2'], small: true })}<p class="m">B2: <code>${hlF('=$A2*B$1')}</code> → ausfüllen</p>`,
  pop: `<h4>Merke</h4>
<table class="pl"><tr><th>Bezug</th><th>beim Ausfüllen</th></tr><tr><td><code>${hlF('B1')}</code></td><td>Spalte und Zeile wandern (relativ)</td></tr>
<tr><td><code>${hlF('$B$1')}</code></td><td>bleibt immer B1 (absolut)</td></tr><tr><td><code>${hlF('$A2')}</code></td><td>Spalte A bleibt, Zeile wandert</td></tr><tr><td><code>${hlF('B$1')}</code></td><td>Spalte wandert, Zeile 1 bleibt</td></tr></table>
<p>Das <b>$</b> steht immer <b>vor</b> dem Teil, der festbleiben soll. Typisch für Tabellen mit Werten oben <b>und</b> links:</p>
${tab(ex.gemischt.einfach, { r1: 3, c1: 3, formulas: ['B2', 'C2', 'B3', 'C3', 'D2', 'D3', 'B4', 'C4', 'D4'] })}
<div class="warn">Probe: Fülle die Formel aus und tippe eine Zelle weit unten rechts an – stehen dort die richtigen Bezüge?</div>
<h4>Kopieren im Kopf</h4><p>In D4 steht <code>${hlF('=B$2*$C3')}</code>. Nach F7 kopiert (2 Spalten rechts, 3 Zeilen runter): <code>${hlF('=D$2*$C6')}</code></p>
${exBtns('gemischt')}${links(['c12', 'end'])}` },

{ id: 'funktionen', i: '🧰', t: 'Funktionen', c: ['#ffe2dd', '#ef8a78', '#a5321c'],
  tile: `<p class="m">Name, Klammer, <b>Bereich</b>. Der Doppelpunkt heißt „bis“.</p>
${['=SUMME(B2:B7)', '=MITTELWERT(B2:B7)', '=MAX(B2:B7)'].map(f => `<div class="fxl">${code(f)}</div>`).join('')}<p class="m">auch: <b>MIN</b>, <b>ANZAHL</b></p>`,
  pop: `<h4>Merke</h4>
<table class="pl"><tr><th>Funktion</th><th>liefert</th></tr><tr><td><code>${hlF('SUMME(B2:B7)')}</code></td><td>Summe aller Zahlen</td></tr><tr><td><code>${hlF('MITTELWERT(B2:B7)')}</code></td><td>Durchschnitt</td></tr>
<tr><td><code>${hlF('MAX(B2:B7)')}</code> / <code>${hlF('MIN(B2:B7)')}</code></td><td>größte / kleinste Zahl</td></tr><tr><td><code>${hlF('ANZAHL(B2:B7)')}</code></td><td>wie viele Zahlen (Texte und Lücken zählen nicht)</td></tr></table>
${tab(ex.funktionen.einfach, { mark: ['B9', 'B10', 'B11', 'B12', 'B13'], formulas: ['B9', 'B10', 'B11', 'B12', 'B13'] })}
${tab(ex.funktionen.einfach, { r0: 8, r1: 12 })}
<p><b>:</b> bedeutet „bis“ (<code>B2:B7</code> = B2, B3 … B7). <b>;</b> trennt einzelne Werte: <code>${hlF('=SUMME(B2;B5;B7)')}</code></p>
<div class="warn">Die Ergebniszelle gehört <b>nicht</b> in den Bereich: <code>=SUMME(B2:B9)</code> in B9 rechnet sich selbst mit – Fehler!</div>
<div class="ok">FlowPad: <b>fx</b> neben der Eingabezeile zeigt alle Funktionen mit Beispielen.</div>
${exBtns('funktionen')}${links(['lp13', 'c13'])}` },

{ id: 'runden', i: '🎯', t: 'RUNDEN & Verschachteln', c: ['#fdf0ff', '#d58be6', '#7d2794'],
  tile: `<p class="m">Funktionen lassen sich <b>ineinander</b> setzen – die <b>innere</b> wird zuerst gerechnet.</p>
${fx('=RUNDEN(3,456;1)')}${fx('=RUNDEN(MITTELWERT(2;3;3);1)')}`,
  pop: `<h4>Merke</h4>
<p><code>${hlF('RUNDEN(Zahl;Stellen)')}</code> rundet kaufmännisch auf die angegebene Zahl von Nachkommastellen: ${fx('=RUNDEN(3,456;1)')}${fx('=RUNDEN(3,456;0)')}</p>
<p>Statt einer Zahl darf eine ganze Funktion stehen. Lies von <b>innen nach außen</b>:</p>
${tab(ex.runden.einfach, { formulas: ['F2'], mark: ['F2'] })}
<ol><li><code>${hlF('MITTELWERT(B2:E2)')}</code> → 2</li><li><code>${hlF('RUNDEN(…;1)')}</code> → 2,0</li></ol>
<div class="warn">Zähle die Klammern: Jede Funktion öffnet eine, jede muss wieder zu. Der Strichpunkt für die Stellen gehört zu RUNDEN, also <b>hinter</b> die Klammer von MITTELWERT.</div>
<p>Schwerer: Streichergebnis ${fxs(ex.runden.schwer, 'G2')}</p>
${exBtns('runden')}${links(['lp13', 'c13', 'end'])}` },

{ id: 'dfd', i: '🧩', t: 'Datenflussdiagramm', c: ['#dff6f8', '#5fc3cf', '#0d6873'],
  tile: `<p class="m">Eingaben oben, <b>Ellipsen</b> rechnen, Ausgabe unten. Pfeile zeigen den Weg der Daten.</p>${dfdSvg(ex.dfd.einfach, 'C2')}`,
  pop: `<h4>Bausteine</h4>
<table class="pl"><tr><td><span class="bx in">Länge (A2)</span></td><td><b>Eingabe</b>: Rechteck mit Name und Zelle</td></tr>
<tr><td><span class="bx k">2</span></td><td><b>Konstante</b>: reine Zahl ohne Rahmen</td></tr><tr><td><span class="bx fn">+</span></td><td><b>Funktion/Rechenzeichen</b>: immer eine Ellipse</td></tr>
<tr><td><span class="bx sp"></span></td><td><b>Verteiler</b>: gefüllter Punkt, ein Pfeil hinein, mehrere hinaus</td></tr><tr><td><span class="bx out">Umfang (C2)</span></td><td><b>Ausgabe</b>: Rechteck ganz unten</td></tr></table>
<h4>Beispiel <code>${hlF(ex.dfd.einfach.cells.C2)}</code></h4>${dfdSvg(ex.dfd.einfach, 'C2')}
<p>Die Klammer wird zur <b>unteren</b> Ellipse: erst Länge + Breite, das Ergebnis fließt in die Mal-Ellipse.</p>
<h4>Mit Verteiler <code>${hlF(ex.dfd.schwer.cells.D2)}</code></h4>${dfdSvg(ex.dfd.schwer, 'D2', { scale: .9 })}
<div class="warn">Jede Eingabe gibt es nur <b>einmal</b>. Wird ein Wert mehrfach gebraucht, verteilt ihn ein Verteiler. Jeder Pfeil hat eine Spitze.</div>
<div class="ok">FlowPad: Zelle wählen, <b>fx → DFD</b> zeichnet das Diagramm, <b>▶</b> zeigt den Ablauf, <b>DFD → Zelle</b> macht aus einem Diagramm die Formel.</div>
${exBtns('dfd')}${links(['lp13', 'c13'])}` },

{ id: 'dfdfn', i: '🔄', t: 'Funktionen im Diagramm', c: ['#f1f7d9', '#a9c94a', '#4c6a05'],
  tile: `<p class="m">Die Funktion, die <b>zuletzt</b> gerechnet wird, sitzt ganz <b>unten</b> über der Ausgabe.</p>${dfdSvg(ex.dfdfn.einfach, 'C2')}`,
  pop: `<h4>Merke</h4>
<p>Formel → Diagramm: von <b>innen nach außen</b> lesen. Die innerste Rechnung steht oben bei den Eingaben, die äußerste Funktion unten vor der Ausgabe.</p>
<h4><code>${hlF(ex.dfdfn.einfach.cells.C2)}</code></h4>${dfdSvg(ex.dfdfn.einfach, 'C2')}
<p>Diagramm → Formel: von <b>unten nach oben</b> lesen. Unterste Ellipse = äußerste Funktion; ihre Eingänge sind die Parameter, von links nach rechts.</p>
<h4>Ein Bereich als Eingabe <code>${hlF(ex.dfdfn.schwer.cells.F2)}</code></h4>${dfdSvg(ex.dfdfn.schwer, 'F2', { scale: .9 })}
<div class="warn">Bei Minus und Geteilt zählt die Reihenfolge der Pfeile: linker Eingang zuerst (<code>A − B</code>, <code>A : B</code>).</div>
${exBtns('dfdfn')}${links(['lp13', 'c13', 'end'])}` },

{ id: 'vergleich', i: '⚖️', t: 'Vergleiche', c: ['#fff0d6', '#efb24a', '#8a5200'],
  tile: `<p class="m">Ein Vergleich ergibt <b>WAHR</b> oder <b>FALSCH</b>. Achte auf die <b>Grenze</b>!</p>
<div class="cmp">${[['>=', 'mindestens'], ['>', 'mehr als'], ['<=', 'höchstens'], ['<', 'weniger als'], ['=', 'genau'], ['<>', 'nicht']].map(([o, t]) => `<code>${esc(o)}</code><span>${t}</span>`).join('')}</div>`,
  pop: `<h4>Merke</h4>
<table class="pl"><tr><th>in Worten</th><th>Formel</th><th>60 erfüllt?</th></tr>${[['mindestens 60', '=60>=60'], ['mehr als 60', '=60>60'], ['höchstens 60', '=60<=60'], ['weniger als 60', '=60<60'], ['genau 60', '=60=60'], ['nicht 60', '=60<>60']].map(([w, f]) => `<tr><td>${w}</td><td><code>${hlF(f.replace(/^=60/, 'A2'))}</code></td><td>${res(f) === 'WAHR' ? '✓ WAHR' : '✗ FALSCH'}</td></tr>`).join('')}</table>
${tab(ex.vergleich.einfach, { formulas: ['C2'], mark: ['C3'] })}${tab(ex.vergleich.einfach)}
<div class="ok">Probe mit dem <b>Grenzwert</b>: Was soll bei genau 18 (genau 60, genau 50 €) herauskommen? „ab“ und „mindestens“ heißen <code>&gt;=</code>.</div>
<div class="warn"><code>&lt;&gt;</code> heißt ungleich. Und: <code>=&gt;</code> gibt es nicht – immer erst <code>&lt;</code> oder <code>&gt;</code>, dann <code>=</code>.</div>
${exBtns('vergleich')}${links(['lp14', 'c14'])}` },

{ id: 'wenn', i: '🔀', t: 'WENN', c: ['#ffe6ee', '#f08fb0', '#a32456'],
  tile: `<p class="m"><b>WENN</b>(Bedingung; <b>dann</b>; <b>sonst</b>) – Texte in <b>"Anführungszeichen</b>".</p>
${fxs(ex.wenn.einfach, 'C2')}${fxs(ex.wenn.einfach, 'C3')}`,
  pop: `<h4>Merke</h4>
<p><code>${hlF('=WENN(Bedingung;Dann_Wert;Sonst_Wert)')}</code> – ist die Bedingung WAHR, kommt der Dann-Wert heraus, sonst der Sonst-Wert. Die drei Teile trennt ein <b>Strichpunkt</b>.</p>
${tab(ex.wenn.einfach, { formulas: ['C2', 'D2'], mark: ['C2'] })}${tab(ex.wenn.einfach)}
<p>Dann- und Sonst-Wert dürfen Zahlen, Texte, Bezüge oder ganze Rechnungen sein: ${fx('=WENN(5>3;"ja";"nein")')}</p>
<div class="warn">Texte immer in Anführungszeichen (<code>"normal"</code>), Zahlen und Bezüge ohne. Zahlen mit Einheit (<code>"4,90 €"</code>) sind Texte – damit kann man nicht weiterrechnen.</div>
${exBtns('wenn')}${links(['lp14', 'c14'])}` },

{ id: 'wenn2', i: '🪜', t: 'Verschachteltes WENN', c: ['#ffeedd', '#f3a865', '#a14d05'],
  tile: `<p class="m">Mehr als zwei Fälle? Das nächste WENN kommt in den <b>Sonst</b>-Teil.</p>
<div class="fxl">${code('=WENN(B2<45;"Legende";WENN(B2<=60;"geschafft";"Game over"))')}</div>
<p class="m">2 WENN → 3 Fälle</p>`,
  pop: `<h4>Merke</h4>
<p>Für <b>n</b> Fälle brauchst du <b>n − 1</b> WENN. Prüfe die Grenzen der Reihe nach, von einem Ende zum anderen:</p>
${tab(ex.wenn2.einfach, { formulas: ['C2'], mark: ['C2'] })}${tab(ex.wenn2.einfach)}
<p>Das zweite WENN wird nur erreicht, wenn die erste Bedingung FALSCH war – dort weiß man also schon: B2 ist mindestens 45.</p>
<h4>Notenschlüssel</h4><div class="fxl">${code(ex.wenn2.schwer.cells.C2)}</div>
<div class="warn">Am Ende so viele Klammern zu, wie WENN geöffnet wurden. Teste <b>jeden</b> Grenzwert (hier 45 und 60) – einer genau auf der Grenze verrät ein falsches &lt; oder &lt;=.</div>
${exBtns('wenn2')}${links(['lp14', 'c14', 'end'])}` },

{ id: 'logik', i: '🧠', t: 'Logische Funktionen', c: ['#e3f0ff', '#7fb0ef', '#1b4f9c'],
  tile: `<p class="m">Bedingungen verknüpfen – Ergebnis <b>WAHR</b> oder <b>FALSCH</b>.</p>
<div class="cmp lg"><code>UND</code><span>alle</span><code>ODER</code><span>mind. eine</span><code>XODER</code><span>genau eine</span><code>NICHT</code><span>umdrehen</span></div>
<div class="fxl">${code('=UND(B2>=1,4;C2>=10)')}</div>`,
  pop: `<h4>Merke</h4>
<table class="pl tt"><tr><th>A</th><th>B</th><th>${hlF('UND(A;B)')}</th><th>${hlF('ODER(A;B)')}</th><th>${hlF('XODER(A;B)')}</th><th>${hlF('NICHT(A)')}</th></tr>
${[['WAHR', 'WAHR'], ['WAHR', 'FALSCH'], ['FALSCH', 'WAHR'], ['FALSCH', 'FALSCH']].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td>${['UND', 'ODER', 'XODER'].map(f => { const r = res(`=${f}(${a};${b})`); return `<td class="${r === 'WAHR' ? 'w' : 'f'}">${r}</td>`; }).join('')}<td class="${res(`=NICHT(${a})`) === 'WAHR' ? 'w' : 'f'}">${res(`=NICHT(${a})`)}</td></tr>`).join('')}</table>
<ul><li><b>UND</b>: WAHR, wenn <b>alle</b> Bedingungen erfüllt sind.</li><li><b>ODER</b>: WAHR, wenn <b>mindestens eine</b> erfüllt ist.</li><li><b>XODER</b> („entweder – oder“): WAHR, wenn <b>genau eine</b> von zweien erfüllt ist.</li><li><b>NICHT</b>: dreht WAHR und FALSCH um.</li></ul>
${tab(ex.logik.einfach, { formulas: ['D2', 'E2'], mark: ['D2'] })}${tab(ex.logik.einfach)}
<h4>Zusammen mit WENN</h4><p>Die logische Funktion wird zur Bedingung: <code>${hlF(ex.logik.schwer.cells.F2)}</code></p>
<div class="warn">Jede Bedingung ist ein vollständiger Vergleich: <code>${hlF('UND(B2>=1,4;C2>=10)')}</code>, nicht <code>UND(B2&gt;=1,4;&gt;=10)</code>. Texte vergleichen: <code>${hlF('B2="ja"')}</code>.</div>
${exBtns('logik')}${links(['lp14'])}` },
];

const BEGRIFFE = [['Zelle', 'ein Feld der Tabelle, z. B. B2'], ['Zellbezug', 'Adresse einer Zelle in einer Formel'], ['Bereich', 'B2:B7 – von B2 bis B7'], ['Formel', 'beginnt mit ='],
  ['Funktion', 'fertige Rechnung mit Namen, z. B. SUMME'], ['Parameter', 'Wert in den Klammern einer Funktion'], ['relativ', 'Bezug wandert beim Ausfüllen mit'], ['absolut', '$B$1 bleibt fest'],
  ['Wahrheitswert', 'WAHR oder FALSCH'], ['Verteiler', 'gefüllter Punkt im Diagramm']];
const EXTRA = {
  begriffe: { t: 'Fachbegriffe', i: '📖', c: ['#efe9ff', '#a58ae0', '#4c2a9e'],
    pop: `<table class="pl">${BEGRIFFE.map(([a, b]) => `<tr><td style="white-space:nowrap"><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join('')}</table>
<h4>Alles in einer Formel</h4><div class="fxl">${code('=WENN(SUMME(B2:B7)>=$B$1;"geschafft";"weiter")')}</div>
<p>Funktion <b>WENN</b> mit drei Parametern; darin die Funktion <b>SUMME</b> über den <b>Bereich</b> B2:B7, ein Vergleich mit dem <b>absoluten Bezug</b> $B$1 und zwei Texte.</p>` },
  tipps: { t: 'Tipps für Challenge und Prüfung', i: '🚀', c: ['#e6f6ff', '#6db7e8', '#0b5d8c'],
    pop: `<ul>
<li>Jede Formel beginnt mit <b>=</b>. Kommazahlen mit Komma, Parameter durch <b>;</b> getrennt.</li>
<li><b>Mit den Zellen rechnen</b>, nie Ergebnisse abtippen – geprüft wird mit vielen anderen Zahlen.</li>
<li>Soll die Formel ausgefüllt werden? Vorher überlegen, welche Bezüge ein <b>$</b> brauchen.</li>
<li>Bei WENN und Vergleichen immer den <b>Grenzwert</b> testen: genau 18, genau 50 €, genau 60 Minuten.</li>
<li>Texte in <b>"Anführungszeichen"</b>, Zahlen und Bezüge ohne.</li>
<li>Klammern zählen: so viele zu wie auf.</li>
<li>Diagramm: jede Eingabe nur einmal, Funktionen als Ellipsen, mehrfach gebrauchte Werte über einen <b>Verteiler</b>.</li>
<li>Steckst du fest? Mit <b>fx → DFD</b> und <b>▶</b> siehst du, wie deine Formel rechnet.</li></ul>
${links(['end'])}` },
  fehler: { t: 'Fehlermeldungen', i: '⚠️', c: ['#ffe9e4', '#ef8a78', '#a5321c'],
    pop: `<table class="pl"><tr><th>Meldung</th><th>Ursache</th><th>Beispiel</th></tr>
<tr><td><code>#DIV/0!</code></td><td>Teilen durch 0 oder durch eine leere Zelle</td><td><code>${hlF('=A2/B2')}</code>, B2 leer</td></tr>
<tr><td><code>#NAME?</code></td><td>Funktion falsch geschrieben</td><td><code>=SUMM(B2:B7)</code></td></tr>
<tr><td><code>#WERT!</code></td><td>Mit einem Text gerechnet</td><td><code>${hlF('=A2*2')}</code>, in A2 steht „vier“</td></tr>
<tr><td><code>#BEZUG!</code></td><td>Bezug auf eine Zelle, die es nicht gibt</td><td>Zelle gelöscht oder zu weit kopiert</td></tr></table>
<div class="ok">Tippe die Zelle mit der Meldung an: In der Eingabezeile siehst du die Formel. Prüfe jeden Bezug – zeigt er auf die richtige Zelle?</div>` },
};

// ---------------- Seite ----------------
const tiles = T.map(x => ({ id: x.id, i: x.i, t: x.t, c: x.c, tile: x.tile, pop: x.pop }));
const html = fs.readFileSync(path.join(ROOT, 'tools', 'cheatsheet-vorlage.html'), 'utf8')
  .replace('/*__DATEN__*/', () => `const T = ${JSON.stringify(tiles).replace(/</g, '\\u003c')};\nconst EXTRA = ${JSON.stringify(EXTRA).replace(/</g, '\\u003c')};\nconst BEGRIFFE = ${JSON.stringify(BEGRIFFE)};\nconst SITE = ${JSON.stringify(SITE)};`);

if (errors) { console.error(`\n${errors} Fehler – nichts geschrieben.`); process.exit(1); }
fs.mkdirSync(BSP, { recursive: true });
fs.writeFileSync(path.join(OUT, 'CheatSheet-Tabellenkalkulation.html'), html);
let n = 0;
for (const [k, v] of Object.entries(ex)) for (const lvl of ['einfach', 'schwer']) {
  const p = project(v[lvl], `${k}-${lvl}`); p.name = `Musterbeispiel: ${v[lvl].title}`;
  fs.writeFileSync(path.join(BSP, `${k}-${lvl}.flowpad.json`), JSON.stringify(p, null, 1) + '\n'); n++;
}
console.log(`✓ hilfe/CheatSheet-Tabellenkalkulation.html (${T.length} Kacheln) und ${n} Musterbeispiele – alle Formeln mit der Engine geprüft.`);
