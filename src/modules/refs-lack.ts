// The two buttons of a citation popup's row whose reference none of your libraries has: Add to “<target>” and the globe, Open in Browser,
// as the References rows' (MJT 2026-12-31 06:36, "Build A & B"; guard test/refs-popup-add.spec.js). Drawn and pressed from refs.ts
// _wvRefsRowSet.

import { wvLivePlugin } from "../lib/live";
import { wvRefWebCardText } from "../lib/ref-web";
import type { WvAtIds } from "../lib/add-target";
import type { WvRefEntry } from "../lib/ref-list";

interface WvRlReader { _window?: unknown }
interface WvRlHost {
    _wvRefsAddIds(reader: unknown, entry: WvRefEntry): WvAtIds | null;
    _wvAmRowButton?(doc: Document, btn: Element, win: unknown, ids: WvAtIds | null): boolean;
    _wvAmAdd?(win: unknown, ids: WvAtIds | null, hint: string): unknown;
    _wvRefsWebOpen(reader: unknown, entry: { text: string; rects: unknown[]; url?: string }, btn: Element): unknown;
    _wvRefsClosePopup(reader: unknown, view: string): void;
}

/** Add, `b`, put into the row's controls `ctl`; what it adds. Read when the row is drawn, not at each look at an open popup. Nothing to
 *  add by: no button. */
export function wvRefsLackAdd(P: WvRlHost, doc: Document, ctl: Element, b: Element, reader: WvRlReader, web: WvRefEntry): WvAtIds | null {
    b.setAttribute("tabindex", "-1");
    const ids = P._wvRefsAddIds(reader, web);
    if (P._wvAmRowButton && P._wvAmRowButton(doc, b, reader._window, ids)) ctl.appendChild(b);
    return ids;
}

/** A press of Add or of the globe; false for another button. `busy`: refs.ts wvRefsBtnBusy. */
export function wvRefsLackPress(lp: WvRlHost, reader: WvRlReader, ctl: Element, btn: Element, web: WvRefEntry | null | undefined, ids: WvAtIds | null, busy: (btn: Element, run: () => unknown) => void): boolean {
    const act = btn.getAttribute("data-wv-refs-act");
    // The popup stays: the Add popup is at the top right of the window.
    if (act === "add") {
        if (web && typeof lp._wvAmAdd === "function") busy(btn, () => lp._wvAmAdd!(reader._window, ids, wvRefWebCardText(web.text, web.label).body));
        return true;
    }
    if (act !== "web") return false;
    const entry = { text: String(ctl.getAttribute("data-wv-refs-web-text") || ""), rects: [], url: ctl.getAttribute("data-wv-refs-web-url") || undefined };
    const view = String(ctl.getAttribute("data-wv-refs-view"));
    Promise.resolve(lp._wvRefsWebOpen(reader, entry, btn))
        .then((t) => { if (t) { const l2 = wvLivePlugin() as WvRlHost | null; if (l2) l2._wvRefsClosePopup(reader, view); } })
        .catch((e: unknown) => Zotero.logError(e as Error));
    return true;
}
