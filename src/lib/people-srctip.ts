// The tooltips that say where a value of the Researchers tab comes from (srctip140, MJT 2026-12-22 12:30: "Wherever
// possible and suitable, I should be able to see by hovering where the data is from"). One rule, one wording for every
// surface: every source that gives THIS value, in the house order, with the day Weavero read it -- "From: OpenAlex and
// ORCID, read on 2026-12-10"; each its own day when they differ; "you" for what the user typed or kept as theirs, which
// has no day. A source that gives another value of the same fact, or whose value the user rejected, is not named.
// Pure: no Zotero, no DOM; the words are the caller's (modules/people-srctip.ts). Unit: test/unit/people-srctip.unit.ts.

import { WvPpLine, WvPpRecord, WvPpRef, wvPpGroups, wvPpSame } from "./people-record";

/** A source of a value and the day it was read (YYYY-MM-DD, "" when there is none to say). */
export interface WvPpFrom { source: string; date: string }
/** What the rule reads of a value's line. */
type FromLine = { source: string; date?: string; status: string; years?: string };

export interface WvPpFromWords {
    name(source: string): string;
    list(names: string[]): string;
    from(sources: string): string;
    read(sources: string, date: string): string;
    dated(name: string, date: string): string;
}

/** The lines that give `value` of `fact` (a link's: this person, `ref`). */
export function wvPpLinesOf(rec: WvPpRecord, fact: string, value: string, ref?: WvPpRef): WvPpLine[] {
    return wvPpGroups(rec, fact).find((g) => g.some((l) => wvPpSame(fact, l.value, value, l.ref, ref))) || [];
}

/** The sources of a value's lines: each once, its last day, `order`'s first, the others after. */
export function wvPpFromLines(lines: readonly FromLine[], order: readonly string[]): WvPpFrom[] {
    const days = new Map<string, string>();
    for (const l of lines) {
        if (l.status === "rejected") continue;
        const day = l.source === "me" ? "" : String(l.date || "").slice(0, 10);
        const had = days.get(l.source);
        if (had === undefined || day > had) days.set(l.source, day);
    }
    const at = (s: string): number => { const i = order.indexOf(s); return i < 0 ? order.length : i; };
    return Array.from(days, ([source, date]) => ({ source, date })).sort((a, b) => at(a.source) - at(b.source));
}

/** The line itself; "" without a source. */
export function wvPpFromText(from: readonly WvPpFrom[], words: WvPpFromWords): string {
    if (!from.length) return "";
    const day = from[0].date;
    const names = (dated: boolean): string => words.list(from.map((f) => (dated && f.date ? words.dated(words.name(f.source), f.date) : words.name(f.source))));
    if (day && from.every((f) => f.date === day)) return words.read(names(false), day);
    return words.from(names(true));
}

/** The sources of the years shown beside a value (a link's "1998–2002"), when some of the value's sources do not give
 *  them; [] when they all do: the value's own line says it. */
export function wvPpYearsFrom(lines: readonly FromLine[], years: string | null | undefined, order: readonly string[]): WvPpFrom[] {
    if (!years) return [];
    const all = wvPpFromLines(lines, order);
    const those = wvPpFromLines(lines.filter((l) => l.years === years), order);
    return those.length < all.length ? those : [];
}

/** Several values under one tooltip (a form of the name and those folded into it; a row's advisors): the values
 *  (`list`), then one line when they come from the same sources; else each value with its own. */
export function wvPpFromEach(values: ReadonlyArray<{ text: string; from: string }>, list: boolean): string[] {
    const same = values.every((v) => v.from === values[0].from);
    if (!same) return values.map((v) => (v.from ? v.text + " — " + v.from : v.text));
    const from = values.length ? values[0].from : "";
    return [...(list ? values.map((v) => v.text) : []), ...(from ? [from] : [])];
}

/** A publication's cell: whose value it shows -- OpenAlex's (read on `day`), your item's, or both when they say the
 *  same, case and spaces aside. null: that one has no such publication. */
export function wvPpFromSame(shown: string, oa: string | null, item: string | null, day: string, web = "openalex"): WvPpFrom[] {
    const plain = (s: string | null): string => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
    const s = plain(shown);
    if (!s) return [];
    const out: WvPpFrom[] = [];
    if (oa !== null && plain(oa) === s) out.push({ source: web, date: day });
    if (item !== null && plain(item) === s) out.push({ source: "items", date: "" });
    return out;
}
