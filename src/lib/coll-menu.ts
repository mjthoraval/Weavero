// The collections menu and its row. Zotero 11 (a14e76b35) leaves a right-clicked row unselected and hands it to its
// menu; Zotero 10 selects it, and has Weavero's silent selection for it (modules/pane.ts _wvWireCollectionTreeGestures).
// Guards: test/collection-menu-row.spec.js, test/collection-menu-several.spec.js.

import { wvWrap, wvUnwrap } from "./wrap";

/** A row the collections menu is open for. */
export interface WvMenuRow { id: string; ref: { id: number; key: string; libraryID: number }; isCollection(): boolean; isSearch(): boolean }

/** The rows window `win`'s collections menu is open for: the ones Zotero 11 hands it (kept by the
 *  buildCollectionContextMenu wrap in modules/pane.ts), else the selected ones. Every entry of Weavero's in that menu
 *  reads its row here. */
export function wvCollMenuRows(win: Window): WvMenuRow[] {
    try {
        const menu = win.document.getElementById("zotero-collectionmenu") as (Element & { _wvHidMenuRows?: WvMenuRow[] | null }) | null;
        return (menu && menu._wvHidMenuRows) || (win as Window & { ZoteroPane: { getCollectionTreeRows(): WvMenuRow[] } }).ZoteroPane.getCollectionTreeRows() || [];
    } catch (e) { return []; }   // no pane yet: no entry
}

/** That menu's collections, or its saved searches (not another plugin's rows built on a search: "S<id>:..."): all of
 *  them when several are selected, as Zotero's own entries; none when the rows are not all of the kind asked, as its
 *  Delete. */
export function wvCollMenuRefs(win: Window, what: "collection" | "search"): WvMenuRow["ref"][] {
    const rows = wvCollMenuRows(win);
    return rows.every((r) => (what === "collection" ? r.isCollection() : r.isSearch() && r.id === "S" + r.ref.id)) ? rows.map((r) => r.ref) : [];
}

/** Zotero leaves a right-clicked row of collections tree `cv` unselected and hands it to its menu
 *  (Zotero 11, a14e76b35): asked of the tree itself, not of a version number. */
export function wvTreeKeepsSelection(cv: { tree?: unknown } | null | undefined): boolean {
    try {
        const t = cv && cv.tree as { setTargetRow?: unknown; props?: { skipContextMenuSelection?: boolean } } | undefined;
        return !!(t && typeof t.setTargetRow === "function" && t.props && t.props.skipContextMenuSelection);
    } catch (e) { return false; }
}

interface WvStayTree {
    notify(action: string, type: string, ids: number[], extraData?: object, ...rest: unknown[]): Promise<unknown>;
    expandToCollection(id: number): Promise<unknown>;
}

interface WvStayHost {
    tree(): WvStayTree | null;
    /** The live instance's wrap tag, or null: nothing is held then. */
    tag(): string | null;
    idxOf(id: string): number;
    /** The outline on the row a command made or renamed, until the next click or key. */
    outline(id: string): void;
}

/** A command of the menu leaves you where you are (MJT, 2026-09-23). Zotero 11 keeps the
 *  selection where it is, except that it selects the collection or saved search a command creates. begin(row id) at a menu
 *  command on that unselected row; end() at the next click or key: in between, a created row is outlined, not selected. */
export function wvCollStay(h: WvStayHost) {
    let held: WvStayTree | null = null;
    const end = () => {
        const cv = held;
        held = null;
        if (cv) wvUnwrap(cv, "notify", "ctxStay");
    };
    const begin = (ctxId: string) => {
        end();
        const cv = h.tree(), tag = h.tag();
        if (!cv || !tag) return;
        held = cv;
        wvWrap(cv, "notify", "ctxStay", tag, (orig) => async function (this: WvStayTree, action: string, type: string, ids: number[], extraData?: Record<number, { skipSelect?: boolean }>, ...rest: unknown[]) {
            const letter = type === "collection" ? "C" : type === "search" ? "S" : "", id = Array.isArray(ids) && ids.length ? ids[0] : null;
            if (held !== this || !letter || id === null) return orig.call(this, action, type, ids, extraData, ...rest);
            const given = extraData && extraData[id];
            if (action === "add" && !(given && given.skipSelect)) {
                // Zotero's own way not to select it. A copy: every window's tree reads the same object.
                const r = await orig.call(this, action, type, ids, { ...extraData, [id]: { ...given, skipSelect: true } }, ...rest);
                // Zotero opens the parent while it selects the new row: without it, there was no row to outline.
                if (type === "collection" && h.idxOf(letter + id) < 0) await this.expandToCollection(id);
                h.outline(letter + id);
                return r;
            }
            if (action !== "modify" || ids.length !== 1 || letter + id !== ctxId) return orig.call(this, action, type, ids, extraData, ...rest);
            const r = await orig.call(this, action, type, ids, extraData, ...rest);
            if (h.idxOf(ctxId) >= 0) h.outline(ctxId);   // renamed: it may have moved in the order
            return r;
        });
    };
    return { begin, end, on: () => !!held };
}
