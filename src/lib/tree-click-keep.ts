/**
 * The row the user clicks while WEAVERO rebuilds the collections tree is the row selected after it.
 *
 * A rebuild of ours (the group fold, the collections funnel and the hidden collections, the folders of saved
 * searches, the Feeds tab) holds the tree's select events from its start to its end. Meanwhile Zotero's list
 * ignores the mouse (virtualized-table.js _onSelection returns at once while `selectEventsSuppressed` is true):
 * a click whose press and release both fell inside was lost, and the rebuild put the row selected before back.
 *
 * As select-keep.ts for the items list: the clicks the tree ignored are noted, by the row's id, from the
 * rebuild's token (group-fold.ts _wvGfOwnSelect) to the release of the events, and given to the tree just before
 * that release -- one select event, for the row clicked. A row that left with the rebuild: the rebuild's own
 * choice stays. Only while a rebuild of Weavero's runs: Zotero's own ones stay as Zotero has them.
 *
 * Guard: test/tree-click-keep.spec.js
 */
import { wvListen, wvUnlisten } from "./listen";

interface ClickRow { id?: string; getName?: () => string }
export interface WvClickTree {
    domEl?: Element | null;
    _rows?: ClickRow[];
    _rowMap?: Record<string, number | undefined>;
    getRow?: (index: number) => ClickRow | undefined;
    isSelectable?: (index: number) => boolean;
    ensureRowIsVisible?: (index: number) => void;
    props?: { multiSelect?: boolean };
    tree?: { invalidate?: () => void } | null;
    selection?: {
        selectEventsSuppressed: boolean; selected: Set<number>; focused: number; pivot: number;
        select: (index: number) => unknown; toggleSelect: (index: number) => unknown; shiftSelect: (index: number, augment: boolean) => unknown;
    };
}
/** What the tree ignored. `menu`: a right-click, which leaves a selected row's selection as it is. */
interface Ignored { id: string; menu: boolean; shift: boolean; add: boolean }

const KEYS = { up: "treeclick:up", menu: "treeclick:menu" };
const follows: WeakMap<WvClickTree, Ignored[]> = new WeakMap();

/** The id of the row drawn as `el`. While the rebuild has its new rows and has not drawn them yet, the row on screen
 *  is still one of `before`: the name it shows tells which. */
function idOf(cv: WvClickTree, el: Element, before: ClickRow[]): string | null {
    const m = /-row-(\d+)$/.exec(el.id);
    if (!m) return null;
    const i = Number(m[1]), now = cv.getRow ? cv.getRow(i) : undefined, was = before[i];
    const text = el.querySelector(".cell-text")?.textContent || "";
    const shows = (r: ClickRow | undefined) => { try { return !!r && !!r.getName && r.getName() === text; } catch (e) { return false; } };
    const row = now === was || shows(now) || !shows(was) ? now : was;
    return row && row.id ? row.id : null;
}

/** A rebuild of Weavero's starts on `cv`: the clicks it makes the tree ignore are noted. */
export function wvTreeClicksFollow(cv: WvClickTree, tag: string): void {
    try {
        const el = cv.domEl;
        if (!el || follows.has(cv)) return;
        const ignored: Ignored[] = [], before = (cv._rows || []).slice();
        const on = (ev: Event) => {
            try {
                const e = ev as MouseEvent, menu = e.type === "contextmenu", at = e.target as Element;
                const row = at.closest(".row");
                if (!row || at.closest(".twisty, input") || (!menu && e.button !== 0)) return;
                // Zotero took this one: it is newer than what was ignored before it.
                if (!cv.selection || !cv.selection.selectEventsSuppressed) { ignored.length = 0; return; }
                const shift = !menu && e.shiftKey, add = !menu && (e.ctrlKey || e.metaKey);
                if ((shift || add) && !(cv.props && cv.props.multiSelect)) return;   // Zotero does nothing with it
                const id = idOf(cv, row, before);
                if (id === null) return;
                if (!shift && !add) ignored.length = 0;   // it replaces the picks before it
                ignored.push({ id, menu, shift, add });
            }
            catch (er) {}
        };
        if (wvListen(el, KEYS.up, "mouseup", on, false, tag)) follows.set(cv, ignored);
        wvListen(el, KEYS.menu, "contextmenu", on, false, tag);
    }
    catch (e) {}
}

/** The rebuild ends, its select events about to be let through: what the tree ignored, given to it. */
export function wvTreeClicksGive(cv: WvClickTree): void {
    const ignored = follows.get(cv);
    if (!ignored) return;
    follows.delete(cv);
    try {
        for (const k of Object.values(KEYS)) wvUnlisten(cv.domEl, k);
        const sel = cv.selection;
        let last = -1;
        for (const c of ignored) {
            const i = cv._rowMap ? cv._rowMap[c.id] : undefined;
            if (!sel || i === undefined || !cv.isSelectable || !cv.isSelectable(i)) continue;
            if (c.shift) sel.shiftSelect(i, c.add);
            else if (c.add) {
                if (sel.selected.size === 1 && sel.selected.has(i)) continue;   // Zotero keeps one row selected
                sel.toggleSelect(i);
                sel.focused = sel.pivot = i;
            }
            else if (!(c.menu && sel.selected.has(i))) sel.select(i);
            last = i;
        }
        if (last < 0) return;
        if (cv.ensureRowIsVisible) cv.ensureRowIsVisible(last);
        if (cv.tree && cv.tree.invalidate) cv.tree.invalidate();
    }
    catch (e) {}
}
