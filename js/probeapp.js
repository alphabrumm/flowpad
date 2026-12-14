/*
 * FlowPad als probe-App (probe, Modul Unterricht und Prüfungen) – Protokoll „probe-app“, siehe PathFinder docs/PROBE-APPS.md.
 *
 * probe öffnet FlowPad mit ?probeapp=1 in einem Rahmen (links die App, rechts der Lernpfad bzw. die Prüfung):
 *   FlowPad → probe  ready (bis „load“ kommt) · state {state, summary} · event {name} · solved {task} · checked {req, ok, score, note}
 *   probe → FlowPad  load {state, readonly, exam} · task {id, title, vorlage, pruefung} · flush {req} · check {req, task}
 * Keine Projektliste, kein Speicher im Browser, keine Lernpfade: probe hält den Stand (Reiter mit Tabellen, Diagrammen, Aufgaben).
 *
 * Vorlage einer App-Aufgabe (Text): Tabelle als Zeilen „| a | b |“ ab A1 und/oder einzelne Zellen „B6: 10%“, dazu
 *   Tabelle: Name (Reiter) · Format: B2:B4 eur; B6 pct · Stil: A1:E1 kopf; B6 eingabe · Breite: A 110 · Bearbeitbar: D2:E4
 *   Zelle: D2 (Aufgabenzelle) · Modus: formel | diagramm · Diagramm: leer | =Formel (fertiges Diagramm zum Lesen) · Ansichten: tabelle, diagramm
 *   Gleiche Tabelle (ohne Zelle/Modus/Diagramm/Ansichten) = gleicher Reiter: Der Stand der Schüler bleibt.
 *   Oder JSON wie die Lernpfad-Aktion „task“/„sheet“ (cells, fmt, styles, widths, edit, cell, mode, …).
 * Prüfung (mit „ && “ verbunden, Teilpunkte = Anteil erfüllter Bedingungen):
 *   D2: =B2*C2              Zelle D2 rechnet wie die Musterformel (Formel in der Zelle oder Diagramm, mit vielen Testwerten)
 *   E2: =D2-D2*$B$6 (diagramm)  nur das Diagramm zählt (Regeln der Schulnotation eingehalten)  ·  (formel) nur die Formel in der Zelle
 */
import E from './engine.js';
import DFD from './dfd.js';

const STYLE = { kopf: 'head', head: 'head', eingabe: 'inp', inp: 'inp', ausgabe: 'out', out: 'out' };
const FMT = { eur: 'eur', '€': 'eur', euro: 'eur', pct: 'pct', '%': 'pct', prozent: 'pct', d1: 'd1', d2: 'd2', int: 'int', ganz: 'int', ganzzahl: 'int' };
const MAX_STATE = 190000;

function hash(s) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
const cellRe = /^\$?([A-Z]{1,2})\$?(\d{1,3})$/i;
const normCell = a => { const m = String(a || '').trim().match(cellRe); return m ? (m[1] + m[2]).toUpperCase() : ''; };
/** „B2:B4 eur; B6 pct“ → [[„B2:B4“, „eur“], …] */
const pairs = v => String(v || '').split(/\s*[;,]\s*(?=[A-Z$]{1,3}\d)/i).map(x => x.trim().match(/^([A-Z$]{1,3}\d{1,3}(?::[A-Z$]{1,3}\d{1,3})?)\s+(.+)$/i)).filter(Boolean).map(m => [m[1].replace(/\$/g, '').toUpperCase(), m[2].trim()]);

/** Vorlage lesen → { sheet: {id, title, cells, fmt, styles, widths, edit, rows, cols}, cell, mode, dfd, views } */
export function parseVorlage(v, title = '') {
    v = String(v || '').replace(/\r\n?/g, '\n').trim();
    if (!v) return null;
    if (v.startsWith('{')) {
        let j; try { j = JSON.parse(v); } catch (e) { throw new Error('Die Vorlage ist kein gültiges JSON: ' + e.message); }
        const cells = Object.fromEntries(Object.entries(j.cells || {}).map(([k, x]) => [normCell(k), String(x)]).filter(([k]) => k));
        const sheet = { cells, fmt: j.fmt, styles: j.styles, widths: j.widths, edit: j.edit, rows: j.rows, cols: j.cols, title: j.sheetTitle || j.title || title };
        sheet.id = 'probe:' + hash(JSON.stringify([cells, j.fmt, j.styles, j.edit, j.rows, j.cols]));
        const dfd = j.dfd === 'leer' ? 'leer' : j.term || '', lock = [].concat(j.sperren || j.lock || []).map(String);
        return { sheet, cell: normCell(j.cell || j.zelle), mode: j.mode || j.modus || (dfd ? (dfd === 'leer' ? 'diagramm' : 'formel') : ''), dfd, views: j.ansichten || j.views || null, lock };
    }
    const cells = {}, fmt = {}, styles = {}, widths = {}, keep = [];
    let edit, rows, cols, tab = '', cell = '', mode = '', dfd = '', views = null, lock = [], r = 0;
    for (const raw of v.split('\n')) {
        const l = raw.trim(); if (!l || l.startsWith('//') || l.startsWith('#')) continue;
        if (l.startsWith('|')) { // Tabellenzeile ab A1
            const parts = l.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(x => x.trim());
            if (parts.every(x => /^:?-{2,}:?$/.test(x) || x === '')) { keep.push(l); continue; } // Trennzeile „|---|---|“
            parts.forEach((x, c) => { if (x !== '') cells[E.colName(c) + (r + 1)] = x; }); r++; keep.push(l); continue;
        }
        const kv = l.match(/^([A-Za-zÄÖÜäöü$]{1,14}\d{0,3})\s*:\s*(.*)$/);
        if (!kv) { keep.push(l); continue; }
        const k = kv[1].toLowerCase(), val = kv[2].trim(), addr = normCell(kv[1]);
        if (addr) { if (val !== '') cells[addr] = val; keep.push(l); continue; }
        if (k === 'tabelle' || k === 'titel') { tab = val; keep.push(l); }
        else if (k === 'zelle' || k === 'aufgabe') cell = normCell(val);
        else if (k === 'modus') mode = /formel/i.test(val) ? 'formel' : /diagramm|dfd/i.test(val) ? 'diagramm' : '';
        else if (k === 'diagramm') dfd = /^leer$/i.test(val) ? 'leer' : val.startsWith('=') ? val : '';
        else if (k === 'sperren' || k === 'sperre') lock = val.toLowerCase().split(/[\s;,]+/).map(x => x.replace(/[→>\s-]+/g, '')).map(x => x === 'fxdfd' ? 'fx-dfd' : x === 'dfdzelle' ? 'dfd-zelle' : '').filter(Boolean);
        else if (k === 'ansichten') { const w = val.toLowerCase(); views = { tabelle: /tabelle/.test(w), diagramm: /diagramm/.test(w) }; }
        else if (k === 'format') { pairs(val).forEach(([a, f]) => { const x = FMT[f.toLowerCase()]; if (x) fmt[a] = x; }); keep.push(l); }
        else if (k === 'stil') { pairs(val).forEach(([a, f]) => { const x = STYLE[f.toLowerCase()]; if (x) styles[a] = x; }); keep.push(l); }
        else if (k === 'breite') { val.split(/\s*[;,]\s*/).forEach(x => { const m = x.match(/^([A-Z]{1,2})\s+(\d{2,3})$/i); if (m) widths[m[1].toUpperCase()] = +m[2]; }); keep.push(l); }
        else if (k === 'bearbeitbar') { edit = val.split(/\s*[;,]\s*/).map(x => x.replace(/\$/g, '').toUpperCase()).filter(x => /^[A-Z]{1,2}\d{1,3}(:[A-Z]{1,2}\d{1,3})?$/.test(x)); keep.push(l); }
        else if (k === 'zeilen') { rows = +val || undefined; keep.push(l); }
        else if (k === 'spalten') { cols = +val || undefined; keep.push(l); }
        else keep.push(l);
    }
    const sheet = { id: 'probe:' + hash(keep.join('\n')), title: tab || title, cells, ...(Object.keys(fmt).length ? { fmt } : {}), ...(Object.keys(styles).length ? { styles } : {}),
        ...(Object.keys(widths).length ? { widths } : {}), ...(edit ? { edit } : {}), ...(rows ? { rows } : {}), ...(cols ? { cols } : {}) };
    // Ohne „Modus:“: ein gegebenes Diagramm heißt Formel gesucht, „Diagramm: leer“ heißt Diagramm gesucht
    if (!mode && dfd) mode = dfd === 'leer' ? 'diagramm' : 'formel';
    return { sheet, cell, mode, dfd, views, lock };
}

/** Prüfung lesen → [{ cell, target, how }] */
export function parsePruefung(p) {
    return String(p || '').split(/\s*&&\s*/).map(s => s.trim()).filter(Boolean).map(s => {
        const m = s.match(/^\$?([A-Z]{1,2})\$?(\d{1,3})\s*:\s*(=.+?)\s*(?:\((formel|diagramm|dfd)\))?\s*$/i);
        if (!m) return { bad: s };
        return { cell: (m[1] + m[2]).toUpperCase(), target: m[3].trim(), how: m[4] ? (m[4].toLowerCase() === 'formel' ? 'formel' : 'diagramm') : '' };
    });
}

/** eine Bedingung an einem Reiter prüfen */
function checkOne(tab, c) {
    if (c.bad) return { ok: false, note: `unverständlich: „${c.bad.slice(0, 40)}“` };
    if (!tab) return { ok: false, note: 'Tabelle fehlt' };
    const sh = tab.sheet, raw = sh.cells[c.cell], ctx = { raw: sh.cells, rows: sh.rows, cols: sh.cols, cell: c.cell, tests: tab.tasks?.[c.cell]?.tests };
    let fOk = false, fNote = 'keine Formel';
    if (typeof raw === 'string' && raw.trim().startsWith('=')) {
        try { const r = DFD.compare(raw, c.target, ctx); fOk = r.ok; fNote = r.ok ? 'Formel rechnet richtig' : `Formel rechnet anders (${E.display(r.a)} statt ${E.display(r.b)})`; }
        catch (e) { fNote = 'Formel fehlerhaft'; }
    } else if (raw !== undefined && raw !== '') fNote = 'Wert statt Formel';
    let dOk = false, dNote = 'kein Diagramm';
    const m = tab.dfds?.[c.cell];
    if (m && m.nodes && m.nodes.length) {
        try {
            const f = DFD.formula(m), err = DFD.ruleCheck(m, f);
            if (err) dNote = 'Diagramm verletzt Regeln';
            else { const r = DFD.compare(f.text, c.target, ctx); dOk = r.ok; dNote = r.ok ? 'Diagramm rechnet richtig' : 'Diagramm rechnet anders'; }
        } catch (e) { dNote = 'Diagramm unvollständig'; }
    }
    const ok = c.how === 'formel' ? fOk : c.how === 'diagramm' ? dOk : fOk || dOk;
    const note = c.how === 'formel' ? fNote : c.how === 'diagramm' ? dNote : fOk ? fNote : dOk ? dNote : `${fNote}, ${dNote}`;
    return { ok, note: `${c.cell}: ${note}` };
}

export class ProbeBridge {
    constructor(api) {
        this.api = api; this.origin = ''; this.readonly = false; this.exam = false; this.loadedOnce = false;
        this.task = null; this.sol = false; this.loading = Promise.resolve(); this.timer = null; this.readyTimer = null; this.runs = 0;
    }
    static wanted() { try { return new URLSearchParams(location.search).has('probeapp') && window.parent !== window; } catch (e) { return false; } }

    async start() {
        document.body.classList.add('probeapp');
        window.addEventListener('message', ev => this.onMessage(ev));
        await this.apply(null);
        const ready = () => { try { window.parent.postMessage({ type: 'probe-app', action: 'ready', v: 3, app: 'flowpad' }, '*'); } catch (e) { } };
        ready();
        this.readyTimer = setInterval(() => { if (this.loadedOnce) clearInterval(this.readyTimer); else ready(); }, 800);
    }
    post(m) { if (this.origin) try { window.parent.postMessage({ type: 'probe-app', ...m }, this.origin); } catch (e) { } }

    onMessage(ev) {
        if (ev.source !== window.parent) return;
        const d = ev.data; if (!d || d.type !== 'probe-app') return;
        if (this.origin && ev.origin !== this.origin) return;
        const q = f => { this.loading = this.loading.then(f).catch(e => { console.warn(e); this.api.toast(String(e.message || e)); }); };
        if (d.action === 'load') {
            this.origin = ev.origin; this.loadedOnce = true; clearInterval(this.readyTimer);
            this.readonly = !!d.readonly; this.exam = !!d.exam; this.task = null;
            const s = d.state; q(() => this.apply(s));
        } else if (d.action === 'task') { const t = d.task || {}; q(() => this.openTask(t)); }
        else if (d.action === 'loesung') { const t = d.task || {}; q(async () => { const r = await this.showLoesung(t); this.post({ action: 'loesung-ok', task: String(t.id ?? ''), ...r }); }); }
        else if (d.action === 'flush') { const req = String(d.req ?? ''); this.loading.then(() => this.sendState(req)); }
        else if (d.action === 'text') { // Stand als Text für die Korrektur (z. B. KI-Korrektur in probe) – ändert nichts
            const req = String(d.req ?? ''), t = d.task || {};
            this.loading.then(() => { let text = ''; try { text = this.korrekturText(t); } catch (e) { text = '(Stand nicht lesbar)'; } this.post({ action: 'text-ok', req, text }); });
        }
        else if (d.action === 'check') {
            const req = String(d.req ?? ''), t = d.task || {};
            this.loading.then(() => { const r = this.evaluate(String(t.pruefung ?? ''), String(t.vorlage ?? '')); this.post({ action: 'checked', req, ...r }); });
        }
    }

    /** Stand übernehmen (null = leeres Projekt) */
    async apply(s) {
        const ok = s && typeof s === 'object' && s.v === 1 && Array.isArray(s.tabs) && s.tabs.length;
        this.runs = ok ? +s.runs || 0 : 0;
        const p = ok ? { format: 'flowpad', version: 1, name: 'FlowPad', tabs: s.tabs, tab: s.tab } : null;
        await this.api.open(p, ok ? s.sel : null);
        // in probe: Diagramm-Ansicht nur, wenn im Stand schon Diagramme sind (sonst nur die Tabelle; Diagramm-Aufgaben blenden es ein)
        this.api.views({ tabelle: true, diagramm: !!(ok && s.tabs.some(x => x && x.dfds && Object.keys(x.dfds).length)) });
        this.api.setReadonly(this.readonly);
    }

    /** App-Aufgabe öffnen: Tabelle der Vorlage (eigener Reiter, Stand bleibt), Aufgabenzelle, Musterformeln aus der Prüfung (nicht in Prüfungen) */
    async openTask(t) {
        if (this.sol) { this.sol = false; this.api.solution(false); this.api.setReadonly(this.readonly); }
        if (this.readonly) return;
        const title = String(t.title || '').trim(), V = parseVorlage(t.vorlage, title || 'Aufgabe');
        const P = this.exam ? [] : parsePruefung(t.pruefung).filter(c => !c.bad);
        this.task = { id: String(t.id ?? ''), title, pruefung: this.exam ? '' : String(t.pruefung ?? ''), vid: V?.sheet.id || '' };
        // Gibt es den Reiter schon (Aufgabe erneut geöffnet, Stand aus probe), bleibt das Diagramm des Kindes: nicht leeren, nicht neu vorgeben
        // Ansichten: in probe ist das Diagramm nur bei Diagramm-Aufgaben eingeblendet (Modus diagramm, „Diagramm:“, Prüfung mit „(diagramm)“) – „Ansichten:“ in der Vorlage geht vor
        const dfdTask = !!(V?.dfd || V?.mode === 'diagramm' || parsePruefung(t.pruefung).some(c => !c.bad && c.how === 'diagramm'));
        const views = V?.views || { tabelle: true, diagramm: dfdTask };
        if (!V) this.api.views(views);
        const fresh = V ? (await this.api.sheet({ ...V.sheet, id: V.sheet.id, title: V.sheet.title, select: V.cell || P[0]?.cell || 'A1', ansichten: views })) !== 'existing' : true;
        const main = V?.cell || P[0]?.cell;
        // Aufgaben für die anderen Zellen der Prüfung zuerst, die Hauptzelle zuletzt (wird gewählt)
        for (const c of P.filter(c => c.cell !== main)) await this.api.task({ cell: c.cell, id: this.task.id, target: c.target, title, mode: c.how || V?.mode || '', ansichten: views });
        if (main) {
            const c = P.find(x => x.cell === main);
            await this.api.task({ cell: main, id: this.task.id, target: c?.target, title, mode: c?.how || V?.mode || '', ...(fresh && V?.dfd === 'leer' ? { dfd: 'leer' } : {}), ...(V?.dfd && V.dfd !== 'leer' ? { read: true } : {}), ...(V?.lock?.length ? { lock: V.lock } : {}), ansichten: views });
            if (fresh && V?.dfd && V.dfd !== 'leer') await this.api.dfd(main, V.dfd);
        }
        if (!this.exam && title) this.api.toast(`Aufgabe „${title}“ geöffnet`);
        this.changed();
    }

    /** Lösungsansicht der Lehrkraft (v4): Vorlage laden und die Musterformeln eintragen – aus dem ```loesung-Block
     *  (eine Zeile je Zelle, Format wie die Prüfung: „D2: =B2*C2“, mit „(diagramm)“ auch als Diagramm) bzw. sonst aus der Prüfung.
     *  Schreibgeschützt, nichts wird gespeichert. */
    async showLoesung(t) {
        const src = String(t.loesung || '').trim() ? String(t.loesung).split(/\n+/).map(l => l.trim()).filter(Boolean).join(' && ') : String(t.pruefung || '');
        const C = parsePruefung(src).filter(c => !c.bad);
        if (!C.length) return { ok: false, note: 'keine Musterformeln (Lösungsblock bzw. Prüfung im Format „D2: =B2*C2“)' };
        this.sol = true; clearTimeout(this.timer);
        const V = parseVorlage(t.vorlage, 'Musterlösung');
        await this.api.open(null); this.api.setReadonly(false);
        const views = V?.views || { tabelle: true, diagramm: C.some(c => c.how === 'diagramm') };
        if (V) await this.api.sheet({ ...V.sheet, id: 'loesung', title: 'Musterlösung', select: C[0].cell, ansichten: views }); else this.api.views(views);
        this.api.cells(Object.fromEntries(C.map(c => [c.cell, c.target])));
        for (const c of C.filter(c => c.how === 'diagramm')) await this.api.dfd(c.cell, c.target); // Diagramm aus der Musterformel
        const main = C.find(c => c.how === 'diagramm') || C[C.length - 1]; this.api.select(main.cell);
        this.api.setReadonly(true); this.api.solution(true);
        return { ok: true, note: C.length === 1 ? `${C[0].cell}: ${C[0].target}` : `${C.length} Zellen` };
    }

    /** FlowPad hat ein Ergebnis zu einer Aufgabenzelle gemeldet (Formel geschrieben, DFD → Zelle, Prüfen) */
    reported() {
        this.runs++;
        const t = this.task;
        if (!t || !t.pruefung || this.exam || this.readonly) return;
        const r = this.evaluate(t.pruefung, '', t.vid);
        if (r.ok) { this.post({ action: 'solved', task: t.id }); this.api.toast(`✓ Geschafft: „${t.title || 'Aufgabe'}“ ist gelöst.`); }
    }
    event(name) { if (!this.exam && !this.readonly) this.post({ action: 'event', name }); }
    /** Formel in eine Zelle geschrieben */
    formula(raw) {
        if (!/^\s*=/.test(raw || '')) return;
        this.runs++;
        const s = String(raw).toUpperCase();
        this.event('formel');
        if (/[A-ZÄÖÜ][A-ZÄÖÜ.]+\s*\(/.test(s)) this.event('funktion');
        if (/\bWENN\s*\(/.test(s)) this.event('wenn');
        if (/\$/.test(s)) this.event('absolut');
    }

    /** Stand der Aufgabe als Text für eine Korrektur (Lehrkraft oder KI): Zellen mit Inhalt (Formel → Wert) und jedes Diagramm
     *  der Tabelle mit seinen Bausteinen, Verbindungen und der Formel, die daraus entsteht. Ändert nichts. */
    korrekturText(t = {}) {
        let id = ''; try { id = parseVorlage(String(t.vorlage ?? ''))?.sheet.id || ''; } catch (e) { }
        const p = this.api.project(), tab = (id && p.tabs.find(x => x.sheet && x.sheet.id === id)) || p.tabs[p.tab];
        if (!tab?.sheet) return '(keine Tabelle)';
        const sh = tab.sheet, S = new E.Sheet(sh.rows, sh.cols, sh.cells || {}), L = [`Tabelle „${tab.name || 'Tabelle'}“ – Zellen mit Inhalt:`];
        const pos = a => { const q = E.parseAddr(a) || { r: 999, c: 99 }; return q.r * 100 + q.c; };
        const cells = Object.keys(sh.cells || {}).filter(a => String(sh.cells[a]).trim() !== '').sort((a, b) => pos(a) - pos(b));
        for (const a of cells.slice(0, 150)) {
            const raw = String(sh.cells[a]); let v = '';
            if (raw.trim().startsWith('=')) { try { v = E.display(S.value(a)); } catch (e) { v = '#FEHLER'; } }
            L.push(`  ${a}: ${raw.slice(0, 200)}${raw.trim().startsWith('=') ? `  → ${v === '' ? '(leer)' : v}` : ''}`);
        }
        if (cells.length > 150) L.push(`  … und ${cells.length - 150} weitere Zellen`);
        if (!cells.length) L.push('  (leer)');
        const D = Object.entries(tab.dfds || {}).filter(([, m]) => m?.nodes?.length);
        if (!D.length) L.push('', 'Kein Datenflussdiagramm.');
        for (const [cell, m] of D) {
            const nr = Object.fromEntries(m.nodes.map((n, i) => [n.id, i + 1])), ins = id => (m.edges || []).filter(e => e.to === id).sort((x, y) => (x.slot || 0) - (y.slot || 0)).map(e => nr[e.from]).filter(Boolean);
            L.push('', `Datenflussdiagramm zu ${cell} (${m.nodes.length} Bausteine):`);
            m.nodes.forEach((n, i) => {
                const what = n.kind === 'in' ? `Eingabe ${n.ref || n.label || '?'}` : n.kind === 'const' ? `Konstante ${n.label ?? '?'}` : n.kind === 'fn' ? `Funktion „${n.fn || n.label || '?'}“`
                    : n.kind === 'split' ? 'Verteiler' : n.kind === 'out' ? `Ausgabe ${n.ref || ''}${n.name ? ` „${n.name}“` : ''}` : n.kind;
                const e = ins(n.id); L.push(`  ${i + 1}. ${what}${e.length ? ` ← von ${e.join(', ')}` : ''}`);
            });
            try { const f = DFD.formula(m); if (f.err) L.push(`  Diagramm unvollständig: ${f.err}`);
                else { const err = DFD.ruleCheck(m, f); L.push(`  Formel aus dem Diagramm: ${f.text}`); if (err) L.push(`  Regelverstoß: ${typeof err === 'string' ? err : 'ja'}`); } }
            catch (e) { L.push('  Diagramm unvollständig'); }
        }
        return L.join('\n').slice(0, 12000);
    }

    /** Prüfung am Stand auswerten (ändert nichts) */
    evaluate(pruefung, vorlage = '', vid = '') {
        const conds = parsePruefung(pruefung);
        if (!conds.length) return { ok: false, score: 0, note: 'keine Prüfung angegeben' };
        let id = vid;
        if (!id && vorlage) try { id = parseVorlage(vorlage)?.sheet.id || ''; } catch (e) { }
        const p = this.api.project(), tab = (id && p.tabs.find(x => x.sheet && x.sheet.id === id)) || p.tabs[p.tab];
        const R = conds.map(c => checkOne(tab, c)), good = R.filter(r => r.ok).length;
        return { ok: good === R.length, score: Math.round(good / R.length * 1000) / 1000, note: R.map(r => (r.ok ? '✓ ' : '✗ ') + r.note).join(' · ').slice(0, 200) };
    }

    changed() {
        if (this.readonly || this.sol || !this.origin) return; // Lösungsansicht: nichts speichern
        clearTimeout(this.timer); this.timer = setTimeout(() => this.sendState(), 700);
    }
    sendState(req = '') {
        clearTimeout(this.timer);
        const p = this.api.project();
        const tabs = p.tabs.map(t => ({ name: t.name, sheet: t.sheet, dfds: t.dfds || {}, tasks: t.tasks || {} }));
        let state = { v: 1, tabs, tab: p.tab, sel: this.api.cell(), runs: this.runs };
        if (JSON.stringify(state).length > MAX_STATE) { this.api.toast('Der Stand ist sehr groß geworden – lösche nicht mehr gebrauchte Reiter.'); }
        const nF = tabs.reduce((n, t) => n + Object.values(t.sheet.cells || {}).filter(v => /^\s*=/.test(v)).length, 0), nD = tabs.reduce((n, t) => n + Object.keys(t.dfds || {}).length, 0);
        const text = `${tabs.length} Tabelle${tabs.length === 1 ? '' : 'n'}, ${nF} Formel${nF === 1 ? '' : 'n'}, ${nD} Diagramm${nD === 1 ? '' : 'e'}`;
        this.post({ action: 'state', state, summary: { pct: Math.min(100, (nF + nD) * 10), text }, ...(req ? { req } : {}) });
    }
}
