// The Researchers tab's list (people3; MJT 2026-11-24 on a screenshot of the
// tab: "I would show the names as 'LastName, FirstName', so that it is obvious
// that it is sorted by the last name [...]. Also put some other sorting and
// filtering options."): what the list reads of each researcher (wvPpInfos),
// the sorts, the filters and their menus' values, and the library index that
// counts the items each one authored in your libraries. Pure: no Zotero, no
// DOM -- modules/people.ts reads the database and draws.
//
// Unknown values (a fact no source gave yet: nothing is fetched for these
// options, MJT's plan point 4) sort LAST, are never kept by a value filter, and
// are a menu entry of their own ("Unknown"); ties go by last name.

import {
    WvPpLine, WvPpNameOrder, WvPpRecord, WvPpRef, WvPpSource, WV_PP_COUNTRY_FACTS, WV_PP_FACTS_LIVE, WV_PP_ID_KEYS, wvPpCountryName, wvPpFact, wvPpFold, wvPpFormKey, wvPpGivenToo, wvPpGiversOf, wvPpNameAs, wvPpNameJoin, wvPpNameForms, wvPpNameKey, wvPpNameMatch, wvPpNameTextAs, wvPpNormalize, wvPpLastKey, wvPpOnlyPapers,
    wvPpRefOf, wvPpRejectedForms, wvPpS2Join, wvPpShown, wvPpSplitName, wvPpOwnWords, WV_PP_LINKS, wvPpGroups, wvPpIds, wvPpPlaceAs, wvPpSame, WV_PP_NAME_FACT, WvPpContactKind, WV_PP_CONTACT_LABELS, WvPpShown } from "./people-record";
import { wvGiJoin, wvGiRefused } from "./people-grantid";
import { wvLfFold, wvLfMarks } from "./list-filter";
import { wvTriNext } from "./tri-state";
import { wvHanInitials, wvHanName, wvHanShown } from "./people-han";
import { wvPpNoteJoin } from "./people-note";
import { wvPpNameWhole } from "./people-cut";
import { wvPpFindNamed } from "./people-which";

/** Two records that may be one researcher (the Nodus study's idea 3, MJT
 *  2026-11-26), with the reasons: "id-orcid" / "id-openalex" / "id-idref" /
 *  "id-wikidata" (an identifier in common), "name" (exactly the same name),
 *  "form" (one's name is one of the other's other forms), "initials" (the same
 *  last name and initials), "institution" (the same institution shown). */
export interface WvPpDupe { a: WvPpRecord; b: WvPpRecord; reasons: string[]; strength: number }

/** The possible duplicates among `all`, strongest first. Never two records
 *  whose ORCID, IdRef or Wikidata ids differ (two people), nor a pair the user
 *  said is not the same (`notSame`). An id in common is enough; a name needs
 *  to be exact (or initials with the same institution). */
export function wvPpDuplicates(all: WvPpRecord[]): WvPpDupe[] {
    const out: WvPpDupe[] = [];
    const ids = (r: WvPpRecord, k: string) => wvPpIds(r, k).map((x) => String(x).toUpperCase());
    const inst = (r: WvPpRecord) => { return wvPpShown(r, "institution")[0]; };
    const formKeys = (r: WvPpRecord) => new Set(wvPpNameForms(r).map((f) => wvPpFormKey(f)).filter(Boolean));
    const ownKey = (r: WvPpRecord) => wvPpFormKey(wvPpNameJoin(r.last, r.first));
    // What a pair is compared by, read once per record: the tab counts the pairs at each redraw (pplrev141, 2026-12-23).
    const once = all.map((r) => ({ last: wvPpLastKey(r.last, r.first), ids: WV_PP_ID_KEYS.map((k) => ids(r, k)), inst: inst(r), forms: formKeys(r), own: ownKey(r) }));
    for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
            const a = all[i], b = all[j], oa = once[i], ob = once[j];
            if ((a.notSame || []).includes(b.id) || (b.notSame || []).includes(a.id)) continue;
            let clash = false;
            const reasons: string[] = [];
            let strength = 0;
            for (let n = 0; n < WV_PP_ID_KEYS.length; n++) {
                const k = WV_PP_ID_KEYS[n], x = oa.ids[n], y = ob.ids[n];
                if (!x.length || !y.length) continue;
                if (x.some((v) => y.includes(v))) { reasons.push("id-" + k); strength = Math.max(strength, 3); }
                else if (k !== "openalex") clash = true;
            }
            if (clash) continue;
            const nm = oa.last === ob.last ? wvPpNameMatch(a.last, a.first, b.last, b.first) : null;
            if (nm === "exact") { reasons.push("name"); strength = Math.max(strength, 2); }
            else {
                if ((ob.own && oa.forms.has(ob.own)) || (oa.own && ob.forms.has(oa.own))) { reasons.push("form"); strength = Math.max(strength, 2); }
                else if (nm === "initials") { reasons.push("initials"); strength = Math.max(strength, 1); }
            }
            // Only for a pair with something else in common: the comparison is not free.
            if (strength && oa.inst && ob.inst && wvPpSame("institution", oa.inst.value, ob.inst.value, oa.inst.ref, ob.inst.ref)) { reasons.push("institution"); if (strength === 1) strength = 2; }
            if (strength < 2) continue;
            out.push({ a, b, reasons, strength });
        }
    }
    return out.sort((x, y) => y.strength - x.strength || wvPpFold(x.a.last + " " + x.a.first).localeCompare(wvPpFold(y.a.last + " " + y.a.first)));
}

/** `drop` merged into `keep` (changed in place, returned): every line of
 *  drop's that keep has not from the same source; drop's own name as one of
 *  keep's other forms (the user's); drop's events, contact details and custom
 *  fields; the notes one after the other; Followed or To check if either was;
 *  keep's own fields first, drop's where keep has none. The caller removes drop. */
export function wvPpMergeInto(keep: WvPpRecord, drop: WvPpRecord): WvPpRecord {
    // The value the user kept of each fact that has one at a time, on the kept record: it stays the one (pplrev141, 2026-12-23).
    const own = new Map<string, WvPpLine>();
    for (const l of keep.lines) if (l.status === "chosen" && !own.has(l.fact)) own.set(l.fact, l);
    // What the user had said of each value, on the kept record and on the one that goes.
    const said = new Map<WvPpLine, string>(keep.lines.map((l) => [l, l.status])), gone = new Map<WvPpLine, string>();
    // A word on the PhD taken at a university and one on a post there are two words, never one for the other (mergeword144, 2026-12-26).
    const places = keep.lines.concat(drop.lines).filter((l) => l.fact === "place");
    for (const l of places) if (said.has(l)) { const as = wvPpPlaceAs(l, keep.lines, places); if (as) l.as = as; }
    for (const was of drop.lines) {
        // A grant is known by its number: two of one title are two (people-grantid.ts).
        const l = was.fact === "grant" ? { ...was, value: wvGiJoin(keep.lines, drop.lines, was, wvPpFold) } : was.fact === "place" ? { ...was, as: wvPpPlaceAs(was, drop.lines, places) } : was;
        // One line per item it was read through (`via`), as wvPpMerge keeps them.
        const dup = keep.lines.find((x) => x.fact === l.fact && x.source === l.source && (x.via || "") === (l.via || "") && x.as === l.as && wvPpSame(l.fact, x.value, l.value, x.ref, l.ref));
        if (!dup) { const x: WvPpLine = JSON.parse(JSON.stringify(l)); keep.lines.push(x); gone.set(x, x.status); continue; }
        gone.set(dup, l.status);
        // What the kept record's line lacks: the user's evidence, the years.
        if (l.ev && !dup.ev) dup.ev = { ...l.ev };
        if (l.years && !dup.years && !dup.noYears) dup.years = l.years;
        wvPpGivenToo(dup, wvPpGiversOf(l));
        // Suggested on keep, and sure on drop.
        if (dup.unsure && !l.unsure) { delete dup.unsure; if (dup.status === "suggested" && l.status === "confirmed") dup.status = l.status; }
        if (l.at && dup.at) dup.at = [...new Set([...dup.at, ...l.at])];
        // What the user said of it on drop (Keep, Reject), when they said nothing of it on keep (safe140, 2026-12-22).
        if ((l.status !== "chosen" && l.status !== "rejected") || dup.status === "chosen" || dup.status === "rejected") continue;
        const d = wvPpFact(l.fact);
        if (l.status === "rejected" || (d && (d.several || d.multi)) || !keep.lines.some((x) => x.fact === l.fact && x.status === "chosen")) dup.status = l.status;
    }
    // A value rejected on one record and unjudged on the other stays rejected, whichever source gives it there: the word is on
    // the value, not on one source's line (pplrev141c). Both said something of it: the kept record's.
    for (const fact of new Set(keep.lines.filter((l) => l.status === "rejected").map((l) => l.fact))) {
        const word = (g: readonly WvPpLine[], of: Map<WvPpLine, string>) => ["chosen", "rejected"].find((s) => g.some((l) => of.get(l) === s));
        for (const g of wvPpGroups(keep, fact).flatMap((all) => [undefined, "phd", "post"].map((as) => all.filter((l) => l.as === as)))) {
            const w = word(g, said) || word(g, gone) || (g.some((l) => wvGiRefused(keep.lines, l, wvPpFold)) ? "rejected" : "");
            if (w === "rejected") for (const l of g) l.status = "rejected";
            else if (w === "chosen") for (const l of g) if (l.status === "rejected" && gone.has(l) && !said.has(l)) l.status = "chosen";
        }
    }
    // One value kept of such a fact, as after any other choice (wvPpAct): the kept record's, the others beside it.
    for (const l of keep.lines) {
        const d = l.status === "chosen" ? wvPpFact(l.fact) : null;
        if (!d || d.multi) continue;
        const c = own.get(l.fact);
        if (!c) own.set(l.fact, l);
        else if (!wvPpSame(l.fact, l.value, c.value, l.ref, c.ref)) l.status = "alternative";
    }
    wvPpNormalize(keep);
    const dropName = wvPpNameJoin(drop.last, drop.first);
    const k = wvPpFormKey(dropName);
    if (k && k !== wvPpFormKey(wvPpNameJoin(keep.last, keep.first))
            && !keep.lines.some((x) => x.fact === WV_PP_NAME_FACT && !wvPpOnlyPapers(x) && wvPpFormKey(x.value) === k)) {
        keep.lines.push({ fact: WV_PP_NAME_FACT, value: dropName, source: "me", status: "chosen" });
    }
    const joinById = <T extends { id: string }>(a?: T[], b?: T[]): T[] | undefined => {
        const out = (a || []).slice();
        for (const x of b || []) if (!out.some((y) => y.id === x.id)) out.push(x);
        return out.length ? out : undefined;
    };
    const ev = joinById(keep.events, drop.events); if (ev) keep.events = ev;
    const co = joinById(keep.contact, drop.contact); if (co) keep.contact = co;
    const cu = joinById(keep.custom, drop.custom); if (cu) keep.custom = cu;
    const hw = joinById(keep.hiddenWorks, drop.hiddenWorks); if (hw) keep.hiddenWorks = hw;
    const s2 = wvPpS2Join(keep.s2off, drop.s2off); if (s2.length) keep.s2off = s2;
    wvPpNoteJoin(keep, drop);
    keep.followed = keep.followed || drop.followed;
    keep.check = keep.check || drop.check;
    if (!keep.from && drop.from) keep.from = drop.from;
    if (!keep.aft && drop.aft) keep.aft = drop.aft;
    // Citing my work: the You flag goes with the merged person; the counted works'
    // departures join (keep's own word wins where both chose for one work).
    if (drop.self) keep.self = true;
    if (drop.own) {
        const ko = keep.own || { add: [], drop: [] };
        const add = ko.add.slice(), dr = ko.drop.slice();
        for (const x of drop.own.add) if (!add.includes(x) && !dr.includes(x)) add.push(x);
        for (const x of drop.own.drop) if (!add.includes(x) && !dr.includes(x)) dr.push(x);
        if (add.length || dr.length) keep.own = { add, drop: dr };
    }
    const tg =[...new Set([...(keep.tags || []), ...(drop.tags || [])])];
    if (tg.length) keep.tags = tg;
    const ns = [...new Set([...(keep.notSame || []), ...(drop.notSame || [])])].filter((x) => x !== keep.id && x !== drop.id);
    if (ns.length) keep.notSame = ns; else delete keep.notSame;
    if (drop.created && (!keep.created || drop.created < keep.created)) keep.created = drop.created;
    return keep;
}

/** The researcher a link names: an id in common first, else the only one of exactly that name (lib/people-which.ts); null when two
 *  can be. */
export function wvPpFindLinked(all: readonly WvPpRecord[], name: string, ref?: WvPpRef): WvPpRecord | null {
    const named = wvPpFindNamed(all, name, ref);
    return named.length === 1 ? named[0] : null;
}

/** wvPpFindLinked for many links over the same records, `not` aside: what they are found by is read once per record. The
 *  same answer (test/unit/people-finder.unit.ts); one link at a time cost a researcher's page about 9 s with 300
 *  researchers (Node, pplrev141, 2026-12-23). `all` must not change while it is used. */
export function wvPpLinkFinder(all: readonly WvPpRecord[]): (name: string, ref: WvPpRef | undefined, not: string) => WvPpRecord | null {
    const byId = new Map<string, number[]>(), byName = new Map<string, number[]>(), byForm = new Map<string, number[]>();
    const put = (m: Map<string, number[]>, key: string, i: number) => { const a = m.get(key); if (!a) m.set(key, [i]); else if (a[a.length - 1] !== i) a.push(i); };
    const key = (last: string, first: string) => { const n = wvPpNameWhole(last, first); return wvPpLastKey(n.last, n.first) ? wvPpNameKey(n.last, n.first) : ""; };
    all.forEach((r, i) => {
        for (const k of WV_PP_ID_KEYS) for (const v of k === "wikidata" ? wvPpIds(r, k).concat(wvPpIds(r, "wikidata.same")) : wvPpIds(r, k)) put(byId, k + ":" + v.toUpperCase(), i);
        const own = key(r.last, r.first);
        if (own) put(byName, own, i);
        for (const f of wvPpNameForms(r)) { const s = wvPpSplitName(f), kf = key(s.last, s.first); if (kf) put(byForm, kf, i); }
    });
    const shown = new Map<number, Record<string, string | undefined>>();
    const idsOf = (i: number) => { let x = shown.get(i); if (!x) shown.set(i, x = wvPpRefOf(all[i]) as unknown as Record<string, string | undefined>); return x; };
    return (name, ref, not) => {
        let hit = -1;
        for (const k of ref ? WV_PP_ID_KEYS : []) {
            const v = ref && ref[k];
            const i = v ? (byId.get(k + ":" + String(v).toUpperCase()) || []).find((x) => all[x].id !== not) : undefined;
            if (i !== undefined && (hit < 0 || i < hit)) hit = i;
        }
        if (hit >= 0) return all[hit];
        const clashes = (i: number) => !!ref && WV_PP_ID_KEYS.some((k) => ref[k] && idsOf(i)[k] && (idsOf(i)[k] || "").toUpperCase() !== String(ref[k]).toUpperCase());
        const n = wvPpSplitName(name), want = key(n.last, n.first);
        for (const m of [byName, byForm]) { const named = (m.get(want) || []).filter((i) => all[i].id !== not && !clashes(i)); if (named.length) return named.length === 1 ? all[named[0]] : null; }
        return null;
    };
}

/** A date that does not fit in the academic family (the Nodus study's idea 2,
 *  MJT 2026-11-26). `kind`: "advisor" -- an advisor's (or co-advisor's) PhD is not
 *  before the student's; "years" -- an advisor link's years do not hold the
 *  student's PhD year. `rec` holds the link, `other` is its researcher when
 *  recorded; the years are those the records show. */
export interface WvPpDateIssue { kind: "advisor" | "years"; rec: WvPpRecord; fact: string; value: string; other: WvPpRecord | null; year: number; otherYear: number | null; years: string }

const phdYearOf = (r: WvPpRecord): number | null => {
    const s = wvPpShown(r, "phd.year")[0];
    const m = s ? /\b(\d{4})\b/.exec(String(s.value)) : null;
    return m ? Number(m[1]) : null;
};

/** Every date issue among `all`. An advisor link (on the student's record) and
 *  a student link (on the advisor's) naming the same pair are one issue. A
 *  link's years "a-b" hold the PhD year from a to b + 1 (a thesis defended the
 *  year after the advising ended). Rejected links are not checked. */
export function wvPpDateChecks(all: WvPpRecord[]): WvPpDateIssue[] {
    const out: WvPpDateIssue[] = [];
    const seen = new Set<string>();
    const find = wvPpLinkFinder(all);
    const phdYears = new Map<WvPpRecord, number | null>();
    const phdOf = (r: WvPpRecord) => { let v = phdYears.get(r); if (v === undefined) phdYears.set(r, v = phdYearOf(r)); return v; };
    for (const rec of all) {
        const y = phdOf(rec);
        for (const fact of ["link.advisor", "link.coadvisor", "link.student"]) {
            for (const s of wvPpShown(rec, fact)) {
                const ref = (s as any).ref as WvPpRef | undefined;
                const other = find(s.value, ref, rec.id);
                const oy = other ? phdOf(other) : null;
                // The student and the advisor of the pair, whichever record holds the link.
                const student = fact === "link.student" ? other : rec, advisor = fact === "link.student" ? rec : other;
                const sy = fact === "link.student" ? oy : y, ay = fact === "link.student" ? y : oy;
                if (student && advisor && sy != null && ay != null && ay >= sy) {
                    const key = "advisor:" + advisor.id + ">" + student.id;
                    if (!seen.has(key)) {
                        seen.add(key);
                        out.push({ kind: "advisor", rec, fact, value: s.value, other, year: y as number, otherYear: oy, years: "" });
                    }
                }
                const years = String((s as any).years || "");
                const m = /(\d{4})\D+(\d{4})/.exec(years) || /^(\d{4})$/.exec(years.trim());
                if (fact !== "link.student" && y != null && m) {
                    const a = Number(m[1]), b = Number(m[2] || m[1]);
                    if (y < a || y > b + 1) out.push({ kind: "years", rec, fact, value: s.value, other, year: y, otherYear: oy, years });
                }
            }
        }
    }
    return out;
}

/** One link waiting for the user's word in the "Suggested links" queue. */
export interface WvPpQueueItem { rec: WvPpRecord; fact: string; value: string; ref?: WvPpRef; years: string; lines: WvPpLine[] }

/** How two texts are put in order. The modules give Zotero's own comparison (Zotero.localeCompare, the publications
 *  list's too): the interface's language decides, so 夏 and 奎 stand by pinyin in Chinese. */
export type WvPpCompare = (a: string, b: string) => number;
const byCode: WvPpCompare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** What a researcher is sorted by: family name first, a name in characters whole, as it is read. */
const sortName = (r: WvPpRecord) => wvPpFold(wvHanName(r.last + r.first) || r.last + " " + r.first);

/** Every link a source SUGGESTED (OpenAlex, Wikidata, an alerts file, your items)
 *  that the user has neither kept nor rejected, across all researchers (the
 *  Nodus study's idea 1, approved by MJT 2026-11-26): by researcher, A to Z,
 *  then in the record's order of links. A link a source confirmed (ORCID,
 *  theses.fr, IdRef) or the user chose or rejected is not asked about. */
export function wvPpLinkQueue(records: WvPpRecord[], cmp: WvPpCompare = byCode): WvPpQueueItem[] {
    const out: WvPpQueueItem[] = [];
    const recs = records.slice().sort((a, b) => cmp(sortName(a), sortName(b)));
    for (const rec of recs) {
        for (const fact of WV_PP_LINKS) {
            for (const g of wvPpGroups(rec, fact)) {
                if (!g.some((l) => l.status === "suggested")) continue;
                if (g.some((l) => l.status === "chosen" || l.status === "confirmed" || l.status === "rejected")) continue;
                const withRef = g.find((l) => l.ref);
                const withYears = g.find((l) => l.years);
                out.push({ rec, fact, value: g[0].value, ref: withRef ? withRef.ref : undefined, years: withYears ? String(withYears.years) : "", lines: g });
            }
        }
    }
    return out;
}

// The Suggested links screen draws the queue as one picture per researcher
// (MJT 2026-12-02; the layout: lib/people-tree.ts wvLtSuggestLayout).

/** The queue's links by researcher: one group each, in the queue's order. */
export function wvPpQueueGroups(items: WvPpQueueItem[]): Array<{ rec: WvPpRecord; items: WvPpQueueItem[] }> {
    const out: Array<{ rec: WvPpRecord; items: WvPpQueueItem[] }> = [];
    const at = new Map<string, number>();
    for (const it of items || []) {
        if (!at.has(it.rec.id)) { at.set(it.rec.id, out.length); out.push({ rec: it.rec, items: [] }); }
        out[at.get(it.rec.id) as number].items.push(it);
    }
    return out;
}

/** The side of a researcher's picture a kind of link goes to: the people who
 *  trained them above (PhD advisor, co-advisor, postdoc host), the people they
 *  trained below (PhD student), the others beside (same lab, linked to). */
export function wvPpLinkBand(fact: string): "up" | "side" | "down" {
    if (fact === "link.student") return "down";
    return fact === "link.advisor" || fact === "link.coadvisor" || fact === "link.postdoc" ? "up" : "side";
}

/** A queued link's key on the screen: its researcher, its kind, its value. */
export function wvPpQueueKey(it: { rec: { id: string }; fact: string; value: string }): string {
    return it.rec.id + "|" + it.fact + "|" + it.value;
}

/** The card the keyboard goes to once the card `acted` is answered and gone:
 *  the next of `keys` (the screen's order), else the one before, else none. */
export function wvPpQueueNext(keys: string[], acted: string): string | null {
    const i = keys.indexOf(acted);
    if (i < 0) return null;
    const next = i + 1 < keys.length ? keys[i + 1] : i > 0 ? keys[i - 1] : null;
    return next == null ? null : next;
}

/** A link the record already holds as settled, drawn for context. */
export interface WvPpKeptLink { fact: string; value: string; years: string; ref?: WvPpRef }

/** The settled links drawn beside a researcher's suggested ones: when a
 *  mentor is suggested, the mentors the user kept or a source confirmed -- a
 *  second PhD advisor is judged against the first. Never the students: a
 *  researcher may have dozens, and one more is no question about the others. */
export function wvPpQueueKept(rec: WvPpRecord, items: WvPpQueueItem[]): WvPpKeptLink[] {
    const out: WvPpKeptLink[] = [];
    if (!(items || []).some((it) => wvPpLinkBand(it.fact) === "up")) return out;
    for (const fact of WV_PP_LINKS) {
        if (wvPpLinkBand(fact) !== "up") continue;
        for (const s of wvPpShown(rec, fact)) {
            if (s.why === "suggested") continue;
            const k: WvPpKeptLink = { fact, value: s.value, years: String(s.years || "") };
            if (s.ref) k.ref = s.ref;
            out.push(k);
        }
    }
    return out;
}

/** The sorts, in the menu's order. */
export const WV_PP_SORTS = ["last", "first", "added", "modified", "items", "institution", "phdYear", "birthYear"] as const;
export type WvPpSort = typeof WV_PP_SORTS[number];

/** The filters that are on or off, in the funnel's order (its first row). */
export const WV_PP_TOGGLES = ["noOrcid", "noIds", "inLib", "thesis", "advisor", "student", "web", "conflict"] as const;
/** The filters that take values, each a section of the funnel, in its order. */
export const WV_PP_MENUS = ["position", "institution", "country", "phdCountry", "birth", "phd"] as const;
export type WvPpToggle = typeof WV_PP_TOGGLES[number];
export type WvPpMenu = typeof WV_PP_MENUS[number];

/** One side of the filters: a toggle `true`; a value filter its values (any
 *  of them; "" is Unknown, the researchers whose value is not known). */
export type WvPpFilterSet = Partial<Record<WvPpToggle, boolean> & Record<WvPpMenu, string[]>>;
/** The filters (people4, the funnel; MJT 2026-11-24 "Alt+Click to exclude"):
 *  what is included at the top level -- a researcher passes every toggle and,
 *  per value filter, has one of its values -- and under `not` what is
 *  excluded -- no excluded toggle holds for them, none of the excluded values
 *  is theirs. A value filter written as one string (people3's) is read as
 *  that value alone. Absent: off. */
export type WvPpFilters = WvPpFilterSet & { not?: WvPpFilterSet };

/** What the list reads of a researcher, once per change of the records. */
export interface WvPpInfo {
    orcid: boolean;
    anyId: boolean;
    advisor: boolean;
    student: boolean;
    web: boolean;
    conflict: boolean;
    position: string;
    institution: string;
    country: string;
    phdCountry: string;
    phdYear: number | null;
    birthYear: number | null;
}

/** What your libraries hold of a researcher. From wvPpLibStatOf: the ITEMS they
 *  authored, how many, how many of them are theses, and the same items by
 *  library -- `mine` in the user's own library, `groups` in group libraries; an
 *  item is in one library, so there mine + groups === n. From people.ts
 *  _wvPeopleLibStats, what the list shows, sorts and filters by: the WORKS those
 *  items make, each once (lib/people-works.ts wvPwCount, as the pane) -- `n`,
 *  `mine`, `groups`, and `both`, the works in the two: n === mine + groups -
 *  both; `copies`: the items; `counting`: the items' titles are still being
 *  read, `n`, `mine` and `groups` are the items' until then. */
export interface WvPpLibStat { n: number; thesis: number; mine: number; groups: number; items?: number[]; both?: number; copies?: number; counting?: boolean }

const yearOf = (v: string): number | null => { const m = /\b(\d{4})\b/.exec(String(v || "")); return m ? Number(m[1]) : null; };
const one = (rec: WvPpRecord, fact: string): string => { const s = wvPpShown(rec, fact)[0]; return s ? String(s.value || "").trim() : ""; };

/** Every researcher's list facts. A student link is seen from both sides: a
 *  researcher's own student links, and any other researcher's advisor or
 *  co-advisor link that names them -- by an id they hold, else by their exact
 *  name when no id contradicts it (wvPpLinkFinder, as their page). */
export function wvPpInfos(records: WvPpRecord[]): Map<string, WvPpInfo> {
    const out = new Map<string, WvPpInfo>();
    const find = wvPpLinkFinder(records);
    const students = new Set<string>();
    for (const r of records) {
        for (const f of ["link.advisor", "link.coadvisor"]) {
            for (const s of wvPpShown(r, f)) {
                const t = find(s.value, s.ref, r.id);
                if (t) students.add(t.id);
            }
        }
    }
    for (const r of records) {
        const ids = WV_PP_ID_KEYS.filter((k) => wvPpShown(r, k).length > 0);
        let conflict = false;
        for (const d of WV_PP_FACTS_LIVE) {
            if (d.forms) continue;
            const s = wvPpShown(r, d.key)[0];
            if (s && s.conflict) { conflict = true; break; }
        }
        out.set(r.id, {
            orcid: ids.includes("orcid"),
            anyId: ids.length > 0,
            advisor: wvPpShown(r, "link.advisor").length > 0 || wvPpShown(r, "link.coadvisor").length > 0,
            student: wvPpShown(r, "link.student").length > 0 || students.has(r.id),
            web: wvPpShown(r, "web").length > 0,
            conflict,
            position: one(r, "position"),
            institution: one(r, "institution"),
            country: one(r, "country").toUpperCase(),
            phdCountry: one(r, "phd.country").toUpperCase(),
            phdYear: yearOf(one(r, "phd.year")),
            birthYear: yearOf(one(r, "birth.year")),
        });
    }
    return out;
}

// ---- where the sources disagree (the "Sources disagree" view's column) --------------------

/** One fact of a researcher whose sources disagree: the values at stake, the
 *  one the tab shows first, each with the sources that give it; `isNew`: the
 *  value came after the others. */
export interface WvPpConflict { fact: string; values: Array<{ value: string; sources: WvPpSource[]; isNew: boolean }> }

/** One of the values at stake for a fact, with all the page says of it: each source with its date and the years it gives,
 *  the ref the choice is made with (wvPpAct), whether the user keeps it. */
export interface WvPpConflictValue { value: string; from: Array<{ source: WvPpSource; date?: string; years?: string }>; isNew: boolean; chosen: boolean; ref?: WvPpRef }

/** The values of `fact` whose sources disagree, the one shown first (wvPpConflicts' own rule, one fact); null when nothing
 *  is to be checked. */
export function wvPpConflictOf(rec: WvPpRecord, fact: string): WvPpConflictValue[] | null {
    const shown = wvPpShown(rec, fact)[0];
    return shown && shown.conflict ? standing(rec, fact, shown) : null;
}

/** The values of `fact` true at the same time (lib/people-record.ts wvPpDiffer: a second institution), the one shown
 *  first; null when it has one, or when they are to be checked. */
export function wvPpMoreOf(rec: WvPpRecord, fact: string): WvPpConflictValue[] | null {
    const shown = wvPpShown(rec, fact)[0];
    return shown && shown.more ? standing(rec, fact, shown) : null;
}

function standing(rec: WvPpRecord, fact: string, shown: WvPpShown): WvPpConflictValue[] | null {
    const d = wvPpFact(fact);
    if (!d) return null;
    const vals = wvPpGroups(rec, fact).map((g) => g.filter((l) => l.status !== "rejected")).filter((g) => g.length).map((g) => {
        const from: WvPpConflictValue["from"] = [];
        for (const l of g) {
            let f = from.find((x) => x.source === l.source);
            if (!f) from.push(f = l.date ? { source: l.source, date: l.date } : { source: l.source });
            if (l.years && !f.years) f.years = l.years;
        }
        const first = g.some((l) => wvPpSame(fact, l.value, shown.value, l.ref, shown.ref));
        const x: WvPpConflictValue = { value: first && !d.multi ? shown.value : g[0].value, from, isNew: g.some((l) => !!l.isNew), chosen: g.some((l) => l.status === "chosen") };
        const ref = (g.find((l) => l.ref) || g[0]).ref;
        if (ref) x.ref = ref;
        return { x, first };
    });
    const listed = d.multi ? vals.filter((v) => v.x.isNew) : vals.some((v) => v.x.chosen) ? vals.filter((v) => v.x.chosen || v.x.isNew) : vals;
    listed.sort((a, b) => (a.first ? 0 : 1) - (b.first ? 0 : 1));
    return listed.length ? listed.map((v) => v.x) : null;
}

/** The years written beside a value (MJT 2026-12-22 18:48: "date ranges or year ranges for the different
 *  affiliations"): once when the sources that give some give the same, else each source's own. */
export function wvPpYearsBeside(from: WvPpConflictValue["from"]): Array<{ years: string; sources: WvPpSource[] }> {
    const out: Array<{ years: string; sources: WvPpSource[] }> = [];
    for (const f of from) {
        if (!f.years) continue;
        const had = out.find((x) => x.years === f.years);
        if (had) had.sources.push(f.source); else out.push({ years: f.years, sources: [f.source] });
    }
    return out;
}

/** What `years` of an institution or a position mean from `source`, for their tooltip. ORCID's are the job's, as the
 *  researcher wrote them; OpenAlex's the first and last year of the papers signed there: "papers", "paper" (one year);
 *  "since", "span", "year". null: not years this can read. */
export function wvPpYearsMean(years: string, source: string): { kind: "papers" | "paper" | "since" | "span" | "year"; from: string; to: string } | null {
    const m = /^(\d{4})(?:\s*([-–])\s*(\d{4})?)?$/.exec(String(years || "").trim());
    if (!m) return null;
    const oa = source === "openalex", from = m[1], to = m[3] || "";
    if (to && to !== from) return { kind: oa ? "papers" : "span", from, to };
    return { kind: m[2] && !to ? "since" : oa ? "paper" : "year", from, to: "" };
}

/** The facts that put `rec` in "Sources disagree", in the record's order of
 *  facts -- wvPpInfos' own rule: a fact (never the other forms of the name)
 *  whose shown value is marked a conflict (lib/people-record.ts wvPpShown:
 *  several values of a one-value fact and no choice, or a value that came
 *  after the others). The values listed: of a one-value fact nobody chose
 *  for, every standing one; once the user chose, the one kept and those that
 *  came since (an older alternative is settled); of a fact that takes
 *  several values, the new ones alone. A rejected value never. */
export function wvPpConflicts(rec: WvPpRecord): WvPpConflict[] {
    const out: WvPpConflict[] = [];
    for (const d of WV_PP_FACTS_LIVE) {
        if (d.forms) continue;
        const vals = wvPpConflictOf(rec, d.key);
        if (vals) out.push({ fact: d.key, values: vals.map((x) => ({ value: x.value, sources: x.from.map((f) => f.source), isNew: x.isNew })) });
    }
    return out;
}

/** The words wvPpConflictText is written with: the caller's (the interface's
 *  language; this file knows no Fluent). */
export interface WvPpConflictWords {
    /** A fact's label ("PhD year"). */
    fact: (fact: string) => string;
    /** A source's name ("Wikidata", "you"). */
    source: (source: WvPpSource) => string;
    /** A value as shown (a country's name for its code); without it, as stored. */
    value?: (fact: string, value: string) => string;
    /** One value with its sources ("1988 Wikidata"; a new one says so). */
    one: (value: string, sources: string, isNew: boolean) => string;
    /** A fact with its values ("PhD year: 1989 IdRef · 1988 Wikidata"). */
    line: (fact: string, values: string) => string;
    /** What goes between the sources of one value, the values of one fact and
     *  the facts -- the language's own punctuation (review 2026-12-02: the
     *  Chinese text mixed its full-width colon with ASCII ", " and "; ").
     *  Without it: ", ", " · ", "; ". */
    sep?: { sources: string; values: string; facts: string };
}

/** The Disagreement column's text: each fact as "<label>: <value> <sources>
 *  · <value> <sources>", the sources of one value ", " apart, the facts "; "
 *  apart (`w.sep`: the language's own). "" without a conflict. */
export function wvPpConflictText(conflicts: WvPpConflict[], w: WvPpConflictWords): string {
    const sep = w.sep || { sources: ", ", values: " · ", facts: "; " };
    return (conflicts || []).map((c) => w.line(w.fact(c.fact), c.values.map((v) =>
        w.one(w.value ? w.value(c.fact, v.value) : v.value, v.sources.map((s) => w.source(s)).join(sep.sources), v.isNew)).join(sep.values))).join(sep.facts);
}

/** The decade of a year, as "1960"; "" when there is no year. */
export function wvPpDecade(y: number | null): string {
    return y ? String(Math.floor(y / 10) * 10) : "";
}

/** A menu filter's value for a researcher ("" when unknown), folded for the
 *  free-text ones (position, institution: "Professor" is "professor"). */
function menuValue(info: WvPpInfo, key: WvPpMenu): string {
    switch (key) {
        case "position": return info.position;
        case "institution": return info.institution;
        case "country": return info.country;
        case "phdCountry": return info.phdCountry;
        case "birth": return wvPpDecade(info.birthYear);
        case "phd": return wvPpDecade(info.phdYear);
    }
    return "";
}
const isText = (key: WvPpMenu) => key === "position" || key === "institution";

/** Whether a toggle holds for a researcher: true, false, or null when it
 *  cannot be told yet (In your libraries before the library is counted). */
export function wvPpToggleHolds(info: WvPpInfo, key: WvPpToggle, stat: WvPpLibStat | null | undefined): boolean | null {
    switch (key) {
        case "noOrcid": return !info.orcid;
        case "noIds": return !info.anyId;
        case "inLib": return stat ? stat.n > 0 : null;
        case "thesis": return stat ? stat.thesis > 0 : null;
        case "advisor": return info.advisor;
        case "student": return info.student;
        case "web": return info.web;
        case "conflict": return info.conflict;
    }
    return null;
}

/** A value filter's values as a list (people3 stored one string). */
const valuesOf = (v: any): string[] => (typeof v === "string" ? [v] : Array.isArray(v) ? v.filter((x: any) => typeof x === "string") : []);

/** Whether a value filter's `want` ("" = Unknown) is the researcher's `have`. */
function valueIs(key: WvPpMenu, want: string, have: string): boolean {
    if (want === "") return !have;
    if (!have) return false;
    return isText(key) ? wvPpFold(have) === wvPpFold(want) : have.toUpperCase() === want.toUpperCase();
}

/** Whether `info` (with `stat`, null while the library is not counted yet)
 *  passes every filter of `filters`: each included toggle holds, each value
 *  filter's value is one of its included values, no excluded toggle holds and
 *  no excluded value is theirs. A toggle that cannot be told yet passes
 *  neither way. */
export function wvPpFilterKeeps(info: WvPpInfo, filters: WvPpFilters, stat: WvPpLibStat | null | undefined): boolean {
    const f: any = filters || {};
    const n: any = (f.not && typeof f.not === "object") ? f.not : {};
    for (const k of WV_PP_TOGGLES) {
        if (f[k] === true && wvPpToggleHolds(info, k, stat) !== true) return false;
        if (n[k] === true && wvPpToggleHolds(info, k, stat) !== false) return false;
    }
    for (const k of WV_PP_MENUS) {
        const have = menuValue(info, k);
        const inc = valuesOf(f[k]);
        if (inc.length && !inc.some((w) => valueIs(k, w, have))) return false;
        if (valuesOf(n[k]).some((w) => valueIs(k, w, have))) return false;
    }
    return true;
}

/** How many filters are on, included and excluded (a value filter counts
 *  each of its values): the funnel is marked active when there is one. */
export function wvPpFiltersCount(filters: WvPpFilters): number {
    const f: any = filters || {};
    let c = 0;
    for (const side of [f, f.not || {}]) {
        for (const k of WV_PP_TOGGLES) if (side[k] === true) c++;
        for (const k of WV_PP_MENUS) c += valuesOf(side[k]).length;
    }
    return c;
}

/** A value filter's state for `value` ("" = Unknown): "in", "out" or null. */
export function wvPpFilterValueState(filters: WvPpFilters, key: WvPpMenu, value: string): "in" | "out" | null {
    const f: any = filters || {};
    const same = (w: string) => (value === "" ? w === "" : w !== "" && valueIs(key, w, value));
    if (valuesOf(f[key]).some(same)) return "in";
    if (valuesOf(f.not && f.not[key]).some(same)) return "out";
    return null;
}

/** The filters after a click on a chip of the funnel (as every Weavero
 *  filter: lib/style.ts wvFilterTileRules' tri-state tiles): a click includes
 *  -- or, on an included chip, clears --; Alt+click excludes; on an excluded
 *  chip either clears (lib/tri-state.ts). A toggle: `value` null. A copy; `filters` is left as
 *  it is. */
export function wvPpFilterClick(filters: WvPpFilters, key: string, value: string | null, alt: boolean): WvPpFilters {
    const f: any = wvPpFiltersParse(filters);
    const n: any = f.not || {};
    if ((WV_PP_TOGGLES as readonly string[]).includes(key)) {
        const was = f[key] === true ? "in" : n[key] === true ? "out" : null;
        delete f[key]; delete n[key];
        const next = wvTriNext(was, alt);
        if (next) (next === "in" ? f : n)[key] = true;
    }
    else if ((WV_PP_MENUS as readonly string[]).includes(key) && typeof value === "string") {
        const k = key as WvPpMenu;
        const was = wvPpFilterValueState(f, k, value);
        const drop = (list: any) => valuesOf(list).filter((w) => !(value === "" ? w === "" : w !== "" && valueIs(k, w, value)));
        f[k] = drop(f[k]); n[k] = drop(n[k]);
        const next = wvTriNext(was, alt);
        if (next) (next === "in" ? f : n)[k].push(value);
        if (!f[k].length) delete f[k];
        if (!n[k].length) delete n[k];
    }
    if (Object.keys(n).length) f.not = n; else delete f.not;
    return f;
}

export interface WvPpNameHit { rec: WvPpRecord; match: "exact" | "initials" }
/** How the name `last`, `first` fits a record: its own name, else one of the other forms of it (`forms`). These are read whenever
 *  its own is not an EXACT fit, an initials fit too (MJT 2026-11-23: "A. L. Yarvell", variant "Alaric L. Yarvell", and the author
 *  "Yarvell, Alaric L." still got Add beside Show). A rejected form is never read. */
function nameFit(rec: WvPpRecord, forms: () => ReadonlyArray<{ last: string; first: string }>, last: string, first: string): "exact" | "initials" | null {
    let m = wvPpNameMatch(rec.last, rec.first, last, first);
    if (m !== "exact") for (const n of forms()) {
        const v = wvPpNameMatch(n.last, n.first, last, first);
        if (v === "exact") return v;
        if (v && !m) m = v;
    }
    return m;
}
const splitForms = (rec: WvPpRecord) => wvPpNameForms(rec).map((v) => wvPpSplitName(v));
const exactFirst = (out: WvPpNameHit[]): WvPpNameHit[] => out.sort((a, b) => (a.match === "exact" ? 0 : 1) - (b.match === "exact" ? 0 : 1));
/** The records whose name fits an author's, exact names first. */
export function wvPpFindByName(recs: readonly WvPpRecord[], last: string, first: string): WvPpNameHit[] {
    const out: WvPpNameHit[] = [];
    for (const rec of recs) { const match = nameFit(rec, () => splitForms(rec), last, first); if (match) out.push({ rec, match }); }
    return exactFirst(out);
}
/** wvPpFindByName for many authors at once: the same answers, each author compared with the records of their family name alone
 *  (two names that fit have one wvPpLastKey). For one drawing: a record changed since is read as it was. */
export function wvPpNameFinder(recs: readonly WvPpRecord[]): (last: string, first: string) => WvPpNameHit[] {
    const by = new Map<string, Set<number>>(), forms = recs.map(splitForms);
    recs.forEach((r, i) => { for (const n of [r, ...forms[i]]) { const k = wvPpLastKey(n.last, n.first), s = by.get(k); if (s) s.add(i); else by.set(k, new Set([i])); } });
    return (last, first) => {
        const out: WvPpNameHit[] = [];
        for (const i of by.get(wvPpLastKey(last, first)) || []) { const match = nameFit(recs[i], () => forms[i], last, first); if (match) out.push({ rec: recs[i], match }); }
        return exactFirst(out);
    };
}

/** The researchers the list shows: the chip (To check / Followed / All), the
 *  search (any order of the name's words, the variants too), every filter --
 *  all of them at once. `lib`: each researcher's items in your libraries, null
 *  while not counted (then nobody passes In your libraries). */
export function wvPpListFilter(records: WvPpRecord[], infos: Map<string, WvPpInfo>,
    opts: { show: string; q: string; filters: WvPpFilters; mode?: WvPpSearchMode; cname?: (code: string, fact?: string) => string },
    lib: Map<string, WvPpLibStat> | null): WvPpRecord[] {
    const fq = wvPpFold(opts.q || "");
    return records.filter((r) => {
        if (opts.show === "check" && !r.check) return false;
        if (opts.show === "followed" && !r.followed) return false;
        if (opts.show === "notes" && !wvPpHasNotes(r)) return false;
        if (fq) {
            // No mode named (a caller of before the modes): the names and the tags
            // (1.3.0-peoplenet.17: the search finds a researcher by a tag).
            const hay = opts.mode ? wvPpSearchHay(r, opts.mode, opts.cname)
                : wvPpFold([...wvPpOwnWords(r), ...wvPpNameForms(r, true), ...(r.tags || [])].join(" "));
            if (!wvPpHayHas(hay, fq)) return false;
        }
        const info = infos.get(r.id);
        return !info || wvPpFilterKeeps(info, opts.filters, lib ? lib.get(r.id) : null);
    });
}

// ---- the search ---------------------------------------------------------------

/** The Researchers search's modes, as the library's quick search has its own
 *  (Zotero's elements/quickSearchTextbox.js `_searchModes`, the mode kept in a
 *  pref): `name`, the names and their other forms -- what names a row, as
 *  Zotero's "Title, Creator, Year" --; `all`, every field and the notes, as
 *  Zotero's "All Fields & Tags": the names, the facts (position, institution,
 *  country, the PhD's, the web pages...), the identifiers, the links, the tags,
 *  the notes, the events, the contact details and the custom fields. `all` is the default, as Zotero's is "fields" (its updateMode):
 *  a note is found with no mode to pick (MJT 2026-12-22 08:12, "Having notes
 *  is nice. But the most important is that I can retrieve them easily"). */
export const WV_PP_SEARCH_MODES = ["name", "all"] as const;
export type WvPpSearchMode = typeof WV_PP_SEARCH_MODES[number];
export const WV_PP_SEARCH_MODE_DEFAULT: WvPpSearchMode = "all";
/** A stored mode read back: an unknown one is the default (Zotero's updateMode does the same). */
export function wvPpSearchModeOf(v: unknown): WvPpSearchMode {
    return v === "name" || v === "all" ? v : WV_PP_SEARCH_MODE_DEFAULT;
}

/** Whether the researcher has a note (anything but blanks). */
export function wvPpHasNotes(r: WvPpRecord): boolean {
    return !!(r && typeof r.notes === "string" && r.notes.trim());
}

/** The query's words, folded as the search folds them. */
export function wvPpSearchWords(q: string): string[] {
    return wvPpFold(q || "").split(" ").filter(Boolean);
}

/** Whether `hay` (folded) holds the folded query `fq`: whole, or each of its
 *  words as the start of one of hay's words ("lost dor" finds "Dorvin Lostrel"). */
export function wvPpHayHas(hay: string, fq: string): boolean {
    if (!fq) return true;
    if (hay.includes(fq)) return true;
    const words = hay.split(" ");
    return fq.split(" ").every((t) => words.some((w) => w.startsWith(t)));
}

/** Each record's folded text per mode, kept while the record is the same
 *  (its modified time, its note, its tags): a keystroke reads every record. */
const hayMemo = new WeakMap<WvPpRecord, { key: string; name: string; all: string }>();

/** What `r` is searched on in `mode`, folded: its name in both orders, then what every source of wvPpSearchSources
 *  reads, nothing else -- so that what matches can always be explained (wvPpHitSourcesOf). */
export function wvPpSearchHay(r: WvPpRecord, mode: WvPpSearchMode, cname?: (code: string, fact?: string) => string): string {
    // (Every save of an event, a contact detail or a custom field sets `modified`.)
    const key = String(r.modified || "") + "|" + String(r.notes || "") + "|" + (r.tags || []).join("|") + "|" + r.first + "|" + r.last;
    let m = hayMemo.get(r);
    if (!m || m.key !== key) {
        const text = (of: WvPpSearchMode) => {
            const parts = wvPpOwnWords(r);
            for (const s of wvPpSearchSources(r, of, cname)) parts.push(...s.read);
            return wvPpFold(parts.join(" "));
        };
        m = { key, name: text("name"), all: text("all") };
        hayMemo.set(r, m);
    }
    return mode === "name" ? m.name : m.all;
}

/** What the search found a researcher by, beside the name shown: another form of it, a fact (a link, an identifier...),
 *  a tag, a note, an event, a contact detail, a custom field. */
export type WvPpHitKind = "name" | "fact" | "tag" | "note" | "event" | WvPpContactKind | "custom";
/** One of them: its own label (an event's date; a contact detail's label when it is the user's words, not one of the
 *  offered ones; a custom field's name), "" when it has none, and its text on one line; `fact`: the fact's key. */
export interface WvPpHitSource { kind: WvPpHitKind; label: string; text: string; fact?: string }
/** A source as the search reads it: `read`, the texts it adds to what is searched; `full`: its text with what is
 *  searched but not in `text` (a country's code), for a word found there alone. */
export interface WvPpSearchSource extends WvPpHitSource { read: string[]; full?: string }
/** A reason a researcher is listed: the source, and the words of the search it explains. */
export interface WvPpHit extends WvPpHitSource { words: string[] }
/** The line under a found name, in the order of the text: the field's name ("" for a note, or when the words are in that
 *  name: it is then the text's start), the text before the first words found, in the pieces it is dropped by from its
 *  start (`more`: there was more before them, cut for good), and the text from those words on. `named`: `pre` is the start
 *  of the field's name, one piece. */
export interface WvPpHitLine { field: string; pre: string[]; more: boolean; named: boolean; hit: string; rest: WvPpHitPiece[] }
/** A piece of the text from the words found on; `open`: a closing bracket, and the piece of `pre` its opening one is in. */
export interface WvPpHitPiece { text: string; open?: number }

const oneLine = (s: string | undefined) => (s || "").replace(/\s+/g, " ").trim();

/** Everything the search reads of `r` in `mode` beside the name itself, the one list behind both the text searched
 *  (wvPpSearchHay) and the reasons given for a match (wvPpHitSourcesOf): a field added here is found and explained, a
 *  field not here is neither. `name`: the other forms of the name; `all`: also every fact in play, the events, the
 *  contact details, the custom fields, the tags and the note. A country is read by its code and by its name (`cname`,
 *  the list's own words for it), and a main field from zbMATH Open by its words as kept and as the page writes them. */
export function wvPpSearchSources(r: WvPpRecord, mode: WvPpSearchMode, cname?: (code: string, fact?: string) => string): WvPpSearchSource[] {
    const out: WvPpSearchSource[] = [];
    const add = (kind: WvPpHitKind, label: string, text: string, more?: Partial<WvPpSearchSource>) => { out.push({ kind, label, text, read: label ? [label, text] : [text], ...more }); };
    for (const f of wvPpNameForms(r, true).map(wvHanShown)) add("name", "", f, { fact: WV_PP_NAME_FACT });
    if (mode === "name") return out;
    for (const d of WV_PP_FACTS_LIVE) {
        if (d.key === WV_PP_NAME_FACT) continue;
        for (const s of wvPpShown(r, d.key)) {
            const v = String(s.value == null ? "" : s.value);
            if (!v) continue;
            let n = "";
            if (WV_PP_COUNTRY_FACTS.includes(d.key)) { try { n = cname ? cname(v) : wvPpCountryName(v, "en-US"); } catch (e) {} }
            else if (d.key === "topics" && cname && s.sources.includes("zbmath")) n = cname(v, d.key);
            if (n && n !== v) add("fact", "", n, { fact: d.key, read: [v, n], full: n + " (" + v + ")" });
            else add("fact", "", oneLine(v), { fact: d.key });
        }
    }
    for (const e of r.events || []) add("event", oneLine(e.date), [e.what, e.where, e.note, e.link].map(oneLine).filter(Boolean).join(", "));
    for (const c of r.contact || []) {
        const own = !(WV_PP_CONTACT_LABELS as readonly string[]).includes(c.label);
        add(c.kind, own ? oneLine(c.label) : "", oneLine(c.value));
    }
    for (const c of r.custom || []) add("custom", oneLine(c.label), oneLine(c.value));
    for (const t of r.tags || []) add("tag", "", oneLine(t));
    if (wvPpHasNotes(r)) add("note", "", oneLine(r.notes));
    return out;
}

const LETTER_END = /[\p{L}\p{N}]$/u;
/** Where each of `words` is in `text`, the start of a word first; inside one only when `loose`. */
function hitSpans(text: string, words: string[], loose: boolean): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    for (const w of words) {
        const spans = wvLfMarks(text, [wvLfFold(w)]);
        const at = spans.find(([a]) => !LETTER_END.test(text.slice(Math.max(0, a - 2), a))) || (loose ? spans[0] : undefined);
        if (at) out.push(at);
    }
    return out;
}

/** Whether `text` (folded) has the word `w` as wvPpHayHas finds it: as the start of a word, or, `loose`, anywhere. */
const hasWord = (text: string, w: string, loose: boolean): boolean => (loose ? text.includes(w) : (" " + text).includes(" " + w));

/** Why the search's `words` (wvPpSearchWords) list `r` in `mode`: the sources that hold the words `visible` -- what the
 *  row shows, its name and the columns that are on -- does not; none when all of them are in view. The source with the
 *  most of those words first, then the ones for the words it leaves; when equal, the user's own words (the note, an
 *  event, a contact detail, a custom field), then the order of wvPpSearchSources. A word is found as the search finds
 *  it: the start of a word; anywhere in it only when the whole query is what matched, as one run of letters. */
export function wvPpHitSourcesOf(r: WvPpRecord, words: string[], opts: { mode: WvPpSearchMode; visible: string[]; cname?: (code: string, fact?: string) => string }): WvPpHit[] {
    if (!words.length) return [];
    const hay = wvPpSearchHay(r, opts.mode, opts.cname);
    const loose = !words.every((w) => hasWord(hay, w, false));
    const seen = wvPpFold(opts.visible.join(" "));
    let left = Array.from(new Set(words)).filter((w) => !hasWord(seen, w, loose));
    if (!left.length) return [];
    const order: WvPpHitKind[] = ["note", "event"];
    const rank = (k: WvPpHitKind) => (order.includes(k) ? order.indexOf(k) : k === "name" || k === "fact" || k === "tag" ? 3 : 2);
    const list = wvPpSearchSources(r, opts.mode, opts.cname).map((s) => ({ s, text: wvPpFold(s.read.join(" ")) })).sort((a, b) => rank(a.s.kind) - rank(b.s.kind));
    const out: WvPpHit[] = [];
    while (left.length) {
        let best: WvPpSearchSource | null = null, got: string[] = [];
        for (const { s, text } of list) {
            const has = left.filter((w) => hasWord(text, w, loose));
            if (has.length > got.length) { best = s; got = has; }
        }
        if (!best) break;
        const { kind, label, text, fact, full } = best, short = wvPpFold(text);
        out.push({ kind, label, text: full && got.some((w) => !hasWord(short, w, loose)) ? full : text, ...(fact ? { fact } : {}), words: got });
        left = left.filter((w) => !got.includes(w));
    }
    return out;
}

/** The text before the words found, in the pieces it is dropped by: a word with the space before it, the last space
 *  alone; an address (someone@place, https://...) also before each of its signs, Chinese and Japanese before each
 *  character. */
function prePieces(pre: string): string[] {
    const out: string[] = [];
    for (const w of pre.match(/\s*\S+|\s+$/g) || []) {
        out.push(...w.split(/[@/]/.test(w) ? /(?<=[^@/.:])(?=[@/.:])/ : /(?<=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])/u));
    }
    return out;
}

/** Each closing bracket's opening one in `t`, by index. */
function bracketsOf(t: string): Map<number, number> {
    const out = new Map<number, number>(), open: number[] = [];
    for (let i = 0; i < t.length; i++) {
        if ("([{".includes(t[i])) open.push(i);
        else if (open.length && ")]}".indexOf(t[i]) === "([{".indexOf(t[open[open.length - 1]])) out.set(i, open.pop() as number);
    }
    return out;
}

/** The line under a name found by `s`, `field` its field's name as shown ("Email:"). What no longer fits the column is
 *  its drawing's (wvPpHitFit), so a text is only shortened here where no column would show more of it, on a word's edge
 *  with "…". Between two found words far apart only "…" stays: both are then in view in a narrower column. A closing
 *  bracket goes with its opening one. */
export function wvPpHitLineOf(s: WvPpHitSource, field: string, words: string[], max = 120): WvPpHitLine {
    const text = oneLine(s.text);
    const loose = wvPpFold(s.label ? s.label + " " + text : text).includes(words.join(" "));
    const named = !!s.label && hitSpans(s.label, words, loose).length > 0;
    const t = named ? oneLine(field + " " + text) : text;
    // Two found words side by side ("jet paper") are one.
    const hits: Array<[number, number]> = [];
    for (const [a, b] of hitSpans(t, words, loose).sort((x, y) => x[0] - y[0])) {
        const last = hits[hits.length - 1];
        if (last && a - last[1] <= 3) last[1] = Math.max(last[1], b);
        else hits.push([a, b]);
    }
    const start = hits.length ? hits[0][0] : 0;
    let from = 0;
    if (start > max) { const sp = t.indexOf(" ", start - max); from = sp >= 0 && sp < start - 1 ? sp : start - max; }
    const pre = !start ? [] : named ? [t.slice(0, start)] : prePieces(t.slice(from, start));
    const rest: WvPpHitPiece[] = [], kept: Array<[number, number]> = [], pairs = bracketsOf(t);
    const put = (x: string) => { const l = rest[rest.length - 1]; if (l && l.open === undefined) l.text += x; else rest.push({ text: x }); };
    const keep = (a: number, b: number) => {
        kept.push([a, b]);
        for (let i = a; i < b; i++) {
            const o = pairs.get(i);
            if (o === undefined || kept.some(([x, y]) => o >= x && o < y)) { put(t[i]); continue; }
            if (o >= start || (o < from && !named)) continue;
            let k = 0;
            for (let end = (named ? 0 : from) + pre[0].length; end <= o; end += pre[k].length) k++;
            rest.push({ text: t[i], open: k });
        }
    };
    let at = start;
    for (const [a, b] of hits) {
        if (a > at) { if (a - at > 12) put(" … "); else keep(at, a); }
        keep(a, b);
        at = b;
    }
    let end = t.length;
    if (end - at > max) { const sp = t.lastIndexOf(" ", at + max); end = sp > at ? sp : at + max; }
    keep(at, end);
    if (end < t.length) put("…");
    return { field: named ? "" : field, pre, more: from > 0 && !named, named, hit: hits.length ? t.slice(...hits[0]) : "", rest };
}

/** From which width of the line, in em, each part of `h` is drawn, `em` measuring a text: the field's name, each piece
 *  before the words found, and the "…" in the place of those left out (from, and up to). The words found and the "…" after
 *  them come first; then the field's name with "…"; then the pieces before the words, the nearest first, as long as they
 *  take no more than what follows. */
export function wvPpHitFit(h: WvPpHitLine, em: (text: string) => number): { name: number; pre: number[]; dots: [number, number] } {
    // A little more than measured: a small font's letters are rounded to its pixels.
    const w = (t: string) => em(t) * 1.02;
    const dots = w("…"), text = h.rest.map((p) => p.text).join(""), n = h.pre.length;
    const need = w(h.hit) + 0.3 + (text.length > h.hit.length ? dots : 0), all = w(text) + 0.3;
    const name = h.field ? w(h.field + " ") : 0;
    if (!n) return { name: name + need, pre: [], dots: [1, 0] };
    const from: number[] = [];
    let sum = 0;
    for (let k = n - 1; k >= 0; k--) from[k] = sum += w(h.pre[k]);
    if (h.named) return { name: 0, pre: [from[0] + need], dots: [1, 0] };
    const at = (k: number) => name + from[k] + Math.max(need, Math.min(all, from[k]));
    const whole = at(0) + (h.more ? dots : 0);
    // What stands between "…" and the words: "… Kumquat", "…@kumquat".
    const sign = /^[\s@/.:]+$/.test(h.pre[n - 1]);
    // An address does not seem to begin with the words found: "…@" comes before the field's name.
    const bare = /^[@/.:]+$/.test(h.pre[n - 1]) ? dots + from[n - 1] + need : 0;
    const low = name + dots + (sign ? from[n - 1] : 0) + need;
    return {
        name: Math.min(low, whole),
        pre: from.map((_, k) => (k ? Math.min(whole, k === n - 1 && sign ? bare || low : dots + at(k)) : whole)),
        dots: [bare || low, h.more ? 9999 : whole],
    };
}

/** The list in `sort`'s order (a copy). Unknown values last; ties, and an
 *  unknown sort, by last name then first name. */
export function wvPpListSort(records: WvPpRecord[], infos: Map<string, WvPpInfo>, sort: string, lib: Map<string, WvPpLibStat> | null, cmp: WvPpCompare = byCode): WvPpRecord[] {
    const byLast = (a: WvPpRecord, b: WvPpRecord) => cmp(sortName(a), sortName(b));
    // A key per record: null = unknown; numbers or strings compared as they come.
    type K = string | number | null;
    let key: ((r: WvPpRecord) => K) | null = null;
    let desc = false;
    const info = (r: WvPpRecord) => infos.get(r.id);
    switch (sort) {
        case "first": key = (r) => (wvPpFold(r.first) ? wvPpFold(r.first + " " + r.last) : null); break;
        case "added": key = (r) => r.created || null; desc = true; break;
        case "modified": key = (r) => r.modified || null; desc = true; break;
        case "items": key = (r) => { const s = lib && lib.get(r.id); return s ? s.n : null; }; desc = true; break;
        case "institution": key = (r) => { const i = info(r); return i && i.institution ? wvPpFold(i.institution) : null; }; break;
        case "phdYear": key = (r) => { const i = info(r); return i ? i.phdYear : null; }; break;
        case "birthYear": key = (r) => { const i = info(r); return i ? i.birthYear : null; }; break;
    }
    const list = records.slice();
    if (!key) return list.sort(byLast);
    const keys = new Map<string, K>(list.map((r) => [r.id, (key as (r: WvPpRecord) => K)(r)]));
    return list.sort((a, b) => {
        const x = keys.get(a.id) as K, y = keys.get(b.id) as K;
        if (x == null && y == null) return byLast(a, b);
        if (x == null) return 1;
        if (y == null) return -1;
        const c = typeof x === "string" && typeof y === "string" ? cmp(x, y) : x < y ? -1 : x > y ? 1 : 0;
        if (!c) return byLast(a, b);
        return desc ? -c : c;
    });
}

/** The researchers table's columns (MJT 2026-11-25, the Google Contacts design:
 *  "Name with initials avatar, Institution, Country, Papers in your libraries,
 *  PhD year; click a column title to sort"; the followed no longer come first,
 *  MJT 2026-12-20, wvPpTableSort). MJT 2026-12-02: the papers split by library -- `papers`,
 *  all of them, then `papersMine` (the user's own library) and `papersGroups`
 *  (group libraries); the total came last until 2026-12-22 (MJT 16:28: "It is
 *  not clear what those numbers do and how they differ?") --, and `advisor` (the PhD advisors, then the co-advisors). */
export const WV_PP_TABLE_COLS = ["name", "disagree", "institution", "country", "papers", "papersMine", "papersGroups", "phd", "advisor", "tags"] as const;
export type WvPpTableCol = typeof WV_PP_TABLE_COLS[number];
/** The default order before the total led its two parts (2026-12-22). */
const COLS_BEFORE_LED = "name disagree institution country papersMine papersGroups papers phd advisor tags";

/** A column that belongs beside another: where it goes in an order stored
 *  before it existed (wvPpColsOrder). `disagree` (MJT 2026-12-02: where the
 *  sources disagree, the "Sources disagree" view's own column) right after
 *  the name it explains. */
const COL_BESIDE: Partial<Record<WvPpTableCol, { of: WvPpTableCol; before: boolean }>> = {
    disagree: { of: "name", before: false },
    papersMine: { of: "papers", before: false },
    papersGroups: { of: "papersMine", before: false },
    advisor: { of: "phd", before: false },
};

/** A column's choices as `weavero.people.columns` keeps them (people-table.ts
 *  wvPpColsParse). `led`, on `papers`: the order was stored since the total comes before its two parts. */
export interface WvPpColPref { width?: number; ordinal?: number; sortDirection?: number; shown?: boolean; led?: boolean }

/** An ordinal for EVERY column, 0 to n - 1, from the stored ones (the pref
 *  `weavero.people.columns`, wvPpColsParse). Zotero's VirtualizedTable sorts
 *  its columns by `a.ordinal - b.ordinal` (virtualized-table.jsx, Columns'
 *  constructor): a column without one compares as NaN, and its place is then
 *  whatever the sort makes of an inconsistent comparator -- so none is left
 *  without. No ordinal stored: the default order. Else the stored order is
 *  kept (equal ordinals in the default order), and a column absent from it
 *  goes beside the column it belongs with (COL_BESIDE), else right after the
 *  nearest column before it in the default order: an order the user chose is
 *  never reshuffled by a column added since. An order stored before the total
 *  led its two parts (no `led`) that is the default of then was nobody's
 *  choice -- a width dragged stores every ordinal --: the default of now. */
export function wvPpColsOrder(stored: Record<string, WvPpColPref> | null | undefined): Record<string, number> {
    const cols: WvPpTableCol[] = WV_PP_TABLE_COLS.slice();
    const ord = (k: string): number | null => { const s = stored && stored[k]; return s && typeof s.ordinal === "number" && isFinite(s.ordinal) ? s.ordinal : null; };
    const order = cols.filter((k) => ord(k) != null).sort((a, b) => ((ord(a) as number) - (ord(b) as number)) || (cols.indexOf(a) - cols.indexOf(b)));
    if (!order.length) return Object.fromEntries(cols.map((k, i) => [k, i]));
    for (const k of cols) {
        if (order.includes(k)) continue;
        const beside = COL_BESIDE[k];
        let at = beside ? order.indexOf(beside.of) : -1;
        if (at >= 0) at += beside && beside.before ? 0 : 1;
        else {
            at = 0;
            for (let i = cols.indexOf(k) - 1; i >= 0; i--) {
                const j = order.indexOf(cols[i]);
                if (j >= 0) { at = j + 1; break; }
            }
        }
        order.splice(at, 0, k);
    }
    if (!(stored && stored.papers && stored.papers.led) && order.join(" ") === COLS_BEFORE_LED) return Object.fromEntries(cols.map((k, i) => [k, i]));
    return Object.fromEntries(order.map((k, i) => [k, i]));
}

/** An advisor's name as the Advisor column writes it, in the list's `order`:
 *  the record's (`target`) when the advisor is in Researchers, else the link's
 *  `value` split into last and first names -- as the page's Links rows and the
 *  lineage tree write a link (wvPpNameTextAs). One order for both: a value kept
 *  as its source wrote it ("Sievert Grosswind") sorted first names among the
 *  last names of the others ("Lostrel, Dorvin"). */
export function wvPpAdvisorName(target: { last: string; first: string } | null, value: string, order: WvPpNameOrder): string {
    const v = String(value || "").replace(/\s+/g, " ").trim();
    return (target ? wvPpNameAs(target, order) : wvPpNameTextAs(v, order)) || v;
}

/** The Advisor column's text: the advisors' names as shown, "; " between
 *  them (a name may hold a comma: "Lostrel, Dorvin"). */
export function wvPpAdvisorText(names: string[]): string {
    return (names || []).map((s) => String(s || "").replace(/\s+/g, " ").trim()).filter(Boolean).join("; ");
}

/** The Advisor column's sort key: the first advisor's shown text, folded as
 *  the Name column's (case, accents and punctuation aside); null without an
 *  advisor (sorted last either way, wvPpTableSort). */
export function wvPpAdvisorSortKey(names: string[]): string | null {
    for (const s of names || []) {
        const k = wvPpFold(String(s || ""));
        if (k) return k;
    }
    return null;
}

/** The table's order: by `col` -- up or down, a researcher without the value
 *  last either way, ties by name. Following a researcher does not move it: the
 *  column title alone orders the rows, as in Zotero's items list (MJT
 *  2026-12-20 21:40, "The stars to follow should not affect the order driven
 *  by the column headers"; the followed ones had come first since 2026-11-25).
 *  `countryName` gives a country code's name (sorted by name, not code);
 *  `advisors` each researcher's advisors as the table writes them (the
 *  Advisor column's sort; without it nobody has one); `disagree` each
 *  researcher's Disagreement text (wvPpConflictText), the same way. */
export function wvPpTableSort(records: WvPpRecord[], infos: Map<string, WvPpInfo>, col: string, dir: "asc" | "desc",
    lib: Map<string, WvPpLibStat> | null, countryName?: (code: string) => string, advisors?: Map<string, string[]> | null,
    disagree?: Map<string, string> | null, cmp: WvPpCompare = byCode): WvPpRecord[] {
    const name = sortName;
    type K = string | number | null;
    const info = (r: WvPpRecord) => infos.get(r.id);
    const keyOf = (r: WvPpRecord): K => {
        const i = info(r);
        switch (col) {
            case "institution": return i && i.institution ? wvPpFold(i.institution) : null;
            case "country": return i && i.country ? wvPpFold(countryName ? countryName(i.country) || i.country : i.country) : null;
            case "papers": { const s = lib && lib.get(r.id); return s && s.n ? s.n : null; }
            case "papersMine": { const s = lib && lib.get(r.id); return s && s.mine ? s.mine : null; }
            case "papersGroups": { const s = lib && lib.get(r.id); return s && s.groups ? s.groups : null; }
            case "advisor": { const a = advisors && advisors.get(r.id); return a ? wvPpAdvisorSortKey(a) : null; }
            // The Disagreement column: by its text as shown.
            case "disagree": { const t = disagree && disagree.get(r.id); return t ? wvPpFold(t) || null : null; }
            case "phd": return i && i.phdYear ? i.phdYear : null;
            // The Tags column (hidden by default): by the tags, A to Z.
            case "tags": return r.tags && r.tags.length ? r.tags.map((t) => t.toLowerCase()).sort().join(", ") : null;
            default: return name(r) || null;
        }
    };
    const keys = new Map<string, K>(records.map((r) => [r.id, keyOf(r)]));
    const sign = dir === "desc" ? -1 : 1;
    return records.slice().sort((a, b) => {
        const x = keys.get(a.id) as K, y = keys.get(b.id) as K;
        if (x == null || y == null) {
            if (x != null) return -1;
            if (y != null) return 1;
        }
        else if (x !== y) {
            const c = typeof x === "string" && typeof y === "string" ? cmp(x, y) : x < y ? -1 : 1;
            if (c) return c * sign;
        }
        return cmp(name(a), name(b));
    });
}

/** A capped list of the right pane (people-pane.ts): how many of `total` rows
 *  are drawn, and how many wait behind "N more". One row over the cap is drawn
 *  too: a "1 more" line would take the room of the row it hides. A cap that is
 *  no positive number caps nothing. */
export function wvPpCapped(total: number, cap: number): { shown: number; more: number } {
    const n = Math.max(0, Math.floor(Number(total) || 0));
    const c = Math.floor(Number(cap) || 0);
    if (!(c > 0) || n <= c + 1) return { shown: n, more: 0 };
    return { shown: c, more: n - c };
}

/** The details pane's floor (px): a stored width under it is no width. */
export const WV_PP_PANE_MIN = 200;

/** Whether a tab `width` px wide has no room for its details pane beside the list. The limit is the width Zotero stops a
 *  window with its own three panes at (zoteroPane.js updateLayoutConstraints: collections pane 200, none when collapsed;
 *  item pane 320; side navigation 37; items list 370), 927 px. `was`: it had no room until now; the pane is then given
 *  8 px more before it returns, so that a slow resize around the limit does not make it flicker. */
export function wvPpPaneNarrow(width: number, sideShut: boolean, was: boolean): boolean {
    return width < (sideShut ? 0 : 200) + 320 + 37 + 370 + (was ? 8 : 0);
}

/** The tab's panes as `weavero.people.pane` keeps them: the details pane's
 *  width (px, null: the default) and whether it is collapsed (`c`); whether
 *  the left pane is (`s`; MJT 2026-12-02, the library tab's two pane toggles). */
export interface WvPpPanePrefs { w: number | null; c: boolean; s: boolean }

/** `weavero.people.pane` (JSON), what is valid of it. */
export function wvPpPaneParse(json: unknown): WvPpPanePrefs {
    let o: { w?: unknown; c?: unknown; s?: unknown } | null = null;
    try { o = typeof json === "string" ? JSON.parse(json || "{}") : json; } catch (e) { o = null; }
    if (!o || typeof o !== "object") o = null;
    const w = o && typeof o.w === "number" && isFinite(o.w) && o.w >= WV_PP_PANE_MIN ? Math.round(o.w) : null;
    return { w, c: !!(o && o.c === true), s: !!(o && o.s === true) };
}

/** What `weavero.people.pane` holds for `p`: only what departs from the defaults. */
export function wvPpPaneStore(p: { w?: number | null; c?: boolean; s?: boolean }): { w?: number; c?: true; s?: true } {
    const out: { w?: number; c?: true; s?: true } = {};
    if (p.w) out.w = Math.round(p.w);
    if (p.c) out.c = true;
    if (p.s) out.s = true;
    return out;
}

/** What a link of the Researchers tab shows under the pointer (people.ts
 *  _wvPeopleLinkTip): for an item your libraries hold (`items`, how many the
 *  link names) its card, and no title beside it; else a title -- what the link
 *  says about itself (`text`: a source's status and date), then its address.
 *  An item's address that names nothing any more stays, as all there is to say. */
export function wvPpLinkTip(url: string | null | undefined, items: number, text?: string | null): { card: boolean; title: string } {
    if (items > 0) return { card: true, title: "" };
    const t = String(text || "").trim();
    const u = String(url || "").trim();
    return { card: false, title: t && u ? t + " — " + u : t || u };
}

// ---- Zotero's font size and density (View > Font Size, Density) ------------------------
// Zotero.UIProperties writes on each registered root `font-size: <pref>rem`,
// `--zotero-font-size` (the same) and the attribute `zoteroUIDensity`
// (xpcom/uiProperties.js); the tab's root is one (people.ts, lib/ui-roots.ts).

/** A font size drawn for Zotero's default (13 px = 1rem at Font Size 1.00), as
 *  CSS that follows Zotero's setting: a share of --zotero-font-size, which the
 *  registered root hands down -- not `em`, which compounds through nested
 *  sizes. Outside a registered root it falls back to the default. */
export function wvPpEm(px: number): string {
    const base = "var(--zotero-font-size, 1rem)";
    return px === 13 ? base : "calc(" + base + " * " + Number((px / 13).toFixed(4)) + ")";
}

/** Zotero's `fontSize` pref (a string, "1.00" by default) as a factor: 1 when
 *  it says nothing, kept within what a row and an avatar can follow. */
export function wvPpFontScale(pref: unknown): number {
    const n = Number(pref);
    return n > 0 && isFinite(n) ? Math.min(2, Math.max(0.7, n)) : 1;
}

/** The table's row height (px): the taller of the avatar (26 px at the default
 *  size, 2 em, with 2 px above and below) and one line of text (`textH`:
 *  VirtualizedTable's measure, taken at Zotero's default size) with the row's
 *  14 px, both at Zotero's font size; 6 px more when the density is
 *  comfortable, as Zotero's own rows (virtualized-table.jsx _getRowHeight:
 *  11 px against 5). At the defaults: the 30 px it always was. */
export function wvPpRowHeight(textH: number, fontSize: unknown, density: unknown): number {
    const k = wvPpFontScale(fontSize);
    const text = Number(textH) > 0 ? Number(textH) : 16;
    return Math.max(Math.round(26 * k) + 4, Math.round(text * k) + 14) + (density === "comfortable" ? 6 : 0);
}

/** Up to two initials for the avatar: the first name's and the last name's; a name in Chinese characters, its family name. */
export function wvPpInitials(last: string, first: string): string {
    const han = wvHanInitials(last);
    if (han) return han;
    const ch = (s: string) => { const m = /\p{L}/u.exec(String(s || "")); return m ? m[0].toUpperCase() : ""; };
    return (ch(first) + ch(last)) || "?";
}

/** A menu chip's entries: each value present (a country by its name in
 *  `locale`, a decade as "1960"), how many researchers have it, then the
 *  unknown ones (value and label ""). Values by label, decades in order. */
export function wvPpMenuValues(records: WvPpRecord[], infos: Map<string, WvPpInfo>, key: WvPpMenu, locale?: string): Array<{ value: string; label: string; count: number }> {
    const got = new Map<string, { value: string; label: string; count: number }>();
    let unknown = 0;
    for (const r of records) {
        const i = infos.get(r.id);
        const v = i ? menuValue(i, key) : "";
        if (!v) { unknown++; continue; }
        const k = isText(key) ? wvPpFold(v) : v.toUpperCase();
        const e = got.get(k);
        if (e) e.count++;
        else got.set(k, { value: v, label: key === "country" || key === "phdCountry" ? wvPpCountryName(v, locale) : v, count: 1 });
    }
    const list = [...got.values()];
    if (key === "birth" || key === "phd") list.sort((a, b) => Number(a.value) - Number(b.value));
    else list.sort((a, b) => a.label.localeCompare(b.label, locale || undefined, { sensitivity: "base" }));
    if (unknown) list.push({ value: "", label: "", count: unknown });
    return list;
}

/** The filters stored in `weavero.people.filters` (JSON), what is valid of
 *  them: a toggle `true`; a value filter its values, each once (people3's one
 *  string read as one value); the same under `not`, for what is excluded. A
 *  value both included and excluded stays included. */
export function wvPpFiltersParse(json: any): WvPpFilters {
    let o: any = null;
    try { o = typeof json === "string" ? JSON.parse(json || "{}") : json; } catch (e) { o = null; }
    const side = (s: any): WvPpFilterSet => {
        const out: WvPpFilterSet = {};
        if (!s || typeof s !== "object" || Array.isArray(s)) return out;
        for (const k of WV_PP_TOGGLES) if (s[k] === true) out[k] = true;
        for (const k of WV_PP_MENUS) {
            const vals: string[] = [];
            for (const v of valuesOf(s[k])) if (!vals.some((w) => (v === "" ? w === "" : w !== "" && valueIs(k, w, v)))) vals.push(v);
            if (vals.length) out[k] = vals;
        }
        return out;
    };
    const out: WvPpFilters = side(o);
    const not: any = side(o && o.not);
    for (const k of WV_PP_TOGGLES) if (not[k] && (out as any)[k]) delete not[k];
    for (const k of WV_PP_MENUS) {
        if (!not[k] || !(out as any)[k]) continue;
        not[k] = not[k].filter((v: string) => wvPpFilterValueState(out, k, v) !== "in");
        if (!not[k].length) delete not[k];
    }
    if (Object.keys(not).length) out.not = not;
    return out;
}

// ---- the library index ----------------------------------------------------------

/** The creators of your libraries by folded last name (wvPpLastKey), and the items each
 *  creator is on: (item, authored, thesis, mine -- the item is in the user's
 *  own library, not a group's). Built from one read of the creators and one
 *  of the item creators (people.ts _wvPeopleLibIndexBuild). */
export interface WvPpLibIndex {
    byLast: Map<string, Array<{ cid: number; last: string; first: string }>>;
    items: Map<number, Array<[number, boolean, boolean, boolean]>>;
}

export function wvPpLibIndexNew(): WvPpLibIndex { return { byLast: new Map(), items: new Map() }; }

/** One creator into the index. */
export function wvPpLibIndexCreator(ix: WvPpLibIndex, cid: number, last: string, first: string): void {
    const k = wvPpLastKey(last, first);
    if (!k) return;
    let a = ix.byLast.get(k);
    if (!a) { a = []; ix.byLast.set(k, a); }
    a.push({ cid, last: String(last || ""), first: String(first || "") });
}

/** One item creator into the index (a creator's role on an item:
 *  `authored` -- the item type's primary creator, or author --, whether the
 *  item is a thesis, and `mine`: whether it is in the user's own library --
 *  told by the caller, this file knows no Zotero). */
export function wvPpLibIndexPair(ix: WvPpLibIndex, cid: number, item: number, authored: boolean, thesis: boolean, mine: boolean): void {
    let a = ix.items.get(cid);
    if (!a) { a = []; ix.items.set(cid, a); }
    a.push([item, authored, thesis, mine]);
}

/** The index of `creators` and `pairs` at once (the specs; the module adds
 *  row by row while it reads). A pair without `mine` is a group library's. */
export function wvPpLibIndexBuild(creators: Array<{ id: number; last: string; first: string }>,
    pairs: Array<{ cid: number; item: number; authored: boolean; thesis: boolean; mine?: boolean }>): WvPpLibIndex {
    const ix = wvPpLibIndexNew();
    for (const c of creators || []) wvPpLibIndexCreator(ix, c.id, c.last, c.first);
    for (const p of pairs || []) wvPpLibIndexPair(ix, p.cid, p.item, !!p.authored, !!p.thesis, !!p.mine);
    return ix;
}

/** The creators of the index whose name fits the researcher's -- their own
 *  name and every other form of it not rejected (people4), exactly or by
 *  initials (wvPpNameMatch: a NAME match, as the Publications section's "items
 *  of your libraries with an author of this name") -- but never a creator
 *  written exactly as a form the user rejected ("Thoranel, M." may be someone
 *  else). */
export function wvPpLibCreatorsOf(rec: { last: string; first: string; variants?: string[]; lines?: WvPpLine[] }, ix: WvPpLibIndex): number[] {
    const names: Array<{ last: string; first: string }> = [{ last: rec.last, first: rec.first }];
    for (const v of wvPpNameForms(rec)) names.push(wvPpSplitName(v));
    const refused = new Set(wvPpRejectedForms(rec).map(wvPpFormKey));
    const cids = new Set<number>();
    for (const n of names) {
        for (const c of ix.byLast.get(wvPpLastKey(n.last, n.first)) || []) {
            if (cids.has(c.cid)) continue;
            if (refused.size && refused.has(wvPpNameKey(c.last, c.first))) continue;
            if (wvPpNameMatch(c.last, c.first, n.last, n.first)) cids.add(c.cid);
        }
    }
    return [...cids];
}

/** How the creators of your libraries that are the researcher write the name
 *  (people4, the Other names row's "your items"): "Last, First" of each
 *  creator wvPpLibCreatorsOf finds, each form once, at most `max`. */
export function wvPpLibFormsOf(rec: { last: string; first: string; variants?: string[]; lines?: WvPpLine[] }, ix: WvPpLibIndex, max?: number): string[] {
    const want = new Set(wvPpLibCreatorsOf(rec, ix));
    const out: string[] = [];
    const seen = new Set<string>();
    // Only the last names the researcher goes by: never a scan of the index.
    const lasts = new Set([rec, ...wvPpNameForms(rec).map(wvPpSplitName)].map((n) => wvPpLastKey(n.last, n.first)));
    for (const lk of lasts) {
        for (const c of ix.byLast.get(lk) || []) {
            // A creator on no item (left in the table after its items went) writes nothing.
            if (!want.has(c.cid) || !(ix.items.get(c.cid) || []).length) continue;
            const v = [String(c.last || "").trim(), String(c.first || "").trim()].filter(Boolean).join(", ");
            const k = wvPpFormKey(v);
            if (!k || seen.has(k)) continue;
            seen.add(k);
            out.push(v);
            if (max && out.length >= max) return out;
        }
    }
    return out;
}

/** A researcher's items in your libraries: the items whose creator by their
 *  name AUTHORED them, and how many of those are theses. `all`: every item
 *  with such a creator, any role (the Publications section's fallback).
 *  `mine` and `groups` split those same items by library; `groups` is what
 *  is left of `n`, so the two always add up to it. */
export function wvPpLibStatOf(rec: { last: string; first: string; variants?: string[]; lines?: WvPpLine[] }, ix: WvPpLibIndex, all?: boolean): WvPpLibStat {
    const items = new Set<number>(), theses = new Set<number>(), own = new Set<number>();
    for (const cid of wvPpLibCreatorsOf(rec, ix)) {
        for (const [item, authored, thesis, mine] of ix.items.get(cid) || []) {
            if (!authored && !all) continue;
            items.add(item);
            if (thesis && authored) theses.add(item);
            if (mine) own.add(item);
        }
    }
    return { n: items.size, thesis: theses.size, mine: own.size, groups: items.size - own.size, items: [...items] };
}
