// Background work stands aside while a paper's tab opens: its page and its item pane come first (tabspeed369c, 2026-12-30;
// cited-by.ts _wvCbPace and _wvCbPass). Guard: test/cited-by-pace.spec.js.
import { wvClearTimeout, wvTimeout } from "./timers";

/** Who waits: the handles of its waits, each ended by its `res` (cited-by.ts _wvCbWakeAll). `_wvCbTabs`: the suite's own tabs. */
interface Holder { _wvCbIdles?: Set<{ res: () => void }> | null; _wvDestroyed?: boolean; _wvCbTabs?: () => Tab[] }
/** One of Zotero's tabs (tabs.js `_tabs`). */
interface Tab { type?: string }

/** Between two looks at the tabs, ms. */
const LOOK_MS = 250;

/** When each tab that loads was first seen to. Some never end their load (lib/tab-load.ts): one holds for its time once, not at every wait. */
const since = new WeakMap<Tab, number>();

/** The tabs of every main window. */
function allTabs(): Tab[] {
    return Zotero.getMainWindows().flatMap((w) => {
        try { return Array.from((w as unknown as { Zotero_Tabs?: { _tabs?: Tab[] } }).Zotero_Tabs?._tabs || []); }
        catch (e) { Zotero.logError(e as Error); return []; }
    });
}

/** Does a paper's tab load, for less than `most` ms so far? */
function loads(tabs: Tab[], now: number, most: number): boolean {
    let any = false;
    for (const t of tabs) {
        // Loaded: its next load, after an unload, counts anew.
        if (t.type !== "reader-loading") { since.delete(t); continue; }
        const at = since.get(t);
        if (at === undefined || now < at) since.set(t, now);   // `now < at`: a clock set back
        if (at === undefined || now - at < most) any = true;
    }
    return any;
}

/** Waits while a paper's tab opens: until `tabAfterMs` after Zotero called it loaded, `tabMs` in all for one loading. A wake of `P`'s waits ends it. */
export async function wvTabHold(P: Holder, tune: { tabMs: number; tabAfterMs: number }): Promise<void> {
    const t0 = Date.now();
    let woken = false;
    for (let seen = -Infinity; !woken && !P._wvDestroyed;) {
        const now = Date.now();
        if (loads(P._wvCbTabs ? P._wvCbTabs() : allTabs(), now, tune.tabMs)) seen = now;
        // `now < t0`: a clock set back.
        if (now - seen >= tune.tabAfterMs || now - t0 >= tune.tabMs || now < t0) return;
        await new Promise<void>((res) => {
            const idles = P._wvCbIdles || (P._wvCbIdles = new Set());
            const end = (byWake: boolean) => { idles.delete(h); wvClearTimeout(t); woken = byWake; res(); };
            const h = { res: () => end(true) }, t = wvTimeout(() => end(false), LOOK_MS);
            idles.add(h);
        });
    }
}
