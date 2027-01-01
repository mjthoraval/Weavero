// Module: the entries of a References list as OpenAlex's count is asked for (list-totals.ts), for the order "Cited in all (OpenAlex)".

import { wvCoDoi } from "../lib/cited-online";
import { wvRefIndexGet } from "../lib/ref-match";
import type { WvRefIndex } from "../lib/ref-match";
import type { WvRoRef } from "../lib/ref-online";
import type { WvLfTot } from "./list-totals";
import { WV_WT_WAYS, wvWtEntryDoi } from "./totals-store";

/** A row of the list (refs.ts RefsSecRow), what is read of it here. */
interface Row { shown: boolean; entry: { text: string; url?: string }; hit: { ids: number[]; amb?: unknown; book?: unknown } | null }
interface Host {
    _wvRefsOnlineRef(e: unknown): WvRoRef | null; _wvCbOnlineDoi(item: Zotero.Item): string; _wvRefsIx?: WvRefIndex | null;
    _wvRefsSelfDOIs(reader: unknown): string[]; _wvRefsItemNow(id: number): Zotero.Item | null;
}
/** The DOI of each entry, "" for none. */
const entryDois: WeakMap<object, string> = new WeakMap();

/** One of yours, surely, is asked for by its item's DOI; then by the one the entry has, Crossref's or printed. A guess of yours is not
 *  asked for as if it were sure. */
export function wvRefsTot(P: Host, reader: unknown, rows: Row[]): WvLfTot {
    let self: string[] | null = null;
    const entryDoi = (e: Row["entry"]): string => {
        let d = entryDois.get(e);
        if (d === undefined) {
            const ref = P._wvRefsOnlineRef(e);
            entryDois.set(e, d = wvCoDoi(ref && ref.doi) || wvWtEntryDoi(e, self || (self = P._wvRefsSelfDOIs(reader))));
        }
        return d;
    };
    const keys = (r: Row): string[] => {
        const hit = r.hit && !r.hit.amb && !r.hit.book ? r.hit.ids[0] : 0, it = hit ? P._wvRefsItemNow(hit) : null, ix = hit && !it && P._wvRefsIx ? wvRefIndexGet(P._wvRefsIx, hit) : null;
        return Array.from(new Set([it ? P._wvCbOnlineDoi(it) : ix ? wvCoDoi(ix.dois[0]) : "", entryDoi(r.entry)])).filter((d) => !!d).slice(0, WV_WT_WAYS);
    };
    return { list: "references", rows: rows.filter((r) => r.shown), keys: keys as (row: unknown) => string[], ask: true };
}
