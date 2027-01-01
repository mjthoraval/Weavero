// A change the user made that did not reach its file: one way to know it and one
// wording, for every store of Weavero's data (review r3 of 2026-12-23, finding 3: a mark
// said "Marked" with nothing on disk). wvStoreWrite never rejects and logs a failure
// only, so a caller that tells the user "done" writes through wvStoreSave and shows
// wvUnsavedText when it answers something.
//
// Used by modules/nondup.ts, modules/search-folders.ts and modules/people.ts (a merge, a
// removal). Guards: test/nondup.spec.js, test/store-edits-not-lost.spec.js,
// test/people-recdata.spec.js. wvUnsavedNotice: a store whose edits are many and
// small says it once a session instead (modules/plain-addrs.ts, bookmarks.ts for the
// bookmarks, the outlines and the annotations' order; guards
// test/note-plain-address-guard.spec.js, test/store-edits-not-lost.spec.js), and
// modules/sessions.ts before it closes tabs. A failed WRITE is said that way too, until one
// succeeds, which saves every change before it: wvUnsavedAfter for the bookmarks, the
// outlines, the saved windows, the annotations' order, the tab sessions and the addresses
// kept as plain text; the researchers' save (modules/people.ts _wvPeopleSave) the same way (guards test/session-switch-overlap.spec.js too), wvUnsavedOver for modules/ref-choices.ts (guard
// test/ref-choices.spec.js). wvUnsavedRefused: modules/tabs.ts, a window that stays open
// because its record was not written (guard test/window-save-close-kept.spec.js).
// wvUnsavedAfter for the windows closed lately too (modules/recently-closed.ts), and wvUnsavedNotice for the
// windows that are open (modules/tabs.ts _wvWindowStoreWrite). wvUnsavedPref: a setting that holds the user's data,
// the tab groups and the pins (guard test/saves-not-silent.spec.js). wvItemsSave: a command of the user's on items,
// which Zotero keeps in its own database: the related items (modules/reader.ts, backlinks.ts, reader-panels.ts,
// relations.ts), the default attachment (attachments.ts), an annotation's comment (bookmarks.ts); guard
// test/item-saves-not-silent.spec.js. wvItemsLockedTip, wvItemsLock: the same commands greyed beforehand where Zotero
// would refuse them; guard test/items-locked-greyed.spec.js.

import { wvStoreWrite, WvStoreWriteOutcome } from "./store";
import { wvStr } from "./l10n";
import { wvMenuTip } from "./menu";
import { wvNoticeClose } from "./notice";
import { wvSetBoolAttr } from "./dom";
import { wvWinType } from "./windows";

/** Why a change is not on disk: "" it is; "read", the file could not be read at start,
 *  so it is kept as it is and never written over this session; "write", the write failed
 *  and the change stays in memory; "undone", the write failed and the caller put it back. */
export type WvUnsaved = "" | "read" | "write" | "undone";

/** Write `doc` to `path`, unless the store is read-only this session; what became of it. */
export async function wvStoreSave(path: string, doc: unknown, readOnly: boolean): Promise<WvUnsaved> {
    if (readOnly) {
        Zotero.debug("[Weavero] store not written, its file could not be read at start: " + path);
        return "read";
    }
    return (await wvStoreWrite(path, doc, { report: true })).ok ? "" : "write";
}

/** What to tell the user, "" for a change that is saved. The store is named by the
 *  notice's title or by the place that shows it, not here. */
export function wvUnsavedText(why: WvUnsaved): string {
    if (!why) return "";
    return wvStr(why === "read" ? "weavero-unsaved-read" : why === "undone" ? "weavero-unsaved-undone" : "weavero-unsaved-write", null, null);
}

interface UnsavedHost {
    _wvDestroyed?: boolean;
    _wvUnsavedTold?: Set<string> | null;
    _wvUnsavedPrefs?: Map<string, Set<string>>;
    _wvToast?(title: string, messages: string[], opts: { id: string; win?: unknown }): unknown;
}

/** Say, once a session for `store` (a short name, also the toast's id), what the string
 *  `l10nID` says; the toast stays until clicked. True when it is shown now.
 *  `titleID`: its title, for a sentence that does not name the store. `win`: the window the change was made in, for a PDF
 *  in a window of its own (it stood over the library's, perhaps on another screen: 2026-12-31). */
export function wvUnsavedNotice(plugin: unknown, store: string, l10nID: string, titleID = "", win = wvCommandWin()): boolean {
    const p = plugin as UnsavedHost;
    const told = p._wvUnsavedTold || (p._wvUnsavedTold = new Set());
    if (told.has(store) || p._wvDestroyed || typeof p._wvToast !== "function") return false;
    if (!p._wvToast(titleID ? wvStr(titleID) : "", [wvStr(l10nID)], { id: "wv-" + store + "-unsaved-toast", win: win && !win.closed ? win : null })) return false;
    told.add(store);
    return true;
}

/** A command given up because its record is not on disk (`why`): said each time, for a command
 *  that does nothing must answer, and in `win`, the window it was asked in. */
export function wvUnsavedRefused(plugin: unknown, store: string, titleID: string, why: WvUnsaved, win: unknown): void {
    const p = plugin as UnsavedHost;
    if (!why || p._wvDestroyed || typeof p._wvToast !== "function") return;
    p._wvToast(wvStr(titleID), [wvUnsavedText(why)], { id: "wv-" + store + "-unsaved-toast", win });
}

/** `store` is on disk again, with every change before: its notice is closed, and a later
 *  failure is said anew. */
export function wvUnsavedOver(plugin: unknown, store: string): void {
    const told = (plugin as UnsavedHost)._wvUnsavedTold;
    if (told && told.delete(store)) wvItemsSaved(store);
}

/** Set the setting `pref`, which holds the user's data of `store`. Gecko refuses one at times (a name that was
 *  cleared, until Zotero restarts): it then keeps what it had, and that is said once, until it is set again. A store can have
 *  several (the pins, and which of them show their name): the notice stays while one of them is still refused. */
export function wvUnsavedPref(plugin: unknown, store: string, titleID: string, pref: string, value: string): boolean {
    const p = plugin as UnsavedHost, all = p._wvUnsavedPrefs || (p._wvUnsavedPrefs = new Map<string, Set<string>>());
    const refused = all.get(store) || new Set<string>();
    all.set(store, refused);
    try { Zotero.Prefs.set(pref, value); }
    catch (e) {
        refused.add(pref);
        Zotero.logError(e as Error);
        wvUnsavedNotice(plugin, store, "weavero-unsaved-setting", titleID);
        return false;
    }
    refused.delete(pref);
    if (!refused.size) wvUnsavedOver(plugin, store);
    return true;
}

/** A command on `items`: `store` names its notice, `title` heads it, `win` is where it was asked (else the main or
 *  reader window used last), `more` are lines said after the reason. */
export interface WvItemsCommand {
    store: string;
    title: string;
    items: Array<{ isEditable?(): boolean; reload?(types: string[], unchanged: boolean): Promise<unknown> }>;
    win?: unknown;
    more?: string[];
}

/** The main or reader window used last: where a command was asked. */
export function wvCommandWin(): Window | null {
    const w = Services.wm.getMostRecentWindow(null) as unknown as Window | null;
    return w && /^(navigator:browser|zotero:reader)$/.test(wvWinType(w)) ? w : null;
}

/** Whether Zotero lets the user edit every one of `items`: not in a group they only read, nor an annotation someone
 *  else made in a group (Zotero's Item.isEditable). */
export function wvItemsEditable(items: WvItemsCommand["items"]): boolean {
    return items.every((it) => !it || typeof it.isEditable !== "function" || it.isEditable());
}

/** Why a command on `items` is greyed: the tooltip, or "" when Zotero lets the user edit them all. By isEditable and not
 *  by the reader's readOnly: an annotation embedded in the file takes related items. A feed has no group to name. */
export function wvItemsLockedTip(items: Array<{ isEditable?(): boolean; library?: { libraryType?: string } } | null | undefined>): string {
    const locked = items.find((it) => it && !wvItemsEditable([it]));
    if (!locked) return "";
    return wvStr("weavero-rights-tip", { where: locked.library?.libraryType === "feed" ? "feed" : "group" }, null);
}

/** Grey an HTML button for `tip`, a menu entry with `disabled`; "" leaves it as it is. Never hidden: the tooltip says why
 *  (lib/menu.ts wvMenuTip keeps an entry's from Fluent). */
export function wvItemsLock(el: Element, tip: string): void {
    if (!tip) return;
    if (el.localName === "menuitem") {
        wvSetBoolAttr(el, "disabled", true);
        wvMenuTip(el, tip);
        return;
    }
    el.setAttribute("aria-disabled", "true");
    el.setAttribute("title", tip);
}

/** Say that a command on items was not saved, each time it is asked: a command that does nothing must answer. */
export function wvItemsRefused(plugin: unknown, o: WvItemsCommand): void {
    const p = plugin as UnsavedHost;
    if (p._wvDestroyed || typeof p._wvToast !== "function") return;
    const win = o.win && !(o.win as Window).closed ? o.win : wvCommandWin();
    p._wvToast(o.title, [wvStr(wvItemsEditable(o.items) ? "weavero-unsaved-setting" : "weavero-unsaved-rights"), ...(o.more || [])],
        { id: "wv-" + o.store + "-unsaved-toast", win });
}

/** The command was saved this time: its earlier notice is closed, in whichever window it is. */
export function wvItemsSaved(store: string): void {
    const all = Services.wm.getEnumerator(null);
    while (all.hasMoreElements()) {
        const box = (all.getNext() as unknown as Window).document?.getElementById("wv-" + store + "-unsaved-toast");
        if (box) wvNoticeClose(box);
    }
}

/** Zotero gave the command's transaction up with `e`: in its error log, and said. The items are read again: those saved
 *  before the refusal keep in memory what the database gave up. */
export async function wvItemsUndone(plugin: unknown, o: WvItemsCommand, e: unknown): Promise<void> {
    Zotero.logError(e as Error);
    for (const it of o.items) {
        try { if (it && it.reload) await it.reload(["relations"], true); }
        catch (e2) { Zotero.logError(e2 as Error); }
    }
    wvItemsRefused(plugin, o);
}

/** Save items through `work`, one transaction of Zotero's; false when it was refused (wvItemsUndone). */
export async function wvItemsSave(plugin: unknown, o: WvItemsCommand, work: () => Promise<unknown>): Promise<boolean> {
    try { await work(); }
    catch (e) { await wvItemsUndone(plugin, o, e); return false; }
    wvItemsSaved(o.store);
    return true;
}

/** What became of `write`, a write of `store`: a failure is said once, until a write succeeds.
 *  `silent`: not the user's own change, nothing to say. Resolves after it; never rejects. */
export async function wvUnsavedAfter(plugin: unknown, store: string, titleID: string, silent: boolean, write: Promise<WvStoreWriteOutcome>): Promise<void> {
    const win = wvCommandWin();   // now: another can be in front once the file is written
    if ((await write).ok) wvUnsavedOver(plugin, store);
    else if (!silent) wvUnsavedNotice(plugin, store, "weavero-unsaved-write", titleID, win);
}
