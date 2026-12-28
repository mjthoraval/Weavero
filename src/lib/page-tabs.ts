// A page tab of Weavero's (Researchers, Suggested) on its way to another window (MJT 2026-12-26: "I am not able to drag a
// Researcher or Suggested tab to a new window"): what is held between the window it leaves and the one it reaches, and where
// its page was scrolled.
//
// Zotero 11 hands a tab over as plain data ({ type, title, data }, copied through JSON: tabs.js addTransferredTab) and has the
// restoreState hook of its type make it there -- the hook that also reads the session file. A page's state is more than that
// file keeps, so the data carries a token and the state waits here under it, for this one move.

import { winOf } from "./dom";

/** Where the token goes in a tab's data. */
const KEY = "wvPage";
/** A move takes a moment; one that never arrived is let go. */
const HELD_MS = 60000;

const held: Map<string, { what: unknown; until: number }> = new Map();
let made = 0;

/** Keep `what` for one move: the data the tab goes with. */
export function wvPageHold(what: unknown, now = Date.now()): Record<string, string> {
    for (const [k, h] of held) if (h.until < now) held.delete(k);
    const token = String(++made);
    held.set(token, { what, until: now + HELD_MS });
    return { [KEY]: token };
}
const tokenOf = (tab: unknown): string => {
    const d = tab && typeof tab === "object" ? (tab as { data?: Record<string, unknown> | null }).data : null, t = d ? d[KEY] : null;
    return typeof t === "string" ? t : "";
};
/** Whether `tab` comes from another window, and not from the session file. */
export const wvPageMoving = (tab: unknown): boolean => !!tokenOf(tab);
/** What was kept for `tab`, once; null when there is nothing (any more). */
export function wvPageClaim(tab: unknown, now = Date.now()): unknown {
    const t = tokenOf(tab), h = held.get(t);
    held.delete(t);
    return h && h.until >= now ? h.what : null;
}

/** One scrolled element of a page: the `n`th one of its first class. */
export interface WvScroll { cls: string; n: number; top: number; left: number }

/** Every scrolled element in `root`. */
export function wvScrollsOf(root: Element | null): WvScroll[] {
    const out: WvScroll[] = [];
    if (!root) return out;
    for (const el of Array.from(root.querySelectorAll("*"))) {
        const top = el.scrollTop, left = el.scrollLeft, cls = top || left ? el.classList[0] : "";
        if (cls) out.push({ cls, n: Array.from(root.getElementsByClassName(cls)).indexOf(el), top, left });
    }
    return out;
}

/** Those of `list` that can be put back in `root` now, put back; the ones whose element is not there, or not long enough yet
 *  (its rows still to come), are returned. `last`: as far as they go, none left. */
export function wvScrollsPut(root: Element | null, list: readonly WvScroll[], last = false): WvScroll[] {
    return list.filter((s) => {
        const el = root && root.getElementsByClassName(s.cls)[s.n];
        if (!el) return !last;
        // A pixel: heights are rounded.
        if (!last && (el.scrollHeight - el.clientHeight < s.top - 1 || el.scrollWidth - el.clientWidth < Math.abs(s.left) - 1)) return true;
        const down = Math.abs(el.scrollTop - s.top) > 1, across = Math.abs(el.scrollLeft - s.left) > 1;
        if (down) el.scrollTop = s.top;
        if (across) el.scrollLeft = s.left;
        // Said at once: Zotero's lists keep the offset they last heard of (windowed-list.js _handleScroll) and are put back there at
        // their next drawing (people-table.ts), and Gecko's own event waits for a frame, which a covered window does not have.
        if (down || across) { const w = winOf(el); if (w) el.dispatchEvent(new w.Event("scroll")); }
        return false;
    });
}
