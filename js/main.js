/*
 * FlowPad – Tabellenkalkulation und Datenflussdiagramme lernen, am iPad, ohne Login, ohne Server.
 * Links oben die Tabelle, links unten das Datenflussdiagramm (DFD) der gewählten Zelle, rechts der Lernpfad.
 */
import E from './engine.js';
import DFD from './dfd.js';
import { Grid, RANDOM_RE } from './grid.js';
import { openHandbuch } from './handbuch.js';
import { initTips } from './tips.js';
import * as Store from './store.js';
import { readLernpfadFile, loadLernpfadUrl, withBridge, titleOf, nameFromUrl } from './lernpfad.js';
import { scormStart, scormStub, scormMessage } from './scorm.js';
import { normalizeCode, codeFormatError, resolveCode, codeOfUrl, loadLearnIndex } from './flowcode.js';
import { sheetToXlsx, xlsxToSheet, isZip } from './zip.js';
import { ProbeBridge } from './probeapp.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Als probe-App: Ansichten (Tabelle/Diagramm/Lernpfad) nur im Speicher – probe steuert sie je Aufgabe, und die eigenen Einstellungen von FlowPad bleiben unberührt
// (im abgeschotteten iFrame gibt es ohnehin kein localStorage)
const PREF_MEM = ProbeBridge.wanted() ? new Map() : null, PREF_LOCAL = new Set(['showGrid', 'showDfd', 'lpCollapsed']);
const pref = {
    get(k, d) { if (PREF_MEM?.has(k)) return PREF_MEM.get(k); try { const v = localStorage.getItem('flowpad.' + k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { if (PREF_MEM && PREF_LOCAL.has(k)) { PREF_MEM.set(k, String(v)); return; } if (PREF_MEM) PREF_MEM.set(k, String(v)); try { localStorage.setItem('flowpad.' + k, v); } catch (e) { } },
};

let project = null;          // aktuelles Projekt
let probe = null;            // FlowPad als probe-App (?probeapp=1): probe hält den Stand, siehe probeapp.js
let cell = 'A1';             // gewählte Zelle (für sie gilt das Diagramm)
let undo = [], redo = [], lastDfdUndo = 0, dfdBefore = null;

// ================= Dialoge =================
function dialog({ title, html, input, value, placeholder, buttons, wide }) {
    return new Promise(res => {
        const ov = document.createElement('div'); ov.className = 'fp-dialog-backdrop';
        ov.innerHTML = `<div class="fp-dialog${wide ? ' wide' : ''}" role="dialog" aria-modal="true"><h3>${esc(title || '')}</h3>${html ? `<div class="fp-dialog-body">${html}</div>` : ''}
          ${input ? `<input class="fp-dialog-input" type="text" value="${esc(value || '')}" placeholder="${esc(placeholder || '')}" autocomplete="off" autocorrect="off" spellcheck="false">` : ''}
          <div class="fp-dialog-buttons">${(buttons || [{ label: 'OK', value: true, primary: true }]).map((b, i) => `<button type="button" data-i="${i}" class="btn${b.primary ? ' primary' : ''}${b.danger ? ' danger' : ''}">${esc(b.label)}</button>`).join('')}</div></div>`;
        document.body.appendChild(ov);
        const inp = ov.querySelector('input'), bs = buttons || [{ label: 'OK', value: true, primary: true }];
        const done = v => { ov.remove(); res(v); };
        ov.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const btn = bs[+b.dataset.i]; done(input ? (btn.value ? inp.value : null) : btn.value); });
        ov.addEventListener('click', e => { if (e.target === ov) done(input ? null : undefined); });
        if (inp) { setTimeout(() => { inp.focus(); inp.select(); }, 50); inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(inp.value); if (e.key === 'Escape') done(null); }); }
        ov.querySelector('[data-i]')?.focus?.();
    });
}
const confirmBox = (title, html, ok = 'OK', danger) => dialog({ title, html, buttons: [{ label: 'Abbrechen', value: false }, { label: ok, value: true, primary: !danger, danger }] });
const promptBox = (title, value, placeholder, html) => dialog({ title, html, input: true, value, placeholder, buttons: [{ label: 'Abbrechen', value: false }, { label: 'OK', value: true, primary: true }] });
const alertBox = (title, html) => dialog({ title, html });
let toastTimer;
function toast(text) { const t = $('#toast'); t.innerHTML = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); }

// ================= Speichern =================
let saveTimer = null;
function touch(noUndoSnapshot) {
    syncTab();
    project.modified = Date.now();
    if (probe) { probe.changed(); return; } // kein Speicher im Browser: der Stand geht an probe
    clearTimeout(saveTimer);
    $('#saved').textContent = '…';
    saveTimer = setTimeout(async () => { saveTimer = null; try { await Store.putProject(project); $('#saved').textContent = 'gespeichert'; } catch (e) { $('#saved').textContent = 'nicht gespeichert!'; console.error(e); } }, 200);
}
/** Sofort speichern (beim Verlassen der Seite, App-Wechsel am iPad) */
function flushSave() { if (!saveTimer || !project) return; clearTimeout(saveTimer); saveTimer = null; Store.putProject(project).then(() => $('#saved').textContent = 'gespeichert').catch(() => { }); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
window.addEventListener('pagehide', flushSave);
// ================= Reiter: mehrere Tabellen in einem Projekt =================
// project.sheet/dfds/tasks sind die Daten des aktiven Reiters; vor dem Speichern und Wechseln zurück in project.tabs schreiben
function syncTab() { if (!project || !project.tabs) return; const t = project.tabs[project.tab]; if (!t) return; t.sheet = project.sheet; t.dfds = project.dfds; t.tasks = project.tasks; t.sel = cell; }
function loadTab(i) { project.tab = i; const t = project.tabs[i]; project.sheet = t.sheet; project.dfds = t.dfds || (t.dfds = {}); project.tasks = t.tasks || (t.tasks = {}); }
function showTab(sel) {
    undo = []; redo = []; updateHist();
    grid.cancelPick(); grid.rebuild(); grid.setMarks(new Set(Object.keys(project.dfds)));
    const t = project.tabs[project.tab], a = (sel || t.sel || 'A1').toUpperCase();
    grid.select(validCell(a) ? a : 'A1');
    renderTabs();
}
function switchTab(i, sel) { if (i === project.tab) { if (sel) grid.select(sel); return; } syncTab(); loadTab(i); showTab(sel); touch(); }
function addTab(t, sel) { syncTab(); project.tabs.push(Object.assign({ dfds: {}, tasks: {} }, t)); loadTab(project.tabs.length - 1); showTab(sel); touch(); }
/** Leerer, unberührter Reiter? Dann kann der Lernpfad ihn benutzen, statt einen neuen anzulegen */
const tabIsEmpty = t => !Object.keys(t.sheet.cells).length && !Object.keys(t.dfds || {}).length && !t.sheet.id;
function nextTabName() { let n = project.tabs.length + 1; while (project.tabs.some(t => t.name === 'Tabelle ' + n)) n++; return 'Tabelle ' + n; }
function renderTabs() {
    const box = $('#tabs'); if (!box || !project) return;
    box.innerHTML = project.tabs.map((t, i) => `<button type="button" class="tab${i === project.tab ? ' active' : ''}" data-tab="${i}" role="tab" aria-selected="${i === project.tab}" title="${i === project.tab ? 'Reiter umbenennen, zurücksetzen oder löschen' : 'Zu dieser Tabelle wechseln'}">${esc(t.name)}${i === project.tab ? '<span class="tab-more" aria-hidden="true">▾</span>' : ''}</button>`).join('')
        + '<button type="button" class="tab tab-add" data-tabadd title="Neue Tabelle" aria-label="Neue Tabelle">+</button>';
    const act = box.querySelector('.tab.active'); if (act) act.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
async function tabMenu() {
    const t = project.tabs[project.tab];
    const btns = [{ label: 'Abbrechen', value: null }, { label: 'Umbenennen', value: 'rename', primary: true }];
    if (t.origin) btns.splice(1, 0, { label: 'Neu aus dem Lernpfad laden', value: 'reset' });
    if (project.tabs.length > 1) btns.splice(1, 0, { label: 'Löschen', value: 'delete', danger: true });
    const v = await dialog({ title: `Reiter „${t.name}“`, html: `${Object.keys(t.sheet.cells).length} Zellen mit Inhalt, ${Object.keys(t.dfds || {}).length} Diagramme.`, buttons: btns });
    if (v === 'rename') { const n = await promptBox('Reiter umbenennen', t.name); if (n && n.trim()) { t.name = n.trim().slice(0, 40); renderTabs(); touch(); } }
    if (v === 'delete' && await confirmBox('Reiter löschen?', `„${esc(t.name)}“ mit Tabelle und Diagrammen wird gelöscht. Das lässt sich nicht rückgängig machen.`, 'Löschen', true)) {
        project.tabs.splice(project.tab, 1); loadTab(Math.max(0, project.tab - 1)); showTab(); touch();
    }
    if (v === 'reset' && await confirmBox('Neu laden?', `„${esc(t.name)}“ bekommt wieder den Anfangsstand aus dem Lernpfad. Deine Eingaben und Diagramme in diesem Reiter gehen verloren.`, 'Neu laden', true)) {
        project.sheet = JSON.parse(JSON.stringify(t.origin)); project.dfds = {}; project.tasks = {}; syncTab(); showTab(); touch();
    }
}
$('#tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'), add = e.target.closest('[data-tabadd]');
    if (add) { addTab({ name: nextTabName(), sheet: Store.emptySheet() }); toast('Neue Tabelle'); return; }
    if (!b) return;
    const i = +b.dataset.tab;
    if (i === project.tab) tabMenu(); else switchTab(i);
});

function snapshot() { return JSON.stringify({ sheet: project.sheet, dfds: project.dfds }); }
function pushUndo() { undo.push(snapshot()); if (undo.length > 60) undo.shift(); redo = []; updateHist(); }
function restore(s) { const o = JSON.parse(s); project.sheet = o.sheet; project.dfds = o.dfds; grid.rebuild(); showCell(cell, true); touch(); }
function updateHist() { $('#btnUndo').disabled = !undo.length; $('#btnRedo').disabled = !redo.length; }

// ================= Tabelle =================
/** Name zu einer Zelle oder einem Bereich aus der Tabelle: Spaltenkopf (Zeile 1) oder Text links in derselben Zeile */
function labelOf(ref) {
    const first = String(ref).replace(/\$/g, '').split(':')[0], p = E.parseAddr(first);
    if (!p) return '';
    const sh = new E.Sheet(project.sheet.rows, project.sheet.cols, project.sheet.cells);
    const isText = a => { const v = sh.value(a); return typeof v === 'string' && v.trim() !== '' && !sh.isFormula(a); };
    const clean = s => String(s).trim().replace(/\s+/g, ' ').slice(0, 24);
    // Spaltenkopf: lückenlos nach oben gehen; steht oben über dem Block ein Text, ist das der Kopf
    for (let r = p.r - 1; r >= 0; r--) {
        const a = E.addr(r, p.c);
        if (sh.get(a) === undefined) break;
        if (isText(a)) return clean(sh.value(a));
    }
    // sonst: nächste Textzelle links daneben (Zeilenbeschriftung)
    for (let c = p.c - 1; c >= 0; c--) { const a = E.addr(p.r, c); if (isText(a)) return clean(sh.value(a)); }
    return '';
}
const grid = Grid($('#grid'), {
    getSheet: () => project.sheet,
    commit(a, raw) {
        if (document.body.classList.contains('fp-readonly')) { toast('Nur ansehen – Änderungen werden nicht gespeichert.'); grid.refresh(); return; }
        pushUndo(); setCell(a, raw); afterSheetChange();
        probe?.formula(raw);
        // Aufgabenzelle: nach dem Prüfen auf der Zelle bleiben, solange sie nicht gelöst ist (sonst verschwinden Auftrag und Tipp)
        const t = project.tasks?.[a];
        if (t && t.target && t.mode !== 'diagramm') setTimeout(() => { checkFormulaTask(a); if (!t.done && grid.selected !== a) grid.select(a); if (lastTaskMsg) grid.say(lastTaskMsg.html, lastTaskMsg.cls); }, 0);
    },
    setMany(map) { if (document.body.classList.contains('fp-readonly')) return; pushUndo(); Object.entries(map).forEach(([a, v]) => setCell(a, v)); afterSheetChange(); },
    onSelect(a) { showCell(a); },
    onFx() { openHandbuch(txt => grid.insertText(txt)); },
    functions: DFD.F, // Autovervollständigung in der Eingabezeile
    onReroll() { if (editor.flowing) editor.stopFlow(); updateCellInfo(); },
});
/** Zellen für Ablauf und Wertschildchen: Zufallsformeln durch die Zahl ersetzen, die gerade in der Tabelle steht –
 *  sonst würfelte jede neue Rechnung neu und das Diagramm zeigte andere Werte als die Tabelle. */
function cellsNow() {
    const cells = project.sheet.cells; if (!grid.random) return cells;
    const out = Object.assign({}, cells);
    for (const [a, raw] of Object.entries(cells)) {
        if (typeof raw !== 'string' || !RANDOM_RE.test(raw)) continue;
        const v = grid.value(a);
        if (typeof v === 'number' && isFinite(v) && /^-?\d+(\.\d+)?$/.test(String(v))) out[a] = String(v).replace('.', ',');
    }
    return out;
}
/** Zahl für ein Wertschildchen: höchstens 4 Nachkommastellen (0,7283 statt 0,728274020358) */
const flowNum = v => typeof v === 'number' && isFinite(v) && !Number.isInteger(v) && Math.abs(v) >= 0.001 ? Math.round(v * 1e4) / 1e4 : v;
function setCell(a, raw) { if (raw === '' || raw === undefined || raw === null) delete project.sheet.cells[a]; else project.sheet.cells[a] = raw; }
function afterSheetChange() { grid.refresh(); updateCellInfo(); touch(); }

// ================= Diagramm =================
const editor = DFD.Editor($('#dfd'), {
    onChange(model) {
        // Das Modell ist schon geändert: für Rückgängig den Stand davor (dfdBefore) ablegen
        if (Date.now() - lastDfdUndo > 1500) {
            const dfds = Object.assign({}, project.dfds); if (dfdBefore) dfds[cell] = JSON.parse(dfdBefore); else delete dfds[cell];
            undo.push(JSON.stringify({ sheet: project.sheet, dfds })); if (undo.length > 60) undo.shift(); redo = []; updateHist();
        }
        lastDfdUndo = Date.now();
        dfdBefore = model.nodes.length ? JSON.stringify(model) : null;
        if (model.nodes.length) project.dfds[cell] = model; else delete project.dfds[cell];
        grid.setMarks(new Set(Object.keys(project.dfds)));
        touch();
    },
    labelOf,
    startPick(done, text) { ensureView('grid'); if (layoutMode() !== 'wide') showView('tabelle'); grid.startPick(ref => { done(ref); if (layoutMode() !== 'wide') showView('diagramm'); }, text); },
    pickFunction(done) { openHandbuch(name => done(name), { choose: true }); },
    cancelPick: () => grid.cancelPick(),
    /** Teilformel mit den Werten der Tabelle ausrechnen (Ablauf) */
    evalTerm(t) {
        const sh = new E.Sheet(project.sheet.rows, project.sheet.cols, Object.assign({}, cellsNow(), { __flow: t }));
        const v = sh.value('__flow');
        return { value: v, text: E.display(flowNum(v)), err: E.isErr(v) };
    },
    rangeValues(ref) {
        const sh = new E.Sheet(project.sheet.rows, project.sheet.cols, cellsNow());
        try { return E.rangeCells(String(ref).replace(/\$/g, '')).map(a => { const f = fmtOf(a), v = sh.value(a); return E.display(f ? v : flowNum(v), f); }); } catch (e) { return []; }
    },
    onFlowState(on) {
        const b = $('#btnFlow'); b.classList.toggle('active', on);
        b.querySelector('path').setAttribute('d', on ? 'M7 7h10v10H7z' : 'M8 5v14l11-7z');
        b.title = on ? 'Ablauf stoppen' : 'Ablauf: die Werte fließen durch das Diagramm'; b.setAttribute('aria-label', on ? 'Ablauf stoppen' : 'Ablauf');
    },
    onFlowDone() { grid.setHot([cell]); setTimeout(() => grid.setHot([]), 1600); },
    /** Ausgabe des Diagramms soll in eine andere Zelle: Diagramm dorthin umziehen */
    async moveOutput(ref) {
        ref = String(ref).toUpperCase();
        if (!validCell(ref)) { editor.say(`<b>${esc(ref)}</b> gibt es in dieser Tabelle nicht.`, 'bad'); return; }
        if (ref === cell) return;
        if (project.dfds[ref] && project.dfds[ref].nodes.length && !await confirmBox('Diagramm ersetzen?', `In <b>${esc(ref)}</b> gibt es schon ein Diagramm. Soll es ersetzt werden?`, 'Ersetzen', true)) { showCell(cell); return; }
        pushUndo();
        const model = JSON.parse(JSON.stringify(editor.getModel()));
        project.dfds[ref] = model; delete project.dfds[cell]; touch();
        grid.select(ref);
        editor.say(`Die Ausgabe ist jetzt <b>${esc(ref)}</b>. <b>DFD → Zelle</b> schreibt die Formel dorthin.`, 'good');
    },
});
function showCell(a, keepMsg) {
    if (editor.flowing) editor.stopFlow();
    cell = a;
    grid.cancelPick();
    const model = project.dfds[a] ? JSON.parse(JSON.stringify(project.dfds[a])) : { nodes: [], edges: [] };
    if (project.dfds[a]) project.dfds[a] = model;
    dfdBefore = project.dfds[a] ? JSON.stringify(model) : null; lastDfdUndo = 0;
    const raw = project.sheet.cells[a], isF = typeof raw === 'string' && raw.trim().startsWith('=');
    editor.setModel(model, {
        outRef: a,
        emptyHtml: isF ? `In <b>${esc(a)}</b> steht eine Formel. Tippe auf <b><i>fx</i> → DFD</b>, dann entsteht das Datenflussdiagramm.`
            : `Baue hier das Datenflussdiagramm für <b>${esc(a)}</b>: Bausteine links antippen, verbinden, dann <b>DFD → Zelle</b>.`,
    });
    updateCellInfo();
    const t = project.tasks && project.tasks[a];
    if (!keepMsg) editor.say('');
    grid.setHot([]);
}
function updateCellInfo() {
    const t = project.tasks && project.tasks[cell];
    $('#dfdCell').textContent = cell;
    const lab = labelOf(cell);
    $('#dfdCellName').textContent = lab ? lab : '';
    showTaskBar(t);
    editor.setFormulaHidden(!!(t && t.mode === 'formel' && !t.done));
    lockToCell(t);
    applyLocks();
}
/** Formel-Aufgabe (noch nicht gelöst): Die Formel schreibt man selbst – „DFD → Zelle“ ist gesperrt, sonst ließe sich ein gegebenes Diagramm einfach übernehmen */
function lockToCell(t) {
    const on = !!(t && !t.done && t.mode === 'formel') || openLocks().noCell, b = $('#btnToCell');
    b.disabled = on; b.title = on ? 'In dieser Aufgabe schreibst du die Formel selbst in die Zelle.' : '';
}
/** Sperren der offenen Aufgaben dieses Reiters (bis gelöst; in Prüfungen wird nichts „gelöst“, dort gelten sie immer):
 *  Diagramm-Aufgabe → Formelzeile der Aufgabenzelle gesperrt und „fx → DFD“ aus (sonst Formel tippen und Diagramm zeichnen lassen);
 *  Diagramm lesen (gegebenes Diagramm) oder „Sperren: fx-dfd“ → „fx → DFD“ aus (sonst ließe sich die eigene Formel am Bild nachprüfen);
 *  Diagramm lesen oder „Sperren: dfd-zelle“ → „DFD → Zelle“ in allen Zellen aus */
function openLocks() {
    const T = Object.entries(project.tasks || {}).filter(([, t]) => t && !t.done);
    return { noFx: T.some(([, t]) => t.mode === 'diagramm' || t.read || t.lock?.includes('fx-dfd')), cells: new Set(T.filter(([, t]) => t.mode === 'diagramm').map(([a]) => a)),
        // gegebenes Diagramm bzw. „Sperren: dfd-zelle“: in keiner Zelle (sonst Diagramm in eine freie Zelle verlegen oder nachbauen und die Formel ablesen)
        noCell: T.some(([, t]) => t.read || t.lock?.includes('dfd-zelle')) };
}
function applyLocks() {
    const L = openLocks(), raw = project.sheet.cells[cell], b = $('#btnToDfd');
    grid.lockCells(L.cells);
    b.disabled = L.noFx || !(typeof raw === 'string' && raw.trim().startsWith('='));
    b.title = L.noFx ? 'In dieser Aufgabe zeichnet FlowPad das Diagramm nicht selbst.' : 'Aus der Formel der Zelle das Datenflussdiagramm zeichnen';
}
function ctxFor(a) { return { raw: project.sheet.cells, rows: project.sheet.rows, cols: project.sheet.cols, cell: a, tests: project.tasks?.[a]?.tests }; }
function testText(res) {
    const s = Object.entries(res.set || {});
    return s.length ? 'Test mit ' + s.map(([c, v]) => `${c} = ${esc(v)}`).join(', ') : 'Mit den Werten der Tabelle';
}

$('#btnToDfd').addEventListener('click', async () => {
    if ($('#btnToDfd').disabled || openLocks().noFx) return;
    const raw = project.sheet.cells[cell];
    if (!(typeof raw === 'string' && raw.trim().startsWith('='))) { editor.say(`In <b>${cell}</b> steht keine Formel.`, 'bad'); return; }
    const cur = editor.getModel();
    if (cur.nodes.length && !await confirmBox('Diagramm ersetzen?', `Für <b>${esc(cell)}</b> gibt es schon ein Diagramm. Soll es durch das Diagramm der Formel <code>${esc(raw)}</code> ersetzt werden?`, 'Ersetzen')) return;
    let model;
    try { model = DFD.fromTerm(raw, { labelOf, outRef: cell, output: labelOf(cell) }); }
    catch (e) { editor.say(`Die Formel <code>${esc(raw)}</code> enthält einen Fehler und lässt sich nicht als Diagramm zeichnen.`, 'bad'); return; }
    pushUndo(); lastDfdUndo = Date.now();
    project.dfds[cell] = model; touch();
    grid.setMarks(new Set(Object.keys(project.dfds)));
    editor.setModel(model, { outRef: cell }); dfdBefore = JSON.stringify(model);
    editor.say(`Das ist das Datenflussdiagramm zu <code>${esc(raw)}</code>. Lies es von oben (Eingaben) nach unten (Ausgabe).`, 'good');
    probe?.event('fx-dfd');
    if (layoutMode() === 'narrow') showView('diagramm');
});
$('#btnToCell').addEventListener('click', () => {
    if ($('#btnToCell').disabled) return;
    ensureView('grid');
    const f = editor.formula(), model = editor.getModel();
    const err = DFD.ruleCheck(model, f);
    if (f.err || f.missing || f.cyc) { editor.say('✗ ' + (err || f.err), 'bad'); return; }
    if (project.sheet.edit && !new Set(project.sheet.edit.flatMap(r => E.rangeCells(r))).has(cell)) { editor.say(`In <b>${cell}</b> darf nichts eingetragen werden.`, 'bad'); return; }
    try { E.parse(f.text.slice(1)); } catch (e) { editor.say(`✗ Daraus entsteht keine gültige Formel: <code>${esc(f.text)}</code>`, 'bad'); return; }
    const old = project.sheet.cells[cell], oldIsF = typeof old === 'string' && old.trim().startsWith('=');
    pushUndo(); lastDfdUndo = Date.now();
    setCell(cell, f.text); afterSheetChange();
    probe?.event('dfd-zelle');
    const v = grid.value(cell), shown = esc(E.display(v, (project.sheet.fmt || {})[cell]));
    const task = project.tasks?.[cell];
    if (task && task.target) {
        const res = DFD.compare(f.text, task.target, ctxFor(cell));
        report(cell, res.ok, 'diagramm', f.text);
        if (res.ok && err) editor.say(`✓ Die Formel rechnet richtig (${cell} = <b>${shown}</b>). Aber: ${err}`, 'warn');
        else editor.say(res.ok ? `✓ Richtig! <code>${esc(f.text)}</code> steht jetzt in <b>${cell}</b> und rechnet wie verlangt (${res.sets} Tests).` :
            `✗ <code>${esc(f.text)}</code> steht jetzt in <b>${cell}</b> (= ${shown}), rechnet aber noch nicht wie verlangt. ${testText(res)}: Dein Diagramm liefert <b>${esc(E.display(res.a))}</b>, richtig wäre <b>${esc(E.display(res.b))}</b>.${DFD.swapTip(model, task.target, ctxFor(cell))}`, res.ok && !err ? 'good' : 'bad');
        return;
    }
    if (oldIsF && old.replace(/\s/g, '').toUpperCase() !== f.text.toUpperCase()) {
        const res = DFD.compare(f.text, old, ctxFor(cell));
        editor.say(res.ok ? `✓ <code>${esc(f.text)}</code> steht jetzt in <b>${cell}</b> (= <b>${shown}</b>) und rechnet genau wie die alte Formel <code>${esc(old)}</code> (${res.sets} Tests).`
            : `<code>${esc(f.text)}</code> steht jetzt in <b>${cell}</b> (= <b>${shown}</b>). Achtung: Die alte Formel <code>${esc(old)}</code> hat anders gerechnet. ${testText(res)}: neu <b>${esc(E.display(res.a))}</b>, vorher <b>${esc(E.display(res.b))}</b>. Rückgängig mit ↶.`, res.ok ? 'good' : 'warn');
        return;
    }
    editor.say(`<code>${esc(f.text)}</code> steht jetzt in <b>${cell}</b>. Ergebnis: <b>${shown}</b>.${err ? ' Aber: ' + err : ''} Ändere oben Werte und beobachte das Ergebnis.`, err ? 'warn' : 'good');
});
$('#btnCheck').addEventListener('click', () => {
    const f = editor.formula(), model = editor.getModel();
    const err = DFD.ruleCheck(model, f);
    if (err) { editor.say('✗ ' + err, 'bad'); return; }
    probe?.event('diagramm-ok');
    const task = project.tasks?.[cell], raw = project.sheet.cells[cell];
    const target = task?.target || (typeof raw === 'string' && raw.trim().startsWith('=') ? raw : null);
    if (!target) { editor.say(`Das Diagramm hält alle Regeln ein. In <b>${cell}</b> steht noch keine Formel zum Vergleichen – tippe auf <b>DFD → Zelle</b>, um es auszuprobieren.`, 'good'); return; }
    const res = DFD.compare(f.text, target, ctxFor(cell));
    if (task?.target) report(cell, res.ok, 'diagramm', f.text);
    const what = task?.target ? 'wie verlangt' : `genau wie die Formel in ${cell}`;
    if (res.ok) editor.say(`✓ Richtig! Dein Diagramm rechnet ${what} (${res.sets} Tests${task?.target ? '' : `, <code>${esc(target)}</code>`}).`, 'good');
    else {
        const cells = Object.keys(res.set || {}); grid.setHot(cells);
        editor.say(`✗ Noch nicht. ${testText(res)}: Dein Diagramm liefert <b>${esc(E.display(res.a))}</b>, ${task?.target ? 'richtig wäre' : `die Formel in ${cell} liefert`} <b>${esc(E.display(res.b))}</b>.${DFD.swapTip(model, target, ctxFor(cell))}`, 'bad');
    }
});
$('#btnDfdClear').addEventListener('click', async () => {
    if (!editor.getModel().nodes.length) return;
    if (!await confirmBox('Diagramm löschen?', `Das Diagramm für <b>${esc(cell)}</b> wird gelöscht. (Rückgängig geht mit ↶.)`, 'Löschen', true)) return;
    pushUndo(); delete project.dfds[cell]; touch(); grid.setMarks(new Set(Object.keys(project.dfds))); showCell(cell);
});
/** Arbeitsauftrag aus dem Lernpfad fest über dem Diagramm, solange die Zelle gewählt ist (zweizeilig, Tippen klappt auf) */
/* ---------- Auftragskarte: schwebend, frei verschiebbar ----------
 * Erscheint rechts oben in der passenden Ansicht (Formel → Tabelle, sonst Diagramm),
 * schmal und hochkant, damit sie wenig verdeckt. Am Griff oben lässt sie sich überall hinziehen. */
const tbState = { key: null, moved: false, mini: false };
function taskHome(t) {
    const el = t && t.mode === 'formel' ? document.querySelector('#grid .calc-scroll') : $('#dfd');
    const r = el && el.getBoundingClientRect();
    return r && r.width > 40 && r.height > 40 ? r : null;
}
function clampTaskBar() {
    const bar = $('#taskBar'); if (bar.hidden) return;
    const w = bar.offsetWidth, h = bar.offsetHeight, vw = innerWidth, vh = innerHeight;
    const x = Math.min(Math.max(4, bar.offsetLeft), vw - w - 4), y = Math.min(Math.max(4, bar.offsetTop), Math.max(4, vh - Math.min(h, 60)));
    bar.style.left = x + 'px'; bar.style.top = y + 'px';
}
function placeTaskBar() {
    const bar = $('#taskBar'); if (bar.hidden) return;
    if (tbState.moved) { clampTaskBar(); return; }
    const t = project && project.tasks?.[tbState.key ? tbState.key.split('|')[0] : cell], r = taskHome(t), w = bar.offsetWidth;
    const x = r ? r.right - w - 10 : innerWidth - w - 12, y = r ? r.top + 10 : 60;
    bar.style.left = Math.max(4, x) + 'px'; bar.style.top = Math.max(4, y) + 'px';
    if (r) bar.style.maxHeight = Math.max(140, Math.min(innerHeight * 0.6, innerHeight - y - 10)) + 'px'; else bar.style.maxHeight = '';
}
function showTaskBar(t) {
    const bar = $('#taskBar');
    if (!t) { bar.hidden = true; bar.innerHTML = ''; return; }
    const tc = Object.keys(project.tasks || {}).find(k => project.tasks[k] === t) || cell;
    const key = tc + '|' + (t.mode || '') + '|' + (t.title || '');
    if (t.done && t.closed) { bar.hidden = true; bar.innerHTML = ''; return; }
    if (key !== tbState.key) { tbState.key = key; tbState.moved = false; tbState.mini = false; }
    bar.hidden = false;
    bar.classList.toggle('done', !!t.done); bar.classList.toggle('mini', tbState.mini);
    const what = t.mode === 'formel' ? 'Formel' : t.mode === 'diagramm' ? 'Diagramm' : 'Aufgabe';
    bar.innerHTML = `<div class="tb-grip" title="Ziehen zum Verschieben" aria-hidden="true"><span></span></div>`
        + `<div class="tb-btns"><button type="button" class="tb-fold" aria-label="${tbState.mini ? 'Auftrag aufklappen' : 'Auftrag zuklappen'}">${tbState.mini ? '▾' : '▴'}</button>`
        + `${t.done ? '<button type="button" class="tb-close" aria-label="Auftrag schließen" title="Schließen">✕</button>' : ''}</div>`
        + `<div class="tb-head"><span class="tb-ic" aria-hidden="true">${t.done ? '✓' : '🎯'}</span><b>${esc(t.title || 'Aufgabe')}</b></div>`
        + `<div class="tb-body"><div class="tb-kind">${what} für ${esc(tc)}${t.done ? ' · geschafft' : ''}</div>${t.prompt ? `<div class="tb-prompt">${t.prompt}</div>` : ''}${t.hint && !t.done ? `<div class="tb-hint">💡 ${t.hint}</div>` : ''}</div>`;
    requestAnimationFrame(placeTaskBar);
}
(() => {
    const bar = $('#taskBar'); let drag = null;
    bar.addEventListener('click', ev => {
        if (ev.target.closest('.tb-close')) {
            const t = project.tasks?.[(tbState.key || '').split('|')[0]];
            if (t && t.done) { t.closed = true; touch(); }
            bar.hidden = true; bar.innerHTML = ''; return;
        }
        if (!ev.target.closest('.tb-fold')) return;
        tbState.mini = !tbState.mini; const t = project.tasks?.[(tbState.key || '').split('|')[0]]; if (t) showTaskBar(t);
    });
    bar.addEventListener('pointerdown', ev => {
        if (!ev.target.closest('.tb-grip, .tb-head')) return;
        ev.preventDefault();
        drag = { id: ev.pointerId, dx: ev.clientX - bar.offsetLeft, dy: ev.clientY - bar.offsetTop };
        try { bar.setPointerCapture(ev.pointerId); } catch (e) { }
        bar.classList.add('dragging');
    });
    bar.addEventListener('pointermove', ev => {
        if (!drag || ev.pointerId !== drag.id) return;
        tbState.moved = true;
        bar.style.left = (ev.clientX - drag.dx) + 'px'; bar.style.top = (ev.clientY - drag.dy) + 'px'; clampTaskBar();
    });
    const end = ev => { if (drag && ev.pointerId === drag.id) { drag = null; bar.classList.remove('dragging'); } };
    bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
    window.addEventListener('resize', () => requestAnimationFrame(placeTaskBar));
    const ro = new ResizeObserver(() => placeTaskBar());
    ['#gridPane', '#dfdPane', '#left'].forEach(s => { const el = document.querySelector(s); if (el) ro.observe(el); });
})();
$('#btnFlow').addEventListener('click', () => { if (!editor.flowing) probe?.event('ablauf'); editor.runFlow(); });
// Diagrammkopf: Passt er nicht in eine Zeile, zeigen „fx → DFD“ und „DFD → Zelle“ nur ihre Symbole
(() => {
    const head = document.querySelector('.dfd-head'); if (!head) return;
    const wrapped = () => { const kids = [...head.querySelectorAll('.dfd-cellinfo, #btnToDfd, #btnToCell, #btnFlow, #btnCheck, .dfd-tools')].filter(e => e.offsetParent); return kids.some(e => e.offsetTop > kids[0].offsetTop + 6); };
    const fitHead = () => { head.classList.remove('compact'); if (wrapped()) head.classList.add('compact'); };
    new ResizeObserver(fitHead).observe(head);
    window.addEventListener('resize', fitHead);
})();
$('#btnZoomIn').addEventListener('click', () => editor.zoomBy(1.2));
$('#btnZoomOut').addEventListener('click', () => editor.zoomBy(1 / 1.2));
$('#btnZoomFit').addEventListener('click', () => editor.fit());

/** Formel direkt in die Zelle geschrieben: mit einer Aufgabe vergleichen */
/** Zahlenformat einer Zelle (fmt-Einträge dürfen Bereiche sein, z. B. „D2:E4“) */
function fmtOf(a) { const f = project.sheet.fmt || {}; if (f[a]) return f[a]; for (const k in f) { try { if (k.includes(':') && E.rangeCells(k).includes(a)) return f[k]; } catch (e) { } } return undefined; }
let lastTaskMsg = null;
function checkFormulaTask(a) {
    lastTaskMsg = null;
    const task = project.tasks?.[a], raw = project.sheet.cells[a];
    if (!task || !task.target || task.mode === 'diagramm') return;
    const fmt = fmtOf(a);
    // Erwartetes Ergebnis mit den Werten der Tabelle (für den Tipp)
    const want = E.display(new E.Sheet(project.sheet.rows, project.sheet.cols, Object.assign({}, project.sheet.cells, { [a]: task.target })).value(a), fmt);
    const tip = `Tipp: In ${a} soll mit den Werten der Tabelle <b>${esc(want)}</b> herauskommen.`;
    if (!(typeof raw === 'string' && raw.trim().startsWith('='))) {
        if (raw === undefined || raw === '') return;
        task.hint = tip; showTaskBar(task); touch();
        report(a, false, 'formel', raw);
        lastTaskMsg = { html: `✗ In ${a} steht noch keine Formel. Eine Formel beginnt mit <b>=</b> – das Ergebnis selbst ausrechnen und eintippen gilt nicht.`, cls: 'bad' };
        grid.say(`✗ In ${a} steht noch keine Formel. Eine Formel beginnt mit <b>=</b> – das Ergebnis selbst ausrechnen und eintippen gilt nicht.`, 'bad');
        return;
    }
    const res = DFD.compare(raw, task.target, ctxFor(a));
    if (res.ok) delete task.hint; else task.hint = Object.keys(res.set || {}).length ? `Tipp: Mit den Werten der Tabelle stimmt es – aber nicht bei anderen Werten. ${testText(res)}: <b>${esc(E.display(res.a, fmt))}</b> statt <b>${esc(E.display(res.b, fmt))}</b>. Prüfe, ob du die richtigen Zellen verwendest.` : tip;
    report(a, res.ok, 'formel', raw);
    showTaskBar(task);
    lastTaskMsg = { html: res.ok ? `✓ Richtig! <code>${esc(raw)}</code> rechnet wie verlangt.` : `✗ <code>${esc(raw)}</code> rechnet noch nicht wie verlangt – oben in der Aufgabe steht ein Tipp.`, cls: res.ok ? 'good' : 'bad' };
    grid.say(lastTaskMsg.html, lastTaskMsg.cls);
}
function report(a, ok, how, formula) {
    const t = project.tasks?.[a]; if (t) { t.done = t.done || ok; touch(); if (a === cell) { showTaskBar(t); editor.setFormulaHidden(t.mode === 'formel' && !t.done); } lockToCell(project.tasks?.[cell]); applyLocks(); }
    postToLernpfad({ type: 'flowpad-result', cell: a, ok, how, formula, task: t?.id });
    probe?.reported();
}

// ================= Lernpfad =================
let frame = null, editorOpen = false;
/** Lernpfad-Bereich belegt? (eingebetteter Lernpfad oder der Lernpfad-Editor PathFinder) */
const hasLp = () => !!project?.lernpfadHtml || editorOpen;
/** Lehrkraft: schwebender gelber Stift im Lernpfad – schaltet den geöffneten Lernpfad in den Bearbeiten-Modus */
function editPencil() {
    const b = document.createElement('button');
    b.className = 'lp-edit-fab'; b.title = 'Lernpfad bearbeiten (nur Lehrkraft)'; b.setAttribute('aria-label', 'Lernpfad bearbeiten');
    b.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
    b.onclick = () => openLernpfadEditor();
    return b;
}
async function openLernpfadEditor() {
    if (project.lernpfadHtml && !pathfinderDoc(project.lernpfadHtml)
        && !await confirmBox('Lernpfad bearbeiten', 'Dieser Lernpfad wurde nicht mit PathFinder erstellt und lässt sich (noch) nicht direkt bearbeiten. Den Editor trotzdem öffnen, z. B. um einen neuen Lernpfad zu bauen oder einen umgewandelten zu öffnen? Erst „Fertig“ ersetzt den Lernpfad des Projekts.', 'Editor öffnen')) return;
    editorOpen = true; showLernpfad();
    setViews({ lernpfad: true }); if (layoutMode() !== 'wide') showView('lernpfad');
}
/** PathFinder-Dokument aus einem eingebetteten Lernpfad holen (zum Weiterbearbeiten im Editor) */
function pathfinderDoc(html) {
    // ohne regulären Ausdruck über die ganze Seite: Lernpfade können mehrere MB groß sein (Safari bricht dann ab)
    const s = String(html || "");
    for (const id of ["pf-doc-app", "pf-doc"]) {
        const tag = `<script type="application/json" id="${id}">`, a = s.indexOf(tag);
        if (a < 0) continue;
        const b = s.indexOf("</script>", a + tag.length);
        if (b < 0) continue;
        try { return JSON.parse(s.slice(a + tag.length, b)); } catch (e) { }
    }
    return null;
}
function showLernpfad() {
    const has = hasLp();
    document.body.classList.toggle('has-lp', has);
    const host = $('#lernpfad'); host.innerHTML = '';
    frame = null;
    if (editorOpen) {
        // Der Editor kommt vom selben Server wie FlowPad und speichert seine Entwürfe selbst im Browser
        frame = document.createElement('iframe');
        frame.setAttribute('title', 'Lernpfad-Editor');
        frame.src = 'editor/entwurf.html?in=flowpad';
        host.appendChild(frame);
        $('#lpTitle').textContent = 'Lernpfad-Editor';
    } else if (has) {
        frame = document.createElement('iframe');
        frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals');
        frame.setAttribute('title', 'Lernpfad');
        frame.srcdoc = withBridge(project.lernpfadHtml, project.lernpfadState || '{}', scormStub());
        host.appendChild(frame);
        if (isTeacher()) host.appendChild(editPencil());
        $('#lpTitle').textContent = project.lernpfadTitle || titleOf(project.lernpfadHtml) || 'Lernpfad';
    }
    $('#drawerLpRemove').hidden = !project.lernpfadHtml;
    $('#drawerLpEdit span').textContent = editorOpen ? 'Lernpfad-Editor schließen' : (pathfinderDoc(project.lernpfadHtml) ? 'Lernpfad bearbeiten (PathFinder)' : 'Lernpfad-Editor (PathFinder)');
    applyLayout();
}
function postToLernpfad(msg) { try { frame && frame.contentWindow && frame.contentWindow.postMessage(msg, '*'); } catch (e) { } }
window.addEventListener('message', async ev => {
    if (!frame || ev.source !== frame.contentWindow) return;
    const m = ev.data; if (!m || typeof m !== 'object') return;
    if (m.type === 'flowpad-scorm') { scormMessage(m); return; }
    if (m.type === 'flowpad-lernpfad-storage') { project.lernpfadState = JSON.stringify(m.state || {}); touch(); return; }
    if (editorOpen && m.type === 'pf-editor-ready') { const d = pathfinderDoc(project.lernpfadHtml); if (d) postToLernpfad({ type: 'pf-open', doc: d }); return; }
    if (editorOpen && m.type === 'pf-editor-close') { editorOpen = false; showLernpfad(); return; }
    if (editorOpen && m.type === 'flowpad-set-lernpfad' && typeof m.html === 'string') {
        project.lernpfadHtml = m.html; project.lernpfadTitle = String(m.title || titleOf(m.html) || 'Lernpfad').slice(0, 80); project.lernpfadState = '{}';
        editorOpen = false; touch(); showLernpfad(); toast('Lernpfad ins Projekt übernommen – so sehen ihn die Schüler'); return;
    }
    if (m.type !== 'flowpad') return;
    try { await lernpfadAction(m); } catch (e) { console.error(e); toast('Lernpfad: ' + esc(e.message || e)); }
});
const validCell = a => typeof a === 'string' && !!E.parseAddr(a.toUpperCase()) && E.parseAddr(a.toUpperCase()).c < project.sheet.cols && E.parseAddr(a.toUpperCase()).r < project.sheet.rows;
async function lernpfadAction(m) {
    if (m.action === 'sheet') {
        // Jede Tabelle aus dem Lernpfad bekommt einen eigenen Reiter. Gibt es ihn schon (gleiche id), wird nur gewechselt – der Stand bleibt.
        const cells = m.cells && typeof m.cells === 'object' ? Object.fromEntries(Object.entries(m.cells).map(([k, v]) => [k.toUpperCase(), String(v)])) : {};
        const id = m.id || (m.title ? 'titel:' + m.title : null);
        const start = String(m.select || m.start || 'A1').toUpperCase();
        const ex = id ? project.tabs.findIndex(t => t.sheet && t.sheet.id === id) : -1;
        if (ex >= 0) {
            switchTab(ex, start);
            toast(`„${esc(project.tabs[ex].name)}“ geöffnet – dein Stand ist noch da`);
            if (m.show && layoutMode() !== 'wide') showView('tabelle');
        if (m.ansichten || m.views) setViews(m.ansichten || m.views); else ensureView('grid');
            return 'existing';
        }
        const maxR = Math.max(0, ...Object.keys(cells).map(a => (E.parseAddr(a) || { r: 0 }).r + 1)), maxC = Math.max(0, ...Object.keys(cells).map(a => (E.parseAddr(a) || { c: 0 }).c + 1));
        const sheet = { rows: Math.min(200, Math.max(+m.rows || 0, maxR + 3, 12)), cols: Math.min(26, Math.max(+m.cols || 0, maxC + 1, 6)), cells, widths: m.widths, fmt: m.fmt, styles: m.styles, edit: m.edit && m.edit.length ? m.edit : (Array.isArray(m.edit) ? [] : undefined), id };
        const tab = { name: String(m.title || nextTabName()).slice(0, 40), sheet, dfds: {}, tasks: {}, origin: JSON.parse(JSON.stringify(sheet)) };
        if (tabIsEmpty(project.tabs[project.tab]) ) { Object.assign(project.tabs[project.tab], tab); loadTab(project.tab); showTab(start); touch(); }
        else addTab(tab, start);
        toast(`Neuer Reiter „${esc(tab.name)}“`);
        if (m.show && layoutMode() !== 'wide') showView('tabelle');
        if (m.ansichten || m.views) setViews(m.ansichten || m.views); else ensureView('grid');
        return 'new';
    }
    if (m.action === 'task') {
        const a = String(m.cell || '').toUpperCase();
        if (!validCell(a)) throw new Error(`„${m.cell}“ ist keine Zelle dieser Tabelle.`);
        const made = m.cells ? await lernpfadAction({ action: 'sheet', id: m.id, cells: m.cells, rows: m.rows, cols: m.cols, widths: m.widths, fmt: m.fmt, styles: m.styles, edit: m.edit, title: m.sheetTitle, select: a }) : null;
        project.tasks = project.tasks || {};
        project.tasks[a] = { id: m.id, target: m.target, title: m.title, prompt: m.prompt, mode: m.mode, tests: Array.isArray(m.tests) ? m.tests : undefined, ...(m.read ? { read: true } : {}), ...(Array.isArray(m.lock) && m.lock.length ? { lock: m.lock.map(String) } : {}) };
        if (m.dfd === 'leer' && made !== 'existing' && project.dfds[a]) { pushUndo(); delete project.dfds[a]; grid.setMarks(new Set(Object.keys(project.dfds))); }
        touch();
        grid.select(a);
        if (layoutMode() !== 'wide') showView(m.mode === 'formel' ? 'tabelle' : 'diagramm');
        if (m.ansichten || m.views) setViews(m.ansichten || m.views); // ausdrücklich gesetzte Ansichten gelten (probe: Diagramm nur bei Diagramm-Aufgaben)
        else ensureView(m.mode === 'formel' ? 'grid' : 'dfd');
        return;
    }
    if (m.action === 'getSheet') {
        // Der Lernpfad prüft selbst (z. B. die Regeln seiner Mini-Tabellen) und bekommt dafür die Zellen
        syncTab();
        const t = m.id ? project.tabs.find(x => x.sheet.id === m.id) : project.tabs[project.tab];
        postToLernpfad({ type: 'flowpad-sheet', req: m.req, id: t ? t.sheet.id || null : null, name: t ? t.name : '', sel: t === project.tabs[project.tab] ? cell : null, cells: t ? Object.assign({}, t.sheet.cells) : {}, rows: t ? t.sheet.rows : 0, cols: t ? t.sheet.cols : 0 });
        return;
    }
    if (m.action === 'say') {
        const html = esc(String(m.text || '')).replace(/&lt;(\/?)(b|code|i)&gt;/g, '<$1$2>');
        grid.say(html, m.ok === true ? 'good' : m.ok === false ? 'bad' : '');
        toast(html);
        return;
    }
    if (m.action === 'xlsx') {
        // Excel-Vorlage aus dem Lernpfad übernehmen
        const bin = atob(String(m.data || '')), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const ex = m.id ? project.tabs.findIndex(t => t.sheet.id === m.id) : -1;
        if (ex >= 0) { switchTab(ex); toast(`„${esc(project.tabs[ex].name)}“ geöffnet – dein Stand ist noch da`); }
        else {
            const s = await xlsxToSheet(bytes);
            const sheet = { rows: Math.max(20, s.rows + 5), cols: Math.min(26, Math.max(8, s.cols + 1)), cells: s.cells, id: m.id };
            const tab = { name: String(m.name || 'Vorlage').replace(/\.xlsx$/i, '').slice(0, 40), sheet, dfds: {}, tasks: {}, origin: JSON.parse(JSON.stringify(sheet)) };
            if (tabIsEmpty(project.tabs[project.tab])) { Object.assign(project.tabs[project.tab], tab); loadTab(project.tab); showTab(); touch(); } else addTab(tab);
            toast(`„${esc(m.name || 'Vorlage')}“ geladen${s.sheets && s.sheets.length > 1 ? ` (Blatt „${esc(s.title)}“)` : ''}`);
        }
        if (layoutMode() !== 'wide') showView('tabelle');
        ensureView('grid');
        return;
    }
    if (m.action === 'views' || m.action === 'ansichten') { setViews(m); return; }
    if (m.action === 'select') { const a = String(m.cell || '').toUpperCase(); if (validCell(a)) { grid.select(a); if (layoutMode() !== 'wide') showView('tabelle'); ensureView('grid'); } return; }
    if (m.action === 'dfd') {
        const a = String(m.cell || cell).toUpperCase(); if (!validCell(a)) return;
        const term = m.term || project.sheet.cells[a]; if (!term) return;
        grid.select(a);
        pushUndo(); project.dfds[a] = DFD.fromTerm(term, { labelOf, outRef: a, output: labelOf(a) }); touch();
        grid.setMarks(new Set(Object.keys(project.dfds))); showCell(a);
        if (layoutMode() !== 'wide') showView('diagramm');
        ensureView('dfd');
        return;
    }
}

// ================= Ansichten / Layout =================
const layoutMode = () => innerWidth >= 900 ? 'wide' : innerWidth >= 600 ? 'medium' : 'narrow';
let view = 'tabelle';
function showView(v) { view = v; applyLayout(); }
function applyLayout() {
    const mode = layoutMode(), has = hasLp();
    document.body.dataset.layout = mode;
    if (!has && view === 'lernpfad') view = 'tabelle';
    // medium: Tabelle+Diagramm zusammen, Lernpfad als eigene Ansicht
    if (mode === 'medium' && view === 'diagramm') view = 'tabelle';
    document.body.dataset.view = view;
    document.querySelectorAll('#bottomnav [data-view]').forEach(b => { b.classList.toggle('active', b.dataset.view === view || (mode === 'medium' && b.dataset.view === 'tabelle' && view !== 'lernpfad')); b.hidden = (b.dataset.view === 'lernpfad' && !has) || (mode === 'medium' && b.dataset.view === 'diagramm'); });
    $('#bottomnav').hidden = mode === 'wide' || (!has && mode === 'medium');
    document.body.classList.toggle('lefty', lefty());
    $('#leftySwitch').setAttribute('aria-checked', String(lefty()));
    // Ansichten ein-/ausblenden (Querformat): Tabelle, Diagramm, Lernpfad
    const wide = mode === 'wide';
    const showLp = has && pref.get('lpCollapsed', '0') !== '1';
    let showGrid = pref.get('showGrid', '1') === '1', showDfd = pref.get('showDfd', '1') === '1';
    if (!showGrid && !showDfd && !showLp) showGrid = showDfd = true;   // nie alles aus
    document.body.classList.toggle('lp-collapsed', wide && has && !showLp);
    // Tabelle/Diagramm ausblenden geht auch hochkant (iPad); nur am Handy gibt es je eine Ansicht
    const side = mode !== 'narrow';
    if (side && !wide && !showGrid && !showDfd) showGrid = showDfd = true;
    document.body.classList.toggle('hide-grid', side && !showGrid);
    document.body.classList.toggle('hide-dfd', side && !showDfd);
    document.body.classList.toggle('hide-left', wide && !showGrid && !showDfd);
    $('#tgGrid').setAttribute('aria-pressed', String(showGrid));
    $('#tgDfd').setAttribute('aria-pressed', String(showDfd));
    $('#tgLp').setAttribute('aria-pressed', String(showLp)); $('#tgLp').disabled = !has;
    $('#tgLp').title = has ? 'Lernpfad zeigen/ausblenden' : 'Dieses Projekt hat keinen Lernpfad';
    const ratio = +pref.get('split', '0.45');
    document.documentElement.style.setProperty('--split', String(Math.max(0.2, Math.min(0.8, ratio))));
    document.documentElement.style.setProperty('--vsplit', String(Math.max(0.25, Math.min(0.75, +pref.get('vsplit', '0.5')))));
    applyLpWidth();
    setTimeout(() => editor.fit(), 30);
}
window.addEventListener('resize', () => applyLayout());
// ---------- Lefty und Breite des Lernpfads (vgl. JPad) ----------
/** Standard (Rechtshänder): Lernpfad links, Tabelle und Diagramm rechts; „Lefty“ (flowpad.lefty = 1): gespiegelt, Lernpfad rechts */
const lefty = () => pref.get('lefty', '0') === '1';
$('#leftySwitch').addEventListener('click', () => { pref.set('lefty', lefty() ? '0' : '1'); applyLayout(); });
/** Breite des Lernpfads als Anteil der Arbeitsfläche (flowpad.lpW); ohne Wert 38 % (früher „breit“: 52 %) – nie unter 300 px, Tabelle mind. 380 px */
function applyLpWidth(f) {
    if (f === undefined) { f = +pref.get('lpW', ''); if (!(f > 0 && f < 1)) f = pref.get('lpWide', '0') === '1' ? 0.52 : null; }
    document.documentElement.style.setProperty('--lp-w', f == null ? '38%' : `${(f * 100).toFixed(2)}%`);
    placeLpSplitSoon();
}
let lpSplitFrame = 0;
function placeLpSplitSoon() { cancelAnimationFrame(lpSplitFrame); lpSplitFrame = requestAnimationFrame(placeLpSplit); }
/** Griff mittig in die Lücke zwischen Lernpfad und Tabelle setzen (nur nebeneinander, beide sichtbar) */
function placeLpSplit() {
    const h = $('#lpSplit'), ws = $('.workspace'), lp = $('#lpPane').getBoundingClientRect(), le = $('#left').getBoundingClientRect();
    const show = document.body.dataset.layout === 'wide' && hasLp() && !document.body.classList.contains('lp-collapsed') && !document.body.classList.contains('hide-left') && lp.width > 0 && le.width > 0;
    h.hidden = !show; if (!show) return;
    const w = ws.getBoundingClientRect(), x = lp.left < le.left ? (lp.right + le.left) / 2 : (le.right + lp.left) / 2;
    h.style.left = (x - w.left) + 'px'; h.style.top = (lp.top - w.top) + 'px'; h.style.height = lp.height + 'px';
}
(() => {
    const h = $('#lpSplit'), ws = $('.workspace'); let drag = null, frac = null, lastTap = 0;
    const fracAt = x => {
        const w = ws.getBoundingClientRect(), cs = getComputedStyle(ws), left = w.left + parseFloat(cs.paddingLeft), right = w.right - parseFloat(cs.paddingRight), inner = right - left;
        const lpLeft = $('#lpPane').getBoundingClientRect().left < $('#left').getBoundingClientRect().left;
        const lpW = (lpLeft ? x - left : right - x) - 4; // halbe Lücke
        return Math.max(300, Math.min(inner - 8 - 380, lpW)) / inner;
    };
    h.addEventListener('pointerdown', e => {
        e.preventDefault();
        const now = Date.now();
        if (now - lastTap < 350) { pref.set('lpW', ''); pref.set('lpWide', '0'); applyLpWidth(); setTimeout(() => editor.fit(), 30); lastTap = 0; return; } // Doppeltippen: Standardbreite
        lastTap = now; drag = e.pointerId; h.setPointerCapture(e.pointerId); ws.classList.add('is-resizing');
    });
    h.addEventListener('pointermove', e => { if (drag == null || e.pointerId !== drag) return; frac = fracAt(e.clientX); applyLpWidth(frac); });
    const end = e => {
        if (drag == null || e.pointerId !== drag) return;
        drag = null; ws.classList.remove('is-resizing');
        if (frac != null) pref.set('lpW', String(frac));
        frac = null; editor.fit();
    };
    h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
})();
document.querySelectorAll('#bottomnav [data-view]').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
$('#btnLpCollapse').addEventListener('click', e => { e.stopPropagation(); toggleView('lp'); });
/**
 * Ansichten setzen (z. B. vom Lernpfad): { tabelle, diagramm, lernpfad } – fehlende Angaben bleiben, wie sie sind.
 * Im Hochformat wird zur passenden Ansicht gewechselt.
 */
function setViews(v) {
    const has = hasLp(), pick = (...k) => { for (const x of k) if (typeof v[x] === 'boolean') return v[x]; return undefined; };
    const g = pick('tabelle', 'grid'), d = pick('diagramm', 'dfd'), l = pick('lernpfad', 'lp');
    if (g !== undefined) pref.set('showGrid', g ? '1' : '0');
    if (d !== undefined) pref.set('showDfd', d ? '1' : '0');
    if (l !== undefined && has) pref.set('lpCollapsed', l ? '0' : '1');
    if (layoutMode() === 'narrow') { if (g === false && d) showView('diagramm'); else if (g) showView('tabelle'); }
    else if (layoutMode() === 'medium' && (g || d)) showView('tabelle');
    applyLayout();
}
/** Eine Ansicht sicher einblenden (z. B. Tabelle nach „DFD → Zelle“) */
function ensureView(which) {
    if (layoutMode() === 'narrow') { if (which === 'grid') showView('tabelle'); return; }
    if (layoutMode() === 'medium' && view === 'lernpfad') showView('tabelle');
    const key = which === 'grid' ? 'showGrid' : 'showDfd';
    if (pref.get(key, '1') !== '1') { pref.set(key, '1'); applyLayout(); }
}
/** Ansicht umschalten; mindestens eine bleibt sichtbar */
function toggleView(which) {
    const has = hasLp();
    const st = { grid: pref.get('showGrid', '1') === '1', dfd: pref.get('showDfd', '1') === '1', lp: has && pref.get('lpCollapsed', '0') !== '1' };
    st[which] = !st[which];
    if (!st.grid && !st.dfd && (!st.lp || layoutMode() !== 'wide')) { toast(layoutMode() === 'wide' ? 'Eine Ansicht bleibt immer sichtbar.' : 'Tabelle oder Diagramm bleibt immer sichtbar.'); return; }
    pref.set('showGrid', st.grid ? '1' : '0'); pref.set('showDfd', st.dfd ? '1' : '0'); if (has) pref.set('lpCollapsed', st.lp ? '0' : '1');
    applyLayout();
}
$('#tgGrid').addEventListener('click', () => toggleView('grid'));
$('#tgDfd').addEventListener('click', () => toggleView('dfd'));
$('#tgLp').addEventListener('click', () => toggleView('lp'));
// eingeklappt: Tippen auf die schmale Leiste klappt wieder auf

// Trennlinie zwischen Tabelle und Diagramm verschieben
(() => {
    const sp = $('#splitter'); let drag = null;
    sp.addEventListener('pointerdown', e => { e.preventDefault(); drag = { y0: e.clientY, h: $('#left').getBoundingClientRect() }; sp.setPointerCapture(e.pointerId); sp.classList.add('active'); });
    // senkrecht geteilt (Lernpfad eingeklappt): links/rechts ziehen, sonst oben/unten
    const vertical = () => document.body.classList.contains('lp-collapsed') && document.body.dataset.layout === 'wide';
    sp.addEventListener('pointermove', e => {
        if (!drag) return;
        if (vertical()) { const r = (e.clientX - drag.h.left) / drag.h.width; document.documentElement.style.setProperty('--vsplit', String(Math.max(0.25, Math.min(0.75, r)))); }
        else { const r = (e.clientY - drag.h.top) / drag.h.height; document.documentElement.style.setProperty('--split', String(Math.max(0.2, Math.min(0.8, r)))); }
    });
    const end = e => {
        if (!drag) return; drag = null; sp.classList.remove('active');
        const cs = getComputedStyle(document.documentElement);
        if (vertical()) pref.set('vsplit', cs.getPropertyValue('--vsplit').trim()); else pref.set('split', cs.getPropertyValue('--split').trim());
        editor.fit();
    };
    sp.addEventListener('pointerup', end); sp.addEventListener('pointercancel', end);
})();

// ================= Projekte =================
async function openProject(p, opts) {
    project = Store.normalizeProject(p);
    if (!project.id) project.id = Store.newProject().id;
    if (!probe) pref.set('last', project.id);
    $('#projectName').textContent = project.name;
    document.title = project.name + ' · FlowPad';
    showTab(project.tabs[project.tab].sel);
    editorOpen = false;
    view = project.lernpfadHtml && layoutMode() !== 'wide' ? 'lernpfad' : 'tabelle';
    showLernpfad();
    if (!opts || !opts.noSave) await Store.putProject(project).catch(() => { });
    $('#saved').textContent = 'gespeichert';
    renderProjectList();
    if (typeof showTeacherCode === 'function') showTeacherCode();
}
async function createProject(name) { const p = Store.newProject(name); await openProject(p); return p; }
function fileName(ext) { return (project.name || 'FlowPad').replace(/[\\/:*?"<>|]+/g, ' ').trim() + ext; }
async function deliver(blob, name) {
    const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function shareFile(blob, name) {
    const file = new File([blob], name, { type: blob.type || 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    deliver(blob, name);
}
const projectBlob = () => { syncTab(); return new Blob([Store.projectFile(project)], { type: 'application/json' }); };
function pickFile(accept) {
    return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => res(i.files[0] || null); i.click(); });
}
async function openFromBytes(bytes, name) {
    if (/\.xlsx$/i.test(name) || (isZip(bytes) && !/\.zip$/i.test(name))) {
        const s = await xlsxToSheet(bytes);
        const p = Store.newProject(name.replace(/\.xlsx$/i, ''));
        p.sheet = { rows: Math.max(20, s.rows + 5), cols: Math.min(26, Math.max(8, s.cols + 1)), cells: s.cells };
        await openProject(p); toast('Excel-Datei geöffnet'); return;
    }
    const text = new TextDecoder().decode(bytes);
    const p = Store.normalizeProject(JSON.parse(text));
    p.id = Store.newProject().id; p.name = p.name || name.replace(/\.(flowpad\.)?json$/i, '');
    await openProject(p); toast('Projekt geöffnet');
}

async function renderProjectList() {
    const list = await Store.listProjects().catch(() => []);
    $('#projectList').innerHTML = list.map(p => `<li class="${p.id === project?.id ? 'current' : ''}"><button type="button" data-open="${p.id}"><b>${esc(p.name)}</b><span>${new Date(p.modified).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}${p.lernpfad ? ' · Lernpfad' : ''}</span></button>
      <button type="button" class="iconbtn small" data-dup="${p.id}" title="Duplizieren" aria-label="Duplizieren">⧉</button><button type="button" class="iconbtn small" data-del="${p.id}" title="Löschen" aria-label="Löschen">✕</button></li>`).join('');
}
$('#projectList').addEventListener('click', async e => {
    const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]'), u = e.target.closest('[data-dup]');
    if (o) { const p = await Store.getProject(o.dataset.open); if (p) { await openProject(p, { noSave: true }); closeDrawer(); } }
    if (u) { const p = await Store.getProject(u.dataset.dup); if (p) { const q = JSON.parse(JSON.stringify(p)); q.id = Store.newProject().id; q.name = p.name + ' (Kopie)'; q.modified = Date.now(); delete q.source; await Store.putProject(q); renderProjectList(); } }
    if (d) {
        const p = await Store.getProject(d.dataset.del); if (!p) return;
        if (!await confirmBox('Projekt löschen?', `„${esc(p.name)}“ wird von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.`, 'Löschen', true)) return;
        await Store.deleteProject(p.id);
        if (p.id === project.id) { const rest = await Store.listProjects(); if (rest.length) await openProject(await Store.getProject(rest[0].id), { noSave: true }); else await createProject(); }
        renderProjectList();
    }
});

/** Lernpfad- oder Projektadresse öffnen. Gleiche Adresse → eigenes Projekt mit Stand; Demo → immer frische Kopie. */
async function openLink(url, kind, fresh) {
    const abs = new URL(url, location.href).href;
    if (!fresh) {
        const mine = (await Store.listProjects()).find(p => p.source === abs);
        if (mine) { await openProject(await Store.getProject(mine.id), { noSave: true }); return; }
    }
    $('#loading').hidden = false;
    try {
        const r = await loadLernpfadUrl(abs);
        let p;
        if (r.kind === 'project') { p = Store.normalizeProject(JSON.parse(r.text)); p.id = Store.newProject().id; p.name = p.name || r.name; }
        else {
            if (kind === 'projekt') throw new Error(`„${url}“ ist keine Projektdatei.`);
            p = Store.newProject(r.name); p.lernpfadHtml = r.html; p.lernpfadTitle = r.name;
        }
        p.source = abs; p.modified = Date.now();
        await openProject(p);
    } finally { $('#loading').hidden = true; }
}

// ================= Menü =================
const drawer = $('#drawer');
function openDrawer() { renderProjectList(); drawer.classList.add('open'); drawer.inert = false; $('#drawerBackdrop').classList.add('show'); }
function closeDrawer() { drawer.classList.remove('open'); drawer.inert = true; $('#drawerBackdrop').classList.remove('show'); }
$('#btnMenu').addEventListener('click', openDrawer);
$('#drawerClose').addEventListener('click', closeDrawer);
$('#drawerBackdrop').addEventListener('click', closeDrawer);
const on = (id, fn) => $(id).addEventListener('click', async () => { try { await fn(); } catch (e) { console.error(e); alertBox('Das hat nicht geklappt', esc(e.message || String(e))); } });

on('#drawerNew', async () => { const n = await promptBox('Neues Projekt', '', 'Name des Projekts'); if (n === null) return; await createProject(n.trim() || 'Neues Projekt'); closeDrawer(); });
on('#drawerOpen', async () => { const f = await pickFile('.json,.flowpad,.xlsx,application/json'); if (!f) return; await openFromBytes(new Uint8Array(await f.arrayBuffer()), f.name); closeDrawer(); });
on('#drawerSave', async () => { await deliver(projectBlob(), fileName('.flowpad.json')); });
on('#btnSave', async () => { await deliver(projectBlob(), fileName('.flowpad.json')); toast('Projektdatei wird gespeichert'); });
on('#drawerShare', async () => { await shareFile(projectBlob(), fileName('.flowpad.json')); });
on('#drawerRename', renameProject);
$('#projectName').addEventListener('click', renameProject);
async function renameProject() { const n = await promptBox('Projekt umbenennen', project.name); if (!n || !n.trim()) return; project.name = n.trim(); $('#projectName').textContent = project.name; document.title = project.name + ' · FlowPad'; touch(); renderProjectList(); }
on('#drawerCode', async () => {
    let msg = 'Den Code bekommst du von deiner Lehrkraft, z. B. <b>H7K2Q</b>.';
    for (; ;) {
        const v = await promptBox('Projekt über FlowCode öffnen', '', 'FlowCode', msg); if (v === null) return;
        const code = normalizeCode(v), ferr = codeFormatError(code);
        if (ferr) { msg = `<span class="bad">${esc(ferr)}</span>`; continue; }
        const r = await resolveCode(code);
        if (r.error) { msg = `<span class="bad">${esc(r.error)}</span>`; continue; }
        closeDrawer(); await openLink(r.path, 'lernpfad'); return;
    }
});
on('#drawerDemo', async () => { closeDrawer(); await openLink('learn/demo/FlowPad-Willkommen.html', 'lernpfad', true); });
on('#drawerLpAdd', async () => {
    const f = await pickFile('.html,.htm,.zip,text/html,application/zip'); if (!f) return;
    const html = await readLernpfadFile(f);
    project.lernpfadHtml = html; project.lernpfadTitle = titleOf(html) || f.name.replace(/\.(html?|zip)$/i, ''); project.lernpfadState = '{}';
    touch(); showLernpfad(); closeDrawer(); toast('Lernpfad eingebettet');
});
on('#drawerLpEdit', () => {
    if (!isTeacher()) return;
    closeDrawer();
    if (editorOpen) { editorOpen = false; showLernpfad(); } else openLernpfadEditor();
});
on('#drawerLpRemove', async () => {
    if (!await confirmBox('Lernpfad entfernen?', 'Der Lernpfad wird aus diesem Projekt entfernt. Tabelle und Diagramme bleiben.', 'Entfernen', true)) return;
    delete project.lernpfadHtml; delete project.lernpfadState; delete project.lernpfadTitle; touch(); showLernpfad(); closeDrawer();
});
on('#drawerXlsxOut', async () => { await deliver(sheetToXlsx(project.sheet, project.name), fileName('.xlsx')); });
on('#drawerXlsxIn', async () => {
    const f = await pickFile('.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); if (!f) return;
    const s = await xlsxToSheet(new Uint8Array(await f.arrayBuffer()));
    const tab = { name: f.name.replace(/\.xlsx$/i, '').slice(0, 40), sheet: { rows: Math.max(20, s.rows + 5), cols: Math.min(26, Math.max(8, s.cols + 1)), cells: s.cells } };
    if (tabIsEmpty(project.tabs[project.tab])) { Object.assign(project.tabs[project.tab], tab, { dfds: {}, tasks: {} }); loadTab(project.tab); showTab(); touch(); } else addTab(tab);
    closeDrawer(); toast(`Excel-Datei als Reiter „${esc(tab.name)}“ übernommen`);
});
on('#drawerAddRow', async () => { pushUndo(); project.sheet.rows = Math.min(200, project.sheet.rows + 5); grid.rebuild(); touch(); toast(`Jetzt ${project.sheet.rows} Zeilen`); });
on('#drawerAddCol', async () => { if (project.sheet.cols >= 26) { toast('Mehr als 26 Spalten (A–Z) gehen nicht.'); return; } pushUndo(); project.sheet.cols++; grid.rebuild(); touch(); toast(`Jetzt bis Spalte ${E.colName(project.sheet.cols - 1)}`); });
on('#drawerClearSheet', async () => {
    if (!await confirmBox('Tabelle leeren?', 'Alle Zellen und Diagramme dieses Projekts werden gelöscht (Rückgängig geht mit ↶).', 'Leeren', true)) return;
    pushUndo(); project.sheet.cells = {}; project.dfds = {}; project.tasks = {}; grid.rebuild(); grid.setMarks(new Set()); grid.select('A1'); touch(); closeDrawer();
});
on('#drawerHelp', async () => { closeDrawer(); await openLink('learn/demo/FlowPad-Willkommen.html', 'lernpfad'); });

$('#btnUndo').addEventListener('click', () => { if (!undo.length) return; redo.push(snapshot()); restore(undo.pop()); updateHist(); });
$('#btnRedo').addEventListener('click', () => { if (!redo.length) return; undo.push(snapshot()); restore(redo.pop()); updateHist(); });

// ---------- Darstellung ----------
const SKINS = [['standard', 'Standard'], ['werkstatt', 'Werkstatt'], ['hacker', 'Hacker']];
function applyTheme() {
    const c = pref.get('theme', 'auto'), dark = c === 'dark' || (c === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.effective = dark ? 'dark' : 'light';
    document.documentElement.dataset.skin = pref.get('skin', 'werkstatt');
    document.querySelectorAll('[data-theme-choice]').forEach(b => b.classList.toggle('active', b.dataset.themeChoice === c));
    document.querySelectorAll('[data-skin-choice]').forEach(b => b.classList.toggle('active', b.dataset.skinChoice === pref.get('skin', 'werkstatt')));
    const fs = +pref.get('font', '100');
    document.documentElement.style.setProperty('--fs', fs / 100);
    $('#fontSizeLabel').textContent = fs + ' %';
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--bar').trim() || '#ffffff';
}
$('#skinPicker').innerHTML = SKINS.map(([k, l]) => `<button type="button" data-skin-choice="${k}" class="skin-${k}"><span class="skin-swatch"></span>${l}</button>`).join('');
document.querySelectorAll('[data-theme-choice]').forEach(b => b.addEventListener('click', () => { pref.set('theme', b.dataset.themeChoice); applyTheme(); }));
document.querySelectorAll('[data-skin-choice]').forEach(b => b.addEventListener('click', () => { pref.set('skin', b.dataset.skinChoice); applyTheme(); }));
$('#fontSmaller').addEventListener('click', () => { pref.set('font', String(Math.max(80, +pref.get('font', '100') - 10))); applyTheme(); setTimeout(() => editor.fit(), 50); });
$('#fontBigger').addEventListener('click', () => { pref.set('font', String(Math.min(140, +pref.get('font', '100') + 10))); applyTheme(); setTimeout(() => editor.fit(), 50); });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

// ================= Lehrkraft-Modus (?lehrkraft) =================
// Gilt für diesen Tab: Liste aller Lernpfade unter learn/ mit FlowCode und Link, FlowCode neben dem Projektnamen. Schüler sehen davon nichts.
const isTeacher = () => { try { return sessionStorage.getItem('flowpad.lehrkraft') === '1'; } catch (e) { return false; } };
function showTeacherCode() {
    const c = isTeacher() && project && codeOfUrl(project.source);
    $('#teachCode').hidden = !c; $('#teachCode').textContent = c || '';
    $('#drawerTeacher').hidden = !isTeacher();
    $('#drawerLpEdit').hidden = !isTeacher();
}
async function teacherList() {
    let list;
    try { list = await loadLearnIndex(); } catch (e) { alertBox('Lernpfade nicht gefunden', esc(e.message)); return; }
    const base = location.origin + location.pathname;
    const link = e => base + '?lernpfad=' + e.path;
    const folders = [...new Set(list.map(e => e.folder))].sort((a, b) => +a - +b);
    const kind = k => ({ html: 'Lernpfad', htm: 'Lernpfad', zip: 'Lernpfad (ZIP)', json: 'Projekt' })[k] || k;
    const ov = document.createElement('div'); ov.className = 'fp-dialog-backdrop';
    ov.innerHTML = `<div class="fp-dialog wide teach" role="dialog" aria-modal="true"><h3>Lernpfade und Projekte</h3>
        <p class="teach-intro">Lehrkraft-Modus: Schüler öffnen einen Lernpfad über den <b>FlowCode</b> (Menü → „Projekt über FlowCode öffnen“) oder über den Link. „Öffnen“ lädt eine frische Kopie. <b>⇩ SCORM</b> lädt ein Lernpaket für die ByCS-Lernplattform: FlowPad mit diesem Lernpfad, Punkte landen in den Bewertungen (Aktivität „Lernpaket“, Anzeige „Neues Fenster“).</p>
        <div class="teach-list">${folders.map(f => `<h4>Klasse ${esc(f)}</h4>` + list.filter(e => e.folder === f).map(e => `
          <div class="teach-row"><div class="teach-head"><div><b>${esc(e.title)}</b><span>${esc(kind(e.kind))} · ${esc(e.path.split('/').pop())}</span></div><div class="teach-code-big" title="FlowCode">${esc(e.code || '–')}</div></div>
          <div class="teach-actions"><input type="text" readonly value="${esc(link(e))}" aria-label="Link"><button type="button" class="btn" data-copy="${esc(link(e))}">Kopieren</button><button type="button" class="btn primary" data-open="${esc(e.path)}">Öffnen</button>${e.scorm ? `<a class="btn" href="${esc(e.scorm)}" download title="SCORM-Lernpaket für Moodle/ByCS: FlowPad mit ${e.scormVia ? 'der PathFinder-Fassung (' + esc(e.scormVia) + ') dieses Lernpfads' : 'diesem Lernpfad'}, meldet die Punkte an die Bewertungen">⇩ SCORM</a>` : ''}</div></div>`).join('')).join('') || '<p>Noch keine Lernpfade unter learn/9 … learn/13.</p>'}</div>
        <div class="fp-dialog-buttons"><button type="button" class="btn" data-close>Schließen</button></div></div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.addEventListener('click', async e => {
        if (e.target === ov || e.target.closest('[data-close]')) return close();
        const o = e.target.closest('[data-open]');
        if (o) { close(); closeDrawer(); await openLink(o.dataset.open, 'lernpfad', true); showTeacherCode(); return; }
        const c = e.target.closest('[data-copy]');
        if (c) {
            let ok = false;
            try { await navigator.clipboard.writeText(c.dataset.copy); ok = true; } catch (err) { }
            if (!ok) { const i = c.parentElement.querySelector('input'); i.focus(); i.select(); try { ok = document.execCommand('copy'); } catch (err) { } }
            c.textContent = ok ? 'Kopiert ✓' : 'Markiert'; setTimeout(() => c.textContent = 'Kopieren', 1600);
        }
        const i = e.target.closest('.teach-actions input'); if (i) i.select();
    });
}
on('#drawerTeacher', teacherList);

// ================= Cheat Sheet (hilfe/CheatSheet-Tabellenkalkulation.html, erzeugt von tools/cheatsheet.mjs) =================
// Großes Fenster über FlowPad; Musterbeispiele und Lernpfade daraus öffnen hier im selben FlowPad.
// Nicht in Prüfungen (probe) und nicht im Lernpaket (dort fehlt die Datei, und Challenges sind ohne Hilfen).
const canCheat = () => !document.body.classList.contains('scorm') && !probe?.exam;
function openCheatSheet() {
    if (!canCheat()) return;
    let ov = $('#cheatOverlay');
    if (!ov) {
        ov = document.createElement('div'); ov.id = 'cheatOverlay'; ov.className = 'cheat'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Cheat Sheet Tabellenkalkulation');
        ov.innerHTML = `<div class="cheat-box"><div class="cheat-bar"><b>Cheat Sheet Tabellenkalkulation</b><button class="iconbtn" data-close aria-label="Cheat Sheet schließen">✕</button></div>`
            + `<iframe src="hilfe/CheatSheet-Tabellenkalkulation.html" title="Cheat Sheet Tabellenkalkulation" allow="fullscreen"></iframe></div>`;
        ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) ov.hidden = true; });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.hidden) ov.hidden = true; });
        document.body.appendChild(ov);
    }
    ov.hidden = false;
}
window.addEventListener('message', async ev => {
    const ov = $('#cheatOverlay'), m = ev.data;
    if (!ov || ev.origin !== location.origin || ev.source !== ov.querySelector('iframe')?.contentWindow || !m || m.type !== 'flowpad-cheat') return;
    try {
        if (typeof m.projekt === 'string' && /^hilfe\/beispiele\/[\w-]+\.flowpad\.json$/.test(m.projekt)) { ov.hidden = true; await openLink(m.projekt, 'projekt'); toast('Musterbeispiel geöffnet'); }
        else if (typeof m.code === 'string') {
            const c = normalizeCode(m.code), r = codeFormatError(c) ? { error: codeFormatError(c) } : await resolveCode(c);
            if (r.error) { toast(r.error); return; }
            ov.hidden = true; await openLink(r.path, 'lernpfad');
        }
    } catch (e) { console.error(e); alertBox('Das hat nicht geklappt', esc(e.message || String(e))); }
});
on('#drawerCheat', async () => { closeDrawer(); openCheatSheet(); });
initTips($('#btnBulb'), { cheat: openCheatSheet, canCheat });

// ================= Start =================
async function start() {
    applyTheme();
    // probe-App: kein eigener Speicher, keine Projekte und Lernpfade – probe schickt Stand und Aufgaben
    if (ProbeBridge.wanted()) {
        probe = new ProbeBridge({
            open: async (p, sel) => { await openProject(p || Store.newProject('FlowPad'), { noSave: true }); $('#projectName').textContent = 'FlowPad'; if (sel && validCell(sel)) grid.select(sel); },
            sheet: m => lernpfadAction({ action: 'sheet', ...m }),
            task: m => lernpfadAction({ action: 'task', ...m }),
            dfd: (c, term) => lernpfadAction({ action: 'dfd', cell: c, term }),
            project: () => { syncTab(); return project; },
            cell: () => cell,
            toast: t => toast(esc(t)),
            setReadonly: on => { document.body.classList.toggle('fp-readonly', !!on); $('#saved').textContent = on ? 'nur ansehen' : ''; },
            // Lösungsansicht (probe v4): Musterformeln eintragen, Formel als Diagramm, Band „Musterlösung“
            cells: map => { Object.entries(map).forEach(([a, v]) => setCell(String(a).toUpperCase(), v)); afterSheetChange(); },
            select: a => { if (validCell(a)) grid.select(a); },
            views: v => setViews(v), // { tabelle, diagramm }
            solution: on => { document.body.classList.toggle('fp-solution', !!on); $('#saved').textContent = on ? 'Musterlösung' : ''; },
        });
        await probe.start();
        $('#loading').hidden = true;
        return;
    }
    Store.persist();
    const q = new URLSearchParams(location.search);
    const teacherStart = q.has('lehrkraft');
    if (teacherStart) { try { sessionStorage.setItem('flowpad.lehrkraft', '1'); } catch (e) { } }
    // Als SCORM-Lernpaket (Moodle): FlowPad öffnet nur die Challenge des Pakets und meldet den Fortschritt an Moodle
    const scorm = q.has('scorm');
    if (scorm) { scormStart(); document.body.classList.add('scorm'); }
    const lp = q.get('lernpfad'), pj = q.get('projekt'), code = q.get('code') || q.get('flowcode');
    try {
        if (code) {
            const c = normalizeCode(code), r = codeFormatError(c) ? { error: codeFormatError(c) } : await resolveCode(c);
            if (r.error) throw new Error(r.error);
            await openLink(r.path, 'lernpfad');
        } else if (lp || pj) await openLink(lp || pj, lp ? 'lernpfad' : 'projekt');
        else {
            const last = pref.get('last', '');
            const p = last && await Store.getProject(last).catch(() => null);
            if (p) await openProject(p, { noSave: true });
            else {
                const list = await Store.listProjects().catch(() => []);
                if (list.length) await openProject(await Store.getProject(list[0].id), { noSave: true });
                else if (pref.get('welcomed', '') !== '1') { pref.set('welcomed', '1'); await openLink('learn/demo/FlowPad-Willkommen.html', 'lernpfad', true).catch(() => createProject('Mein erstes Projekt')); }
                else await createProject('Mein erstes Projekt');
            }
        }
    } catch (e) {
        console.error(e);
        if (!project) await createProject('Mein erstes Projekt');
        alertBox('Das Projekt ließ sich nicht öffnen', esc(e.message || String(e)));
    }
    if ((lp || pj || code || teacherStart) && !scorm) history.replaceState(null, '', location.pathname);
    $('#loading').hidden = true;
    const c = project && codeOfUrl(project.source); if (c) $('#projectName').title = 'FlowCode ' + c;
    showTeacherCode();
    if (teacherStart) teacherList();
    if (!scorm && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { });
}
start();
