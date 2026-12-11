// Eigenständige FlowPad-Fassung des Lernpfads: aus dem PathFinder-Text (text.mjs) wird eine HTML-Seite,
// die in FlowPad über die Lernpfad-Schnittstelle (window.FlowPad) Tabellen und Aufgaben lädt – ohne probe.
// Aufruf (im FlowPad-Ordner): node tools/lernpfade/m10-zufall/gen-html.mjs
// Braucht einen aktuellen PathFinder-Stand (pftext.js, pfpapp.js) – Pfad über PATHFINDER, Standard ../pathfinder neben FlowPad
// (das Untermodul vendor/pathfinder ist älter und hat pfpapp.js noch nicht).
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { TEXT } from './text.mjs';
import { parseVorlage, parsePruefung } from '../../../js/probeapp.js';
import { flowcodeOf } from '../../../js/flowcode.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..');
const PF = path.resolve(process.env.PATHFINDER || path.join(ROOT, '..', 'pathfinder'), 'core');
const T = await import(pathToFileURL(path.join(PF, 'pftext.js')).href);
const { pappPlugin } = await import(pathToFileURL(path.join(PF, 'pfpapp.js')).href);

const REL = '10/M10-2_Zufall_im_Rechenblatt.html';
let k = 0;
const env = { emptyDoc: f => ({ form: f, stations: [], design: {}, cert: { on: true }, kicker: '', goals: [] }), palettes: ['Pastell', 'Meer'].map(n => ({ n })), figures: [], uid: () => 'b' + (++k), plugins: [pappPlugin], isCheck: () => false, appName: 'probe' };
const r = T.parseText(TEXT, env);
if (r.errors.length) { console.error(r.errors); process.exit(1); }
const doc = r.doc;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const attr = o => esc(JSON.stringify(o));

// ---------- Aufgaben der App in Nachrichten an FlowPad übersetzen (wie probeapp.js → openTask) ----------
function appMsgs(b) {
  const V = parseVorlage(b.vorlage, b.title), P = parsePruefung(b.pruefung).filter(c => !c.bad);
  if (!V) return [];
  const main = V.cell || P[0]?.cell, c = P.find(x => x.cell === main);
  const out = [{ action: 'sheet', ...V.sheet, select: main || 'A1', ...(V.views ? { ansichten: V.views } : {}) }];
  if (main) out.push({ action: 'task', cell: main, id: b.id, target: c?.target, title: b.title, prompt: b.html, mode: c?.how || V.mode || '',
    ...(V.dfd && V.dfd !== 'leer' ? { read: true } : {}), ...(V.lock?.length ? { lock: V.lock } : {}), ...(V.views ? { ansichten: V.views } : {}) });
  if (V.dfd && V.dfd !== 'leer') out.push({ action: 'dfd', cell: main, term: V.dfd });
  return out;
}

const LEHRKRAFT_REL = 'lehrkraft/M10-2_Zufall_im_Rechenblatt_Lehrkraft.html'; // bewusst nicht unter learn/9…13: keine FlowCode-Liste für Schüler
let TEACH = false; // Lehrkraft-Fassung: alles ausgefüllt, Lösungen sichtbar, „Lösung in FlowPad zeigen“

// ---------- Lehrkraft: Musterlösung einer App-Aufgabe (```loesung bzw. Prüfung) als fertige Tabelle in einem eigenen Reiter ----------
function solLines(b) { return parsePruefung(String(b.appsol || '').trim() ? b.appsol.split(/\n+/).join(' && ') : b.pruefung).filter(c => !c.bad); }
function solMsgs(b) {
  const V = parseVorlage(b.vorlage, b.title); if (!V) return [];
  const C = solLines(b), cells = { ...V.sheet.cells }; C.forEach(c => { cells[c.cell] = c.target; });
  const D = C.filter(c => c.how === 'diagramm').map(c => ({ cell: c.cell, term: c.target }));
  if (V.dfd && V.dfd !== 'leer' && V.cell) D.push({ cell: V.cell, term: V.dfd });
  const main = D[0]?.cell || V.cell || C[C.length - 1]?.cell || 'A1';
  const out = [{ action: 'sheet', ...V.sheet, id: 'loesung:' + b.id, title: ('✓ ' + b.title).slice(0, 40), cells, select: main, ansichten: { tabelle: true, diagramm: D.length > 0 } }];
  D.forEach(d => out.push({ action: 'dfd', ...d }));
  return out;
}
/** Musterformeln kurz: lange Spalten als „B2:B101 (ausgefüllt) =…“ zusammenfassen */
function solSummary(b) {
  const C = solLines(b), groups = [];
  for (const c of C) {
    const m = c.cell.match(/^([A-Z]+)(\d+)$/), g = groups[groups.length - 1];
    if (g && !c.how && !g.how && g.col === m[1] && +m[2] === g.to + 1) { g.to++; continue; }
    groups.push({ col: m[1], from: +m[2], to: +m[2], target: c.target, how: c.how });
  }
  return groups.map(g => g.from === g.to ? `<li><b>${g.col}${g.from}</b>${g.how === 'diagramm' ? ' (als Diagramm)' : ''}: <code>${esc(g.target)}</code></li>`
    : `<li><b>${g.col}${g.from}:${g.col}${g.to}</b>: <code>${esc(g.target)}</code>, nach unten ausgefüllt</li>`).join('');
}
const tipsOf = b => (b.tips || []).filter((t, i) => TEACH || !(b.tipsHide || [])[i]);
const teachTips = b => tipsOf(b).length ? `<div class="tips"><b>Tipps für die Schüler</b><ol>${tipsOf(b).map((t, i) => `<li>${t}${(b.tipsHide || [])[i] ? ' <i>(für Schüler verborgen)</i>' : ''}</li>`).join('')}</ol></div>` : '';
const tipHtml = b => TEACH ? teachTips(b) : tipsOf(b).length ? `<div class="tips" data-tips='${attr(tipsOf(b))}'><button class="btn ghost" data-act="tip">💡 Tipp</button><ol></ol></div>` : '';
const INFO = { merke: ['📌', 'Merke'], tipp: ['💡', 'Tipp'], achtung: ['⚠️', 'Achtung'], regel: ['📏', 'Regel'], abschluss: ['🏁', 'Geschafft'], begriff: ['📖', 'Begriff'] };

let nTasks = 0;
function block(b) {
  switch (b.type) {
    case 'text': return b.ps === 'h2' || b.ps === 'h1' || b.ps === 'h3' ? `<h3 class="sub">${b.html}</h3>` : `<p>${b.html}</p>`;
    case 'info': { const [ic, n] = INFO[b.kind] || ['ℹ️', 'Info']; return `<aside class="info ${esc(b.kind)}"><b>${ic} ${esc(b.kind === 'begriff' && b.title ? b.title : n)}</b><div>${b.html}</div></aside>`; }
    case 'image': return `<figure><img src="${esc(b.src)}" alt="${esc(b.alt)}"><figcaption>${esc(b.caption || '')}</figcaption></figure>`;
    case 'task': nTasks++; return `<section class="card task" data-id="${b.id}" data-xp="${+b.xp || 0}" data-ans="${esc(b.answer)}" data-form="${esc(b.ansForm || '')}">
<header><span class="kind">✏️ Aufgabe</span><b>${esc(b.title)}</b><span class="xp">${+b.xp || 0} XP</span></header><div>${b.html}</div>
<div class="answer">${(() => { const [z, n] = String(b.answer || '').split('|')[0].split('/'), v = x => TEACH ? ` value="${esc(x ?? '')}"` : '';
  return b.ansForm === 'bruch' ? `<span class="frac"><input inputmode="numeric" aria-label="Zähler" data-z${v(z)}><span></span><input inputmode="numeric" aria-label="Nenner" data-n${v(n)}></span>` : `<input data-a aria-label="Antwort"${v(String(b.answer || '').split('|')[0])}>`; })()}
<button class="btn" data-act="check">Prüfen</button><span class="msg" role="status"></span></div>${TEACH ? `<div class="sol"><b>Lösung:</b> ${esc(b.solution || b.answer)}${String(b.answer || '').includes('|') ? ` <span class="hint">(akzeptiert: ${esc(b.answer.split('|').join(', '))})</span>` : ''}</div>` : ''}${tipHtml(b)}</section>`;
    case 'quiz': nTasks++; return `<section class="card quiz" data-id="${b.id}" data-xp="${+b.xp || 0}"><header><span class="kind">❓ Quiz</span><b>${b.qs.length} Frage${b.qs.length > 1 ? 'n' : ''}</b><span class="xp">${+b.xp || 0} XP</span></header>${b.html ? `<div>${b.html}</div>` : ''}
${b.qs.map((q, i) => `<fieldset data-q="${i}"${TEACH ? ' class="ok"' : ''}><legend>${q.q}</legend>${q.opts.map((o, j) => `<label><input type="radio" name="${b.id}-${i}" value="${j}" data-ok="${o.ok ? 1 : 0}"${TEACH && o.ok ? ' checked' : ''}> <span>${o.t}</span></label>`).join('')}</fieldset>`).join('')}
<div class="answer"><button class="btn" data-act="quiz">Prüfen</button><span class="msg" role="status"></span></div></section>`;
    case 'apptask': {
      nTasks++;
      const msgs = TEACH ? solMsgs(b) : appMsgs(b), P = parsePruefung(b.pruefung).filter(c => !c.bad);
      const how = TEACH ? (b.event ? `<span class="hint">Gelöst, wenn die Schüler ${b.event === 'ablauf' ? '▶ Ablauf abspielen' : 'das Ereignis „' + esc(b.event) + '“ auslösen'} (ohne probe haken sie selbst ab).</span>` : '') : b.event ? `<span class="hint">Wenn du fertig bist, hake die Aufgabe selbst ab.</span><button class="btn ghost" data-act="self">✓ Erledigt</button>` : P.length ? '<span class="hint">FlowPad prüft deine Formel, sobald du sie mit ✓ übernimmst.</span>' : '';
      return `<section class="card app" data-id="${b.id}" data-xp="${+b.xp || 0}" data-cells="${esc(P.map(c => c.cell).join(' '))}" data-msgs="${attr(msgs)}">
<header><span class="kind">🔀 FlowPad</span><b>${esc(b.title)}</b><span class="xp">${+b.xp || 0} XP</span></header><div>${b.html}</div>
<div class="answer">${msgs.length ? `<button class="btn" data-act="open">${TEACH ? '▶ Lösung in FlowPad zeigen' : '▶ In FlowPad öffnen'}</button>` : ''}${how}<span class="msg" role="status"></span></div>${TEACH && solLines(b).length ? `<div class="sol"><b>Musterlösung</b> (jede gleichwertige Formel zählt)<ul>${solSummary(b)}</ul></div>` : ''}${tipHtml(b)}</section>`;
    }
  }
  return '';
}

for (TEACH of [false, true]) {
nTasks = 0;
const stations = doc.stations.map((s, i) => `<section class="station" id="st${i + 1}"><h2><span class="nr">${i + 1}</span><span>${esc(s.title)}<small>${esc(s.sub || '')}</small></span></h2>
${s.blocks.map(block).join('\n')}</section>`).join('\n');

const code = flowcodeOf(REL), openHref = TEACH ? `https://flowpad.pandapy.de/?lernpfad=learn/${LEHRKRAFT_REL}` : `https://flowpad.pandapy.de/?code=${code}`;
const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title)}${TEACH ? ' – Lehrkraft-Fassung' : ''}</title>
<style>
:root { --bg:#eef3f9; --fl:#fff; --fl2:#f4f8fd; --ink:#142235; --ink2:#4d5f78; --line:#c9d6e6; --a1:#2a6fd6; --a2:#1f8a45; --bad:#c0392b; --gold:#b07a00; --goldsoft:#fff4d6; color-scheme: light; }
@media (prefers-color-scheme: dark) { :root { --bg:#0d1626; --fl:#142036; --fl2:#1a2842; --ink:#e8f0fa; --ink2:#a9b8cf; --line:#2a3d5c; --a1:#7fb0ff; --a2:#6fd08b; --bad:#ff8a80; --gold:#f2c14e; --goldsoft:#3a2f12; color-scheme: dark; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 17px/1.55 -apple-system, "Segoe UI", system-ui, sans-serif; }
.hero { padding: 22px 18px 18px; background: linear-gradient(120deg, #2a6fd6, #1f8a45); color: #fff; }
.hero small { font-weight: 700; letter-spacing: .08em; text-transform: uppercase; opacity: .9; font-size: 12px; }
.hero h1 { margin: 4px 0 2px; font-size: 28px; line-height: 1.15; }
.hero p { margin: 0; opacity: .95; }
.bar { position: sticky; top: 0; z-index: 5; display: flex; gap: 12px; align-items: center; padding: 8px 18px; background: var(--fl); border-bottom: 1px solid var(--line); font-size: 14px; }
.bar .track { flex: 1; height: 8px; border-radius: 4px; background: var(--line); overflow: hidden; } .bar .fill { height: 100%; width: 0; background: var(--a2); transition: width .4s; }
main { padding: 4px 18px 60px; max-width: 760px; }
.goals { background: var(--fl); border: 1px solid var(--line); border-radius: 12px; padding: 10px 16px; margin-top: 16px; }
.goals ul { margin: 6px 0; padding-left: 1.2em; }
.station h2 { display: flex; gap: 12px; align-items: center; margin: 34px 0 8px; font-size: 22px; line-height: 1.2; }
.station h2 small { display: block; font-size: 13px; font-weight: 400; color: var(--ink2); }
.nr { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--a1); color: #fff; font-size: 18px; }
@media (prefers-color-scheme: dark) { .nr { color: #0d1626; } }
h3.sub { margin: 22px 0 4px; font-size: 18px; color: var(--a1); }
code { font: .9em ui-monospace, Menlo, monospace; background: var(--fl2); border: 1px solid var(--line); padding: 0 5px; border-radius: 5px; white-space: nowrap; }
figure { margin: 12px 0; } figure img { width: 100%; max-width: 520px; display: block; border-radius: 12px; } figcaption { font-size: 13px; color: var(--ink2); }
.info { border-radius: 12px; padding: 10px 14px; margin: 12px 0; background: var(--fl2); border: 1px solid var(--line); border-left: 6px solid var(--a1); }
.info.merke, .info.abschluss { border-left-color: var(--a2); } .info.tipp { border-left-color: var(--gold); }
.card { background: var(--fl); border: 1px solid var(--line); border-left: 6px solid var(--gold); border-radius: 12px; padding: 12px 14px; margin: 14px 0; }
.card.done { border-left-color: var(--a2); }
.card header { display: flex; gap: 10px; align-items: baseline; margin-bottom: 4px; flex-wrap: wrap; }
.card header b { flex: 1; } .kind { font-size: 13px; font-weight: 700; color: var(--ink2); } .xp { font-size: 13px; font-weight: 700; color: var(--gold); }
.card.done header b::after { content: "  ✓ geschafft"; color: var(--a2); }
.answer { display: flex; flex-wrap: wrap; gap: 8px 10px; align-items: center; margin-top: 8px; }
.hint { font-size: 14px; color: var(--ink2); }
.btn { min-height: 44px; padding: 0 16px; border-radius: 22px; border: 2px solid var(--a1); background: var(--a1); color: #fff; font: 700 16px/1 inherit; cursor: pointer; }
@media (prefers-color-scheme: dark) { .btn { color: #0d1626; } }
.btn.ghost { background: transparent; color: var(--a1); }
.btn:disabled { opacity: .45; cursor: not-allowed; }
input[data-a], .frac input { font: inherit; min-height: 44px; width: 150px; padding: 4px 10px; border: 2px solid var(--line); border-radius: 10px; background: var(--fl2); color: var(--ink); }
.frac { display: inline-flex; flex-direction: column; align-items: center; gap: 2px; } .frac input { width: 70px; text-align: center; min-height: 38px; } .frac span { width: 76px; border-top: 3px solid var(--ink); }
.msg { font-weight: 700; } .msg.ok { color: var(--a2); } .msg.bad { color: var(--bad); }
fieldset { border: 0; margin: 10px 0 4px; padding: 0; } legend { font-weight: 700; margin-bottom: 4px; }
fieldset label { display: flex; gap: 10px; align-items: flex-start; padding: 8px 10px; margin: 4px 0; border: 1px solid var(--line); border-radius: 10px; cursor: pointer; }
fieldset label input { margin-top: 5px; width: 20px; height: 20px; flex: none; }
fieldset.ok label:has(input:checked) { border-color: var(--a2); background: color-mix(in srgb, var(--a2) 14%, transparent); }
fieldset.bad label:has(input:checked) { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 12%, transparent); }
.tips ol { margin: 6px 0 0; padding-left: 1.4em; } .tips li { background: var(--goldsoft); border-radius: 8px; padding: 4px 8px; margin: 4px 0; }
.sol { margin-top: 10px; padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--a2) 12%, var(--fl)); border: 1px solid var(--a2); }
.sol ul { margin: 4px 0 0; padding-left: 1.2em; } .tips > b { font-size: 14px; color: var(--ink2); }
.teach { background: color-mix(in srgb, var(--a2) 14%, var(--fl)); border: 2px solid var(--a2); border-radius: 12px; padding: 10px 14px; margin: 16px 0; }
.outside { background: var(--goldsoft); border: 2px dashed var(--gold); border-radius: 12px; padding: 10px 14px; margin: 16px 0; }
</style></head>
<body>
<div class="hero"><small>${esc(doc.kicker)}${TEACH ? ' · Lehrkraft-Fassung' : ''}</small><h1>${esc(doc.title)}</h1><p>${esc(doc.subtitle)}</p></div>
<div class="bar"><span id="cnt">0 von ${nTasks} geschafft</span><div class="track"><div class="fill" id="fill"></div></div><b id="xp">0 XP</b></div>
<main>
${TEACH ? `<div class="teach"><b>Lehrkraft-Fassung – alles ausgefüllt.</b> Antworten, Quiz und Tipps (auch die für Schüler verborgenen) sind eingetragen.
„▶ Lösung in FlowPad zeigen“ legt zu jeder App-Aufgabe einen eigenen Reiter „✓ …“ mit der fertigen Tabelle an (Zufallszahlen, ausgefüllte Formeln, Auswertung; bei π mit Diagramm) – die Reiter der Schüler-Fassung bleiben unberührt.
Die Schüler öffnen den Lernpfad mit dem FlowCode <b>${code}</b>. In probe zeigt der Editor dieselben Lösungen mit „✓ Lösung“.</div>` : ''}
<div class="outside" id="outside" hidden><b>Dieser Lernpfad läuft in FlowPad.</b> Öffne ihn dort ${TEACH ? '' : `mit dem FlowCode <b>${code}</b> `}über
<a href="${openHref}">${openHref.replace('https://', '')}</a>. Hier kannst du ihn nur lesen${TEACH ? '' : ' und die Quizfragen lösen'}.</div>
<div class="goals"><b>Das lernst du</b><ul>${doc.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul></div>
${stations}
</main>
<script>
(function () {
  var TEACH = ${TEACH}, KEY = 'zufall-im-rechenblatt' + (TEACH ? '-lehrkraft' : ''), S = { solved: {}, tips: {}, quiz: {} };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  var FP = window.FlowPad && window.FlowPad.inside ? window.FlowPad : null;
  if (!FP) { document.getElementById('outside').hidden = false; document.querySelectorAll('[data-act=open],[data-act=self]').forEach(function (b) { b.disabled = true; }); }
  var cards = [].slice.call(document.querySelectorAll('.card'));
  if (TEACH) cards.forEach(function (c) { S.solved[c.dataset.id] = 1; });
  function show() {
    var n = 0, xp = 0;
    cards.forEach(function (c) { var d = !!S.solved[c.dataset.id]; c.classList.toggle('done', d); if (d) { n++; xp += +c.dataset.xp || 0; } });
    document.getElementById('cnt').textContent = n + ' von ' + cards.length + ' geschafft';
    document.getElementById('fill').style.width = Math.round(n / cards.length * 100) + '%';
    document.getElementById('xp').textContent = xp + ' XP';
  }
  function solve(c, text) { if (!S.solved[c.dataset.id]) { S.solved[c.dataset.id] = 1; save(); } say(c, text || '✓ Richtig!', true); show(); }
  function say(c, t, ok) { var m = c.querySelector('.msg'); if (m) { m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'bad'); } }
  function num(s) { return String(s).trim().replace(/\\s+/g, '').replace(',', '.'); }
  // Tipps (gemerkt)
  document.querySelectorAll('.tips[data-tips]').forEach(function (t) {
    var id = t.closest('.card').dataset.id, all = JSON.parse(t.dataset.tips), ol = t.querySelector('ol'), btn = t.querySelector('button');
    function draw() { var k = S.tips[id] || 0; ol.innerHTML = all.slice(0, k).map(function (x) { return '<li>' + x + '</li>'; }).join(''); btn.hidden = k >= all.length; btn.textContent = k ? '💡 Noch ein Tipp' : '💡 Tipp'; }
    btn.addEventListener('click', function () { S.tips[id] = (S.tips[id] || 0) + 1; save(); draw(); }); draw();
  });
  // Quiz-Auswahl wiederherstellen
  Object.keys(S.quiz).forEach(function (n) { var el = document.querySelector('input[name="' + n + '"][value="' + S.quiz[n] + '"]'); if (el) el.checked = true; });
  document.addEventListener('change', function (e) { if (e.target.type === 'radio') { S.quiz[e.target.name] = e.target.value; save(); } });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return; var c = b.closest('.card'), act = b.dataset.act;
    if (act === 'check') {
      var want = c.dataset.ans.split('|'), got;
      if (c.dataset.form === 'bruch') got = num(c.querySelector('[data-z]').value) + '/' + num(c.querySelector('[data-n]').value);
      else got = num(c.querySelector('[data-a]').value);
      if (want.some(function (w) { return num(w).toLowerCase() === got.toLowerCase(); })) solve(c); else say(c, '✗ Noch nicht – versuch es noch einmal oder hol dir einen Tipp.', false);
    }
    if (act === 'quiz') {
      var fs = [].slice.call(c.querySelectorAll('fieldset')), good = 0;
      fs.forEach(function (f) { var x = f.querySelector('input:checked'), ok = x && x.dataset.ok === '1'; f.classList.toggle('ok', !!ok); f.classList.toggle('bad', !!x && !ok); if (ok) good++; });
      if (good === fs.length) solve(c, '✓ Alles richtig!'); else say(c, good + ' von ' + fs.length + ' richtig – schau dir die roten noch einmal an.', false);
    }
    if (act === 'open' && FP) { JSON.parse(c.dataset.msgs).forEach(function (m) { var a = m.action, d = {}; for (var k in m) if (k !== 'action') d[k] = m[k]; FP.send(a, d); }); say(c, 'In FlowPad geöffnet – links bzw. über die Leiste unten.', true); }
    if (act === 'self') solve(c, '✓ Abgehakt');
  });
  // Ergebnisse aus FlowPad: Aufgabe gelöst, sobald FlowPad die Formel als richtig meldet
  if (FP) FP.onResult(function (m) {
    cards.forEach(function (c) { if (c.classList.contains('app') && (m.task === c.dataset.id || (!m.task && c.dataset.cells.split(' ').indexOf(m.cell) >= 0))) { if (m.ok) solve(c, '✓ Geschafft – die Formel stimmt.'); else say(c, '✗ Die Formel rechnet noch nicht wie verlangt – schau auf die gelbe Karte in FlowPad.', false); } });
  });
  show();
})();
</script>
</body></html>
`;
const out = path.join(ROOT, 'learn', TEACH ? LEHRKRAFT_REL : REL);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html);
console.log(TEACH ? 'Lehrkraft-Fassung' : 'FlowCode ' + code, 'Aufgaben', nTasks, 'Bytes', html.length);
}
fs.writeFileSync(path.join(HERE, 'M10-2_Zufall_im_Rechenblatt_probe.txt'), TEXT);
