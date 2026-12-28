// The tabs the last repair of Zotero 10's start still has to put back.
//
// That repair (tabs.ts _wvReconcileManagedWindows) comes 3 to 35 s after the windows and loads each missing document
// before it opens its tab. A change of session asked meanwhile recorded the session it left without them, and they were
// then put back in the window of the next one (2026-12-27). So a change waits until the repair has ended
// (sessions.ts _wvTabSessionSettled), WV_START_REPAIR_MS at most, and whatever became of the repair, a record of a
// window holds the tabs it is still owed. One whose document cannot be loaded stays owed after the repair.
// Guard: test/unit/start-repair.unit.ts, test/session-switch-overlap.spec.js.

import type { WvActed } from "./user-acted";

type Saved = { type?: string; title?: string; data?: { itemID?: number } | null };
type Tab = { type?: string; data?: { itemID?: number } | null } | null;
export interface WvOwedTabs { win: unknown; saved: Saved[]; owed: Set<object> }
export interface WvStartRepair { until: number; running: boolean; over: boolean; wins: WvOwedTabs[] }

/** The longest a change of session waits for the repair. */
export const WV_START_REPAIR_MS = 10000;

const idOf = (t: Tab): number | null => { const id = t && t.data && t.data.itemID; return id == null ? null : id; };
const copies = (tabs: Tab[], id: number) => tabs.filter((t) => idOf(t) === id).length;

/** The repair begins on these windows. Owed: each saved reader or note tab, copy by copy, that is not there and that
 *  the person has not closed (`acted`: what was open when they last acted in the window). */
export function wvStartRepairBegin(wins: Array<{ win: unknown; saved: Saved[]; live: Tab[]; acted: WvActed | null }>, max = WV_START_REPAIR_MS): WvStartRepair {
    return { until: Date.now() + max, running: true, over: false, wins: wins.map(({ win, saved, live, acted }) => {
        const owed = new Set<object>();
        saved.forEach((st, i) => {
            const id = idOf(st);
            if (id == null || !/^(reader|note)(-|$)/.test(String(st.type))) return;
            const n = copies(saved.slice(0, i + 1), id);
            if (copies(live, id) < n && ((acted && acted.get(id)) || 0) < n) owed.add(st);
        });
        return { win, saved, owed };
    }) };
}

/** Whether a change of session still waits for it. */
export function wvStartRepairOn(r: WvStartRepair | null | undefined): boolean {
    return !!r && r.running && !r.over && Date.now() < r.until;
}

/** The session it repaired is left, and recorded: nothing of it is put back any more. */
export function wvStartRepairOver(r: WvStartRepair | null | undefined): void {
    if (r) { r.over = true; r.wins = []; }
}

/** The tabs of `win` with those it is still owed, each at its saved place. One that is there by now, opened by the
 *  person too, is owed no more. */
export function wvWithOwedTabs<T extends Tab>(r: WvStartRepair | null | undefined, win: unknown, tabs: T[]): Array<T | Saved> {
    const e = r && r.wins.find((x) => x.win === win);
    if (!e || !e.owed.size) return tabs;
    const out: Array<T | Saved> = tabs.slice();
    e.saved.forEach((st, i) => {
        if (!e.owed.has(st)) return;
        const id = idOf(st) as number;
        if (copies(out, id) >= copies(e.saved, id)) e.owed.delete(st);
        else out.splice(Math.min(i, out.length), 0, { ...st, id: "owed" } as Saved);
    });
    return out;
}
