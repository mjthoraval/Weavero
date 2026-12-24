// Where the family tree's people and links come from (ltsrc140; the Weavero master 2026-12-22 16:21, on MJT 16:20: "It
// is probably good to show credits in the academic family tree in a fair way, same format everywhere"): each card's
// sources, for its tooltip, and every source of what is drawn, for the one line under the tree. Pure.
// Unit: test/unit/people-tree-src.unit.ts.

import type { WvPpFrom } from "./people-srctip";

/** The Academic Family Tree's key in the record's sources (lib/people-record.ts WV_PP_SOURCES). */
export const WV_LT_AFT = "academictree";

/** The licences, each read at its own page on 2026-12-22: Wikidata's structured data (wikidata.org/wiki/
 *  Wikidata:Licensing, "released into the public domain under Creative Commons Zero"), OpenAlex's ("OpenAlex data is
 *  licensed as CC0", its documentation's FAQ, github.com/ourresearch/openalex-docs), theses.fr's and IdRef's (the Abes's
 *  legal notice of theses.fr, "licence ouverte Etalab": it asks for the Abes to be named, WV_PP_SRC_LINE's `credit`, in
 *  the tooltip; its page is not linked, a host the Zotero Plugins Atlas does not know). The Academic Family Tree's is
 *  its export's own (lib/people-aft.ts `info`): the export says CC BY 4.0 (doi 10.5281/zenodo.19739198), its web site
 *  3.0. A source not here is named without a licence. */
export const WV_LT_LICENCE: Record<string, { name: string; url: string }> = {
    openalex: { name: "CC0", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
    wikidata: { name: "CC0", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
    thesesfr: { name: "Licence Ouverte", url: "" },
    idref: { name: "Licence Ouverte", url: "" },
};

/** The page of a licence written as "CC BY 4.0" or "CC0"; "" for any other text. */
export function wvLtLicenceUrl(licence: string): string {
    const s = String(licence || "").trim();
    if (/^CC0\b/i.test(s)) return WV_LT_LICENCE.wikidata.url;
    const m = /^CC[ -]BY[ -](\d\.\d)$/i.exec(s);
    return m ? "https://creativecommons.org/licenses/by/" + m[1] + "/" : "";
}

/** Two lists of sources as one: each source once, its last day. */
export function wvLtFromsMerge(a: readonly WvPpFrom[] | undefined, b: readonly WvPpFrom[] | undefined): WvPpFrom[] {
    const out: WvPpFrom[] = [];
    for (const f of [...(a || []), ...(b || [])]) {
        const had = out.find((o) => o.source === f.source);
        if (!had) out.push({ source: f.source, date: f.date });
        else if (f.date > had.date) had.date = f.date;
    }
    return out;
}

/** The sources in `order`, those not in it after. */
export function wvLtFromsSort(froms: readonly WvPpFrom[], order: readonly string[]): WvPpFrom[] {
    const at = (s: string) => { const i = order.indexOf(s); return i < 0 ? order.length : i; };
    return froms.slice().sort((x, y) => at(x.source) - at(y.source));
}

/** The sources of the card `key`: of the link that brings it into the tree (to the card nearer the person in the
 *  middle), of every link drawn for that person themself; the Academic Family Tree too when it knows the person. */
export function wvLtCardFroms(edges: ReadonlyArray<{ mentor: string; trainee: string; froms?: WvPpFrom[] }>, key: string, gen: number, inAft: boolean): WvPpFrom[] {
    let out: WvPpFrom[] = [];
    for (const e of edges) {
        const mine = gen < 0 ? e.mentor === key : gen > 0 ? e.trainee === key : e.mentor === key || e.trainee === key;
        if (mine) out = wvLtFromsMerge(out, e.froms);
    }
    return inAft ? wvLtFromsMerge(out, [{ source: WV_LT_AFT, date: "" }]) : out;
}

/** The sources to credit among `keys`, in `order`: each once, the user's own left out. */
export function wvLtCredited(keys: Iterable<string>, order: readonly string[], own: readonly string[]): string[] {
    const set = new Set(keys);
    return order.filter((k) => set.has(k) && !own.includes(k));
}

/** `text` in lines of at most `max` characters, cut at " · " (the picture's credit); a longer piece keeps its own line. */
export function wvLtCreditLines(text: string, max: number): string[] {
    const out: string[] = [];
    for (const p of text.split(" · ")) {
        const last = out.length - 1;
        if (last >= 0 && (out[last] + " · " + p).length <= max) out[last] += " · " + p;
        else out.push(p);
    }
    return out;
}
