// "Open N in Browser" of several selected rows of papers (modules/refs-multi.ts, modules/refs-multi-web.ts): what the entry
// counts, and the pages opened one after the other in the order of the list. No DOM, no network: the callers' functions do
// both. Guard: test/unit/open-many.unit.ts.
//
// MJT 2026-12-26, four Citing Papers selected that are not in the library: "I should also be able to open all 4 at once from
// the right-click menu".

/** Past this many pages the user is asked first. Zotero has no such question of its own. */
export const WV_OPEN_MANY_ASK = 15;

/** A row's page: its address, or the words to look it up by (one of the two). `row`: the row's place among the rows. */
export interface WvOmPage { row: number; url?: string; lookup?: string }
/** `sure`: the pages whose address is known, once each: the entry's number. `lookups`: the references to look up, once each. */
export interface WvOmPlan { pages: WvOmPage[]; sure: number; lookups: number }

/** The pages of the rows, in their order, the same address or reference once. A row with neither has no part in it. */
export function wvOmPlan(rows: Array<{ url?: string | null; lookup?: string | null } | null | undefined>): WvOmPlan {
    const seen = new Set<string>(), pages: WvOmPage[] = [];
    let sure = 0, lookups = 0;
    rows.forEach((r, row) => {
        const url = (r && r.url) || "", lookup = url ? "" : (r && r.lookup) || "", key = url ? "u:" + url : "l:" + lookup;
        if ((!url && !lookup) || seen.has(key)) return;
        seen.add(key);
        if (url) { sure++; pages.push({ row, url }); }
        else { lookups++; pages.push({ row, lookup }); }
    });
    return { pages, sure, lookups };
}

/** What came of it: opened; no page found; the lookup service did not answer. */
export interface WvOmDone { opened: number; none: number; down: number }
export interface WvOmHow {
    /** The page of a reference: its address, "" when no answer is sure, null when the service did not answer. */
    find: (page: WvOmPage) => Promise<string | null>;
    open: (url: string) => void;
    /** Between two pages: each is handed to the browser before the next, so the tabs come in the list's order. */
    pause: () => Promise<unknown>;
    /** Nobody wants the rest any more (Weavero turned off). */
    off: () => boolean;
}

/** The pages of `plan` opened one after the other; a reference's lookup is waited for in its turn. */
export async function wvOmRun(plan: WvOmPlan, how: WvOmHow): Promise<WvOmDone> {
    const done: WvOmDone = { opened: 0, none: 0, down: 0 }, shown = new Set<string>();
    for (const p of plan.pages) {
        if (how.off()) break;
        const url = p.url || await how.find(p);
        if (how.off()) break;
        if (url === null) done.down++;
        else if (!url) done.none++;
        // A reference found to be a page already open: not opened twice.
        else if (!shown.has(url)) {
            if (shown.size) await how.pause();
            if (how.off()) break;
            shown.add(url);
            how.open(url);
            done.opened++;
        }
    }
    return done;
}
