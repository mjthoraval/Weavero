// Tab in a dialog Weavero draws over a document (reader-panels.ts: Add Link, Edit Position). Zotero's reader takes every Tab of
// its page at the window's capture and gives the focus to its next group (reader, focus-manager.js tabToGroup): a dialog is
// none of them, so the first Tab went to the toolbar behind it. The window around the page hears the key before the page does
// (as the reader filter's popup has it, 2026-08-03). Guard: test/reader-dialog-keys.spec.js.

import { winOf } from "./dom";
import { wvListen, wvUnlisten } from "./listen";

const STOPS = "input:not([type='radio'], :disabled), input[type='radio']:checked, textarea:not(:disabled), select:not(:disabled), button:not(:disabled)";
let seq = 0;

/** The window around `box`'s page: a reader's page is a docshell of its own, whose `top` is itself. */
function around(box: Element): Window | null {
    const page = winOf(box) as Window | null;
    if (!page) return null;
    const own = Components.utils.unwaiveXrays(page) as Window & { browsingContext?: { topChromeWindow?: Window | null } };
    return own.browsingContext?.topChromeWindow || page;
}

/** Tab and Shift+Tab go round the fields and buttons of `box` while the focus is in it. For this opening only: what is given
 *  back takes it off. */
export function wvDialogTab(box: HTMLElement, tag: string): () => void {
    const win = around(box), key = "lazy:dialog-tab:" + (++seq);
    if (!win) return () => {};
    const off = (): void => { wvUnlisten(win, key); };
    wvListen(win, key, "keydown", (e: KeyboardEvent) => {
        if (e.key !== "Tab" || e.ctrlKey || e.altKey || e.metaKey) return;
        if (Components.utils.isDeadWrapper(box) || !box.isConnected) { off(); return; }
        const at = e.target as Element | null;
        if (!at || !box.contains(at)) return;
        e.preventDefault(); e.stopPropagation();
        const stops = Array.from(box.querySelectorAll<HTMLElement>(STOPS)), i = stops.indexOf(at as HTMLElement), n = stops.length;
        if (n) stops[i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + (e.shiftKey ? n - 1 : 1)) % n].focus();
    }, true, tag);
    return off;
}
