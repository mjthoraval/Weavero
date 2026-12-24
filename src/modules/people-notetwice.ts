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
// Zotero's own editors are never patched: their registration is watched (Zotero.Notes, lib/wrap.ts, given back at the
// end), and what is overridden is overridden on the instances of our own panes.
//
// Mixed onto WeaveroPlugin.prototype after people-wannots.ts (index.ts). Guard: test/people-notetwice.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { winOf, wvHtmlEl } from "../lib/dom";
import { wvClearTimeout, wvSleep, wvTimeout } from "../lib/timers";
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
    initEditor(): Promise<void>;
    getCurrentInstance(): Inst | null | undefined;
}
interface ItemPane extends Element { mode: string; _deck?: { selectedPanel?: Element | null } }
interface MainWin extends Window {
    Zotero_Tabs?: { selectedID: string; select(id: string): void; _tabs: Array<{ id: string }> };
    ZoteroPane?: { selectItem(id: number): Promise<unknown> };
    _wvWT?: { tabs: Array<{ id: string; noteEditor?: Element | null }> };
}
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
    /** Its editor's own text as it was last given to the note, or opened with. */
    last?: string | null;
    /** The note's text as its editor has it: what that was made from, then its last save that is over, or the last change
     *  from elsewhere taken in. */
    known: string | null;
    /** Another at each editor made in it: what an earlier one had asked for says nothing of the note as this one has it. */
    gen: object;
    /** Its saves under way: the editor each comes from, and its text (null: it writes nothing). */
    saves: Map<Promise<unknown>, { gen: object; html: string | null }>;
    /** Words put in the note for the editor `by` that was starting, not in the database yet. */
    hand: { by: string; html: string } | null;
    /** No new try to close the library's hidden editor before (Date.now()). */
    retry: number;
    blurOn?: PageWin | null;
}
interface Holder { inst: Inst | null; ed: NoteEd | null; pane: Pane | null; hidden: ItemPane | null }
interface TwiceZotero {
    Notes: { _editorInstances: Inst[]; AUTO_SYNC_DELAY?: number; notePrefix?: string; noteSuffix?: string; unregisterEditorInstance(i: Inst): Promise<void> };
    DB: { executeTransaction(f: () => Promise<void>): Promise<unknown>; valueQueryAsync(sql: string, p: unknown[]): Promise<unknown> };
    getMainWindows(): MainWin[];
    debug(s: string): void;
}
declare const Zotero: TwiceZotero;

type Live = { _wvWTSwitch(win: Window, id: string): void; _wvPeopleTabOpen(win: Window, o: object): unknown; _wvPeopleShown(win: Window): boolean };
const live = (): Live | null => wvLivePlugin() as Live | null;
const dbg = (what: string, e?: unknown) => Zotero.debug("[Weavero] people note twice " + what + (e === undefined ? "" : ": " + (e instanceof Error ? e.message : typeof e === "string" ? e : "?")));

const LAYER = "noteTwice";
/** While a pane yields, how often the other editor is looked at again: a window that dies unregisters nothing. */
const POLL_MS = 700;
/** The longest a hidden editor's save is waited for; then ours yields. */
const SAVE_MS = 4000;
const RETRY_MS = 5000;
/** An editor its element has let go of may still be saving; after that long it is one Zotero never unregistered. */
const LEFT_MS = 15000;
/** itemPane.js `mode`, but "note". */
const OTHER_MODES = ["message", "item", "duplicates", "annotations", "batch-edit-prompt"];

const panes = new Map<Element, Pane>();
const leftAt = new WeakMap<Inst, number>();
/** The saves under way of all our editors, those of a page just drawn anew too, each with its note. */
const under = new Map<Promise<unknown>, number>();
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

/** Words of our editor that the note does not have: its text is not the one last given to Zotero. */
function unsaved(p: Pane, inst: Inst): NoteData | null {
    if (!coreOf(inst)) return null;
    if (p.last == null) return dataOf(inst, true);
    const d = dataOf(inst, false);
    return d && typeof d.html === "string" && d.html !== p.last ? d : null;
}

/** The save `w` of our editor `inst`, with the text it writes (null: none), followed to its end. */
const saving = (p: Pane, inst: Inst, w: Promise<void>, html: string | null): Promise<void> => {
    const gen = p.gen;
    const seen = w.catch(() => {}).then(() => { p.saves.delete(seen); under.delete(seen); if (html !== null && p.gen === gen) p.known = html; });
    p.saves.set(seen, { gen, html });
    if (html !== null && inst._item) under.set(seen, inst._item.id);
    return w;
};
/** Our own saves of the note `id` under way. */
const waiting = (id: number): Array<Promise<unknown>> => Array.from(under).filter(([, of]) => of === id).map(([w]) => w);

/** One text as another, but for what item.js setNote takes out. */
const bare = (html: string): string => html.replace(/\p{Cc}/gu, "").trim();
const same = (a: string | null, b: string): boolean => a !== null && (a === b || bare(a) === bare(b));

/** The note's text in the database, without the element Zotero puts around it (item.js _saveData). */
async function kept(id: number): Promise<string> {
    const t = await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [id]) as string | null || "", N = Zotero.Notes, a = N.notePrefix || "", z = N.noteSuffix || "";
    return a && t.startsWith(a) && t.endsWith(z) ? t.slice(a.length, t.length - z.length) : t;
}

/** The note of our `inst` written with `d`, as editorInstance.js _save does, in the name of the editor `by`: Zotero draws
 *  every other one anew. For words that are in the note already (`hand`), which _save takes for saved. `older`: what ours
 *  had asked to save before. */
async function keep(inst: Inst, d: NoteData, by: string, older: unknown[] = []) {
    const it = inst._item;
    if (!it || typeof d.html !== "string") return;
    let seen: string | null = null;
    for (let n = 1; ; n++) {
        try {
            await Zotero.DB.executeTransaction(async () => {
                const db = await kept(it.id), mine = older.includes(db);
                if (seen === null) seen = db;
                // A second try, and the other editor has saved meanwhile: from our words on.
                else if (db !== seen && !mine) return;
                it.setNote(d.html as string);
                // One of ours was being written when the other editor started: Zotero has drawn that older text in it.
                const as = mine ? inst.instanceID : by;
                if (it.hasChanged()) await it.save({ notifierData: { autoSyncDelay: Zotero.Notes.AUTO_SYNC_DELAY, noteEditorID: as, state: as === inst.instanceID ? undefined : d.state } });
            });
            return;
        }
        catch (e) {
            // The database held by something long: again. The words are in the note, the next editor to save it writes them.
            dbg("save err " + n, e);
            if (n >= 10) throw e;
            await wvSleep(500);
        }
    }
}

/** The editor `other` starts (its note is not known yet, it reads its text next, in this same turn): words of ours that
 *  are not in the database are put in the note now. */
function hands(other: Inst) {
    for (const p of panes.values()) {
        try {
            const inst = p.ed.getCurrentInstance();
            if (p.state !== "edit" || !inst || inst === other || inst._readOnly || inst._disableSaving || !inst._item || inst._item.id !== p.id) continue;
            const d = unsaved(p, inst) || (p.saves.size && coreOf(inst) ? dataOf(inst, false) : null);
            if (!d || typeof d.html !== "string") continue;
            inst._item.setNote(d.html);
            p.hand = { by: other.instanceID, html: d.html };
        }
        catch (e) { dbg("hand err", e); }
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
    p.known = now;
    return true;
}

/** The note changed elsewhere (a sync, an undo) while it is to be typed in here: its text in our editor, which goes on from
 *  it. The text itself, never the one the news carries: that can be older. False: the page is not drawn yet. */
function takeIn(p: Pane, inst: Inst, now: string, keep: boolean): boolean {
    const core = coreOf(inst);
    if (!core || !core.applyExternalChanges) return false;
    p.known = now;
    // Not taken (an emptied note): drawn anew, as Zotero does then (editorInstance.js, incrementalUpdateFailed).
    if (core.applyExternalChanges(wvCloneFor({ html: now }, inst._iframeWindow), keep) !== true) { void inst.reinit().catch((e: unknown) => dbg("again err", e)); return true; }
    const d = dataOf(inst, false);
    p.last = d ? d.html : null;
    return true;
}

/** The instance Zotero has just made for our pane `p`, or made again: what is ours to change, on it alone. */
function tool(p: Pane, inst: Inst) {
    const own = inst as Inst & { _wvTwice?: boolean };
    const gen = p.gen = {};
    p.known = inst._item ? inst._item.note : null;
    p.last = null;
    if (inst._initPromise !== undefined) void inst._initPromise.then(() => {
        const w = inst._iframeWindow;
        if (!w || p.gen !== gen || p.ed.getCurrentInstance() !== inst) return;
        if (!inst._readOnly && p.last == null) { const d = dataOf(inst, false); p.last = d ? d.html : null; }
        if (p.blurOn === w) return;
        p.blurOn = w;
        // The keyboard leaves our editor: saved now, not a second later in another editor's first words.
        w.addEventListener("blur", () => { const i = p.ed.getCurrentInstance(); try { if (live() && i && p.state === "edit") i.saveSync(); } catch (e) { dbg("save err", e); } });
    }).catch((e: unknown) => dbg("ready err", e));
    if (own._wvTwice) return;
    own._wvTwice = true;
    const cls = Object.getPrototypeOf(inst) as Inst;
    inst._save = (d, ...more) => {
        const html = d && typeof d.html === "string" && !inst._readOnly && !inst._disableSaving ? d.html : null;
        if (html !== null) p.last = html;
        if (d && html !== null && p.hand) { p.hand = null; return saving(p, inst, keep(inst, d, inst.instanceID), html); }
        // Without its state: Zotero hands that to the note's other editors when the news of the save gets there, over what
        // was typed in them since (the library's, opened on the note right after). Without it they take the note's own text,
        // and only when it is not the one they have (noteEditor.js notify).
        return saving(p, inst, cls._save.call(inst, html !== null ? { html } : d, ...more), html);
    };
    // Its whole text when it is not the note's: Zotero's asks the page what changed since it last SENT its text, which may
    // still be on its way (nothing then, and lost with the editor), and says "changed" again after a saveSync.
    inst.saveSync = () => { if (inst._readOnly || inst._disableSaving || !inst._iframeWindow) return; const d = unsaved(p, inst) || (p.hand && coreOf(inst) ? dataOf(inst, false) : null); if (d) void inst._save(d); };
    inst.applyIncrementalUpdate = (d, keep) => {
        if (p.state === "edit" && !inst._readOnly) {
            // News of a save can come late, with the text of then (`state`): the one of an editor just closed, once ours has
            // been made from it and is typed in. The note's text is the one ours has (the news of its own saves come here
            // too, without their state): nothing to take in. Nor while a save of its own is on its way: that one is written
            // over whatever is there, and a text taken in meanwhile would be shown, and go over it at the next key.
            const now = inst._item ? inst._item.note : null;
            if (now === null) { cls.applyIncrementalUpdate.call(inst, d, keep); return; }
            if (same(p.known, now) || Array.from(p.saves.values()).some((s) => s.gen === p.gen && s.html !== null)) return;
            if (!takeIn(p, inst, now, keep !== false)) { p.known = now; cls.applyIncrementalUpdate.call(inst, { html: now }, keep); }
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
                const by = hand && hand.html === d.html ? hand.by : inst.instanceID;
                void saving(p, inst, keep(inst, d, by, Array.from(p.saves.values()).map((s) => s.html)), d.html).catch((e: unknown) => dbg("save err", e));
            }
            await drained(inst);
        }
        // Until they are written, retries included: a read-only editor saves nothing.
        while (p.saves.size) await Promise.all(Array.from(p.saves.keys()));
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
    await Promise.all(waiting(p.id));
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
    if (p.state !== "view" || !inst || !inst._readOnly || !inst._item || inst._item.id !== p.id || p.known === null || same(p.known, inst._item.note)) return;
    if (follows(p, inst)) return;
    // Once for this text, whatever comes of it.
    p.known = inst._item.note;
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
        if (!p) { p = { win, box, ed, id: it.id, want: false, state: "view", busy: 0, on: false, odd: 0, turn: 0, last: null, known: null, gen: {}, saves: new Map(), hand: null, retry: 0 }; panes.set(ed, p); }
        const pane = p;
        pane.turn++;
        pane.retry = 0;
        const put = (mode: "edit" | "view") => {
            pane.state = mode;
            ed.mode = mode;
            ed.viewMode = "library";
            ed.parent = null;
            // Zotero closes the note before (its words saved by its own saveSync, `tool`), then opens this one.
            ed.item = it;
        };
        const h = editable ? holderOf(pane, it.id) : null;
        const near = !!h && !!h.hidden && (shown(pane) || !box.isConnected);
        pane.want = editable;
        if (near || (editable && !h && waiting(it.id).length)) {
            // The library's editor behind another page: closed first, in a moment, and ours opens for typing at once. Or
            // words of ours not in this note yet (another one shown meanwhile, the page drawn anew): after them.
            const turn = pane.turn;
            const inst = ed.getCurrentInstance();
            if (inst) inst.saveSync();
            pane.id = it.id;
            pane.state = "view";
            line(pane, null);
            run(pane, async () => {
                await Promise.all(waiting(it.id));
                if (h && near && !await release(pane, h)) pane.retry = Date.now() + RETRY_MS;
                if (pane.turn !== turn || !present(pane)) return;
                put(holderOf(pane) ? "view" : "edit");
                pane.last = null;
                await opened(pane);
            });
            return;
        }
        put(editable && !h ? "edit" : "view");
        pane.id = it.id;
        pane.last = null;
        line(pane, h && h.hidden ? null : h);
        if (h) watch();
        if (editable) run(pane, () => opened(pane));
    }

    /** The page is on screen again: a note left in the library meanwhile. */
    _wvNtShown(win: Window) {
        for (const p of Array.from(panes.values())) if (p.win === win) { p.retry = 0; judge(p); }
    }

    /** Zotero's register of its note editors, watched. */
    _wvNtWire() {
        const N = Zotero.Notes, tag = this._wvWireTag();
        wvWrap(N, "registerEditorInstance", LAYER, tag, (orig: (i: Inst) => unknown) => function (this: unknown, inst: Inst, ...more: unknown[]) {
            const r = (orig as (...a: unknown[]) => unknown).apply(this, [inst, ...more]);
            if (live()) hands(inst);
            // init() names its note and its page right after, in the same turn.
            if (live()) void Promise.resolve().then(() => {
                const ed = edOf(inst), p = ed ? panes.get(ed) : undefined;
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
        if (i && i._item && i._item.id === p.id) {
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
