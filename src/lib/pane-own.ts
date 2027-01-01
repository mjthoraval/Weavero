// The item pane beside a reader or note tab is that tab's own, or none is seen.
//
// Zotero's item pane answers a tab of type `reader` or `note` only (contextPane.js _handleTabSelect, Zotero_Tabs.hasContextPane).
// A tab still loading is `reader-loading`: selecting it left the pane as it was, the paper of the tab shown before, whose fields
// can be edited. The "Loading..." cover hides that until another tab, or the library, takes the cover away; a load that failed
// left it so for good (G-20261228-44). A note open in the notes pane is never hidden: it may be the one being written, a note not seen
// loses the keys and the letters with them, and what is typed there goes into the right note, its paper named above it.
// Guards: test/split-restore-pane.spec.js, test/note-typing-while-loading.spec.js.

import { wvUnwrap, wvWrap } from "./wrap";

interface PanesDeck extends HTMLElement { selectedPanel?: (HTMLElement & { mode?: string }) | null }
interface ContextPane { _itemPaneDeck?: PanesDeck | null; _notesPaneDeck?: PanesDeck | null }
interface PaneWin { document: Document; Zotero_Tabs?: { selectedID: string; _tabs: { id: string; type: string }[] } }
type Method = (...args: unknown[]) => unknown;

const LAYER = "paneOwn";
const paneOf = (win: unknown): ContextPane | null => (win as PaneWin).document.getElementById("zotero-context-pane-inner") as ContextPane | null;

/** Hides the item pane while it is another tab's, and the list of notes while the tab is still loading: Zotero turns them to a tab that
 *  is there only. `loading`: judge a tab still loading only, whose pane Zotero will not change now. */
function show(win: unknown, loading = false): void {
    try {
        const Z = (win as PaneWin).Zotero_Tabs, cp = paneOf(win), deck = cp?._itemPaneDeck;
        if (!Z || !deck) return;
        const type = Z._tabs.find((t) => t.id === Z.selectedID)?.type || "";
        const waits = /^(reader|note)-loading$/.test(type);
        if (loading && !waits) return;
        const panel = deck.selectedPanel, notes = cp?._notesPaneDeck;
        const others = /^(reader|note)(-|$)/.test(type) && !!panel && panel.dataset.tabId !== Z.selectedID;
        deck.style.visibility = others ? "hidden" : "";
        if (notes) notes.style.visibility = waits && notes.selectedPanel?.mode === "notesList" ? "hidden" : "";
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
    for (const deck of [cp._itemPaneDeck, cp._notesPaneDeck]) if (deck) deck.style.visibility = "";
}
