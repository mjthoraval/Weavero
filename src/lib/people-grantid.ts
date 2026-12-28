// Which grant is which (grantrev141). Two grants are the same by their numbers when both have one, by their titles only when
// one has none: "Discovery Grant" K-1 and "Discovery Grant" K-2 are two, and the user's Keep or Reject is about one of them.
// The record finds a line by its value, so two grants of one title never share it: the second is "Discovery Grant (K-2)".
// `fold` is the record's own way to compare titles (lib/people-record.ts wvPpFold). Pure.

import type { WvPpLine } from "./people-record";

type Fold = (s: string) => string;

/** The ANR's own form, "ANR-19-CE30-0001", sometimes with a partner's suffix ("-01") or without its first letters: the latter
 *  only beside the ANR's name, another funder's number can look the same. */
const GI_ANR = /^(anr)?(\d{2}(?=\d*[a-z])[a-z0-9]{4}\d{4})(?:\d{2})?$/, GI_ANR_BY = /^anr$|agence nationale de la recherche|french national research agency/i;

/** A grant's number, compared without case, spaces nor punctuation: "WRC 1" is "wrc-1". "" when it has none. `by`: its funder. */
export const wvPpGrantNo = (v: unknown, by?: string): string => {
    const no = typeof v === "string" || typeof v === "number" ? String(v).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") : "", m = GI_ANR.exec(no);
    return m && (m[1] || GI_ANR_BY.test(by || "")) ? "anr" + m[2] : no;
};

const giNoOf = (l: WvPpLine): string => wvPpGrantNo(l.grant && l.grant.no, l.grant && l.grant.by);
const giNamed = (title: string, no: string): string => title + " (" + no + ")";
/** A title without the number that tells it from another of the same title. */
const giTitle = (value: string, no: string | undefined): string => (no && value.endsWith(giNamed("", no)) ? value.slice(0, -giNamed("", no).length) : value);

/** A number written this short ("101", "2020") can be two funders' own: with two titles and two funders, two grants (review 2026-12-27).
 *  A funder's name is written in several ways and languages, so that a longer number is one grant whatever the names. */
const GI_SHORT = 5;
/** `l` is another grant than the one of this title, number (`n`, compared) and funder. */
function giOther(l: WvPpLine, n: string, value: string, no: string | undefined, fold: Fold, by?: string): boolean {
    const given = l.grant || {}, size = (v?: string) => String(v || "").trim().length;
    if (giNoOf(l) !== n) return true;
    if (Math.max(size(no), size(given.no)) >= GI_SHORT) return false;
    const differ = (a: string, b: string) => !!a && !!b && a !== b;
    // Without a title, the number stands in its place.
    const title = (v: string, k: string | undefined) => { const t = giTitle(v, k); return t === k ? "" : fold(t); };
    return differ(fold(by || ""), fold(given.by || "")) && differ(title(value, no), title(l.value, given.no));
}

/** The line of `lines` that is the grant of this title and number. The lines of one value are one grant: a line without a
 *  number has the number of the others. */
function giByTitle(lines: readonly WvPpLine[], value: string, no: string | undefined, fold: Fold, by?: string): WvPpLine | undefined {
    const title = fold(giTitle(value, no));
    return giAmong(lines.filter((l) => l.fact === "grant" && fold(giTitle(l.value, l.grant && l.grant.no)) === title), wvPpGrantNo(no, by), fold);
}
/** Of the lines of one title, the grant of number `n`. */
function giAmong(same: readonly WvPpLine[], n: string, fold: Fold): WvPpLine | undefined {
    if (!n) return same.find((l) => l.status !== "rejected") || same[0];
    return same.find((l) => giNoOf(l) === n) || same.find((l) => !giNoOf(l) && !same.some((o) => giNoOf(o) && fold(o.value) === fold(l.value)));
}

/** The same, a grant of that number under any title first. */
export function wvGiFind(lines: readonly WvPpLine[], value: string, no: string | undefined, fold: Fold, by?: string): WvPpLine | undefined {
    const n = wvPpGrantNo(no, by);
    return (n ? lines.find((l) => l.fact === "grant" && !giOther(l, n, value, no, fold, by)) : undefined) || giByTitle(lines, value, no, fold, by);
}

/** wvGiFind among the same `lines` many times: they are read once, not again for each grant looked for (a researcher can have
 *  hundreds, and their papers name hundreds). */
export function wvGiFinder(lines: readonly WvPpLine[], fold: Fold): (value: string, no?: string, by?: string) => WvPpLine | undefined {
    const numbers = new Map<string, WvPpLine[]>(), titles = new Map<string, WvPpLine[]>();
    for (const l of lines) {
        if (l.fact !== "grant") continue;
        const n = giNoOf(l), t = fold(giTitle(l.value, l.grant && l.grant.no)), had = titles.get(t);
        if (n) { const same = numbers.get(n); if (same) same.push(l); else numbers.set(n, [l]); }
        if (had) had.push(l); else titles.set(t, [l]);
    }
    return (value, no, by) => { const n = wvPpGrantNo(no, by); return (n ? (numbers.get(n) || []).find((l) => !giOther(l, n, value, no, fold, by)) : undefined) || giAmong(titles.get(fold(giTitle(value, no))) || [], n, fold); };
}

/** `held` has a grant of this number already, the same one. */
export const wvGiHeld = (held: readonly WvPpLine[], fold: Fold): (value: string, no: string, by?: string) => boolean => {
    const nos = new Map<string, WvPpLine[]>();
    for (const l of held) { const n = giNoOf(l); if (n) nos.set(n, [...(nos.get(n) || []), l]); }
    return (value, no, by) => { const n = wvPpGrantNo(no, by); return !!n && (nos.get(n) || []).some((l) => !giOther(l, n, value, no, fold, by)); };
};

/** The value a grant of one source gets among `lines`, and the line that already is it: the title, with the number when another
 *  grant has that title. */
export function wvGiValue(lines: readonly WvPpLine[], value: string, no: string | undefined, fold: Fold, by?: string): { value: string; had?: WvPpLine } {
    const had = giByTitle(lines, value, no, fold, by);
    if (had) return { value: had.value, had };
    return { value: no && lines.some((l) => l.fact === "grant" && fold(l.value) === fold(value)) ? giNamed(giTitle(value, no), no) : value };
}

/** A grant a source gives, ready for the record: under the value its lines have there. Another source's line of the same number
 *  is the same grant, whatever its title; two entries of ONE source with the same number stay two, as it lists them. `again`: a
 *  line this source gave before (wvGiAgain). Alone under a title its source has since corrected, that line takes the new title and
 *  keeps the user's word; a title another source gives too, or the user typed, stays. */
export function wvGiIncoming(lines: readonly WvPpLine[], inc: WvPpLine, fold: Fold, again?: (l: WvPpLine) => boolean): WvPpLine {
    const no = inc.grant && inc.grant.no, by = inc.grant && inc.grant.by, at = wvGiValue(lines, inc.value, no, fold, by), n = wvPpGrantNo(no, by);
    if (!n || (at.had && at.had.source === inc.source)) return { ...inc, value: at.value };
    const alike = lines.filter((l) => l.fact === "grant" && !giOther(l, n, inc.value, no, fold, by));
    const mine = alike.filter((l) => l.source === inc.source), was = again && mine.find(again);
    if (was && !lines.some((l) => l !== was && l.fact === "grant" && fold(l.value) === fold(was.value))) was.value = at.value;
    else if (!at.had && (was || (!mine.length && alike.length))) return { ...inc, value: (was || alike[0]).value };
    return { ...inc, value: at.value };
}

/** Which lines of the record are a source's grants of a look-up before that it now gives under a title no line of its has: read
 *  again, such a grant is that line and not one more (found 2026-12-27). `seen`: the line one of these grants is now. A line whose
 *  title the source still says, for that number or for none, is that grant's alone. */
export function wvGiAgain(incoming: readonly WvPpLine[], fold: Fold): { seen: (l: WvPpLine) => void; again: (l: WvPpLine) => boolean } {
    const key = (l: WvPpLine, n: string) => l.source + " " + n + " " + fold(giTitle(l.value, l.grant && l.grant.no));
    const said = new Set(incoming.filter((l) => l.fact === "grant").map((l) => key(l, giNoOf(l)))), done = new Set<WvPpLine>();
    return { seen: (l) => { done.add(l); }, again: (l) => !done.has(l) && !said.has(key(l, giNoOf(l))) && !said.has(key(l, "")) };
}

/** The user rejected this very grant, by its number, under any title. */
export const wvGiRefused = (lines: readonly WvPpLine[], inc: WvPpLine, fold: Fold): boolean => {
    const n = inc.fact === "grant" ? giNoOf(inc) : "";
    return !!n && lines.some((l) => l.fact === "grant" && l.status === "rejected" && !giOther(l, n, inc.value, inc.grant!.no, fold, inc.grant!.by));
};

/** Two grants an earlier Weavero saved under one title get a value each. Their statuses stay: which of the two the user meant is
 *  not written anywhere, and each can now be restored alone. */
export function wvGiApart(lines: readonly WvPpLine[], fold: Fold): void {
    const first = new Map<string, string>();
    for (const l of lines) {
        const n = l.fact === "grant" ? giNoOf(l) : "";
        if (!n) continue;
        const k = fold(l.value), had = first.get(k);
        if (had === undefined) first.set(k, n);
        else if (had !== n) l.value = giNamed(l.value, String(l.grant!.no));
    }
}

/** Two records merged (people-list.ts wvPpMergeInto): the value the grant line `l` of the record that goes, `from`, gets among
 *  the kept one's `lines`. A line without a number is the grant its own record's other lines of that value number. */
export function wvGiJoin(lines: readonly WvPpLine[], from: readonly WvPpLine[], l: WvPpLine, fold: Fold): string {
    if (giNoOf(l)) return wvGiIncoming(lines, l, fold).value;
    const numbered = from.find((o) => o.fact === "grant" && giNoOf(o) && fold(o.value) === fold(l.value));
    return wvGiIncoming(lines, numbered ? { ...l, grant: { ...l.grant, no: numbered.grant!.no } } : l, fold).value;
}
