// Researchers of one name (peoplefix357, the review of 2026-12-27, P4): a link that says a name alone is nobody's as long as two
// researchers can be the one it names. The user is asked; nothing is read, nor saved, from the first of the list. Pure.

import { wvPpNameWhole } from "./people-cut";
import { WV_PP_ID_KEYS, WvPpLine, WvPpRecord, WvPpRef, wvPpEdit, wvPpFold, wvPpGroups, wvPpNameForms, wvPpNameMatch, wvPpRecordIs, wvPpRefOf, wvPpSame, wvPpShown, wvPpSplitName } from "./people-record";

const idsOf = (r: WvPpRecord): WvPpRef => { const all = wvPpRefOf(r), out: WvPpRef = {}; for (const k of WV_PP_ID_KEYS) if (all[k]) out[k] = all[k]; return out; };

/** The researchers a link can name: the one with an id in common, alone; else every one whose own name is exactly that, or, with none,
 *  who has it as another form; never one whose ids contradict the link's. */
export function wvPpFindNamed(all: readonly WvPpRecord[], name: string, ref?: WvPpRef): WvPpRecord[] {
    const byId = all.find((r) => wvPpRecordIs(r, ref));
    if (byId) return [byId];
    const s0 = wvPpSplitName(name), n = wvPpNameWhole(s0.last, s0.first);
    // Both cut in one way, whichever their source did ("Quenoe, Ana Lostrel e").
    const is = (last: string, first: string) => { const r = wvPpNameWhole(last, first); return wvPpNameMatch(r.last, r.first, n.last, n.first) === "exact"; };
    const clashes = (r: WvPpRecord) => { const ids = ref ? wvPpRefOf(r) : {} as WvPpRef; return !!ref && WV_PP_ID_KEYS.some((k) => ref[k] && ids[k] && String(ids[k]).toUpperCase() !== String(ref[k]).toUpperCase()); };
    const own = all.filter((r) => is(r.last, r.first) && !clashes(r));
    return own.length ? own : all.filter((r) => wvPpNameForms(r).some((f) => { const s = wvPpSplitName(f); return is(s.last, s.first); }) && !clashes(r));
}

/** A link's name `was` typed anew as `name`: surely the person its ids are of? The same words, whatever their case, accents and order; or
 *  the name of one researcher alone, who has one of the ids. All else can be another person: the user is asked, nothing is guessed. */
export function wvPpLinkSame(all: readonly WvPpRecord[], was: string, ref: WvPpRef, name: string): boolean {
    const words = (s: string) => wvPpFold(s).split(" ").sort().join(" "), l = words(was) === words(name) ? null : wvPpFindNamed(all, name);
    return !l || (l.length === 1 && wvPpRecordIs(l[0], ref));
}

/** What tells each of `rs`, of one name, from the others: where they work (or took their PhD), with an id when that is not enough;
 *  "" for one nothing is known of. */
export function wvPpTellApart(rs: readonly WvPpRecord[]): string[] {
    const one = (r: WvPpRecord, facts: readonly string[]) => facts.map((f) => (wvPpShown(r, f)[0] || { value: "" }).value).find(Boolean) || "";
    const at = rs.map((r) => one(r, ["institution", "phd.institution", "position"])), id = rs.map((r) => one(r, ["orcid", "openalex", "wikidata", "idref"]));
    return at.map((a, i) => (a && at.filter((x) => x === a).length < 2 ? a : [a, id[i]].filter(Boolean).join(" · ")));
}

/** The user said that the link `fact` of `rec` to `value` is `who`: their ids go on it, as the user's word, beside what the user said of
 *  another of that name, which stays. False when nothing can be written that would tell `who` from the other. */
export function wvPpLinkIs(rec: WvPpRecord, fact: string, value: string, ref: WvPpRef | undefined, who: WvPpRecord, date: string): boolean {
    const ids = Object.assign(idsOf(who), ref), one = (a: WvPpRef | undefined, b: WvPpRef | undefined) => !!a && !!b && WV_PP_ID_KEYS.some((k) => a[k] && b[k] && String(a[k]).toUpperCase() === String(b[k]).toUpperCase());
    if (!wvPpRecordIs(who, ids)) return false;
    const other = (l: WvPpLine) => l.fact === fact && l.source === "me" && WV_PP_ID_KEYS.some((k) => l.ref && l.ref[k]) && !wvPpRecordIs(who, l.ref) && !one(l.ref, ref);
    const its = (l: WvPpLine) => l.fact === fact && !other(l) && wvPpSame(fact, l.value, value, l.ref, ids);
    const was = rec.lines, others = was.filter(other), dated = was.filter((l) => its(l) && l.years && l.status !== "rejected");
    // The years a line of their own ids gives first; never those of a line whose ids are another's.
    const years = (dated.find((l) => one(l.ref, ids)) || dated.find((l) => !WV_PP_ID_KEYS.some((k) => l.ref && l.ref[k])) || { years: undefined }).years;
    // Written without the other's lines there: by the name alone wvPpEdit would take one of them for this link's.
    rec.lines = was.filter((l) => !other(l)).map((l) => ({ ...l }));
    const done = wvPpEdit(rec, fact, value, date, { ref: ids, years });
    for (const l of rec.lines) if (l.source === "me" && its(l)) l.ref = Object.assign({}, l.ref, ids);
    rec.lines = [...others, ...rec.lines];
    if (done && !wvPpGroups(rec, fact).some((g) => g.some(other) && g.some((l) => l.source === "me" && its(l)))) return true;
    rec.lines = was;
    return false;
}

/** What a record says of itself or of its making, not of the person. */
const BARE = new Set(["id", "last", "first", "check", "created", "modified"]);
/** Of `rs`, of one name, the one nothing is written of: whom "Add Another Researcher" already made for a link without an id. Nothing would tell
 *  one more from them, and nothing can go on the link (wvPpLinkIs), which asks again: that one is meant. A link with an id (`ref`) makes its own. */
export function wvPpAnother(rs: readonly WvPpRecord[], ref?: WvPpRef): WvPpRecord | null {
    if (ref && WV_PP_ID_KEYS.some((k) => ref[k])) return null;
    return rs.find((r) => Object.entries(r).every(([k, v]) => BARE.has(k) || !v || (Array.isArray(v) && !v.length))) || null;
}
