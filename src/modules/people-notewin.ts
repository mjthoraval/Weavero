// A researcher's note in a window of its own (notewin140; MJT 2026-12-22 16:10: "If needed, it should also offer the option
// to open in a separate window, with the same format as a normal Zotero note"; 16:13, of its title: "Be careful that this
// is something that cannot be modified, as opposed to normal Zotero notes").
//
//   - What it looks like: Zotero 10's note window (note.xhtml: a menu bar, the note editor, nothing else; Weavero's title
//     bar on it as on every note window, reader.ts _ensureNoteWindowTabStrip). Zotero 11 has no such window any more (a note
//     opens in a whole main window), and note.xhtml wants a note of a library: so on both, Zotero's basic viewer (as the
//     Publications' window) is given that window's parts -- its type, its menus without what a note has no use for,
//     Zotero's custom elements -- and Zotero's <note-editor> itself (people-notes.ts _wvPpNoteMake), with the width and the
//     letters Zotero gives a note window.
//   - One window per researcher, whichever page or main window asked: it stays on them. The Notes tab of their page says
//     where the note is, with Show Window and Bring Back (people-notes.ts _wvPpNoteDraw), so there is one editor.
//   - Its title is the record's name, "Notes - Last, First", never a line of the text: Zotero names a note window after the
//     note's first line; nothing here reads it. Written again whenever people.json is (people.ts _wvPeopleWrite).
//   - Closed by the user, by Bring Back, when its researcher is removed or merged into another, when the last main window
//     closes, at Weavero's end: the text is kept first, always. An update or a reload of Weavero opens it again; a start of
//     Zotero does so where Zotero opens its own note windows again (Zotero 11), people.ts _wvPeopleTabsPersist.
//   - Its size and place: one for every researcher (weavero.people.noteWindow).
//
// Mixed onto WeaveroPlugin.prototype after people-notes.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvMenuItem } from "../lib/menu";
import { wvMainWins, wvNativeWindows, wvViewerBrowserAway, wvWinType } from "../lib/windows";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvUIRoot, wvUIRootsPrune } from "../lib/ui-roots";
import { WvPpRecord, wvPpNameAs } from "../lib/people-record";
import { wvPpWinFitOpening, wvPpWinGeomSave } from "./people-popwin";
import { WvPpNoteItem, WvPpNoteStore } from "./people-notes";

declare const Zotero: { debug(s: string): void; isMac: boolean; getMainWindow(): Window | null };
declare const Services: {
    ww: { openWindow(parent: null, url: string, name: string, features: string, arg: unknown): Window | null };
    scriptloader: { loadSubScript: (url: string, target: object) => unknown };
    startup: { getStartupInfo(): { process?: Date } };
    obs: { addObserver(o: object, topic: string): void; removeObserver(o: object, topic: string): void };
};

/** What this file calls on the plugin. */
interface NotewinHost {
    _wvWireTag(): string;
    _wvPeopleOn(): boolean;
    _wvPeopleLoad(): Promise<unknown>;
    _wvPeopleGetRec(id: string | null): WvPpRecord | null;
    _wvPeopleTabOpen(win: Window, o: { personID: string }): unknown;
    _wvPeopleTabsPersistSoon(): void;
    _wvPeopleUtabDraw(win: Window): void;
    _wvPpNoteStore(): WvPpNoteStore;
    _wvPpNoteMake(win: Window, box: HTMLElement, id: string, item: WvPpNoteItem, own?: boolean): Element;
    _wvPpNoteDrop(win: Window): void;
    _wvPpNoteDropRec(id: string): void;
    _ensureNoteWindowTabStrip(win: Window): void;
}
type NotewinLive = NotewinHost & _PeopleNotewinMixin;
const live = (): NotewinLive | null => wvLivePlugin() as NotewinLive | null;
const dbg = (what: string, e: unknown) => Zotero.debug("[Weavero] people note window " + what + ": " + (e instanceof Error ? e.message : `${e as string}`));

/** A note's window; `_wvPpNwReady` once it is filled. */
type NoteWin = Window & { _wvPpNwReady?: boolean; _wvPpNwFrom?: number; _wvPpNwT?: unknown; goUpdateGlobalEditMenuItems?(force: boolean): void; MozXULElement?: { insertFTLIfNeeded(f: string): void } };

/** Its first size is Zotero's note window's (note.xhtml). */
const GEOM = { pref: "weavero.people.noteWindow", w: 400, h: 350, minW: 240, minH: 160, inner: true };
/** wvListen keys, on the window. */
const NW_UNLOAD = "lazy:ppNote:unload", NW_RESIZE = "lazy:ppNote:resize";
const ROOT_ID = "wv-pp-notewin-root";
const CSS = `
#${ROOT_ID} { flex: 1 1 0px; min-height: 0; min-width: 0; display: flex; flex-direction: column; background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); }
#${ROOT_ID} > note-editor { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; }
#${ROOT_ID} > .wv-pp-noteerr { flex: none; margin: 0; padding: 6px 10px; color: var(--accent-red, #db2c3a); border-bottom: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); }
`;

/** The windows, by researcher. */
const wins = new Map<string, NoteWin>();
/** Weavero ending: the windows it closed, for the record that opens them again. */
let ended: string[] | null = null;
/** The last main window gone: a note alone would keep Zotero running, with no way to the rest. */
let lastMain: { observe(s: unknown, t: string): void } | null = null;

/** A main window's number (its outer window id): what a note's window keeps of the one it was last opened from. */
const winNo = (w: Window): number => { try { return Number((w as unknown as { docShell: { outerWindowID: number } }).docShell.outerWindowID) || 0; } catch (e) { return 0; } };

const open = (w: NoteWin | undefined): NoteWin | null => { try { return w && !w.closed ? w : null; } catch (e) { return null; } };

class _PeopleNotewinMixin {
    /** The window of researcher `id`'s note, open; null for none. */
    _wvPpNotewinOf(id: string): Window | null { return open(wins.get(id)); }

    /** The note of researcher `id` is with its window still: open, or just closed and its last words not kept yet (a
     *  window's unload comes after its `closed`). The page draws no editor before, from a text already old. */
    _wvPpNotewinHolds(id: string): boolean { return wins.has(id); }

    /** Every note's window, open. */
    _wvPpNotewins(): Window[] { return Array.from(wins.values()).filter((w) => open(w)); }

    /** The researchers whose note is in its window (at Weavero's end: was). */
    _wvPpNotewinIds(): string[] { return ended || Array.from(wins.keys()).filter((id) => open(wins.get(id))); }

    /** "Move to New Window" on the Notes tab: the note of researcher `id` in its window, which comes to the front when it is
     *  open already. `from`: the main window it opens over. `quiet`: put back by a start, the keyboard left where it is. */
    _wvPpNotewinOpen(from: Window, id: string, quiet?: boolean): Window | null {
        const P = this as unknown as NotewinLive;
        try {
            const had = this._wvPpNotewinOf(id);
            if (had) { (had as NoteWin)._wvPpNwFrom = winNo(from); had.focus(); return had; }
            if (!P._wvPeopleGetRec(id)) return null;
            const arg: { uri: string; options: object; wrappedJSObject?: unknown } = { uri: "about:blank", options: {} };
            arg.wrappedJSObject = arg;
            const w = Services.ww.openWindow(null, "chrome://zotero/content/standalone/basicViewer.xhtml", "",
                "chrome,dialog=no,resizable,width=" + GEOM.w + ",height=" + GEOM.h, arg) as NoteWin | null;
            if (!w) return null;
            ended = null;
            wins.set(id, w);
            w._wvPpNwFrom = winNo(from);
            // One editor: the pages' go, their text kept first; what is typed from now on is typed in the window.
            P._wvPpNoteDropRec(id);
            // The unload also comes for the about:blank the viewer's document replaces (people-popwin.ts): the window is
            // open then, and not ready.
            wvListen(w, NW_UNLOAD, "unload", () => {
                const lp = live();
                if (w._wvPpNwReady && lp) {
                    try { lp._wvPpNoteDrop(w); } catch (e) { dbg("last text err", e); }
                    wvPpWinGeomSave(w, GEOM);
                }
                wvTimeout(() => { try { if (w.closed) { const l = live(); if (l) l._wvPpNotewinGone(id, w); } } catch (e) {} }, 0);
            }, false, P._wvWireTag());
            // The viewer's own least size (1000 by 700) and its sizeToContent away before the window is first measured, and shown.
            w.addEventListener("DOMContentLoaded", () => { try { const r = w.document.documentElement; r.style.minWidth = GEOM.minW + "px"; r.style.minHeight = GEOM.minH + "px"; (w as unknown as { sizeToContent: () => void }).sizeToContent = () => {}; } catch (e) {} }, { once: true });
            // Before the viewer's own load handler (its script comes into the window later).
            w.addEventListener("load", () => {
                const lp = live();
                if (lp && wins.get(id) === w) lp._wvPpNotewinBuild(w, from, id, !!quiet).catch((e: unknown) => dbg("build err", e));
            }, { once: true });
            if (!lastMain) {
                lastMain = { observe: (s) => { try { if (wvWinType(s) === "navigator:browser" && !wvMainWins().some((m: Window) => m !== s && !m.closed)) { const lp = live(); if (lp) lp._wvPpNotewinCloseAll(); } } catch (e) {} } };
                Services.obs.addObserver(lastMain, "domwindowclosed");
            }
            this._wvPpNotewinPages();
            P._wvPeopleTabsPersistSoon();
            return w;
        }
        catch (e) { dbg("open err", e); return null; }
    }

    /** A loaded viewer `w` made the note window of researcher `id`. */
    async _wvPpNotewinBuild(w: NoteWin, from: Window, id: string, quiet: boolean) {
        const P = this as unknown as NotewinLive;
        const doc = w.document, root = doc.documentElement;
        root.setAttribute("windowtype", "zotero:note");
        // The viewer's own memory of its size is one for every viewer: ours is in our setting.
        root.removeAttribute("persist");
        root.style.minWidth = GEOM.minW + "px";
        root.style.minHeight = GEOM.minH + "px";
        wvViewerBrowserAway(w);
        const main = from.closed ? Zotero.getMainWindow() : from;
        const taken = this._wvPpNotewins().filter((o) => o !== w).map((o) => ({ x: o.screenX, y: o.screenY }));
        if (main) wvPpWinFitOpening(w, main, GEOM, taken);
        this._wvPpNotewinMenus(w, id);
        // The parts of note.xhtml the viewer lacks: the sheet, the words and the elements of an editor, its tooltips.
        doc.insertBefore(doc.createProcessingInstruction("xml-stylesheet", 'href="chrome://zotero/skin/overlay.css" type="text/css"'), root);
        Services.scriptloader.loadSubScript("chrome://zotero/content/customElements.js", w);
        try { if (w.MozXULElement) w.MozXULElement.insertFTLIfNeeded("zotero.ftl"); } catch (e) {}
        const tip = doc.createXULElement("tooltip");
        tip.id = "html-tooltip";
        tip.setAttribute("page", "true");
        root.appendChild(tip);
        const st = wvHtmlEl(doc, "style", "", CSS, root);
        st.id = "wv-pp-notewin-style";
        const box = wvHtmlEl(doc, "div", "", undefined, root) as HTMLElement;
        box.id = ROOT_ID;
        // Zotero's font size and density (note.js registers its editor the same).
        try { wvUIRootsPrune(); wvUIRoot(box, P._wvWireTag()); } catch (e) {}
        this._wvPpNotewinTitle(id);
        const rec = P._wvPeopleGetRec(id);
        const item = rec ? await P._wvPpNoteStore().item(rec) : null;
        if (!item || w.closed || live() !== P || wins.get(id) !== w) { if (!w.closed) w.close(); return; }
        const ed = P._wvPpNoteMake(w, box, id, item, true) as Element & { focus(): void };
        w._wvPpNwReady = true;
        wvListen(w, NW_RESIZE, "resize", () => {
            wvClearTimeout(w._wvPpNwT);
            w._wvPpNwT = wvTimeout(() => { if (live() && !w.closed) wvPpWinGeomSave(w, GEOM); }, 500);
        }, false, P._wvWireTag());
        try { P._ensureNoteWindowTabStrip(w); } catch (e) {}
        if (!quiet) { try { ed.focus(); } catch (e) {} }
    }

    /** The viewer's menus made note.xhtml's: File (the researcher's page, where a note has Show in Library; Close), Edit,
     *  Window. No Save, no Print, no zoom of a page, no Find of the viewer's: their keys go to the editor. */
    _wvPpNotewinMenus(w: NoteWin, id: string) {
        const doc = w.document;
        for (const s of ["#menu_save", "#menu_print", "#view-menu", "#key_save", "#key_print", "[command^='cmd_fullZoom']", "#cmd_save", "#cmd_print", "#cmd_find", "[id^='cmd_fullZoom']"]) {
            for (const el of Array.from(doc.querySelectorAll(s))) el.remove();
        }
        const file = doc.getElementById("menu_FilePopup"), edit = doc.getElementById("menu_EditPopup");
        if (file) {
            for (const el of Array.from(file.querySelectorAll("menuseparator"))) el.remove();
            const close = file.firstChild;
            const page = wvMenuItem(doc, { l10n: { id: "weavero-people-wf-open-page" }, onCommand: () => { const lp = live(); if (lp) lp._wvPpNotewinPage(id); } }, file as never) as Element;
            page.id = "wv-pp-notewin-page";
            file.insertBefore(page, close);
            file.insertBefore(doc.createXULElement("menuseparator"), close);
        }
        // Needed for the state of Undo, Cut... in an editable page (note.xhtml).
        if (edit) edit.addEventListener("popupshowing", () => { try { if (w.goUpdateGlobalEditMenuItems) w.goUpdateGlobalEditMenuItems(true); } catch (e) {} });
        // The menu bar straight in the window, as note.xhtml's; on macOS the system draws it, from where it is.
        const bar = doc.getElementById("main-menubar"), box = doc.getElementById("navigator-toolbox");
        if (bar && box && !Zotero.isMac) {
            bar.removeAttribute("style");
            doc.documentElement.insertBefore(bar, box);
            box.remove();
        }
    }

    /** The page of researcher `id`, in the main window their note was last opened from (closed since: the one Zotero
     *  names), brought to the front. */
    _wvPpNotewinPage(id: string) {
        const no = (wins.get(id) || {})._wvPpNwFrom;
        const m = (no && (wvMainWins() as Window[]).find((x) => !x.closed && winNo(x) === no)) || Zotero.getMainWindow();
        if (!m) return;
        (this as unknown as NotewinLive)._wvPeopleTabOpen(m, { personID: id });
        m.focus();
    }

    /** The title of the window of researcher `id`, from their record. */
    _wvPpNotewinTitle(id: string) {
        const P = this as unknown as NotewinLive, w = open(wins.get(id)), rec = P._wvPeopleGetRec(id);
        if (!w || !rec) return;
        const t = wvStr("weavero-people-note-window-title", { name: wvPpNameAs(rec, "last") }, null);
        if (w.document.title === t) return;
        w.document.title = t;
        if (w._wvPpNwReady) { try { P._ensureNoteWindowTabStrip(w); } catch (e) {} }
    }

    /** people.json is being written: a researcher renamed gives their window its new name; one that is gone, by whichever
     *  way, takes it along. */
    _wvPpNotewinSync() {
        for (const id of Array.from(wins.keys())) {
            if ((this as unknown as NotewinLive)._wvPeopleGetRec(id)) this._wvPpNotewinTitle(id); else this._wvPpNotewinClose(id);
        }
    }

    /** "Bring Back": the window of researcher `id` closed, its text kept, the note on their page again. */
    _wvPpNotewinClose(id: string) {
        const w = open(wins.get(id)), last = wins.get(id);
        if (!w) { if (last) this._wvPpNotewinGone(id, last); return; }
        this._wvPpNotewinDrop(w);
        this._wvPpNotewinGone(id, w);
    }

    /** `w` closed, its text and its place kept. */
    _wvPpNotewinDrop(w: NoteWin) {
        try { wvUnlisten(w, NW_UNLOAD); wvUnlisten(w, NW_RESIZE); wvClearTimeout(w._wvPpNwT); } catch (e) {}
        if (w._wvPpNwReady) {
            try { (this as unknown as NotewinLive)._wvPpNoteDrop(w); } catch (e) { dbg("last text err", e); }
            wvPpWinGeomSave(w, GEOM);
        }
        try { w.close(); } catch (e) {}
    }

    /** The window `w` of researcher `id` is closed: their page has the note again. */
    _wvPpNotewinGone(id: string, w: NoteWin) {
        if (wins.get(id) !== w) return;
        wins.delete(id);
        this._wvPpNotewinQuiet();
        this._wvPpNotewinPages();
        (this as unknown as NotewinLive)._wvPeopleTabsPersistSoon();
    }

    /** The Notes tab of every page drawn as it is now: the editor, or the line of a note in its window. */
    _wvPpNotewinPages() {
        for (const m of wvMainWins() as Window[]) { try { (this as unknown as NotewinLive)._wvPeopleUtabDraw(m); } catch (e) {} }
    }

    /** No window left: the last main window is not watched. */
    _wvPpNotewinQuiet() {
        if (!lastMain || wins.size) return;
        try { Services.obs.removeObserver(lastMain, "domwindowclosed"); } catch (e) {}
        lastMain = null;
    }

    /** Every window closed, the texts kept; the record of the open ones left as it is. */
    _wvPpNotewinCloseAll() {
        const all = Array.from(wins.values());
        wins.clear();
        for (const w of all) if (open(w)) this._wvPpNotewinDrop(w);
        this._wvPpNotewinQuiet();
    }

    /** destroy(), before the note editors go (people-notes.ts). */
    _wvPpNotewinDestroy() {
        const ids = this._wvPpNotewinIds();
        this._wvPpNotewinCloseAll();
        ended = ids;
    }

    /** What people.ts _wvPeopleTabsPersist records of the windows: whose, and in which run of Zotero. */
    _wvPpNotewinRecord(): { notes: string[]; run: number } | null {
        const notes = this._wvPpNotewinIds();
        return notes.length ? { notes, run: wvPpRunOf() } : null;
    }

    /** The windows of that record open again: in the same run of Zotero (Weavero updated, or reloaded), else where Zotero
     *  opens its own note windows again. */
    async _wvPpNotewinRestore(r: { notes?: unknown; run?: unknown } | null) {
        const P = this as unknown as NotewinLive;
        const ids = r && Array.isArray(r.notes) ? r.notes.filter((x): x is string => typeof x === "string") : [];
        if (!ids.length || !P._wvPeopleOn() || !(r && r.run === wvPpRunOf() || wvNativeWindows())) return;
        await P._wvPeopleLoad();
        const m = Zotero.getMainWindow();
        if (live() !== P || !m) return;
        for (const id of ids) this._wvPpNotewinOpen(m, id, true);
    }
}

/** This run of Zotero: when its process started. */
export function wvPpRunOf(): number {
    try { const p = Services.startup.getStartupInfo().process; return p ? p.getTime() : 0; } catch (e) { return 0; }
}

const _nwDescriptors = Object.getOwnPropertyDescriptors(_PeopleNotewinMixin.prototype);
delete (_nwDescriptors as { constructor?: unknown }).constructor;
export const peopleNotewinMethods = _nwDescriptors;
