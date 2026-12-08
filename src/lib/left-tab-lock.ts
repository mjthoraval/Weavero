// The left-pane tabs' locks, pure (no DOM, no prefs): which view is locked where, their heights,
// and the active view a lock leaves (plan work/left-tabs-lock-plan-2026-12-06.md, step 3; MJT
// approved 2026-12-06). The stored form is pane-lock.ts's: a JSON list, "top:<view>" for a view
// locked at the top, a bare view for one locked at the bottom. Guard: test/unit/left-tab-lock.unit.ts.

export type WvLtLockPos = "top" | "bottom";
export type WvLtLocks = Record<string, WvLtLockPos>;

/** The column's views (bookmarks-pane.ts WvLtTab). */
const VIEWS = ["collections", "bookmarks", "feeds"];
const TOP = "top:";

/** The locks as stored; anything unreadable, no lock. The first entry of a view wins. */
export function wvLtLockParse(raw: unknown): WvLtLocks {
    const out: WvLtLocks = {};
    if (typeof raw !== "string" || !raw.trim()) return out;
    let list: unknown;
    try { list = JSON.parse(raw); }
    catch (e) { return out; }
    if (!Array.isArray(list)) return out;
    for (const s of list) {
        if (typeof s !== "string") continue;
        const top = s.startsWith(TOP);
        const v = top ? s.slice(TOP.length) : s;
        if (!VIEWS.includes(v) || out[v]) continue;
        out[v] = top ? "top" : "bottom";
    }
    return out;
}

/** The locks to store, in `order` (the strip's), then any view it misses; "" for none. */
export function wvLtLockString(locks: WvLtLocks, order: readonly string[]): string {
    const seen = order.filter((v) => VIEWS.includes(v)).concat(VIEWS.filter((v) => !order.includes(v)));
    const list = seen.filter((v) => locks[v]).map((v) => (locks[v] === "top" ? TOP + v : v));
    return list.length ? JSON.stringify(list) : "";
}

/** `view` locked at `pos` ("" unlocks); an unknown view changes nothing. A copy. */
export function wvLtLockSet(locks: WvLtLocks, view: string, pos: WvLtLockPos | ""): WvLtLocks {
    const out: WvLtLocks = Object.assign({}, locks);
    if (!VIEWS.includes(view)) return out;
    if (pos) out[view] = pos;
    else delete out[view];
    return out;
}

/** The view the column shows when `chosen` is the one asked for: never a locked one -- the first
 *  unlocked view in the strip's order -- unless every view is locked (then `chosen`). */
export function wvLtLockActive(views: readonly string[], locks: WvLtLocks, chosen: string): string {
    if (!locks[chosen]) return chosen;
    const free = views.find((v) => !locks[v]);
    return free || chosen;
}

/** The parts' heights as stored ({ view: px }): positive, whole, known views only. */
export function wvLtLockHeights(raw: unknown): Record<string, number> {
    const out: Record<string, number> = {};
    if (typeof raw !== "string" || !raw.trim()) return out;
    let d: unknown;
    try { d = JSON.parse(raw); }
    catch (e) { return out; }
    if (!d || typeof d !== "object" || Array.isArray(d)) return out;
    for (const [k, v] of Object.entries(d as Record<string, unknown>)) {
        if (VIEWS.includes(k) && typeof v === "number" && Number.isFinite(v) && v > 0) out[k] = Math.round(v);
    }
    return out;
}

export function wvLtLockHeightsString(h: Record<string, number>): string {
    return Object.keys(h).length ? JSON.stringify(h) : "";
}
