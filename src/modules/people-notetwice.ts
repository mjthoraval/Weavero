// One note in two editors: the researcher's pane yields (notetwice141).
//
// Zotero itself loses words when a note is open in two of its editors. A second after the last key the note is saved
// (editor-core.js debouncedUpdate -> editorInstance.js _save); the other editor takes the saved text in
// (noteEditor.js notify -> applyIncrementalUpdate -> applyExternalChanges, the whole document replaced) and writes its
// copy back; that echo replaces, in the first one, what was typed meanwhile (measured with real keys, 2026-12-23, 10.0.11
// and 11.0). The note shown at the right of a researcher's publications (people-wannots.ts _wvPaKidPane) is one more
// editor of a note Zotero may already show, so it must never be the second one that writes:
//   - ANOTHER editor of the note that can write (the library's pane, a tab, a window, a reader's pane, another of our
//     own panes): ours is Zotero's read-only editor, saves nothing, follows the other's text, and says so in one line
//     with a button that leads there. When the other has gone, ours can be typed in again, by itself.
//   - Ours open FIRST: at the moment the other registers, ours takes no key any more, what it holds is saved, then it
//     yields. Leaving our editor saves at once, so that there is nothing left to save when another opens. Words not in
//     the database yet are put in the note before the other reads it (`hand`), and saved as that editor's own: Zotero
//     would otherwise draw it anew once they are written, over the first letters typed there.
//   - The library's pane keeps the last note's editor alive behind whatever it shows next (itemPane.js renderNoteEditor
//     only changes the deck's page). That hidden editor alone is closed, as Zotero closes it when another note is
//     selected (noteEditor.js `item` setter: uninit, no instance, another item), once its words are in the database and
//     only while the pane shows something else. Any doubt, any error: ours yields. (Master's word, 2026-12-23 20:58.)
//   - The note changed ELSEWHERE (a sync, an undo, another plugin) while ours has words of its own: neither is lost. A save
//     waits for the database, and what it was made from can be old by its turn: so its text is made in its own transaction,
//     where nobody else writes, from the note as it is then (`settle`), and our page takes that text at the same moment.
//     The news of a change (applyIncrementalUpdate) does the same at once. (notesave142, 2026-12-24.)
// Zotero's own editors are never patched; one field of its element, _lastHtmlValue, is set once as it starts, when words of
// ours were put in the note for it (`handsKnown`). Their registration is watched (Zotero.Notes, lib/wrap.ts, given back at
// the end), and what is overridden is overridden on the instances of our own panes.
//
// Mixed onto WeaveroPlugin.prototype after people-wannots.ts (index.ts). Guard: test/people-notetwice.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { winOf, wvHtmlEl } from "../lib/dom";
import { wvClearTimeout, wvSleep, wvTimeout } from "../lib/timers";
import { wvNoteHolds, wvNoteMerge } from "../lib/note-merge";
import { wvNoteQuitDone, wvNoteQuitGoing, wvNoteQuitHold, wvNoteQuitOver, wvNoteQuitUnwire, wvNoteQuitWire } from "../lib/note-quit";
import { wvNoticeClose } from "../lib/notice";
import { wvMainWins } from "../lib/windows";
import { wvUnwrap, wvWrap } from "../lib/wrap";
import { wvCloneFor } from "../lib/xray";

interface NoteData { state?: object; html?: string | null }
interface EdState { doc: object; plugins: Array<{ spec: { filterTransaction?: unknown } }> }
interface Core { readOnly: boolean; view?: { state: EdState; updateState(s: object): void }; applyExternalChanges?(d: NoteData, keep: boolean): boolean }
interface PageWin extends Window {
    wrappedJSObject: { getDataSync?(changed: boolean): NoteData | null; _currentEditorInstance?: { instanceID?: string; _editorCore?: Core | null } };
}
interface NoteItem {
    id: number; note: string;
    setNote(html: string): boolean;
    hasChanged(): boolean;
    isEditable?(): boolean;
    getNoteTitle?(): string;
    save(o: object): Promise<unknown>;
}
/** Zotero.EditorInstance (editorInstance.js, the same members in 10.0.11 and 11.0). */
interface Inst {
    instanceID: string;
    _item?: NoteItem | null;
    _readOnly?: boolean;
    _disableSaving?: boolean;
    _tabID?: string;
    _iframeWindow?: PageWin | null;
    _citationDialogWindow?: Window | null;
    _initPromise?: Promise<unknown>;
    _save(d: NoteData | null, ...more: unknown[]): Promise<void>;
    saveSync(): void;
    applyIncrementalUpdate(d: NoteData, keep?: boolean): void;
    reinit(state?: object | null): Promise<void>;
    uninit(): Promise<void>;
}
/** Zotero's <note-editor> (noteEditor.js). */
interface NoteEd extends Element {
    mode: string;
    viewMode: string;
    parent: unknown;
    item: NoteItem;
    _item?: NoteItem | null;
    _destroyed?: boolean;
    _editorInstance?: Inst | null;
    /** The note's text as it last heard of it: news without a text of its own draws the page anew when the note has another. */
    _lastHtmlValue?: string;
    initEditor(): Promise<void>;
    getCurrentInstance(): Inst | null | undefined;
}
interface ItemPane extends Element { mode: string; _deck?: { selectedPanel?: Element | null } }
interface MainWin extends Window {
    Zotero_Tabs?: { selectedID: string; select(id: string): void; _tabs: Array<{ id: string }> };
    ZoteroPane?: { selectItem(id: number): Promise<unknown> };
    _wvWT?: { tabs: Array<{ id: string; noteEditor?: Element | null }> };
}
/** What an editor of ours was made from: the note's text `was`, and the same text as the editor writes it (null: not known,
 *  `was` does). What its page has besides is ours. */
interface Base { was: string | null; ed: string | null }
/** One editor made in a pane, from its drawing to the next. */
interface Gen {
    base: Base;
    /** Its page is drawn. */
    ready: boolean;
    /** The text it last asked to save: the one there is once its page is gone. */
    sent: string | null;
    /** The page's own form of that text, which Zotero gives to the note's other editors. */
    state?: object;
    /** Its words put in the note for another editor (`hand`), not in the database yet. */
    gave: string | null;
    /** The text its page did not take: the page is closed to keys, and drawn anew once this is saved (`again`). */
    over: string | null;
    again: boolean;
    /** Our text left in the note by a save that failed as it ended: the database does not have it, though Zotero takes it for
     *  saved. */
    torn: string | null;
    /** A save of it is writing the text of `set`, put in the note just before; made from `undo`. */
    put: { set: Base; undo: Base } | null;
    /** The one before it in the same instance, whose page is there until this one's is. */
    prev: Gen | null;
}
/** A save of ours: the editor it comes from, and its text (null: it writes nothing). `left`: the words of that editor, gone since, were
 *  put in the note for one that started while the save waited (`handsLeft`): `by`, which has the text `had`. */
interface Sent { gen: Gen; html: string | null; left?: boolean; by?: string; had?: string }
/** A save of ours under way, of the note `id`. `to`: the editor that has just started, its note not known yet, and the text it reads
 *  if it is this one (`handsKnown`). */
interface Under { id: number; p: Pane; inst: Inst; what: Sent; to?: { inst: Inst; had?: string } }
interface Pane {
    win: Window;
    box: Element;
    ed: NoteEd;
    id: number;
    /** Its library can be written in. */
    want: boolean;
    /** "edit" is also the claim on the note, before its editor is there: another of our panes sees it. */
    state: "edit" | "view";
    /** Things under way in it (run). */
    busy: number;
    /** Seen in its document: a page may be built before it is put there. */
    on: boolean;
    /** Times in a row its editor was not in the mode asked for. */
    odd: number;
    /** One more at each note put in it: what was under way for the one before leaves it alone. */
    turn: number;
    /** Ends at the next `turn` (`goOn`): what waits for a save stops there, for a save that is refused has no end. */
    left: Promise<void>;
    goOn: () => void;
    /** Its editor's own text as it was last given to the note, or opened with. */
    last?: string | null;
    /** Another at each editor made in it: what an earlier one had asked for says nothing of the note as this one has it. */
    gen: Gen;
    /** Its saves under way. */
    saves: Map<Promise<unknown>, Sent>;
    /** Words put in the note for the editor `by` that was starting, not in the database yet. `late`: a change made
     *  elsewhere was being written at that moment, and Zotero draws it in that editor once it is. */
    hand: { by: string; html: string; late: boolean } | null;
    /** No new try to close the library's hidden editor before (Date.now()). */
    retry: number;
    /** The editor of the note before, kept out of sight and closed to keys until this one opens. */
    held?: Inst | null;
    blurOn?: PageWin | null;
    startOn?: PageWin | null;
}
interface Holder { inst: Inst | null; ed: NoteEd | null; pane: Pane | null; hidden: ItemPane | null }
interface TwiceZotero {
    Notes: { _editorInstances: Inst[]; AUTO_SYNC_DELAY?: number; notePrefix?: string; noteSuffix?: string; unregisterEditorInstance(i: Inst): Promise<void> };
    DB: { executeTransaction(f: () => Promise<void>): Promise<unknown>; valueQueryAsync(sql: string, p: unknown[]): Promise<unknown> };
    getMainWindows(): MainWin[];
    Items: { get(id: number): unknown };
    debug(s: string): void;
}
declare const Zotero: TwiceZotero;

type Live = { _wvWTSwitch(win: Window, id: string): void; _wvPeopleTabOpen(win: Window, o: object): unknown; _wvPeopleShown(win: Window): boolean; _wvToast?(title: string, messages: string[], opts: { id: string }): unknown };
const live = (): Live | null => wvLivePlugin() as Live | null;
const dbg = (what: string, e?: unknown) => Zotero.debug("[Weavero] people note twice " + what + (e === undefined ? "" : ": " + (e instanceof Error ? e.message : typeof e === "string" ? e : "?")));

const LAYER = "noteTwice";
/** While a pane yields, how often the other editor is looked at again: a window that dies unregisters nothing. */
const POLL_MS = 700;
/** The longest a hidden editor's save is waited for; then ours yields. */
const SAVE_MS = 4000;
const RETRY_MS = 5000;
/** A word that is not saved after that long is said, whatever the number of tries. */
const SAY_MS = 10000;
/** An editor its element has let go of may still be saving; after that long it is one Zotero never unregistered. */
const LEFT_MS = 15000;
/** itemPane.js `mode`, but "note". */
const OTHER_MODES = ["message", "item", "duplicates", "annotations", "batch-edit-prompt"];

const panes = new Map<Element, Pane>();
const leftAt = new WeakMap<Inst, number>();
/** The editors of ours that Zotero has closed: their page can be there for a moment still. */
const shut = new WeakSet<Inst>();
/** The saves under way of all our editors, those of a page just drawn anew too, each with its note. */
const under = new Map<Promise<unknown>, Under>();
/** The editors that have just started on a note with words of ours put in it for them. */
const handed = new WeakSet<Inst>();
let poll: unknown = null;

export const WV_NT_CSS = `
/* The note is open in another editor: one line over it, as over the publications in their own window (people-popwin.ts). */
.wv-pp-ip-zot > .wv-pp-twice { flex: none; padding: 6px 8px; border-bottom: 1px solid var(--fill-quinary, rgba(128, 128, 128, 0.3)); }
.wv-pp-ip-zot > .wv-pp-twice[hidden] { display: none; }
`;

/** Whether `p` ends within `ms`, without an error. */
const within = async (p: Promise<unknown>, ms: number): Promise<boolean> => {
    const late = {};
    try { return await Promise.race([p, wvSleep(ms).then(() => late)]) !== late; } catch (e) { return false; }
};

/** The element `inst` is drawn in: the <note-editor>, or the frame itself in another plugin's page; null when its page
 *  is gone. */
function frameOf(inst: Inst): Element | null {
    try {
        const w = inst._iframeWindow;
        const bc = w && !w.closed ? w.browsingContext as { embedderElement?: Element | null } | null : null;
        const f = bc ? bc.embedderElement || null : null;
        const win = f && f.isConnected ? winOf(f) as Window | null : null;
        return win && !win.closed ? f : null;
    }
    catch (e) { return null; }
}
const edOf = (inst: Inst): NoteEd | null => { const f = frameOf(inst); return f ? f.closest<NoteEd>("note-editor") : null; };

/** The page of `inst` and its editor, once drawn. */
function coreOf(inst: Inst | null | undefined): Core | null {
    try {
        const p = inst && inst._iframeWindow ? inst._iframeWindow.wrappedJSObject._currentEditorInstance : null;
        return inst && p && p.instanceID === inst.instanceID && p._editorCore && p._editorCore.view ? p._editorCore : null;
    }
    catch (e) { return null; }
}
const dataOf = (inst: Inst, changed: boolean): NoteData | null => {
    const p = inst._iframeWindow ? inst._iframeWindow.wrappedJSObject : null;
    const d = p && p.getDataSync ? p.getDataSync(changed) : null;
    return d ? JSON.parse(JSON.stringify(d)) as NoteData : null;
};

/** What the page of `inst` has already sent (its text, a second after a key) has reached Zotero: messages come in order. */
async function drained(inst: Inst): Promise<boolean> {
    const w = inst._iframeWindow;
    if (!w) return false;
    const mark = "wv-" + Math.random();
    let on: ((e: MessageEvent) => void) | null = null;
    const got = new Promise<void>((resolve) => {
        on = (e: MessageEvent) => { try { if (e.data && e.data.instanceID === mark) resolve(); } catch (er) {} };
        w.addEventListener("message", on);
        w.postMessage(wvCloneFor({ instanceID: mark, message: { action: "wv" } }, w), "*");
    });
    try { return await within(got, 2000); }
    finally { try { if (on) w.removeEventListener("message", on); } catch (e) {} }
}

/** The library's item pane that has `inst` behind something else, read from its deck; null whenever that is not sure. */
function hiddenIn(inst: Inst): ItemPane | null {
    try {
        const ed = edOf(inst);
        if (!ed || ed.id !== "zotero-note-editor" || ed._editorInstance !== inst) return null;
        const win = winOf(ed) as MainWin;
        const ip = ed.closest<ItemPane>("item-pane");
        if (!ip || !Zotero.getMainWindows().includes(win) || (win.document.getElementById("zotero-item-pane") as Element | null) !== ip) return null;
        const shown = ip._deck ? ip._deck.selectedPanel : null;
        if (!OTHER_MODES.includes(ip.mode) || !shown || shown.contains(ed)) return null;
        return ip;
    }
    catch (e) { return null; }
}

/** Whether `inst` can still write in its note. */
function writes(inst: Inst): boolean {
    if (inst._readOnly) return false;
    const f = frameOf(inst);
    if (!f) return false;
    const ed = f.closest<NoteEd>("note-editor");
    if (!ed || ed._editorInstance === inst) return true;
    const t = leftAt.get(inst);
    if (t === undefined) { leftAt.set(inst, Date.now()); return true; }
    return Date.now() - t < LEFT_MS;
}

/** The other editor that holds the note of `p`: one in view before a hidden one. */
function holderOf(p: Pane, id = p.id): Holder | null {
    let hid: Holder | null = null;
    for (const q of panes.values()) {
        if (q === p || q.id !== id || !q.ed.isConnected || q.win.closed) continue;
        const i = q.ed.getCurrentInstance();
        if (q.state === "edit" || (i && i._item && i._item.id === id && !i._readOnly)) return { inst: i || null, ed: q.ed, pane: q, hidden: null };
    }
    for (const inst of Array.from(Zotero.Notes._editorInstances || [])) {
        try {
            if (!inst || !inst._item || inst._item.id !== id || !writes(inst)) continue;
            const ed = edOf(inst);
            if (ed && panes.has(ed)) continue;
            const hidden = hiddenIn(inst);
            if (!hidden) return { inst, ed, pane: null, hidden: null };
            hid = hid || { inst, ed, pane: null, hidden };
        }
        catch (e) { dbg("look err", e); return { inst, ed: null, pane: null, hidden: null }; }
    }
    return hid;
}

const present = (p: Pane): boolean => {
    try { p.on = p.on || p.ed.isConnected; return panes.get(p.ed) === p && (p.ed.isConnected || !p.on) && !p.win.closed && !p.ed._destroyed; } catch (e) { return false; }
};
/** On screen: another tab of its window hides the page. */
const shown = (p: Pane): boolean => { try { return p.box.getClientRects().length > 0; } catch (e) { return false; } };

const born = (was: string | null, prev: Gen | null = null): Gen => ({ base: { was, ed: null }, ready: false, sent: null, gave: null, over: null, again: false, torn: prev ? prev.torn : null, put: null, prev });
/** The text on the page of `inst` now; null when it has none. */
const pageText = (inst: Inst): string | null => { try { const d = coreOf(inst) ? dataOf(inst, false) : null; return d && typeof d.html === "string" ? d.html : null; } catch (e) { return null; } };
/** The last text of the editor `g`: its page's, letters typed a moment ago too, for as long as that page is there. */
const newest = (p: Pane, g: Gen, inst: Inst): string | null => {
    if (g.over !== null) return g.over;
    const live = p.gen === g && g.ready ? pageText(inst) : null;
    return live !== null ? live : g.sent;
};

/** Words of our editor that the note does not have: its text is not the one last given to Zotero. */
function unsaved(p: Pane, inst: Inst): NoteData | null {
    if (!coreOf(inst)) return null;
    if (p.gen.torn !== null) return dataOf(inst, false);
    if (p.last == null) return dataOf(inst, true);
    const d = dataOf(inst, false);
    return d && typeof d.html === "string" && d.html !== p.last ? d : null;
}

/** The save `w` of our editor `inst`, followed to its end. */
const saving = (p: Pane, inst: Inst, w: Promise<void>, what: Sent): Promise<void> => {
    const g = what.gen, it = what.html !== null ? inst._item : null;
    // A try can wait half a minute for a busy database before it fails: said by the clock, not by the tries.
    const late = it ? wvTimeout(() => tell(it, true), SAY_MS) : null;
    const seen = w.then(() => true, () => false).then((done) => {   // ignored: `w` goes back to the caller, its error with it
        p.saves.delete(seen);
        under.delete(seen);
        wvNoteQuitDone(seen);
        wvClearTimeout(late as Parameters<typeof wvClearTimeout>[0]);
        if (done && it && !waiting(it.id).length) tell(it, false);
        // The merged text its page did not take is in the note: drawn from there.
        if (done && g.again && inst._item && g.over !== null && same(g.over, inst._item.note)) redraw(p, g, inst);
    });
    p.saves.set(seen, what);
    if (what.html !== null && inst._item) { under.set(seen, { id: inst._item.id, p, inst, what }); wvNoteQuitHold(seen); }
    return w;
};
function redraw(p: Pane, g: Gen, inst: Inst) {
    g.again = false;
    if (p.gen === g && p.state === "edit" && !inst._readOnly && p.ed.getCurrentInstance() === inst) void inst.reinit().catch((e: unknown) => dbg("again err", e));
}
/** Our own saves of the note `id` under way. */
const waiting = (id: number): Array<Promise<unknown>> => Array.from(under).filter(([, s]) => s.id === id).map(([w]) => w);

/** `p` begins another turn. */
function turned(p: Pane) {
    p.turn++;
    p.goOn();
    p.left = new Promise((r) => { p.goOn = r; });
}
/** The saves `w`, or another note chosen in `p` meanwhile. */
const savedOrLeft = (p: Pane, w: Array<Promise<unknown>>): Promise<unknown> => Promise.race([Promise.all(w), p.left]);

/** One text as another, but for what item.js setNote takes out. */
const bare = (html: string): string => html.replace(/\p{Cc}/gu, "").trim();
const same = (a: string | null, b: string): boolean => a !== null && (a === b || bare(a) === bare(b));

/** `t` without the element Zotero puts around a note's text in the database (item.js _saveData). */
const inner = (t: string): string => { const a = Zotero.Notes.notePrefix || "", z = Zotero.Notes.noteSuffix || ""; return a && t.startsWith(a) && t.endsWith(z) ? t.slice(a.length, t.length - z.length) : t; };
/** The note's text in the database. */
const kept = async (id: number): Promise<string> => inner(await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [id]) as string | null || "");

/** The note `it` is not saved yet, or is: said over the main window, with its title, until it is. */
function tell(it: NoteItem, failed: boolean) {
    const id = "wv-note-unsaved-toast-" + it.id;
    try {
        const P = live();
        if (failed && P && P._wvToast) P._wvToast(it.getNoteTitle ? it.getNoteTitle() : "", [wvStr("weavero-people-note-unsaved", null, null)], { id });
        else if (!failed) for (const w of wvMainWins() as Window[]) { const b = w.document.getElementById(id); if (b) wvNoticeClose(b); }
    }
    catch (e) { dbg("notice err", e); }
}

/** The note's text is `now` while a save of `g` writes another. Zotero has put the older one back: that save fails, and says so
 *  only once its transaction is undone. The news of a change made elsewhere can come before; taken for a change to what we
 *  had written, it would take our words out (2026-12-25). Ours is made from what it was before that save, then; and so it is
 *  when the note is given a text without our words. Given one with them, that is a change to ours, which will be written. */
function rebase(p: Pane, g: Gen, now: string) {
    const put = g.put;
    if (put === null || g.base !== put.set || same(put.set.was, now)) return;
    const { was, ed } = put.undo, from = ed !== null ? ed : was;
    if (from === null || same(was, now) || !holds(p.ed, from, put.set.ed || "", now)) g.base = put.undo;
}

/** The text of our editor `g` for its note, whose own text is `now`: ours, from what the note was when ours was made. Changed
 *  elsewhere since: that change and the words of ours, both; our page is given it at once, so that the next key goes on from
 *  it. Our own earlier saves are no change (`Gen.base`), nor are our words put in the note for another editor (`gave`) or
 *  left in it by a save that failed (`torn`). `clean`: nothing of ours in it, there is nothing to write.
 *  It runs in the save's transaction: nothing here may throw, nor wait. */
function settle(p: Pane, g: Gen, inst: Inst, now: string, html = "", keepSel = true): { out: string; clean: boolean } {
    rebase(p, g, now);
    const { was, ed } = g.base, live = newest(p, g, inst), mine = live !== null ? live : html;
    if (was === null || same(was, now)) return ed !== null && ed === mine ? { out: now, clean: true } : { out: mine, clean: false };
    if (same(g.gave, now) || same(g.torn, now)) return { out: mine, clean: false };
    let from = ed !== null ? ed : was, clean = same(from, mine), all = now;
    if (!clean) {
        // What another editor made of the words it was handed over: they are there.
        if (g.gave !== null && same(g.gave, mine) && holds(p.ed, from, mine, now)) clean = true;
        else all = merged(p.ed, from, mine, was, now);
    }
    from = all;
    g.gave = null;
    let own: string | null = null;
    const core = p.gen === g && g.ready ? coreOf(inst) : null;
    if (core) {
        let took = false, shut = false;
        try { shut = core.readOnly; took = !!core.applyExternalChanges && core.applyExternalChanges(wvCloneFor({ html: all }, inst._iframeWindow), keepSel) === true; } catch (e) { dbg("take in err", e); }
        if (took) {
            g.over = null;
            const t = pageText(inst);
            if (clean) own = t;
            else if (t !== null) from = t;
        }
        // Not taken (an emptied note, a page closed to keys): drawn anew, as Zotero does then (editorInstance.js,
        // incrementalUpdateFailed). No key goes into the older text meanwhile.
        else {
            // One closed already is drawn anew too: Zotero closes it when it gives a save up (its "crash" message), and its own
            // editor opens again at the next change (2026-12-25).
            g.over = all;
            g.again = true;
            if (!shut) try { freeze(core); } catch (e) { dbg("close err", e); }
        }
    }
    g.sent = from;
    g.state = undefined;
    g.base = { was: now, ed: own };
    if (clean && p.gen === g) p.last = own !== null ? own : p.last;
    return { out: from, clean };
}

/** The editor in whose name `what` is written, of the text the note `it` has now: the next one of the note, when that is what it has.
 *  Zotero draws every other one anew, over what is typed there. */
const heir = (what: Sent, it: NoteItem): string | undefined => (what.by !== undefined && what.had !== undefined && same(what.had, it.note) ? what.by : undefined);

/** The note `it` of our editor `g`, for ONE save of it, which runs in its own transaction: its text is made there. */
function writer(p: Pane, g: Gen, inst: Inst, it: NoteItem, what: Sent) {
    let undo = g.base, set: Base | null = null, wrote: string | null = null, put: Gen["put"] = null;
    const ended = () => { if (g.put === put) g.put = null; };
    /** Our text put in the note; false: it has it. */
    const lay = (): boolean => {
        const { out, clean } = settle(p, g, inst, it.note, what.html || "");
        undo = g.base;
        const r = it.setNote(out);
        what.html = it.note;
        if (!clean) {
            set = g.base = { was: it.note, ed: out };
            g.put = put = { set, undo };
            g.sent = out;
            if (p.gen === g) p.last = out;
        }
        return r;
    };
    return {
        lay,
        /** `o`: its options, asked at each write: its text can be another. */
        async save(o: () => object, own: boolean) {
            for (let n = 0; ; n++) {
                const text = inner(it.note);
                await it.save(o());
                wrote = text;
                // The note given another text while ours was written, by one that waits for no transaction: Zotero has taken it
                // for saved. Both, once more.
                rebase(p, g, it.note);
                ended();
                if (same(text, it.note) || (g.gave !== null && same(g.gave, it.note))) return;
                if (n >= 3 || (!own && inst._disableSaving)) return;
                lay();
                dirty(it);
            }
        },
        /** Its transaction is over. */
        done() { if (wrote !== null) { g.torn = null; if (what.left && same(g.gave, wrote)) g.gave = null; } },
        /** Nothing was written: what ours has is still to be saved. An error of the save itself, and Zotero has put the note
         *  back; one of the transaction's end, and the note has our text still. */
        undone() {
            ended();
            if (set !== null) g.torn = set.was;
            if (set !== null && g.base === set) g.base = undo;
            if (p.gen === g) p.last = g.base.ed !== null ? g.base.ed : g.base.was;
        },
    };
}
/** The note `it` to be written with the text it has, though Zotero takes that for saved. */
function dirty(it: NoteItem) {
    if (it.hasChanged()) return;
    const t = it.note;
    it.setNote(t + "<p></p>");
    it.setNote(t);
}

/** The words `d` of our `inst` written in its note, as editorInstance.js _save does, in the name of the editor `by`: Zotero
 *  draws every other one anew. For words that are in the note already (`hand`), which _save takes for saved. `older`: what
 *  ours had asked to save before. */
async function keep(p: Pane, g: Gen, inst: Inst, d: NoteData, by: string, what: Sent, older: Sent[] = []) {
    const it = inst._item;
    if (!it || typeof d.html !== "string") return;
    /** Once so, for every try: what the other editor has been given does not change with ours refused. */
    let other = false, told = false;
    const since = Date.now(), say = () => { if (!told) { told = true; tell(it, true); } };
    for (let n = 1; ; n++) {
        const w = writer(p, g, inst, it, what);
        try {
            await Zotero.DB.executeTransaction(async () => {
                const db = await kept(it.id);
                // One of ours was being written when the other editor started, or the note is changed elsewhere since: Zotero
                // has drawn that text in it, without our words, and is to draw this one.
                other = other || older.some((s) => s.html !== null && same(s.html, db)) || !(same(g.base.was, it.note) || same(g.gave, it.note) || same(g.torn, it.note));
                w.lay();
                // The other editor has saved meanwhile, from our words on: nothing to add.
                if (!it.hasChanged() && !same(db, it.note)) dirty(it);
                if (it.hasChanged()) await w.save(() => {
                    // One more editor may have started since the last try.
                    const to = heir(what, it), as = to !== undefined ? to : other ? inst.instanceID : by;
                    return { notifierData: { autoSyncDelay: Zotero.Notes.AUTO_SYNC_DELAY, noteEditorID: as, state: to !== undefined ? g.state : as === inst.instanceID ? undefined : d.state } };
                }, true);
            });
            g.gave = g.torn = null;
            if (told) tell(it, false);
            return;
        }
        catch (e) {
            // The database held by something long, or a write refused: again. Nobody else has these words: Zotero reads the
            // note back from the database after a save that failed (dataObject.js _recoverFromSaveError). So for as long as
            // the note is there and Weavero runs, more slowly after a while, and said then (review j7-notes, 2026-12-24).
            dbg("save err " + n, e);
            w.undone();
            if (!Zotero.Items.get(it.id) || (!wvNoteQuitGoing() && (n >= 10 || wvNoteQuitOver()))) { tell(it, false); throw e; }
            // Its library cannot be written in any more: no end to it. The notice stays.
            if (n >= 10 && it.isEditable && !it.isEditable()) { say(); throw e; }
            if (n >= 10 || Date.now() - since > SAY_MS) say();
            await wvSleep(n < 10 ? 500 : RETRY_MS);
        }
    }
}

/** One save of our editor by Zotero's own _save, the note's text made in its transaction (`writer`): everything else of
 *  `inst` is as it is, its tries after a database held too long too. */
function saves(p: Pane, g: Gen, inst: Inst, it: NoteItem, cls: Inst, what: Sent, more: unknown[]): Promise<void> {
    const w = writer(p, g, inst, it, what), asked = what.html;
    const item = {
        setNote: () => {
            if (inst._disableSaving || !Zotero.Items.get(it.id)) return false;
            // In the note already, for the next editor (`handsLeft`), and not in the database.
            const torn = g.torn !== null, gave = !!what.left && same(g.gave, it.note), laid = w.lay();
            if ((torn || gave) && !laid) dirty(it);
            return torn || laid || gave;
        },
        // The page's own touch of a text leaves the note's date alone; words typed since then do not.
        save: (o: { skipDateModifiedUpdate?: boolean; notifierData?: object }) => w.save(() => {
            const to = heir(what, it);
            return Object.assign({}, o, same(asked, it.note) ? {} : { skipDateModifiedUpdate: undefined },
                to === undefined ? {} : { notifierData: Object.assign({}, o.notifierData, { noteEditorID: to, state: g.state }) });
        }, false),
    };
    const as = new Proxy(inst, {
        get: (t, k) => (k === "_item" ? item : Reflect.get(k === "_save" ? cls : t, k, t) as unknown),
        set: (t, k, v) => Reflect.set(t, k, v, t),
    });
    return cls._save.call(as, { html: asked }, ...more).then(() => {
        w.done();
        // Put in the note for another editor, and taken for saved: whatever the reason, not without a look in the database.
        if (g.gave !== null && !inst._disableSaving && wvNoteQuitGoing()) return keep(p, g, inst, { html: g.sent }, inst.instanceID, what);
        return undefined;
    }, (e: unknown) => {
        w.undone();
        // Refused or given up, its editor gone: nobody asks for these words again, and the note does not have them.
        if ((what.left || shut.has(inst)) && wvNoteQuitGoing()) return keep(p, g, inst, { html: g.sent }, inst.instanceID, what);
        throw e;
    });
}

/** The editor `other` starts (its note is not known yet, it reads its text next, in this same turn): words of ours that
 *  are not in the database are put in the note now. */
function hands(other: Inst) {
    for (const p of panes.values()) {
        try {
            const inst = p.ed.getCurrentInstance();
            // One that is closed has asked for its last save: `handsLeft`, though its page can be there for a moment still.
            if (p.state !== "edit" || !inst || inst === other || shut.has(inst) || inst._readOnly || inst._disableSaving || !inst._item || inst._item.id !== p.id) continue;
            const d = unsaved(p, inst) || (p.saves.size && coreOf(inst) ? dataOf(inst, false) : null);
            if (!d || typeof d.html !== "string") continue;
            // Changed elsewhere, the news not here yet: that change with them.
            const g = p.gen, now = inst._item.note;
            rebase(p, g, now);
            const late = !same(g.base.was, now);
            const { out } = settle(p, g, inst, now, d.html);
            inst._item.setNote(out);
            handed.add(other);
            g.gave = inst._item.note;
            p.hand = { by: other.instanceID, html: out, late };
        }
        catch (e) { dbg("hand err", e); }
    }
    handsLeft(other);
}

/** And the words of an editor of ours that has been left, its save waiting for the database still: made without them, the next
 *  editor of the note was Zotero's, drawn anew over what was typed there once they were written; or ours again, which took them
 *  for a change made elsewhere, and the line typed in was there twice (notedouble373, 2026-12-31). */
function handsLeft(other: Inst) {
    /** The text `other` has with the words of each of them; undefined when that is not sure. */
    const had = new Map<Gen, string | undefined>();
    for (const s of under.values()) {
        try {
            const { p, inst, what } = s, g = what.gen, it = inst._item;
            // One whose page is there is done above.
            if (!it || it.id !== s.id || inst === other || inst._disableSaving || (!shut.has(inst) && p.state === "edit" && panes.get(p.ed) === p && p.ed.getCurrentInstance() === inst && coreOf(inst))) continue;
            if (!had.has(g)) {
                const now = it.note;
                rebase(p, g, now);
                // A text being written at this moment, an older one of ours or a change made elsewhere: its own news comes after, and
                // Zotero draws `other` from that. Ours is to be drawn there after it, so not written in the name of `other`.
                const sure = (same(g.base.was, now) || same(g.gave, now)) && !Array.from(under.values()).some((u) => u.id === s.id && u.what.gen.put !== null);
                const { out, clean } = settle(p, g, inst, now, what.html || "");
                if (clean) continue;
                it.setNote(out);
                handed.add(other);
                g.gave = it.note;
                had.set(g, sure ? it.note : undefined);
            }
            what.left = true;
            s.to = { inst: other, had: had.get(g) };
        }
        catch (e) { dbg("hand err", e); }
    }
}
/** The note of `other` is known: the words put in it for it are saved as its own. One of another note, or a read-only one, changes
 *  nothing for the editor that has them already. */
function handsKnown(other: Inst) {
    // Its page is drawn from the note with those words; its element took the note's text before them. Any news of the note then
    // (a refresh, a save without its state) would draw that page anew, over what is typed there (2026-12-31).
    const ed = handed.delete(other) && other._item ? edOf(other) : null;
    if (ed && !panes.has(ed) && ed._editorInstance === other && ed._lastHtmlValue !== undefined) ed._lastHtmlValue = (other._item as NoteItem).note;
    for (const s of under.values()) if (s.to && s.to.inst === other) {
        if (other._item && other._item.id === s.id && !other._readOnly) { s.what.by = other.instanceID; s.what.had = s.to.had; }
        s.to = undefined;
    }
}

/** It was another note's editor, or a read-only one: ours goes on, its words are saved as its own. */
function handsBack(other: Inst) {
    for (const p of panes.values()) if (p.hand && p.hand.by === other.instanceID && p.state === "edit" && !holderOf(p)) {
        const inst = p.ed.getCurrentInstance(), d = inst && coreOf(inst) ? dataOf(inst, false) : null;
        if (inst && d) void inst._save(d);
    }
}

/** Our editor takes no key any more, from this moment. */
function freeze(core: Core) {
    core.readOnly = true;
    if (core.view) core.view.updateState(core.view.state);
}

/** The page `w` of `p` starts the editor Zotero holds, and no other: the start of one it has let go of can come late, after ours
 *  is drawn, and nobody would hear what is typed there. */
function only(p: Pane, w: PageWin | null | undefined) {
    if (!w || p.startOn === w) return;
    p.startOn = w;
    w.addEventListener("message", (e: MessageEvent) => {
        try {
            const d = e.data as { instanceID?: string; message?: { action?: string } } | null, i = p.ed.getCurrentInstance();
            if (d && d.message && d.message.action === "init" && live() && (!i || shut.has(i) || i.instanceID !== d.instanceID)) e.stopImmediatePropagation();
        }
        catch (er) { dbg("start err", er); }
    }, true);
}

/** The note's text put in our read-only editor in place: its scroll stays, nothing is saved (editorInstance.js drops the
 *  message of a read-only editor). False: its page must be loaded again. */
function follow(inst: Inst): boolean {
    const core = coreOf(inst);
    if (!core || !core.view || !inst._readOnly || !inst._item || !core.applyExternalChanges) return false;
    // A page opened read-only has a plugin that drops every change of its text, and says "done" all the same.
    const drops: Array<{ filterTransaction?: unknown }> = [], was: unknown[] = [];
    try {
        for (const g of Array.from(core.view.state.plugins)) if (g.spec.filterTransaction) { drops.push(g.spec); was.push(g.spec.filterTransaction); g.spec.filterTransaction = undefined; }
        const before = core.view.state.doc;
        core.readOnly = false;
        return core.applyExternalChanges(wvCloneFor({ html: inst._item.note }, inst._iframeWindow), true) === true && core.view.state.doc !== before;
    }
    catch (e) { dbg("follow err", e); return false; }
    finally { drops.forEach((d, n) => { d.filterTransaction = was[n]; }); try { freeze(core); } catch (e) {} }
}

/** The read-only editor of `p` given the note's text as it is now. False: its page must be loaded again. */
function follows(p: Pane, inst: Inst): boolean {
    const now = inst._item ? inst._item.note : null;
    if (!follow(inst)) return false;
    p.gen.base = { was: now, ed: null };
    return true;
}

/** The note changed elsewhere (a sync, an undo) while it is to be typed in here: its text in our editor, which goes on from
 *  it. The text itself, never the one the news carries: that can be older. Words typed here and not saved yet stay in it,
 *  and are saved with it. False: the page is not drawn yet. */
function takeIn(p: Pane, g: Gen, inst: Inst, now: string, keepSel: boolean): boolean {
    if (!coreOf(inst)) return false;
    const { out, clean } = settle(p, g, inst, now, "", keepSel);
    if (!clean) void inst._save({ html: out }).catch((e: unknown) => dbg("save err", e));
    else if (g.again) redraw(p, g, inst);
    return true;
}

/** The element around the text of a note, and its parts. The window of `ed` may be gone. */
function parted(ed: Element, html: string): { el: Element; parts: string[] } {
    let D: typeof DOMParser | undefined;
    for (const w of [() => winOf(ed), () => Zotero.getMainWindows()[0]]) { try { D = D || (w() as unknown as { DOMParser: typeof DOMParser }).DOMParser; } catch (e) {} }
    if (!D) throw new Error("no window");
    const b = new D().parseFromString(html, "text/html").body, one = b.children.length === 1 ? b.children[0] : null;
    const el = one && one.localName === "div" ? one : b, parts: string[] = [];   // Zotero's element around the text
    for (const n of Array.from(el.childNodes)) {
        if (n.nodeType === 1) parts.push((n as Element).outerHTML);
        else if (n.nodeType === 3 && String(n.textContent).trim()) { const p = el.ownerDocument.createElement("p"); p.textContent = n.textContent; parts.push(p.outerHTML); }
    }
    return { el, parts };
}
const holds = (ed: Element, base: string, mine: string, now: string): boolean => { try { return wvNoteHolds(parted(ed, base).parts, parted(ed, mine).parts, parted(ed, now).parts); } catch (e) { return false; } };

/** The note's text with the change made elsewhere (`was` -> `now`) and the words typed here (`base` -> `mine`). */
function merged(ed: Element, base: string, mine: string, was: string, now: string): string {
    try {
        const text = parted(ed, now), my = parted(ed, mine), into = text.el.localName === "div" ? text.el : my.el;
        const all = wvNoteMerge(parted(ed, base).parts, my.parts, parted(ed, was).parts, text.parts).join("\n");
        if (into.localName !== "div") return all;
        const shell = (into.cloneNode(false) as Element).outerHTML;
        return shell.slice(0, shell.lastIndexOf("</div>")) + all + "</div>";
    }
    // Whatever happens, both.
    catch (e) { dbg("merge err", e); return now + "\n" + mine; }
}

/** The instance Zotero has just made for our pane `p`, or made again: what is ours to change, on it alone. */
function tool(p: Pane, inst: Inst) {
    const own = inst as Inst & { _wvTwice?: Gen };
    const old = own._wvTwice, gen = own._wvTwice = p.gen = born(inst._item ? inst._item.note : null, old || null);
    if (old) old.prev = null;
    p.last = null;
    shut.delete(inst);
    only(p, inst._iframeWindow);
    if (inst._initPromise !== undefined) void inst._initPromise.then(() => {
        const w = inst._iframeWindow;
        if (!w || p.gen !== gen || p.ed.getCurrentInstance() !== inst) return;
        gen.ready = true;
        gen.prev = null;
        if (!inst._readOnly) {
            const d = pageText(inst), now = inst._item ? inst._item.note : null, typed = d !== null && !!dataOf(inst, true);
            if (!typed) { gen.base.ed = d; if (p.last == null) p.last = d; }
            // Changed while its page was being drawn.
            if (p.state === "edit" && now !== null && !same(gen.base.was, now) && !same(gen.gave, now)) takeIn(p, gen, inst, now, true);
            // Typed in already, its page being there a moment before Zotero is told: the note does not have these words. Saved
            // now: the page tells them a second after the last key only, and an editor closed before that loses them.
            else if (typed && p.state === "edit" && p.last == null) void inst._save({ html: d as string }).catch((e: unknown) => dbg("save err", e));
        }
        if (p.blurOn === w) return;
        p.blurOn = w;
        // The keyboard leaves our editor: saved now, not a second later in another editor's first words.
        w.addEventListener("blur", () => { const i = p.ed.getCurrentInstance(); try { if (live() && i && p.state === "edit") i.saveSync(); } catch (e) { dbg("save err", e); } });
    }).catch((e: unknown) => dbg("ready err", e));
    if (old) return;
    const cls = Object.getPrototypeOf(inst) as Inst;
    /** The editor whose page is there: made again, the instance has the page of the one before until the new one is drawn. */
    const here = (): Gen => { const g = own._wvTwice as Gen; return g.ready || !g.prev ? g : g.prev; };
    inst._save = (d, ...more) => {
        const sent = d && typeof d.html === "string" && !inst._readOnly && !inst._disableSaving ? d.html : null, it = inst._item;
        const g = here(), what: Sent = { gen: g, html: null };
        if (!d || sent === null || !it) return saving(p, inst, cls._save.call(inst, d, ...more), what);
        // Its page's text as it is now: what the page has sent can be older than a change taken in since.
        g.sent = sent;
        const text = newest(p, g, inst) as string;
        g.sent = what.html = text;
        // Of that same text, and a copy: the page may be gone when it is written.
        try { const of = text === sent && d.state ? d : dataOf(inst, false); g.state = of && of.html === text && of.state ? JSON.parse(JSON.stringify(of.state)) as object : undefined; } catch (e) { g.state = undefined; }
        if (p.gen === g) p.last = text;
        if (p.hand) {
            const h = p.hand, by = !h.late && h.html === text && holderOf(p) ? h.by : inst.instanceID;
            p.hand = null;
            return saving(p, inst, keep(p, g, inst, { html: text, state: g.state }, by, what), what);
        }
        // Without its state: Zotero hands that to the note's other editors when the news of the save gets there, over what
        // was typed in them since (the library's, opened on the note right after). Without it they take the note's own text,
        // and only when it is not the one they have (noteEditor.js notify).
        return saving(p, inst, saves(p, g, inst, it, cls, what, more), what);
    };
    // Its whole text when it is not the note's: Zotero's asks the page what changed since it last SENT its text, which may
    // still be on its way (nothing then, and lost with the editor), and says "changed" again after a saveSync.
    inst.saveSync = () => { if (inst._readOnly || inst._disableSaving || !inst._iframeWindow) return; const d = unsaved(p, inst) || (p.hand && coreOf(inst) ? dataOf(inst, false) : null); if (d) void inst._save(d); };
    // Zotero saves its words, hears its page no more, and waits before the next editor is drawn there: no key goes into the old
    // one meanwhile, it would be seen and then gone.
    inst.uninit = () => {
        const core = inst._readOnly ? null : coreOf(inst), over = cls.uninit.call(inst);
        shut.add(inst);
        try { if (core) freeze(core); } catch (e) { dbg("close err", e); }
        return over;
    };
    inst.applyIncrementalUpdate = (d, keepSel) => {
        if (p.state === "edit" && !inst._readOnly) {
            // News of a save can come late, with the text of then (`state`): the one of an editor just closed, once ours has
            // been made from it and is typed in. The note's text is the one ours has (the news of its own saves come here
            // too, without their state): nothing to take in. Otherwise taken in now, a save of ours under way or not: that one
            // makes its text in its turn, from what the note is then.
            const now = inst._item ? inst._item.note : null, g = own._wvTwice as Gen;
            if (now === null) { cls.applyIncrementalUpdate.call(inst, d, keepSel); return; }
            rebase(p, g, now);
            // Its page is not drawn yet: once it is.
            if (!g.ready || same(g.base.was, now) || same(g.gave, now)) return;
            if (!takeIn(p, g, inst, now, keepSel !== false)) { g.base = { was: now, ed: null }; cls.applyIncrementalUpdate.call(inst, { html: now }, keepSel); }
            return;
        }
        // Yielding: its own words are being saved, the note is read again after. Not drawn yet: at the end of that (`judge`).
        if (inst._readOnly && p.ed.getCurrentInstance() === inst && !follows(p, inst) && !p.busy) run(p, () => reload(p, "view"));
    };
    // Zotero's keeps the mode it had when it was asked for.
    inst.reinit = async (state) => {
        if (p.state === "edit" && !inst._readOnly) { await cls.reinit.call(inst, state); return; }
        if (!p.busy) run(p, () => reload(p, "view"));
    };
}

/** The editor of `p` made again in `mode`, from the note's text; its scroll is kept. */
async function reload(p: Pane, mode: "edit" | "view") {
    const turn = p.turn;
    const scroller = (): Element | null => { const i = p.ed.getCurrentInstance(); return i && i._iframeWindow ? i._iframeWindow.document.querySelector(".editor-core") : null; };
    let top = 0;
    try { const s = scroller(); top = s ? s.scrollTop : 0; } catch (e) {}
    p.ed.mode = mode;
    p.last = null;
    // Not there yet: Zotero makes it as soon as its page is, in the mode it has by then.
    if (p.ed.getCurrentInstance()) await p.ed.initEditor();
    for (let n = 0; n < 200 && !p.ed.getCurrentInstance(); n++) { if (!present(p) || p.turn !== turn) return; await wvSleep(25); }
    await opened(p);
    if (top && present(p) && p.turn === turn) try { const s = scroller(); if (s) s.scrollTop = top; } catch (e) {}
}

/** Another editor has the note: what ours holds is saved, then ours is read-only. */
async function yields(p: Pane) {
    const turn = p.turn, inst = p.ed.getCurrentInstance();
    p.state = "view";
    p.ed.mode = "view";
    if (inst && !inst._readOnly) {
        const core = coreOf(inst);
        if (core) {
            freeze(core);
            const hand = p.hand, d = unsaved(p, inst) || (hand || p.saves.size ? dataOf(inst, false) : null);
            p.hand = null;
            if (d && typeof d.html === "string") {
                // What it had sent before is older: not written any more, nor drawn in the other editor.
                inst._disableSaving = true;
                p.last = d.html;
                const by = hand && !hand.late && hand.html === d.html ? hand.by : inst.instanceID;
                const g = p.gen, what: Sent = { gen: g, html: d.html };
                g.sent = d.html;
                void saving(p, inst, keep(p, g, inst, d, by, what, Array.from(p.saves.values())), what).catch((e: unknown) => dbg("save err", e));
            }
            await drained(inst);
        }
        // Until they are written, retries included: a read-only editor saves nothing. Those of this note: the ones of
        // another shown here before write on by themselves, and may be refused for long.
        const id = p.id, own = () => Array.from(p.saves.keys()).filter((w) => (under.get(w)?.id ?? id) === id);
        while (p.turn === turn && own().length) await savedOrLeft(p, own());
        if (p.turn !== turn) return;
        inst._readOnly = true;
    }
    if (present(p) && p.turn === turn) await reload(p, "view");
}

/** No other editor has the note any more: ours is open for typing again, from what the other wrote last. */
async function resumes(p: Pane) {
    const turn = p.turn;
    p.state = "edit";
    const back = () => { if (p.turn === turn) p.state = "view"; };
    // The last save of an editor that closes is a transaction of its own: after it.
    try { await Zotero.DB.executeTransaction(async () => {}); } catch (e) { back(); return; }
    await savedOrLeft(p, waiting(p.id));
    if (!present(p) || p.turn !== turn) return;
    if (holderOf(p)) { back(); return; }
    await reload(p, "edit");
}

/** The words of a note, without its spaces, then its links, citations, pictures and headings' names. */
const words = (ed: Element, html: string): string => {
    const W = winOf(ed) as unknown as { DOMParser: typeof DOMParser };
    const body = new W.DOMParser().parseFromString(html, "text/html").body;
    const out = [String(body.textContent || "").replace(/\s+/g, "")];
    for (const a of ["href", "data-citation", "data-attachment-key", "id"]) for (const e of Array.from(body.querySelectorAll(a === "id" ? "h1[id],h2[id],h3[id],h4[id],h5[id],h6[id]" : "[" + a + "]"))) out.push(a + "=" + e.getAttribute(a));
    return out.join("\n");
};

/** The library's editor `h`, behind another page of the item pane, closed as Zotero closes it when another note is
 *  selected -- its words in the database first. False: it is left as it is. */
async function release(p: Pane, h: Holder): Promise<boolean> {
    const inst = h.inst, ed = h.ed, ip = h.hidden;
    if (!inst || !ed || !ip || !coreOf(inst)) return false;
    const behind = (): boolean => hiddenIn(inst) === ip && !!inst._item && !!ed._item && ed._item.id === inst._item.id && inst._item.id === p.id
        && !inst._disableSaving && !(inst._citationDialogWindow && !inst._citationDialogWindow.closed);
    try {
        if (!behind() || !await drained(inst)) return false;
        const d = dataOf(inst, true);
        if (d && (typeof d.html !== "string" || !await within(inst._save(d), SAVE_MS))) return false;
        if (!await within(Zotero.DB.executeTransaction(async () => {}), SAVE_MS)) return false;
        const note = String(ed._item ? ed._item.note : "");
        if (await kept(p.id) !== note) return false;
        // The words on its page are the note's: a text it has sent may be waiting for its turn still, and the page no longer
        // calls it changed. (The words, not the HTML: a note never edited here may be written another way.)
        const full = dataOf(inst, false);
        if (!full || words(ed, String(full.html)) !== words(ed, note)) return false;
        const now = behind() ? dataOf(inst, true) : null;
        if (!behind() || (now && (!d || now.html !== d.html))) return false;
    }
    catch (e) { dbg("hidden editor left err", e); return false; }
    // noteEditor.js `set item`, with no other note to show: the next one selected, this one too, is drawn anew.
    ed._editorInstance = null;
    ed._item = null;
    try { await within(inst.uninit(), SAVE_MS); } catch (e) { dbg("hidden editor close err", e); }
    try { if (Zotero.Notes._editorInstances.includes(inst)) await within(Zotero.Notes.unregisterEditorInstance(inst), SAVE_MS); } catch (e) {}
    return true;
}

/** One thing at a time in a pane: Zotero 10 makes two editors of two calls at once. */
function run(p: Pane, f: () => Promise<unknown>) {
    p.busy++;
    void f().catch((e: unknown) => dbg("err", e)).then(() => { p.busy--; judge(p); });
}

/** Our read-only editor, nothing under way in it: the note as it is now, when what changed it came while the page was not
 *  drawn yet. */
function catchUp(p: Pane) {
    const inst = p.ed.getCurrentInstance();
    if (p.state !== "view" || !inst || !inst._readOnly || !inst._item || inst._item.id !== p.id || p.gen.base.was === null || same(p.gen.base.was, inst._item.note)) return;
    if (follows(p, inst)) return;
    // Once for this text, whatever comes of it.
    p.gen.base = { was: inst._item.note, ed: null };
    run(p, () => reload(p, "view"));
}

/** What `p` is to be now, after anything that may have changed it. */
function judge(p: Pane) {
    if (!live()) return;
    if (!present(p)) { if (panes.get(p.ed) === p) panes.delete(p.ed); return; }
    if (!p.want) { if (!p.busy) catchUp(p); return; }
    const h = holderOf(p);
    if (h) watch();
    if (p.busy) { if (h && !h.hidden) line(p, h); return; }
    const inst = p.ed.getCurrentInstance();
    if (h && p.state === "edit") { line(p, h); run(p, () => yields(p)); return; }
    if (h && h.hidden && shown(p) && Date.now() >= p.retry) {
        run(p, async () => { if (!await release(p, h)) p.retry = Date.now() + RETRY_MS; });
        return;
    }
    // Off screen: tried when the page is back, at once; no line for that moment.
    line(p, h && h.hidden && !shown(p) ? null : h);
    if (!h && p.state === "view") { run(p, () => resumes(p)); return; }
    if (!inst || !!inst._readOnly === (p.state === "view")) { p.odd = 0; catchUp(p); return; }
    if (p.odd++ < 3) run(p, () => (p.state === "view" ? yields(p) : reload(p, "edit")));
}
const judgeAll = (id?: number) => { for (const p of Array.from(panes.values())) if (id === undefined || p.id === id) { try { judge(p); } catch (e) { dbg("err", e); } } };

function watch() {
    if (poll !== null) return;
    poll = wvTimeout(() => { poll = null; judgeAll(); }, POLL_MS);
}

/** The line over the note while another editor has it, and the button that leads there. */
function line(p: Pane, h: Holder | null) {
    let el = p.box.querySelector<HTMLElement>(":scope > .wv-pp-twice");
    if (!el) {
        if (!h) return;
        const doc = p.win.document;
        el = wvHtmlEl(doc, "div", "wv-pp-pophold wv-pp-twice") as HTMLElement;
        el.setAttribute("role", "status");
        wvHtmlEl(doc, "span", "wv-pp-pophold-text", wvStr("weavero-people-note-twice", null, null), el);
        const b = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr("weavero-people-note-twice-go", null, null), el) as HTMLElement;
        b.setAttribute("type", "button");
        b.setAttribute("data-wv-pp-ip-act", "note-there");
        b.setAttribute("title", wvStr("weavero-people-note-twice-go-tip", null, null));
        b.addEventListener("click", () => { try { const now = holderOf(p); if (now) go(p, now); else judge(p); } catch (e) { dbg("go err", e); } });
        p.box.insertBefore(el, p.ed);
    }
    if (el.hidden !== !h) el.hidden = !h;
}

/** The place where the note is open, brought to the front. */
function go(p: Pane, h: Holder) {
    const el = h.ed || (h.inst ? frameOf(h.inst) : null);
    const win = el ? winOf(el) as MainWin | null : null;
    if (!el || !win) return;
    const T = win.Zotero_Tabs, P = live();
    const tabs = (id: string | null | undefined): boolean => { if (!T || !id || !T._tabs.some((t) => t.id === id)) return false; T.select(id); return true; };
    if (h.pane) { if (P && T) P._wvPeopleTabOpen(win, {}); }
    else if (win._wvWT && win._wvWT.tabs.some((t) => t.noteEditor === el)) {
        const t = win._wvWT.tabs.find((x) => x.noteEditor === el);
        if (P && t) P._wvWTSwitch(win, t.id);
    }
    else if (h.inst && tabs(h.inst._tabID)) { /* a note's own tab */ }
    else if (el.id === "zotero-note-editor" && el.closest("item-pane")) {
        tabs("zotero-pane");
        const ip = el.closest<ItemPane>("item-pane");
        if (ip && ip.mode !== "note" && win.ZoteroPane) void win.ZoteroPane.selectItem(p.id).catch((e: unknown) => dbg("select err", e));
    }
    else {
        // A reader's note, in its context pane: one per tab (notesContext.js), or the one kept for all of them.
        const of = el.closest("[data-tab-id]");
        if (of) tabs(of.getAttribute("data-tab-id"));
    }
    win.focus();
    if (h.ed && (h.ed as unknown as { focus?(): Promise<void> }).focus) { try { void Promise.resolve((h.ed as unknown as { focus(): Promise<void> }).focus()).catch(() => {}); } catch (e) {} }
}

class _PeopleNotetwiceMixin {
    declare _wvWireTag: () => string;

    /** The note `it` in Zotero's editor `ed` of our pane `box`: to be typed in when its library allows it and no other
     *  editor has it. */
    _wvNtOpen(win: Window, box: Element, ed: NoteEd, it: NoteItem, editable: boolean) {
        this._wvNtWire();
        let p = panes.get(ed);
        if (!p) { p = { win, box, ed, id: it.id, want: false, state: "view", busy: 0, on: false, odd: 0, turn: 0, left: Promise.resolve(), goOn: () => {}, last: null, gen: born(null), saves: new Map(), hand: null, retry: 0 }; panes.set(ed, p); }
        const pane = p;
        turned(pane);
        pane.retry = 0;
        const put = (mode: "edit" | "view"): (() => Promise<void>) => {
            // This very note again before the other one opened: its editor was closed to keys, it is made anew.
            const same = !!pane.held && pane.held === ed.getCurrentInstance() && !!pane.held._item && pane.held._item.id === it.id;
            pane.held = null;
            (ed as unknown as HTMLElement).style.visibility = "";
            pane.state = mode;
            ed.mode = mode;
            ed.viewMode = "library";
            ed.parent = null;
            // Zotero closes the note before (its words saved by its own saveSync, `tool`), then opens this one.
            ed.item = it;
            return () => (same ? reload(pane, mode) : opened(pane));
        };
        const h = editable ? holderOf(pane, it.id) : null;
        const near = !!h && !!h.hidden && (shown(pane) || !box.isConnected);
        pane.want = editable;
        if (near || (editable && !h && waiting(it.id).length)) {
            // The library's editor behind another page: closed first, in a moment, and ours opens for typing at once. Or
            // words of ours not in this note yet (another one shown meanwhile, the page drawn anew): after them.
            const turn = pane.turn;
            const inst = ed.getCurrentInstance();
            if (inst) {
                inst.saveSync();
                // The note before, under the name of this one: out of sight, and no key goes into it any more (review
                // j7-notes 1, 2026-12-24: it took what was typed while the database was held).
                const core = coreOf(inst);
                if (core && !inst._readOnly) freeze(core);
                pane.held = inst;
                (ed as unknown as HTMLElement).style.visibility = "hidden";
            }
            pane.id = it.id;
            pane.state = "view";
            line(pane, null);
            run(pane, async () => {
                await savedOrLeft(pane, waiting(it.id));
                if (pane.turn !== turn) return;
                if (h && near && !await release(pane, h)) pane.retry = Date.now() + RETRY_MS;
                if (pane.turn !== turn || !present(pane)) return;
                const open = put(holderOf(pane) ? "view" : "edit");
                pane.last = null;
                await open();
            });
            return;
        }
        const open = put(editable && !h ? "edit" : "view");
        pane.id = it.id;
        pane.last = null;
        line(pane, h && h.hidden ? null : h);
        if (h) watch();
        if (editable) run(pane, open);
    }

    /** The page is on screen again: a note left in the library meanwhile. */
    _wvNtShown(win: Window) {
        for (const p of Array.from(panes.values())) if (p.win === win) { p.retry = 0; judge(p); }
    }

    /** Zotero's register of its note editors, watched. */
    _wvNtWire() {
        const N = Zotero.Notes, tag = this._wvWireTag();
        wvNoteQuitWire();
        wvWrap(N, "registerEditorInstance", LAYER, tag, (orig: (i: Inst) => unknown) => function (this: unknown, inst: Inst, ...more: unknown[]) {
            const r = (orig as (...a: unknown[]) => unknown).apply(this, [inst, ...more]);
            if (live()) hands(inst);
            // init() names its note and its page right after, in the same turn.
            if (live()) void Promise.resolve().then(() => {
                const ed = edOf(inst), p = ed ? panes.get(ed) : undefined;
                handsKnown(inst);
                if (p) tool(p, inst);
                if (inst._item) judgeAll(inst._item.id);
                handsBack(inst);
            }).catch((e: unknown) => dbg("register err", e));
            return r;
        });
        wvWrap(N, "unregisterEditorInstance", LAYER, tag, (orig: (i: Inst) => Promise<void>) => async function (this: unknown, inst: Inst, ...more: unknown[]) {
            try { return await (orig as (...a: unknown[]) => Promise<void>).apply(this, [inst, ...more]); }
            finally { if (live() && inst && inst._item) judgeAll(inst._item.id); }
        });
    }

    _wvNtDestroy() {
        wvClearTimeout(poll as Parameters<typeof wvClearTimeout>[0]);
        poll = null;
        panes.clear();
        under.clear();
        wvNoteQuitUnwire();
        for (const m of ["registerEditorInstance", "unregisterEditorInstance"]) { try { wvUnwrap(Zotero.Notes, m, LAYER); } catch (e) {} }
    }
}

/** Until the editor just asked for is drawn. Zotero 10 asked twice at once (its element put in the page, its note given)
 *  can leave the page on an editor nobody holds: asked again then, once. */
async function opened(p: Pane) {
    const turn = p.turn;
    let since = 0, again = false;
    for (let n = 0; n < 400 && present(p) && p.turn === turn; n++) {
        const i = p.ed.getCurrentInstance();
        if (i && i._item && i._item.id === p.id && !shut.has(i)) {
            if (coreOf(i)) return;
            since = since || Date.now();
            if (!again && Date.now() - since > 3000) { again = true; await p.ed.initEditor(); }
        }
        await wvSleep(25);
    }
}

const _ntDescriptors = Object.getOwnPropertyDescriptors(_PeopleNotetwiceMixin.prototype);
delete (_ntDescriptors as { constructor?: unknown }).constructor;
export const peopleNotetwiceMethods = _ntDescriptors;
