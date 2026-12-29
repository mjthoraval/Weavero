// No other paper's item pane beside a document left in a split view, while it loads.
//
// Zotero's item pane answers a tab of type `reader` or `note` only (elements/contextPane.js _handleTabSelect). One still loading is
// `reader-loading`: selecting it leaves the pane as it was, the paper of the tab shown before, whose fields can be edited. A web page
// left in a split stays so for good after a restart: Zotero's reader fails while it makes both halves at once (G-20261228-44).
// So the pane is hidden for a tab still loading that was left in a split, and only while it is another paper's. A note of its own in
// the notes pane stays, as Zotero keeps it from tab to tab: it may be the one being written.
// Guard: test/split-restore-pane.spec.js.

import { wvUnwrap, wvWrap } from "./wrap";

interface Panel extends HTMLElement { item?: { id: number } | null; mode?: string; libraryID?: number }
interface PanesDeck extends HTMLElement { selectedPanel?: Panel | null }
interface ContextPane { _itemPaneDeck?: PanesDeck | null; _notesPaneDeck?: PanesDeck | null }
interface SplitTab { id: string; type: string; data?: { itemID?: number; secondViewState?: { splitType?: string | null } | null } | null }
interface PaneWin { document: Document; Zotero_Tabs?: { selectedID: string; _tabs: SplitTab[] } }
type Method = (...args: unknown[]) => unknown;

const LAYER = "paneOwn";
const paneOf = (win: unknown): ContextPane | null => (win as PaneWin).document.getElementById("zotero-context-pane-inner") as ContextPane | null;

/** The document of a tab, null while Zotero has not loaded its library's items: Zotero.Items.get throws then. */
function fileOf(id: number | undefined): Zotero.Item | null {
    try { return Zotero.Items.get(id || 0) || null; } catch (e) { return null; }
}

/** Hides the item pane and the notes, or gives them back. `hideOnly`: before Zotero's own answer, which may still change the pane. */
function show(win: unknown, hideOnly = false): void {
    try {
        const Z = (win as PaneWin).Zotero_Tabs, cp = paneOf(win), deck = cp?._itemPaneDeck;
        if (!Z || !deck) return;
        const tab = Z._tabs.find((t) => t.id === Z.selectedID), panel = deck.selectedPanel;
        let others = tab?.type === "reader-loading" && !!tab.data?.secondViewState?.splitType && !!panel && panel.dataset.tabId !== tab.id;
        const file = others ? fileOf(tab?.data?.itemID) : null;
        if (file && panel?.item?.id === (file.parentItemID || file.id)) others = false;   // another file of the same paper
        if (hideOnly && !others) return;
        deck.style.visibility = others ? "hidden" : "";
        const notes = cp?._notesPaneDeck, ctx = notes?.selectedPanel;
        const ownNote = !!file && ctx?.mode === "standaloneNote" && ctx.libraryID === file.libraryID;
        if (notes) notes.style.visibility = others && !ownNote ? "hidden" : "";
    }
    catch (e) { Zotero.logError(e as Error); }   // never in the way of Zotero's own answer
}

/** `_handleTabSelect`: a tab selected or loaded; `_selectItemContext`: the pane chosen, also after a tab closed or an item moved. */
export function wvPaneOwnWire(win: unknown, tag: string): void {
    const cp = paneOf(win);
    if (!cp) return;
    wvWrap(cp, "_handleTabSelect", LAYER, tag, (orig: Method) => async function (this: unknown, ...args: unknown[]) {
        show(win, true);
        try { return await orig.call(this, ...args); }
        finally { show(win); }
    });
    wvWrap(cp, "_selectItemContext", LAYER, tag, (orig: Method) => function (this: unknown, ...args: unknown[]) {
        const r = orig.call(this, ...args);
        show(win);
        return r;
    });
}

export function wvPaneOwnUnwire(win: unknown): void {
    const cp = paneOf(win);
    if (!cp) return;
    for (const m of ["_handleTabSelect", "_selectItemContext"]) wvUnwrap(cp, m, LAYER);
    for (const d of [cp._itemPaneDeck, cp._notesPaneDeck]) if (d) d.style.visibility = "";
}
