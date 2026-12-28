// The Notes tab of a researcher page's upper right column (notetop140, MJT 2026-12-22 16:07: "Make a tab in the top right
// pane"; until then of its bottom pane: notetab140; MJT 2026-12-22 13:05, the Notes section cut off between
// the page's upper part and the Publications: "The notes are hardly visible now. They would fit better in a tab of the
// bottom pane"; 13:06: "So that the notes could get the same tools as the Zotero notes, including the Weavero
// improvements"): Zotero's own note editor.
//
//   - WHERE a researcher's note lives is behind one small interface, WvPpNoteStore. Today, the researcher's record in
//     people.json (MJT 13:17, "B for now: I am afraid that the data could be broken outside of the Weavero interface. I
//     could reconsider later"; lib/people-note.ts), never a Zotero note, saved or not: what the store hands the editor is
//     an object of Weavero's that answers what Zotero's editor asks of its item, `own` true. A store of Zotero notes
//     would hand it the note itself.
//   - The editor is Zotero's <note-editor>, the element of its item pane and context pane (elements/noteEditor.js, with
//     xpcom/editorInstance.js and resource/note-editor). On the ONE instance here, _wvPpNoteTool replaces what would write
//     to a library or needs a note in one: the save goes to the record, no picture is taken in (a picture is an
//     attachment of its note), "Show in Library" / "Open in New Tab" / "Open in New Window" and Weavero's links to a
//     heading are away. The class, the prototype and every other editor are untouched.
//   - Saved a second after the typing stops (Zotero's editor's own pace), and at once when the page shows another
//     researcher, the People tab or its window closes, Zotero quits (a shutdown blocker holds the quit for the write).
//     A write that failed keeps the text, says so over the editor, and is tried again.
//   - What Weavero adds to a note editor comes by the same path as everywhere (note-editor.ts _processNoteEditors, by
//     reader.ts _wvNoteTabWire, which waits for the note): the sweep takes every <note-editor> of a main window.
//   - The page is drawn anew at each change (people.ts _wvPeopleTabRender), and an iframe taken out of its document
//     loses its page -- the caret, the undo history, the text of the last second. So the editor stands BESIDE the page,
//     over the tab's place for it (`.wv-pp-notepane`), and stays through the redraws: only another researcher, the
//     tab's end or the plugin's takes it away, its text saved first.
//   - The note can have a window of its own instead (people-notewin.ts): the editor is made here for both, one at a time
//     per researcher; the tab says where the note is meanwhile.
//
// Mixed onto WeaveroPlugin.prototype after people-ptabs.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvAccelAny } from "../lib/keys";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvMainWins } from "../lib/windows";
import { wvCloneFor } from "../lib/xray";
import { wvPpNoteFirstLine } from "../lib/people-ptab";
import { wvPpNoteBody, wvPpNoteFor, wvPpNoteSetHtml } from "../lib/people-note";
import { wvPpHasNotes } from "../lib/people-list";
import { WvPpRecord } from "../lib/people-record";
import { wvPpHoldLine } from "./people-popwin";

/** What Zotero's editor is given: a Zotero note, or (`wvOwn`) an object of Weavero's that answers for one. */
export interface WvPpNoteItem {
    id: number | false | null | undefined; libraryID: number; note: string; deleted?: boolean; isEditable(): boolean;
    /** Not a Zotero item: what needs one is away (here, and note-nav.ts's links to a heading). */
    wvOwn?: boolean;
    /** Its researcher (a `wvOwn` one): what the addresses it keeps plain are kept under (plain-addrs.ts). */
    wvOwnID?: string;
    /** The editor's text, kept (a `wvOwn` one only; a Zotero note is saved by Zotero's editor). */
    wvKeep?(html: string): void;
}

/** Where the researchers' notes live. */
export interface WvPpNoteStore {
    /** The note of `rec` as plain words; "" for none. */
    text(rec: WvPpRecord): string;
    /** What the editor edits for `rec`; nothing is written before the user types. */
    item(rec: WvPpRecord): Promise<WvPpNoteItem>;
}

type MenuEntry = { name?: string; label?: string; enabled?: boolean; groups?: MenuEntry[][] };
interface EditorInstanceLike {
    _iframeWindow: Window & { wrappedJSObject: { getDataSync?(changed: boolean): { html?: string | null } | null; _currentEditorInstance?: { _editorCore?: object } } };
    _initPromise: Promise<void>; _readOnly: boolean; _placeholder?: string;
    _postMessage(m: Record<string, unknown>): void;
    _getContentViewMode(): string; _getFont(): unknown; _ensureNoteCreated(): Promise<unknown>;
    _save(data: { html?: string | null } | null, system?: boolean): Promise<void>; saveSync(): void;
    _openPopup(x: number, y: number, pos: number, groups: MenuEntry[][]): Promise<void>;
    _openCitationDialog(nodeID: string, citation: object, libraries: number[] | null, openedEmpty: boolean): Promise<void>;
    reinit(state?: unknown): Promise<void>;
    applyIncrementalUpdate(data: { html: string }, preserveSelection: boolean): void;
}
type NoteEditorEl = XULElement & {
    mode: string; viewMode: string; item: WvPpNoteItem; placeholder: string;
    _id(id: string): HTMLElement | null;
    onInit(f: () => void): void; saveSync(): void; focus(): void; getCurrentInstance(): EditorInstanceLike | null;
};

declare const Zotero: {
    debug(s: string): void;
    Libraries: { userLibraryID: number };
};
declare const Services: { focus: { getFocusedElementForWindow(w: Window, deep: boolean, out: object): Element | null } };
declare const IOUtils: { profileBeforeChange?: { addBlocker(name: string, f: () => Promise<unknown>): void; removeBlocker(f: () => Promise<unknown>): void } };

/** The parts of ProseMirror's document and transaction used here (the editor page's own objects). */
interface PmNode { type: { name: string }; attrs: { src?: string | null }; childCount: number; nodeSize: number; child(i: number): PmNode;
    resolve(p: number): { parent: { inlineContent: boolean } }; textBetween(a: number, b: number): string }
interface PmTr { doc: PmNode; setMeta(k: string, v: unknown): PmTr; delete(a: number, b: number): PmTr; insertText(t: string, a: number, b: number): PmTr; addMark(a: number, b: number, m: unknown): PmTr }
/** A selection as ProseMirror writes it, and its class (`fromJSON` of the base class makes any kind). */
interface PmSelJSON { type: string; anchor: number; head?: number }
interface PmSel { toJSON(): PmSelJSON; constructor: { fromJSON(doc: PmNode, json: object): PmSel } }
interface PmView { hasFocus(): boolean; state: { selection: PmSel; doc: PmNode; tr: PmTr & { setSelection(s: PmSel): PmTr }; schema: { marks: { link: { create(a: object): unknown } } } }; dispatch(tr: PmTr): void }

/** The pictures of `inst`'s text taken out: one with a web address becomes that address, a link. */
function wvPpNoteNoPictures(inst: EditorInstanceLike) {
    const iwin = inst._iframeWindow, page = iwin.wrappedJSObject._currentEditorInstance;
    const view = page && page._editorCore && (page._editorCore as { view?: PmView }).view;
    if (!view) return;
    const at: Array<[number, string]> = [];
    const walk = (n: PmNode, from: number) => {
        let pos = from;
        for (let i = 0; i < n.childCount; i++) {
            const c = n.child(i);
            if (c.type.name === "image") at.push([pos, String(c.attrs.src || "")]);
            else walk(c, pos + 1);
            pos += c.nodeSize;
        }
    };
    walk(view.state.doc, 0);
    if (!at.length) return;
    const tr = view.state.tr;
    for (const [pos, src] of at.reverse()) {
        if (!/^https?:/i.test(src)) { tr.delete(pos, pos + 1); continue; }
        tr.insertText(src, pos, pos + 1);
        tr.addMark(pos, pos + src.length, view.state.schema.marks.link.create(wvCloneFor({ href: src }, iwin) as object));
    }
    view.dispatch(tr);
}

/** What this file calls on the plugin. */
interface NotesHost {
    _wvPeopleTabOf(win: Window): { id: string } | null;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeopleGetRec(id: string | null): WvPpRecord | null;
    _wvPeopleSaveQuiet(touch: WvPpRecord[]): Promise<boolean>;
    _wvPeopleTabRender(win: Window): void;
    _wvPeopleTableOpen(win: Window, id: string, edit: boolean): void;
    _wvPeopleUtabOnce(win: Window, id: string): void;
    _wvNoteTabWire(win: Window, tab: { type: "note"; noteEditor: Element }): void;
    _wvPeopleDB?: { readOnly?: boolean } | null;
    _wvPpNotewinOf(id: string): Window | null;
    _wvPpNotewinHolds(id: string): boolean;
    _wvPpNotewins(): Window[];
    _wvPpNotewinClose(id: string): void;
    _wvPeoplePaneNotesSync(rec: WvPpRecord): void;
    _wvPeoplePaneNoteErr(): void;
}
type NotesLive = NotesHost & _PeopleNotesMixin;
const live = (): NotesLive | null => wvLivePlugin() as NotesLive | null;
const dbg = (what: string, e: unknown) => Zotero.debug("[Weavero] people note " + what + ": " + (e instanceof Error ? e.message : `${e as string}`));

/** The editor of a window's People tab: its box over the page, the researcher and the note it holds. `last`: the text as
 *  it was read or kept last (undefined until the editor has read it). */
interface NoteHost { box: HTMLElement; ed: NoteEditorEl; rec: string; item: WvPpNoteItem; last?: string;
    /** The texts of another window given to this editor, `n` of them not answered by its page yet, and what it held before each. */
    given?: { n: number; was: string[] };
    at: Element | null; ro: ResizeObserver | null;
    /** In a window of its own (people-notewin.ts), `box` its content. */
    own?: boolean;
    /** The part of the page the place scrolls with. */
    top?: Element | null; onScroll?: () => void }
const hosts = new WeakMap<Window, NoteHost>();
/** Where the user was in a researcher's note when Weavero ended: the selection, the scroll, whether the keys went to it. */
export interface WvPpNoteSpot { s: PmSelJSON; y: number; f?: boolean; /** The caret stood after a space. */ sp?: boolean }
/** The editor page's view and the box its text scrolls in. */
const viewOf = (h: NoteHost): { view: PmView | null; box: Element | null } => {
    const inst = h.ed.getCurrentInstance(), page = inst && inst._iframeWindow.wrappedJSObject._currentEditorInstance;
    return { view: (page && page._editorCore && (page._editorCore as { view?: PmView }).view) || null, box: inst ? inst._iframeWindow.document.querySelector(".editor-core") : null };
};
/** The windows whose editor is being made, and for whom. */
const making = new WeakMap<Window, string>();
/** A write that failed is tried again after this long (lib/store.ts has made its own attempts by then). */
const RETRY_MS = 5000;
/** The editor's least height: its toolbar and two lines. */
const NOTE_MIN = 120;

/** The editor's box, and the line over it when a note could not be written. The tab's icon is Zotero's note icon; the
 *  pane's rules of the tabs: people-ptabs.ts. */
export const WV_PP_NOTE_CSS = `
.wv-pp-upane > .wv-pp-notepane { flex: 1 1 0; min-height: 0; min-width: 0; margin-top: 6px; }
.wv-pp-notehost { position: absolute; display: flex; flex-direction: column; z-index: 1; border-radius: 6px; border: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); box-sizing: border-box; overflow: hidden; background: var(--material-background, Canvas); }
.wv-pp-notehost > note-editor { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; }
.wv-pp-notehost > .wv-pp-noteerr { flex: none; margin: 0; padding: 6px 10px; color: var(--accent-red, #db2c3a); border-bottom: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); }
`;
/** In the editor's own page: the More menu away while nothing is left in it (Zotero 10 opens it empty; 11 hides it); an
 *  empty note's words over the text's own place (note-editor _core.scss draws them in the 64 px of the drag handle, at
 *  its left: Zotero itself gives no such words). */
const PAGE_CSS = "html[data-wv-pp-note]:not([data-wv-pp-note='quotes']) .more-dropdown { display: none; }\n"
    + "html[data-wv-pp-note] .primary-editor > .empty-node:first-child::before { left: 0; right: 0; width: auto; height: auto; margin: 0; }\n"
    // On the page, the text takes the column, up to 100 characters (Zotero's note tabs: 70, a strip in the middle of a wide column); its
    // drag handle is placed from the same length (note-editor _core.scss).
    + "html[data-wv-pp-note]:not([data-wv-pp-notewin]) #editor-container .editor .editor-core { --editor-max-inner-width: 100ch; }";

/** A note in the researcher's record. */
const RECORD_STORE: WvPpNoteStore = {
    text: (rec) => rec.notes || "",
    item: (rec) => {
        const id = rec.id;
        const now = () => { const P = live(); return P ? P._wvPeopleGetRec(id) : null; };
        const item = {
            wvOwn: true, wvOwnID: id, id: null, key: "", libraryID: Zotero.Libraries.userLibraryID, deleted: false,
            parentItem: null, parentKey: false, parentID: false, parentItemID: false,
            get note() { const r = now(); return r ? wvPpNoteFor(r) : ""; },
            // Zotero's word for a note that takes no picture (a PDF attachment's note): none can be pasted, dropped or
            // inserted, none is looked for or cleaned up in the database.
            isAttachment: () => true, isNote: () => true, isRegularItem: () => false,
            isEditable: () => { const P = live(); return !!(P && P._wvPeopleDB && !P._wvPeopleDB.readOnly); },
            // Zotero's own ways to write: nothing of this note goes to a library.
            setNote: () => false, save: () => Promise.resolve(false), saveTx: () => Promise.resolve(false),
            wvKeep: (html: string) => { const r = now(), P = live(); if (r && P) { wvPpNoteSetHtml(r, html); P._wvPpNotePend = r; void P._wvPpNoteFlush(); } },
        };
        return Promise.resolve(item as WvPpNoteItem);
    },
};

class _PeopleNotesMixin {
    /** The researcher whose note is not written yet (people.json), and the next try after a failed write. */
    declare _wvPpNotePend: WvPpRecord | null | undefined;
    declare _wvPpNoteT: unknown;
    /** The last write failed: the text is in memory only. */
    declare _wvPpNoteErr: boolean | undefined;
    /** Where the user was in each note, by researcher: taken at this instance's end, and what the one before left. */
    declare _wvPpNoteSpots: Record<string, WvPpNoteSpot> | undefined;
    declare _wvPpNoteSpotsBack: Record<string, WvPpNoteSpot> | null | undefined;

    /** Where the notes live (a method: a spec puts its own in). */
    _wvPpNoteStore(): WvPpNoteStore { return RECORD_STORE; }

    // ---- people.json --------------------------------------------------------------------------

    /** The note kept and not written yet, written now; the quit waits for it. */
    _wvPpNoteFlush(): Promise<boolean> {
        const P = this as unknown as NotesLive;
        const rec = this._wvPpNotePend;
        if (!rec) return Promise.resolve(true);
        this._wvPpNotePend = null;
        wvClearTimeout(this._wvPpNoteT);
        this._wvPpNoteT = null;
        const done: Promise<boolean> = P._wvPeopleSaveQuiet([rec]).catch((e: unknown) => { dbg("save err", e); return false; }).then((ok) => {
            this._wvPpNoteErr = !ok;
            if (!ok) {
                if (!this._wvPpNotePend) this._wvPpNotePend = rec;
                wvClearTimeout(this._wvPpNoteT);
                this._wvPpNoteT = wvTimeout(() => { const lp = live(); if (lp) void lp._wvPpNoteFlush(); }, RETRY_MS);
            }
            for (const w of [...this._wvPpNoteWins(), ...P._wvPpNotewins()]) this._wvPpNoteErrLine(w);
            P._wvPeoplePaneNoteErr();
            return ok;
        });
        const hold = () => done, bar = IOUtils.profileBeforeChange;
        try { if (bar) { bar.addBlocker("Weavero: a researcher's note", hold); void done.then(() => { try { bar.removeBlocker(hold); } catch (e) {} }); } } catch (e) {}
        return done;
    }

    /** The line over the editor of `win` while the note is not on the disk. */
    _wvPpNoteErrLine(win: Window) {
        const h = hosts.get(win);
        if (!h) return;
        const line = h.box.querySelector(":scope > .wv-pp-noteerr");
        if (!this._wvPpNoteErr) { if (line) line.remove(); return; }
        if (line) return;
        const p = wvHtmlEl(win.document, "p", "wv-pp-noteerr", wvStr("weavero-people-note-unsaved", null, null)) as HTMLElement;
        p.setAttribute("role", "alert");
        h.box.insertBefore(p, h.box.firstChild);
    }

    // ---- the tab ------------------------------------------------------------------------------

    /** The Notes tab says, unopened, whether `rec` has a note: its icon is Zotero's note in its colours (the item type's)
     *  with one, the same note's outline in the tabs' grey without (ptablook140); the note's first line in its tooltip (MJT 2026-12-22 08:12: "the most important is that I can retrieve them easily"). */
    _wvPpNoteMark(win: Window, rec: WvPpRecord) {
        const root = (this as unknown as NotesLive)._wvPeopleRootOf(win);
        const main = root ? root.querySelector(".wv-pp-main") : null;
        const b = main && main.getAttribute("data-wv-pp-record") === rec.id ? main.querySelector<HTMLElement>(".wv-pp-ptab[data-wv-pp-ptabof='notes']") : null;
        if (!b) return;
        let line = "";
        try { line = wvPpNoteFirstLine(this._wvPpNoteStore().text(rec)); } catch (e) { dbg("text err", e); }
        const icon = b.querySelector(":scope > .wv-pp-ptabicon");
        if (icon) {
            for (const c of ["icon", "icon-css", "icon-item-type"]) icon.classList.toggle(c, !!line);
            if (line) icon.setAttribute("data-item-type", "note"); else icon.removeAttribute("data-item-type");
        }
        const name = wvStr("weavero-people-sec-notes", null, null);
        b.setAttribute("title", line ? name + "\n" + line : name);
    }

    /** The note of `rec` has changed, in the editor of `from` or (null) elsewhere: every page's tab, the list's side pane,
     *  and the other windows' editors on it. `had`: it had one before. */
    _wvPpNoteChanged(rec: WvPpRecord, from: Window | null, had: boolean) {
        const P = this as unknown as NotesLive;
        for (const win of [...wvMainWins() as Window[], ...P._wvPpNotewins()]) {
            const h = hosts.get(win);
            if (h && win !== from && h.rec === rec.id && h.item.wvOwn) {
                const inst = h.ed.getCurrentInstance(), html = h.item.note;
                // What it holds from now on is that text: read back from its page, it could be the one before (the page takes
                // it a moment later), and the page's answer would pass for something typed there, sent back over what is
                // typed here meanwhile (noteloss140). Not read yet (undefined): the opening will.
                const body = wvPpNoteBody(html);
                if (h.last !== undefined && h.last !== body) {
                    const g = h.given || (h.given = { n: 0, was: [] });
                    g.n++;
                    g.was.push(h.last);
                    h.last = body;
                }
                if (inst) { try { inst.applyIncrementalUpdate({ html }, true); } catch (e) { dbg("update err", e); } }
            }
        }
        P._wvPeoplePaneNotesSync(rec);
        for (const win of wvMainWins() as Window[]) {
            this._wvPpNoteMark(win, rec);
            // A first note, or the last one gone: the list's "With notes" count.
            if (had !== wvPpHasNotes(rec)) win.setTimeout(() => { const lp = live(); if (lp && lp === P && P._wvPeopleTabOf(win)) P._wvPeopleTabRender(win); }, 0);
        }
    }

    /** The page of researcher `id`, on its Notes tab (that page alone, people-ptabs.ts), the caret in the note. */
    _wvPpNoteOpen(win: Window, id: string) {
        const P = this as unknown as NotesLive;
        P._wvPeopleUtabOnce(win, id);
        P._wvPeopleTableOpen(win, id, false);
    }

    /** The Notes tab's content in its panel `pane`, for `rec`: the editor, or the line of a note that is in its window.
     *  Drawn once per page, and again when the note goes or comes back. */
    _wvPpNoteDraw(win: Window, pane: HTMLElement, rec: WvPpRecord) {
        const away = (this as unknown as NotesLive)._wvPpNotewinHolds(rec.id), want = away ? "away" : "editor";
        if (pane.getAttribute("data-wv-pp-note") === want) return;
        pane.textContent = "";
        pane.removeAttribute("aria-owns");
        pane.setAttribute("data-wv-pp-note", want);
        if (away) {
            wvPpHoldLine(win.document, pane, { away: "weavero-people-note-away", showTip: "weavero-people-note-show-tip", backTip: "weavero-people-note-back-tip" },
                () => { const P = live(), w = P ? P._wvPpNotewinOf(rec.id) : null; if (w) w.focus(); }, () => { const P = live(); if (P) P._wvPpNotewinClose(rec.id); });
            return;
        }
        const h = hosts.get(win);
        if (h && h.rec === rec.id && h.box.isConnected) return;
        if (making.get(win) === rec.id) return;
        making.set(win, rec.id);
        this._wvPpNoteMount(win, rec.id)
            .catch((e: unknown) => dbg("editor err", e))
            .finally(() => { if (making.get(win) === rec.id) making.delete(win); });
    }

    /** Zotero's editor on the note of researcher `id`, beside the page of `win`. */
    async _wvPpNoteMount(win: Window, id: string) {
        const P = this as unknown as NotesLive;
        const rec0 = P._wvPeopleGetRec(id);
        if (!rec0) return;
        const item = await this._wvPpNoteStore().item(rec0);
        // The page may have changed meanwhile: an editor is made for the researcher shown only.
        const t = P._wvPeopleTabOf(win);
        const tab = t ? win.document.getElementById(t.id) : null;
        const root = P._wvPeopleRootOf(win);
        if (live() !== P || !tab || !root || making.get(win) !== id || P._wvPpNotewinHolds(id) || !root.querySelector(".wv-pp-main[data-wv-pp-record='" + win.CSS.escape(id) + "']")) return;
        this._wvPpNoteDrop(win);
        const box = wvHtmlEl(win.document, "div", "wv-pp-notehost", undefined) as HTMLElement;
        box.style.visibility = "hidden";
        tab.appendChild(box);
        this._wvPpNoteMake(win, box, id, item);
        this._wvPpNotePlace(win);
    }

    /** The editor of the note `item` of researcher `id` made in `box`, which is in the document of `win` already: a main
     *  window's page, or (`own`) the note's own window. */
    _wvPpNoteMake(win: Window, box: HTMLElement, id: string, item: WvPpNoteItem, own?: boolean): Element {
        const doc = win.document;
        box.setAttribute("data-wv-owned", "people-note");
        const ed = doc.createXULElement("note-editor") as NoteEditorEl;
        ed.setAttribute("notitle", "1");
        box.appendChild(ed);
        const h: NoteHost = { box, ed, rec: id, item, at: null, ro: null, own };
        hosts.set(win, h);
        const links = ed._id("links-container");
        if (links && item.wvOwn) {
            // The tags, collections and related items of a Zotero note: their boxes ask the item for them, so an empty
            // box answers the element in their place.
            links.textContent = "";
            const none = wvHtmlEl(doc, "div", "", undefined, links) as HTMLElement & { refresh?: () => void };
            none.id = "links-box";
            none.refresh = () => {};
        }
        // As Zotero's note tabs (notes.js): the mode first, whose setter shows the links box, then that box away.
        ed.viewMode = "window";
        ed.mode = item.isEditable() && !item.deleted ? "edit" : "view";
        if (links) links.hidden = true;
        ed.placeholder = wvStr("weavero-people-notes", null, "placeholder");
        ed.onInit(() => { try { if (hosts.get(win) === h) this._wvPpNoteTool(win, h); } catch (e) { dbg("tool err", e); } });
        ed.item = item;
        this._wvPpNoteErrLine(win);
        (this as unknown as NotesLive)._wvNoteTabWire(win, { type: "note", noteEditor: ed });
        return ed;
    }

    /** Zotero's editor instance of `h`, just made and its page asked to load, fitted to this place: on the page the line
     *  length and the letter size of a note tab (in its own window, Zotero's for a note window), and for a note that is no Zotero item, what would need one replaced. Own
     *  properties of this one instance (editorInstance.js, the same methods in 10.0.11 and 11.0). */
    _wvPpNoteTool(win: Window, h: NoteHost) {
        const inst = h.ed.getCurrentInstance();
        if (!inst) return;
        const cls = Object.getPrototypeOf(inst) as EditorInstanceLike;
        // A tab id would give both, and let Zotero close that tab with the note (`notify`).
        if (!h.own) {
            inst._getContentViewMode = () => "comfortable";
            inst._getFont = () => cls._getFont.call({ _tabID: "wv" });
            inst._postMessage({ action: "setContentViewMode", contentViewMode: inst._getContentViewMode() });
            inst._postMessage({ action: "setFont", font: inst._getFont() });
        }
        if (!h.item.wvOwn) return;
        const page = () => inst._iframeWindow.wrappedJSObject;
        inst._placeholder = h.ed.placeholder;   // Zotero's reinit reads it, its init never sets it
        // No picture file (init sets it from the library; again at a reinit).
        Object.defineProperty(inst, "_filesReadOnly", { configurable: true, get: () => true, set: () => {} });
        inst._ensureNoteCreated = () => Promise.resolve();
        // A picture of an annotation or a note dropped here is its library's file: its words come, the picture does not.
        inst._postMessage = (m) => cls._postMessage.call(inst, m.action === "insertHTML" && typeof m.html === "string" ? { ...m, html: m.html.replace(/<img\b[^>]*>/gi, "") } : m);
        const keep = (data: { html?: string | null } | null | undefined, system?: boolean) => {
            let html = data && data.html;
            // An address of a picture pasted alone becomes the picture in Zotero's editor: its address, a link, here.
            if (typeof html === "string" && !inst._readOnly && /<img\b/i.test(html)) {
                try { wvPpNoteNoPictures(inst); const p = page(), d = p.getDataSync ? p.getDataSync(false) : null; if (d && typeof d.html === "string") html = d.html; } catch (e) { dbg("picture err", e); }
                html = String(html).replace(/<img\b[^>]*>/gi, "");
            }
            // Unchanged words and format (an update of the cited items' data alone, at the opening): nothing to write.
            if (typeof html !== "string" || inst._readOnly || h.last === undefined || !h.item.wvKeep) return;
            const body = wvPpNoteBody(html), g = h.given;
            // The page has not taken the text it was given yet (this window closes, Zotero quits): what it holds is older.
            if (g && body !== h.last && g.was.includes(body)) return;
            if (body === h.last) { h.given = undefined; return; }
            // The page's own answer to the text it was given, as its editor writes it: nothing typed.
            if (g && system) {
                if (--g.n > 0) return;
                h.given = undefined;
                h.last = body;
                return;
            }
            h.last = body;
            const P = live(), rec = P ? P._wvPeopleGetRec(h.rec) : null;
            if (!P || !rec) return;
            const had = wvPpHasNotes(rec);
            h.item.wvKeep(String(html));
            this._wvPpNoteQuotes(h);
            P._wvPpNoteChanged(rec, win, had);
        };
        // Never thrown from: Zotero takes a failed note save for a broken database (`Zotero.crash`).
        inst._save = (data, system) => { try { keep(data, system); } catch (e) { dbg("keep err", e); } return Promise.resolve(); };
        // The whole text, not only what the page still calls changed: an update it has just sent may be on its way.
        inst.saveSync = () => { try { const p = page(); if (p.getDataSync && !inst._readOnly) keep(p.getDataSync(false)); } catch (e) { dbg("last text err", e); } };
        // The menu's Citation, which Zotero turns off with the picture where a note takes none; its button stays on.
        inst._openPopup = (x, y, pos, groups) => {
            const all = JSON.parse(JSON.stringify(groups)) as MenuEntry[][];
            for (const e of all.reduce((a, g) => a.concat(g), [])) {
                for (const i of (e.groups || []).reduce((a, g) => a.concat(g), [])) if (i.name === "insertCitation" && !inst._readOnly) i.enabled = true;
            }
            return cls._openPopup.call(inst, x, y, pos, all);
        };
        // This note is in no library: it may cite from each of them.
        inst._openCitationDialog = (nodeID, citation, _libraries, openedEmpty) => cls._openCitationDialog.call(inst, nodeID, citation, null, openedEmpty);
        const ready = () => { if (hosts.get(win) === h) { this._wvPpNoteReady(h); this._wvPpNoteRead(h); this._wvPpNoteSpotBack(win, h); } };
        inst.reinit = async (state) => { h.last = h.given = undefined; await cls.reinit.call(inst, state); await inst._initPromise; ready(); };
        inst._initPromise.then(ready).catch((e: unknown) => dbg("ready err", e));
    }

    /** The editor's text as it is before the user types. */
    _wvPpNoteRead(h: NoteHost) {
        const inst = h.ed.getCurrentInstance();
        try {
            const p = inst && inst._iframeWindow.wrappedJSObject, d = p && p.getDataSync ? p.getDataSync(false) : null;
            if (d && typeof d.html === "string") h.last = wvPpNoteBody(d.html);
        }
        catch (e) { dbg("read err", e); }
        this._wvPpNoteQuotes(h);
    }

    /** The editor's page, loaded: no entry for a place this note does not have. Zotero leaves "Show in Library" out for a
     *  note not saved yet, and the page forgets that at the first letter: here it stays so. */
    _wvPpNoteReady(h: NoteHost) {
        const inst = h.ed.getCurrentInstance();
        if (!inst) return;
        const iwin = inst._iframeWindow, page = iwin.wrappedJSObject._currentEditorInstance, core = page && page._editorCore;
        if (core) Object.defineProperty(core, "unsaved", wvCloneFor({ configurable: true, get: () => true, set: () => {} }, iwin, { cloneFunctions: true }) as PropertyDescriptor);
        const idoc = iwin.document;
        if (h.own) idoc.documentElement.setAttribute("data-wv-pp-notewin", "true");
        if (!idoc.getElementById("wv-pp-note-style")) {
            // The wheel at the note's end goes on to the page's upper part, as in a box of the page itself (the editor
            // stands beside the page, not in it).
            idoc.addEventListener("wheel", (e: WheelEvent) => {
                const core = idoc.querySelector(".editor-core"), top = h.top;
                if (!top || !e.deltaY || wvAccelAny(e) || e.defaultPrevented) return;
                if (core && (e.deltaY < 0 ? core.scrollTop > 0 : core.scrollTop + core.clientHeight < core.scrollHeight - 1)) return;
                top.scrollTop += e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? top.clientHeight : 1);
            }, { passive: true });
            const st = idoc.createElement("style");
            st.id = "wv-pp-note-style";
            st.textContent = PAGE_CSS;
            (idoc.head || idoc.documentElement).appendChild(st);
        }
    }

    /** Whether the note quotes annotations: the only entries left in the More menu are theirs. */
    _wvPpNoteQuotes(h: NoteHost) {
        const inst = h.ed.getCurrentInstance();
        try { if (inst) inst._iframeWindow.document.documentElement.setAttribute("data-wv-pp-note", /\bdata-annotation=/.test(h.last || "") ? "quotes" : "plain"); } catch (e) {}
    }

    /** The editor of `win` over its place on the page, or out of sight while the page shows something else. Called after
     *  each drawing; the place's own changes of size are watched. */
    _wvPpNotePlace(win: Window) {
        const h = hosts.get(win);
        if (!h) return;
        const root = (this as unknown as NotesLive)._wvPeopleRootOf(win);
        const main = root ? root.querySelector(".wv-pp-main") : null;
        const at = main && main.getAttribute("data-wv-pp-record") === h.rec ? main.querySelector(".wv-pp-upane > .wv-pp-notepane[data-wv-pp-note='editor']") : null;
        if (at !== h.at) {
            this._wvPpNoteUnwatch(h);
            h.at = at;
            if (at) {
                const again = () => { const P = live(); if (P) P._wvPpNotePlace(win); };
                const ro: ResizeObserver = h.ro = new win.ResizeObserver(again);
                ro.observe(at);
                // In one column the place moves with what is above it, and with the scroll.
                const above = at.closest(".wv-pp-tracks"), prof = above ? above.querySelector(":scope > .wv-pp-track-profile") : null;
                if (prof) ro.observe(prof);
                h.top = at.closest(".wv-pp-ptop");
                if (h.top) { ro.observe(h.top); h.onScroll = again; h.top.addEventListener("scroll", again, { passive: true }); }
                // The page's place for it owns the editor, for who reads the page by its structure.
                if (!h.box.id) h.box.id = (root as HTMLElement).id + "-note";
                at.setAttribute("aria-owns", h.box.id);
            }
        }
        const r = at && at.getClientRects().length ? at.getBoundingClientRect() : null;
        const o = h.box.parentElement ? h.box.parentElement.getBoundingClientRect() : null;
        if (!r || !o || r.width < 1 || r.height < 1) { h.box.style.visibility = "hidden"; return; }
        // As tall as what is in view of its place, so that the line typed is never under the bottom pane (in one column the
        // page's upper part scrolls); under NOTE_MIN px, that height cut to what is in view.
        const t = h.top ? h.top.getBoundingClientRect() : r;
        const a = Math.max(r.top, t.top), b = Math.min(r.bottom, t.bottom), seen = b - a;
        if (seen < 1) { h.box.style.visibility = "hidden"; return; }
        const height = Math.max(seen, Math.min(NOTE_MIN, r.height)), cut = height - seen, above = r.top < t.top;
        h.box.style.left = (r.left - o.left) + "px";
        h.box.style.top = ((above ? b - height : a) - o.top) + "px";
        h.box.style.width = r.width + "px";
        h.box.style.height = height + "px";
        h.box.style.clipPath = cut > 0.5 ? "inset(" + (above ? cut : 0) + "px 0px " + (above ? 0 : cut) + "px 0px)" : "";
        h.box.style.visibility = "";
    }

    /** The place the editor of `h` was over, watched no more. */
    _wvPpNoteUnwatch(h: NoteHost) {
        try { if (h.ro) h.ro.disconnect(); } catch (e) {}
        try { if (h.top && h.onScroll) h.top.removeEventListener("scroll", h.onScroll); } catch (e) {}
        h.ro = null;
        h.top = null;
    }

    /** The editor of `win` taken away, its text kept first (a note editor out of its document no longer can). */
    _wvPpNoteDrop(win: Window) {
        const h = hosts.get(win);
        if (!h) return;
        this._wvPpNoteUnwatch(h);
        try { h.ed.saveSync(); } catch (e) { dbg("last save err", e); }
        hosts.delete(win);
        h.box.remove();
    }

    /** What is typed in every note editor kept in its record, now: before the records change under them. */
    _wvPpNoteKeepAll() {
        for (const w of [...this._wvPpNoteWins(), ...(this as unknown as NotesLive)._wvPpNotewins()]) {
            const h = hosts.get(w);
            if (h) { try { h.ed.saveSync(); } catch (e) { dbg("keep all err", e); } }
        }
    }

    /** destroy()'s first act, while this is still the live instance: what is typed in every researcher's note kept and its write
     *  started (a Zotero note in the Publications' right pane is saved by Zotero's own editor as it goes). Once the instance is marked ended,
     *  live() answers null and nothing can be; the pages and their editors go before _wvPpNoteDestroy (safe140,
     *  2026-12-22: the words of the last second were lost at an update). Guard: test/zz-reload-people-note.spec.js. */
    _wvPpNoteKeepLast() {
        this._wvPpNoteKeepAll();
        this._wvPpNoteSpotsTake();
        void this._wvPpNoteFlush();
    }

    /** Where the user is in each researcher's note open now, for the instance that comes after this one (people.ts
     *  _wvPeopleTabsPersist): these editors are Weavero's own and go with it, a Zotero note's stays. */
    _wvPpNoteSpotsTake() {
        const out: Record<string, WvPpNoteSpot> = {};
        for (const w of [...(this as unknown as NotesLive)._wvPpNotewins(), ...this._wvPpNoteWins()]) {
            const h = hosts.get(w);
            if (!h || (!h.own && !h.at)) continue;
            try {
                const { view, box } = viewOf(h);
                if (!view) continue;
                const j = view.state.selection.toJSON(), at = Number(j.anchor), sp = j.type === "text" && j.head === j.anchor && at > 1 && view.state.doc.textBetween(at - 1, at) === " ", el = Services.focus.getFocusedElementForWindow(w, true, {});
                out[h.rec] = { s: { type: String(j.type), anchor: Number(j.anchor), ...(j.head === undefined ? {} : { head: Number(j.head) }) }, y: box ? box.scrollTop : 0,
                    f: !!el && !!box && el.ownerDocument === box.ownerDocument, ...(sp ? { sp } : {}) };
            } catch (e) { dbg("spot err", e); }
        }
        this._wvPpNoteSpots = out;
    }

    /** The editor of `h` just made by the instance after a reload or an update: the user is put back where they were. Once.
     *  The keys go to it again only if nothing else has them (noteupd147, 2026-12-26: an update of Weavero showed the
     *  Overview in place of the note being typed). Guard: test/zz-reload-people-note.spec.js. */
    _wvPpNoteSpotBack(win: Window, h: NoteHost) {
        const all = this._wvPpNoteSpotsBack, spot = all && all[h.rec];
        if (!all || !spot) return;
        delete all[h.rec];
        try {
            const { view, box } = viewOf(h), inst = h.ed.getCurrentInstance();
            if (!view || !inst) return;
            const base = Object.getPrototypeOf(view.state.selection.constructor) as PmSel["constructor"];
            try {
                // A space at the end of a line is not in the page made anew: the place after it is outside the line, where the
                // next key starts a line of its own. The space just typed is put back, else the next word would touch the last one.
                const tr = view.state.tr, line = (p: number) => { let q = Math.min(p, tr.doc.nodeSize - 2); while (q > 0 && !tr.doc.resolve(q).parent.inlineContent) q--; return q || p; };
                const at = spot.s.anchor;
                if (spot.sp && line(at) === at - 1) { tr.insertText(" ", at - 1, at - 1); tr.setMeta("addToHistory", false); }
                const s = spot.s.type === "text" ? { type: "text", anchor: line(at), head: line(spot.s.head ?? at) } : spot.s;
                view.dispatch(tr.setSelection(base.fromJSON(tr.doc, wvCloneFor(s, inst._iframeWindow) as object)));
            } catch (e) { dbg("caret back err", e); }
            if (box && typeof spot.y === "number") box.scrollTop = spot.y;
            if (!spot.f || h.own || !h.at) return;
            const t = (this as unknown as NotesLive)._wvPeopleTabOf(win), el = Services.focus.getFocusedElementForWindow(win, true, {});
            if (!t || (win as unknown as { Zotero_Tabs: { selectedID: string } }).Zotero_Tabs.selectedID !== t.id) return;
            if (el && /^(input|textarea|search-textbox|iframe|browser)$/i.test(el.localName)) return;
            h.ed.focus();
        } catch (e) { dbg("spot back err", e); }
    }

    /** The editors of researcher `id`'s note on the pages, taken away. */
    _wvPpNoteDropRec(id: string) {
        for (const w of this._wvPpNoteWins()) { const h = hosts.get(w); if (h && h.rec === id) this._wvPpNoteDrop(w); }
    }

    /** The main windows with an editor. */
    _wvPpNoteWins(): Window[] {
        return (wvMainWins() as Window[]).filter((w) => hosts.has(w));
    }

    /** destroy(): what is typed saved, the editors gone. */
    _wvPpNoteDestroy() {
        for (const w of this._wvPpNoteWins()) this._wvPpNoteDrop(w);
        void this._wvPpNoteFlush();
        wvClearTimeout(this._wvPpNoteT);
        this._wvPpNoteT = null;
    }
}

const _pnDescriptors = Object.getOwnPropertyDescriptors(_PeopleNotesMixin.prototype);
delete (_pnDescriptors as { constructor?: unknown }).constructor;
export const peopleNotesMethods = _pnDescriptors;
