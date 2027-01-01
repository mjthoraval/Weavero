// What an undo or a redo did, said at the foot of the page while the reader's sidebar is closed: it has no pane then to say it in
// (MJT 2026-12-31: "Message on the page"; until 1.4.0 the sidebar opened). The box is the pane's own (reader-panels.ts
// `.wv-readingmode-note`), in the layer of the reader's popups and under them; clicks go through it to the page.
//
// Guard: test/undo-page-note.spec.js.

import { wvHtmlEl } from "./dom";
import { wvSleep } from "./timers";

/** Beside the pane's own rule in the reader's sheet: the pane's tint on the pane's ground, the shadow of the reader's popups
 *  (_mixins.scss popup), and their z-index: with less, the page's frame, later in the reader's document, is painted over it. */
export const WV_PAGE_NOTE_CSS = ".wv-readingmode-note.wv-note-page{position:absolute;z-index:1;inset-inline:16px;bottom:20px;margin:0 auto;"
    + "width:fit-content;max-width:min(420px,calc(100% - 32px));box-sizing:border-box;overflow-wrap:anywhere;pointer-events:none;"
    + "background:linear-gradient(rgba(127,127,127,.16),rgba(127,127,127,.16)),var(--material-sidepane,Canvas);"
    + "box-shadow:0 0 3px 0 rgba(0,0,0,.55),0 8px 40px 0 rgba(0,0,0,.25),0 0 3px 0 rgba(255,255,255,.1) inset;}";

type Reader = { tabID?: string | null; _iframeWindow?: Window | null; _internalReader?: { _lastViewPrimary?: boolean } | null;
    _window?: (Window & { Zotero_Tabs?: { selectedID: string } }) | null };

/** Say `text` for `ms` on the page of the reader whose document is `idoc`, in the half of a split page used last. It goes
 *  before that with the next message, or when another tab is selected in its window. */
export function wvPageNote(idoc: Document, text: string, ms: number): void {
    const win = idoc.defaultView;
    const reader = ((Zotero.Reader as unknown as { _readers: Reader[] })._readers || []).find((r) => r._iframeWindow === win);
    // Zotero's own word for it (reader.js): the focus is on the arrow after a click there.
    const half = reader?._internalReader?._lastViewPrimary === false ? "secondary" : "primary";
    // React's halves, where the popups are; the pages' frames are in elements beside them (reader-ui.js, index.reader.html).
    const host = idoc.querySelector(".split-view > ." + half + "-view");
    if (!host || !win) return;
    const note = wvHtmlEl(idoc, "div", "wv-readingmode-note wv-note-page", text) as HTMLElement;
    host.prepend(note);   // first: the popups, of the same z-index, are painted over it
    const observer = Zotero.Notifier.registerObserver({
        notify(action: string) {
            if (action !== "select") return;
            if (Components.utils.isDeadWrapper(note)) { gone(); return; }   // its window is closed
            const tabs = reader?._window?.Zotero_Tabs;
            if (tabs && tabs.selectedID !== reader?.tabID) gone();
        },
    }, ["tab"], "wv-page-note");
    let over = false;
    function gone() {
        if (over) return;
        over = true;
        Zotero.Notifier.unregisterObserver(observer);
        if (!Components.utils.isDeadWrapper(note)) note.remove();
    }
    win.setTimeout(gone, ms);
}

/** The sidebar of the reader's page `idoc`, just asked to open: Zotero draws it a moment later, and Weavero its tabs after that.
 *  Null when it is not there within a second, or is closed. Weavero's tabs are waited for a third of a second at most: they may
 *  never come. */
export async function wvSidebarDrawn(idoc: Document): Promise<Element | null> {
    const box = () => idoc.getElementById("sidebarContainer");
    for (let i = 0, drawn = 0; i < 20 && idoc.body?.classList.contains("sidebar-open"); i++) {
        if (box() && (idoc.querySelector(".wv-bm-reader-tab") || ++drawn > 6)) break;
        await wvSleep(50);
    }
    return box();
}
