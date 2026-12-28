/**
 * The row the user picks while Zotero refreshes the items list stays picked.
 *
 * Zotero answers every change of the plugin columns (`refresh` / `itemtree`) with a refresh of each items list
 * already drawn (itemTree.js notify -> refreshAndMaintainSelection()). Meanwhile a pick is lost in one of two ways:
 *  - UNDONE: the selection noted at the start of the refresh is put back over it;
 *  - DROPPED: while `selection.selectEventsSuppressed` is true, the list ignores clicks and arrow keys
 *    (virtualized-table.js _onSelection returns at once).
 * On Weavero's start this is 0.13-0.19 s of a list of 13 rows, about a second after the list came, and a click fell
 * in it in 15 of 15 restarts (Zotero 11.0, 2026-12-22); longer on a large library. Registering the columns earlier
 * does not help: Zotero has drawn the list before the first line of a plugin runs (30 of 30 restarts).
 *
 * `wvKeepUserSelection(done)` follows the user's mouse and selection keys on the items lists until `done` (the
 * refresh) settles. An undone pick is put back with the list's own selectItems(); a dropped one is given to the list
 * again, by the same event on the same item's row, so that Shift and Ctrl keep Zotero's meaning. Nothing of Zotero's
 * is replaced.
 *
 * Weavero's end (index.ts destroy) stops those under way at once: wvEndSelectionKeeps().
 *
 * Guard: test/select-keep.spec.js; the start itself: docs/restart-testing.md.
 */
import { wvClearTimeout, wvTimeout } from "./timers";
import { wvLibraryViews, wvMainWins } from "./windows";

type Id = string | number;
interface KeepList {
    id?: string;
    tree?: unknown;
    selection?: { clearSelection?: () => void; selectEventsSuppressed?: boolean };
    getRow?: (index: number) => { ref?: { treeViewID?: Id } } | undefined;
    getRowIndexByID?: (id: Id) => number | false | undefined;
    getSelectedObjects?: () => { treeViewID?: Id }[];
    selectItems?: (ids: Id[], noRecurse?: boolean, noScroll?: boolean) => Promise<unknown>;
    onSelect?: { addListener?: (f: () => void) => void; removeListener?: (f: () => void) => void };
}
/** What the list ignored: a click or right-click on an item's row, or a key. */
type Dropped = { id: Id; menu: boolean; init: MouseEventInit } | { key: KeyboardEventInit };

/** The keys that move the selection. The others (Enter, Delete, find-as-you-type) are not repeated. */
const KEYS = ["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"];
/** A refresh that never ends must not leave the listeners behind. */
const CAP_MS = 60000;
/** Zotero can put its selection back more than once in one refresh; not an endless fight. */
const MAX_PUTS = 5;

/** The items lists of a main window that are drawn. */
function drawnLists(win: Window): KeepList[] {
    const out: KeepList[] = [];
    try {
        const zp = (win as unknown as { ZoteroPane?: { itemsView?: KeepList } }).ZoteroPane;
        const views = wvLibraryViews(win) as { itemsView?: KeepList }[];
        for (const iv of [...views.map((v) => v && v.itemsView), zp && zp.itemsView]) {
            if (iv && iv.tree && !out.includes(iv)) out.push(iv);
        }
    }
    catch (e) {}
    return out;
}

/** Is Zotero refreshing a drawn items list now? (Not sure when false: it says so for the most of a refresh, not all.) */
export function wvListsRefreshing(): boolean {
    return (wvMainWins() as Window[]).some((win) => drawnLists(win).some((iv) => !!(iv.selection && iv.selection.selectEventsSuppressed)));
}

const idsOf = (iv: KeepList): Id[] => (iv.getSelectedObjects ? iv.getSelectedObjects() : [])
    .map((o) => o && o.treeViewID).filter((id): id is Id => id !== undefined && id !== null);
const same = (a: Id[], b: Id[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Follow one list; returns the last look and the way out. */
function follow(win: Window, iv: KeepList, el: Element): { last: () => Promise<void>; off: () => void } {
    let picked: Id[] | null = null;   // the user's newest selection, as the list took it
    let dropped: Dropped[] = [];      // what the list ignored since
    let puts = 0, settling: Promise<void> | null = null, over = false;
    const busy = () => !!(iv.selection && iv.selection.selectEventsSuppressed);
    const took = () => { picked = idsOf(iv); dropped = []; };
    const frame = () => new Promise<void>((r) => { win.requestAnimationFrame(() => { win.setTimeout(r, 0); }); });

    // Zotero's handlers sit on the row; the window hears the event after them.
    const onMouse = (ev: Event) => {
        try {
            const e = ev as MouseEvent, row = (e.target as Element).closest(".row"), menu = e.type === "contextmenu";
            if (over || !row || !el.contains(row) || (!menu && e.button !== 0)) return;
            if (!busy()) { took(); return; }
            const at = row.id.startsWith(iv.id + "-row-") ? Number(row.id.slice((iv.id + "-row-").length)) : NaN;
            const id = iv.getRow && iv.getRow(at)?.ref?.treeViewID;
            if (id === undefined || id === null) return;
            const { ctrlKey, shiftKey, metaKey } = e;
            if (menu || !(ctrlKey || shiftKey || metaKey)) { picked = null; dropped = []; }   // it replaces the picks before it
            dropped.push({ id, menu, init: { ctrlKey, shiftKey, metaKey, button: 0, detail: 1, cancelable: true } });
        }
        catch (e) {}
    };
    // The list stops a key's event and selects in the next frame, so the window hears it on its way down, and its
    // own frame callback runs just before the list's: what `busy` is then decides.
    const onKey = (ev: Event) => {
        const e = ev as KeyboardEvent;
        if (over || !e.isTrusted && settling !== null || !KEYS.includes(e.key) || !el.contains(e.target as Node)) return;
        const { key, code, keyCode, ctrlKey, shiftKey, metaKey, altKey } = e;
        win.requestAnimationFrame(() => {
            const drop = () => { dropped.push({ key: { key, code, keyCode, ctrlKey, shiftKey, metaKey, altKey, bubbles: true, cancelable: true } }); };
            if (busy()) { drop(); return; }
            // Taken now; or undone before we look, and then given again (no harm where the key moves nothing: the last row).
            const was = idsOf(iv);
            win.setTimeout(() => { try { if (over) return; if (busy() || same(idsOf(iv), was)) drop(); else took(); } catch (e) {} }, 0);
        });
    };

    /** Put `ids` back; the list needs some frames when a row is not drawn. */
    const select = async (ids: Id[]) => {
        if (!ids.length) { if (iv.selection && iv.selection.clearSelection) iv.selection.clearSelection(); }
        else if (iv.selectItems) await Promise.race([iv.selectItems(ids, true, true).catch(() => {}), frame().then(frame)]);
    };
    /** Give the list what it ignored: the selection it makes; null when the item's row is not there, or it ignored it again. */
    const repeat = async (d: Dropped): Promise<Id[] | null> => {
        if ("key" in d) {
            el.dispatchEvent(new (win as unknown as typeof globalThis).KeyboardEvent("keydown", d.key));
            // In the list's own frame, right after it: Zotero can undo the pick before the next task.
            return new Promise((r) => { win.requestAnimationFrame(() => r(busy() ? null : idsOf(iv))); });
        }
        const at = iv.getRowIndexByID && iv.getRowIndexByID(d.id);
        if (typeof at !== "number") return null;
        if (d.menu && idsOf(iv).includes(d.id)) return idsOf(iv);   // a right-click on a selected row keeps the selection
        const row = d.menu ? null : win.document.getElementById(iv.id + "-row-" + at);
        if (!row) { await select([d.id]); return [d.id]; }
        // Not bubbling: for the row's own handler alone.
        row.dispatchEvent(new (win as unknown as typeof globalThis).MouseEvent("mouseup", d.init));
        return idsOf(iv);
    };
    /** The newest pick put back, then each thing the list ignored, in order: Zotero can undo the one before in between. */
    const put = async () => {
        try {
            while (!over && !busy()) {
                if (picked && !same(idsOf(iv), picked)) {
                    if (++puts > MAX_PUTS) return;
                    await select(picked);
                }
                const d = dropped[0];
                if (!d || busy()) return;
                const got = await repeat(d);
                if (over) return;
                if (dropped[0] !== d) continue;   // a newer pick came meanwhile
                if (!got) return;
                dropped.shift();
                picked = got;
            }
        }
        catch (e) {}
    };
    const settle = async () => {
        if (over || settling !== null || busy() || (!picked && !dropped.length) || puts >= MAX_PUTS) return;
        settling = Promise.resolve().then(put);   // set before `put` runs: its own select calls this again
        await settling;
        settling = null;
    };
    const onSelect = () => { settle().catch(() => {}); };
    // The last look first waits for one that is under way: two keys take the list two frames.
    const last = async () => { if (settling !== null) await settling; await settle(); };

    win.addEventListener("mouseup", onMouse);
    win.addEventListener("contextmenu", onMouse);
    win.addEventListener("keydown", onKey, true);
    const sel = iv.onSelect;
    if (sel && sel.addListener) sel.addListener(onSelect);
    return { last, off: () => {
        over = true;
        try { win.removeEventListener("mouseup", onMouse); win.removeEventListener("contextmenu", onMouse); win.removeEventListener("keydown", onKey, true); } catch (e) {}
        try { if (sel && sel.removeListener) sel.removeListener(onSelect); } catch (e) {}
    } };
}

/** The ends of the refreshes followed now. */
const keeps = new Set<() => void>();
/** Nothing is followed any more: every listener off, no selection put back. */
export function wvEndSelectionKeeps(): void {
    for (const end of Array.from(keeps)) end();
}

/** Resolves once `done` has settled and the user's newest selection is in place. */
export async function wvKeepUserSelection(done: Promise<unknown>): Promise<void> {
    const lists: { last: () => Promise<void>; off: () => void }[] = [];
    for (const win of wvMainWins() as Window[]) {
        for (const iv of drawnLists(win)) {
            const el = iv.id ? win.document.getElementById(iv.id) : null;
            if (el && iv.getSelectedObjects && iv.selectItems) lists.push(follow(win, iv, el));
        }
    }
    if (!lists.length) return;
    let cap = 0;
    const off = () => { keeps.delete(off); wvClearTimeout(cap); for (const l of lists) l.off(); };
    keeps.add(off);
    try {
        await Promise.race([done.catch(() => {}), new Promise((r) => { cap = wvTimeout(r, CAP_MS); })]);
        for (const l of lists) await l.last();
    }
    finally { off(); }
}
