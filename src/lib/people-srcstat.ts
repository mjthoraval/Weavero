// The Data Sources page's numbers (srcpage140, MJT 2026-12-22: "I need to have a big information page explaining all
// the different sources available and how they are used in Weavero", "including all statistics of where the data already
// included and what could still be used to complete the data"): for one researcher, what each source gave, the totals,
// and what is still missing with what could give it. ONE function (wvPsStats), pure: no Zotero, no DOM, no network, so
// that test/unit/people-srcstat.unit.ts can hold every number to a hand count. The page (modules/people-sources-page.ts)
// draws it.
//
// How things are counted:
//   - A source's values are its lines of the record that are not rejected, one per value: a value two sources give
//     counts once for EACH of them.
//   - The totals count each distinct value ONCE, in exactly one group: kept or typed by the user, else given by the
//     user's items alone, else confirmed, else suggested, else set aside for another value. The groups add up to `values`.
//   - Works, abstracts and citation figures are not values of the record (they live in the cache): counted apart. A paper
//     that OpenAlex lists and the user has counts for both: a source's count is what its filter shows (people-srcfilter.ts).
//   - Facts with no interface yet (`pending`) and lines read through an item that is not this person are left out, as on
//     the page (WV_PP_FACTS_LIVE, wvPpLiveLines).

import type { WvPpScholarCheck } from "./people-gscheck";
import { WV_PP_WORKS_MAX } from "./people-rest";
import { WV_PP_FACTS_LIVE, WvPpLine, WvPpRecord, wvPpFact, wvPpGroups, wvPpIds, wvPpLiveLines, wvPpScholarOf, wvPpShown } from "./people-record";

/** What a source gave, by kind; `typed`: what only the user gives, their contact details, custom fields and events. */
export const WV_PS_KINDS = ["ids", "names", "jobs", "phd", "birth", "web", "topics", "grants", "links", "typed", "other", "works", "preprints", "abstracts", "figures"] as const;
export type WvPsKind = typeof WV_PS_KINDS[number];

/** The kind of a fact, from its definition: a fact added later finds its place (`other` when it is none of these). */
export function wvPsKindOf(fact: string): WvPsKind {
    const d = wvPpFact(fact);
    if (d && d.id) return "ids";
    if (d && d.forms) return "names";
    if (d && d.link) return "links";
    if (fact === "position" || fact === "institution" || fact === "country") return "jobs";
    if (fact.startsWith("phd.")) return "phd";
    if (fact === "birth.year") return "birth";
    if (fact === "grant") return "grants";
    return fact === "web" || fact === "topics" ? fact : "other";
}

/** One publication, as the page's Publications list holds it: `oa` from OpenAlex (else an item of the user's by the
 *  author's name), its DOI, an abstract from OpenAlex or (`s2`) from Semantic Scholar, an abstract on the user's item, in
 *  a library; `s2No`: Semantic Scholar was asked for its abstract and has none. `talk`: its own link is a page of the APS
 *  meeting sites (aps140); `talkAbs`: its abstract is from there; `talkNo`: that page has none. `id`: OpenAlex's. `epmc`:
 *  where Europe PMC can be asked for its abstract ("MED/100", srcmore140); `epmcAbs`, `epmcNo`: the same two words for it;
 *  `epmcOld`: its abstract is from there and may lack a part (people-epmc.ts wvPpEpmcAbsOld): asked for again;
 *  `epmcOwn`: a work of its own, that OpenAlex does not list; `pre`: how many preprints of it Europe PMC lists. */
export interface WvPsWork { oa: boolean; doi: boolean; abs: boolean; itemAbs: boolean; inLib: boolean; s2?: boolean; s2No?: boolean; id?: string; talk?: boolean; talkAbs?: boolean; talkNo?: boolean; epmc?: string; epmcOwn?: boolean; epmcOld?: boolean; epmcAbs?: boolean; epmcNo?: boolean; pre?: number }

/** What a source answered the last time it was asked about this researcher: the day, and whether it gave anything. A
 *  source not in the table was never asked (no identifier to ask it by), or never answered. */
export type WvPsAsked = Record<string, { date: string; found: boolean }>;

/** A source's citation figures: how many, and the day they were read. */
export interface WvPsFigures { source: string; n: number; date: string }

/** A profile a source links to, for the user to confirm. */
export interface WvPsLink { user: string; url: string; sources: string[]; check?: WvPpScholarCheck | null }

export interface WvPsInput {
    rec: WvPpRecord;
    /** The day of the last lookup (YYYY-MM-DD or ISO), "" when never looked up. */
    looked: string;
    works: WvPsWork[];
    /** OpenAlex's own count of their works (it can be more than the works read). */
    worksCount: number;
    /** So many of their OpenAlex profiles the list was never read by, or its end is not known (lib/people-rest.ts). */
    worksLack?: number;
    worksOpen?: boolean;
    figures: WvPsFigures[];
    /** The Academic Family Tree's links of this person in the local extract; null: not in it, or no extract. */
    aft: { up: number; down: number; date: string; phd?: string } | null;
    /** What each source answered last (wvPsAsked). */
    asked: WvPsAsked;
    /** A sign that theses.fr or IdRef could know them (lib/people-sources.ts wvPpFranceSign). */
    france: boolean;
    /** The Google Scholar profiles a source links to (lib/people-sources.ts wvPpScholarLinks). */
    scholarLinks: WvPsLink[];
    /** The day Semantic Scholar was last asked for abstracts, "" when never. */
    absAsked: string;
    /** The day the APS meeting pages were last asked, "" when never. */
    talksAsked?: string;
    /** The day Europe PMC's list was read, and the day it was last asked for abstracts; "" when never. */
    epmcRead?: string;
    epmcAsked?: string;
    /** Its list was never read, and there is an ORCID iD to ask by. */
    epmcUnread?: boolean;
    /** The works were read by a version that did not keep their own link: a lookup may find talk pages. */
    linksUnread?: boolean;
    /** Every source, in the page's order. */
    order: readonly string[];
    /** The user's own sources: what they typed, their items, their alerts file. */
    local: readonly string[];
    /** Today, YYYY-MM-DD. */
    today: string;
    /** The services the user turned off (netset141): what they gave counts as before, and nothing is asked of them. */
    off?: readonly string[];
}

export interface WvPsSource { key: string; values: number; kinds: Array<{ kind: WvPsKind; n: number }>; date: string }
export interface WvPsTotals { values: number; chosen: number; items: number; confirmed: number; suggested: number; aside: number; rejected: number;
    works: number; worksOa: number; worksEpmc: number; worksItems: number; doi: number; abs: number; inLib: number }

export const WV_PS_GAPS = ["never", "old", "openalex", "orcid", "idref", "wikidata", "job", "phd", "birth", "advisor", "works", "scholar", "scholarCheck", "scholarFigures", "s2Figures", "abstracts", "worksMore", "worksLack", "worksOpen"] as const;
export type WvPsGapKey = typeof WV_PS_GAPS[number];
/** What the user can do about a gap: look them up again, type it, give, confirm (`scholarUse`) or read the Google Scholar
 *  profile, ask Semantic Scholar for figures or for abstracts; "talks": only Look Up What Is Missing asks it (aps140, and Europe PMC);
 *  "none" when nothing in Weavero can fill it. */
export type WvPsAct = "lookup" | "add" | "scholar" | "scholarUse" | "scholarRead" | "s2" | "s2abs" | "talks" | "rest" | "none";
/** `sources`: what could give it; `n`: how many (works); `ask`: how many of them can still be asked for; `no`: how many
 *  no source has, every one that can be asked having been; `fact`: what "add" adds; `vain`: `sources` were asked at the last lookup; `links`: the profiles to confirm; `talks`: how many have a talk page to read, `noTalk`: how many of `no` had one without
 *  an abstract, `talkDate`: the day; `epmc`, `noEpmc`, `epmcDate`: the same three for Europe PMC; `relook`: a lookup may find their talk pages, or
 *  Europe PMC's list; `aft`: the year the Academic Family Tree gives all the same (a PhD: the record has none, the tree's card
 *  shows this one). */
export interface WvPsGap { key: WvPsGapKey; sources: string[]; act: WvPsAct; n?: number; ask?: number; no?: number; date?: string; fact?: string; vain?: true; links?: WvPsLink[]; talks?: number; noTalk?: number; talkDate?: string; epmc?: number; noEpmc?: number; epmcDate?: string; relook?: true; aft?: string }

/** `empty`: the outside sources asked that gave nothing, each day with its sources (the newest first); `silent`: the ones
 *  not asked yet. */
export interface WvPsStats { sources: WvPsSource[]; empty: Array<{ date: string; sources: string[] }>; silent: string[]; totals: WvPsTotals; gaps: WvPsGap[] }

/** A lookup older than this is worth doing again. */
export const WV_PS_OLD_DAYS = 180;

/** What each gap's value can come from: the facts the parsers of lib/people-sources.ts write. */
const FROM: Record<string, string[]> = {
    openalex: ["openalex", "wikidata"], orcid: ["openalex", "idref", "wikidata"], idref: ["idref", "hal", "wikidata"], wikidata: ["wikidata", "idref"],
    job: ["orcid", "openalex", "idref"], phd: ["orcid", "thesesfr"], birth: ["wikidata", "idref"], advisor: ["thesesfr", "wikidata", "academictree"],
};
/** The sources a lookup asks, in its order (modules/people.ts _wvPeopleRefresh). */
export const WV_PS_LOOKUP = ["openalex", "orcid", "hal", "zbmath", "thesesfr", "idref", "wikidata", "epmc", "inspire", "anr"] as const;
/** The two sources that know people through their French thesis. */
const FRENCH: readonly string[] = ["thesesfr", "idref"];

const day = (d: unknown) => (typeof d === "string" && /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(0, 10) : "");
/** Whole days from `a` to `b` (YYYY-MM-DD). */
export function wvPsDays(a: string, b: string): number {
    const t = (s: string) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
    return day(a) && day(b) ? Math.round((t(b) - t(a)) / 86400000) : 0;
}

/** What a researcher's cache says each source answered: the table a lookup writes (`asked`), completed for a cache older
 *  than it (srcauto140) by what that lookup always kept or did -- the answers of ORCID, HAL and Wikidata are kept whole, and
 *  theses.fr, with IdRef through it, was asked whenever the record had an ORCID iD or an IdRef id. */
export function wvPsAsked(rec: WvPpRecord, cache: { date?: unknown; asked?: unknown; raw?: { orcid?: unknown; hal?: unknown; wikidata?: unknown } | null; s2?: { date?: unknown } | null; scholar?: { date?: unknown } | null } | null): WvPsAsked {
    const out: WvPsAsked = {};
    if (!cache) return out;
    const d = day(cache.date);
    if (d) {
        out.openalex = { date: d, found: true };
        if (cache.raw && cache.raw.orcid) out.orcid = { date: d, found: true };
        for (const k of ["hal", "wikidata"] as const) if (cache.raw && cache.raw[k]) out[k] = { date: d, found: wvPpLiveLines(rec).some((l) => l.source === k) };
        if (wvPpIds(rec, "orcid").length || wvPpIds(rec, "idref").length) {
            for (const k of FRENCH) out[k] = { date: d, found: wvPpLiveLines(rec).some((l) => l.source === k) };
        }
    }
    if (cache.s2 && cache.s2.date) out.s2 = { date: day(cache.s2.date), found: true };
    if (cache.scholar && cache.scholar.date) out.scholar = { date: day(cache.scholar.date), found: true };
    for (const [k, v] of Object.entries((cache.asked && typeof cache.asked === "object" ? cache.asked : {}) as Record<string, { date?: unknown; found?: unknown }>)) {
        const at = v ? day(v.date) : "";
        if (at && (!out[k] || at >= out[k].date)) out[k] = { date: at, found: !!v.found };
    }
    return out;
}

/** What a source was asked for in vain, as a researcher's cache keeps it: the works (`none`), the day of the last asking
 *  (`date`), and the day of each work asked before that one (`days`; none in a cache of before 2026-12-27). */
export interface WvPsNone { date?: unknown; none?: unknown; days?: unknown }
/** The works of `a` not to ask for again yet, each with the day it was asked for. */
function noneNow(a: WvPsNone | null | undefined, today: string): Map<string, string> {
    const out = new Map<string, string>(), days = (a && a.days && typeof a.days === "object" ? a.days : {}) as Record<string, unknown>;
    for (const x of a && Array.isArray(a.none) ? a.none : []) {
        const k = String(x), d = day(days[k]) || day(a!.date);
        if (d && wvPsDays(d, today) <= WV_PS_OLD_DAYS) out.set(k, d);
    }
    return out;
}
/** `was` after another asking, today: `none` asked in vain now, `got` found now. The others keep their own day: with one
 *  day for all, somebody looked up every few months was never asked about again (G42, 2026-12-27). */
export function wvPsNoneKeep(was: WvPsNone | null | undefined, none: Iterable<string>, got: { has(k: string): boolean }, today: string): { date: string; none: string[]; days?: Record<string, string> } {
    const all = noneNow(was, today);
    for (const k of all.keys()) if (got.has(k)) all.delete(k);
    for (const k of none) all.set(k, today);
    const old = [...all].filter(([, d]) => d !== today);
    return { date: today, none: [...all.keys()], ...(old.length ? { days: Object.fromEntries(old) } : {}) };
}

/** The DOIs (lower case) Semantic Scholar has no abstract for: asked, none given, and not so long ago that it is worth
 *  asking again. */
export function wvPsS2None(cache: { s2abs?: WvPsNone | null } | null, today: string): string[] {
    return [...noneNow(cache && cache.s2abs, today).keys()].map((d) => d.toLowerCase());
}

/** The works (OpenAlex ids) whose talk page has no abstract, the same way (aps140). */
export function wvPsTalksNone(cache: { aps?: WvPsNone | null } | null, today: string): string[] {
    return [...noneNow(cache && cache.aps, today).keys()];
}
/** The works ("MED/100") Europe PMC has no abstract of, the same way (srcmore140). */
export function wvPsEpmcNone(cache: { epmcabs?: WvPsNone | null } | null, today: string): string[] {
    return wvPsTalksNone(cache && { aps: cache.epmcabs }, today);
}
const epmcToAsk = (w: WvPsWork): boolean => (!w.abs || !!w.epmcOld) && !w.itemAbs && !!w.epmc && !w.epmcNo;
/** The works Look Up What Is Missing asks Europe PMC the abstracts of. */
export const wvPsEpmc = (works: readonly WvPsWork[]): string[] => works.filter(epmcToAsk).map((w) => String(w.epmc));
/** Without an abstract anywhere, with a talk page not read yet. */
const talkToRead = (w: WvPsWork): boolean => !w.abs && !w.itemAbs && !!w.talk && !w.talkNo;
/** The works whose talk page Look Up What Is Missing reads, by OpenAlex id. */
export const wvPsTalks = (works: readonly WvPsWork[]): string[] => works.filter((w) => talkToRead(w) && w.id).map((w) => String(w.id));

/** What one click on Look Up What Is Missing asks for the gaps shown, in order: the lookup when one of its sources
 *  could fill a gap (a Google Scholar profile too: ORCID and Wikidata may link one; the abstracts have their own requests, `relook` aside), the check of such a profile, Europe PMC's abstracts, Semantic Scholar's figures and
 *  abstracts, the APS meeting pages of the talks without one, the Google Scholar profile the user gave. Empty: nothing
 *  that can be asked is missing. */
export type WvPsStep = "lookup" | "rest" | "scholarCheck" | "epmcAbs" | "s2" | "s2abs" | "talks" | "scholarRead";
export function wvPsPlan(gaps: readonly WvPsGap[], off: readonly string[] = []): WvPsStep[] {
    const has = (a: WvPsAct) => gaps.some((g) => g.act === a);
    const out: WvPsStep[] = [];
    if (WV_PS_LOOKUP.some((k) => !off.includes(k)) && gaps.some((g) => g.act === "lookup" || (g.act === "scholar" && !(off.includes("orcid") && off.includes("wikidata"))) || g.relook || g.act !== "rest" && g.key !== "abstracts" && g.sources.some((s) => (WV_PS_LOOKUP as readonly string[]).includes(s)))) out.push("lookup");
    // The older works of a list read in part: a lookup reads them after its own.
    if (!off.includes("openalex") && !out.length && has("rest")) out.push("rest");
    // A profile to ask about whose page was not read yet: read, and compared with their publications (gscheck140).
    if (!off.includes("scholar") && gaps.some((g) => (g.links || []).some((l) => !l.check || l.check.none))) out.push("scholarCheck");
    if (gaps.some((g) => g.epmc)) out.push("epmcAbs");
    for (const a of ["s2", "s2abs"] as const) if (has(a)) out.push(a);
    if (gaps.some((g) => g.talks)) out.push("talks");
    if (has("scholarRead")) out.push("scholarRead");
    return out;
}

export function wvPsStats(inp: WvPsInput): WvPsStats {
    const { rec } = inp;
    const live = new Set(WV_PP_FACTS_LIVE.map((d) => d.key));
    const looked = day(inp.looked);

    // ---- what each source gave ----
    const by = new Map<string, { values: number; kinds: Map<WvPsKind, number>; date: string }>();
    const of = (key: string) => {
        let s = by.get(key);
        if (!s) { s = { values: 0, kinds: new Map(), date: "" }; by.set(key, s); }
        return s;
    };
    const add = (key: string, kind: WvPsKind, n: number, date: string) => {
        if (!n) return;
        const s = of(key);
        s.kinds.set(kind, (s.kinds.get(kind) || 0) + n);
        const d = day(date);
        if (d > s.date) s.date = d;
    };
    for (const l of wvPpLiveLines(rec)) {
        if (l.status === "rejected" || !live.has(l.fact)) continue;
        of(l.source).values++;
        add(l.source, wvPsKindOf(l.fact), 1, l.date || "");
    }
    add("me", "typed", (rec.contact || []).length + (rec.custom || []).length + (rec.events || []).length, "");
    const oa = inp.works.filter((w) => w.oa), extra = inp.works.filter((w) => !w.oa && w.epmcOwn), own = inp.works.filter((w) => !w.oa && !w.epmcOwn);
    add("openalex", "works", oa.length, looked);
    add("openalex", "abstracts", oa.filter((w) => w.abs && !w.s2 && !w.talkAbs && !w.epmcAbs).length, looked);
    // Every one it lists, itself or by a preprint of it: the rows its filter shows.
    add("epmc", "works", inp.works.filter((w) => w.epmc || w.epmcOwn || w.pre).length, inp.epmcRead || "");
    add("epmc", "preprints", inp.works.reduce((k, w) => k + (w.pre || 0), 0), inp.epmcRead || "");
    add("epmc", "abstracts", inp.works.filter((w) => w.abs && w.epmcAbs).length, inp.epmcAsked || "");
    add("s2", "abstracts", oa.filter((w) => w.abs && w.s2).length, inp.absAsked);
    add("aps", "abstracts", oa.filter((w) => w.abs && w.talkAbs).length, inp.talksAsked || "");
    add("items", "works", inp.works.filter((w) => w.inLib).length, "");
    for (const f of inp.figures) add(f.source, "figures", f.n, f.date);
    if (inp.aft) add("academictree", "links", inp.aft.up + inp.aft.down, inp.aft.date);
    const rank = (k: string) => { const i = inp.order.indexOf(k); return i < 0 ? inp.order.length : i; };
    const sources: WvPsSource[] = [...by.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([key, s]) => ({
        key, values: s.values, date: s.date,
        kinds: WV_PS_KINDS.filter((k) => s.kinds.has(k)).map((kind) => ({ kind, n: s.kinds.get(kind) as number })),
    }));
    // The outside sources that gave nothing: asked (with the day) or not asked yet. One that gave values the user
    // rejected, all of them, is neither. The APS meeting pages count only for someone who has talks there.
    const quiet = inp.order.filter((k) => !by.has(k) && !inp.local.includes(k) && (k !== "aps" || inp.works.some((w) => w.talk)));
    const isOff = (k: string) => !!inp.off && inp.off.includes(k);
    const silent = quiet.filter((k) => !inp.asked[k] && !isOff(k));
    const empty: WvPsStats["empty"] = [];
    for (const k of quiet) {
        const a = inp.asked[k];
        if (!a || a.found) continue;
        const e = empty.find((x) => x.date === a.date);
        if (e) e.sources.push(k); else empty.push({ date: a.date, sources: [k] });
    }
    empty.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

    // ---- the totals ----
    const t: WvPsTotals = { values: 0, chosen: 0, items: 0, confirmed: 0, suggested: 0, aside: 0, rejected: 0,
        works: inp.works.length, worksOa: oa.length, worksEpmc: extra.length, worksItems: own.length,
        doi: inp.works.filter((w) => w.doi).length, abs: inp.works.filter((w) => w.abs || w.itemAbs).length, inLib: inp.works.filter((w) => w.inLib).length };
    for (const d of WV_PP_FACTS_LIVE) {
        for (const g of wvPpGroups(rec, d.key)) {
            const ls = g.filter((l: WvPpLine) => l.status !== "rejected");
            if (!ls.length) { t.rejected++; continue; }
            t.values++;
            const has = (s: WvPpLine["status"]) => ls.some((l) => l.status === s);
            if (has("chosen")) t.chosen++;
            else if (ls.every((l) => l.status === "alternative")) t.aside++;
            else if (ls.every((l) => l.source === "items")) t.items++;
            else if (has("confirmed")) t.confirmed++;
            else t.suggested++;
        }
    }

    // ---- what is missing ----
    const gaps: WvPsGap[] = [];
    const old = !!looked && wvPsDays(looked, inp.today) > WV_PS_OLD_DAYS;
    const lookup = WV_PS_LOOKUP.filter((k) => !isOff(k));
    if (!looked && lookup.length) gaps.push({ key: "never", sources: lookup, act: "lookup" });
    else if (old && lookup.length) gaps.push({ key: "old", sources: lookup, act: "lookup" });
    // Looked up lately and still not there: asking the same sources again would not give it, the user can.
    const again = !looked || old;
    const none = (...facts: string[]) => facts.every((f) => !wvPpShown(rec, f).length);
    // theses.fr and IdRef only for someone with a tie to France (srcauto140): for anybody else they are no way to
    // complete anything, only two sources asked in vain (`empty`).
    const from = (key: WvPsGapKey) => FROM[key].filter((k) => (inp.france || !FRENCH.includes(k)) && !isOff(k));
    // After a recent lookup only the sources it really asked are said to have given nothing (`vain`): Wikidata is not
    // asked about someone without an identifier.
    const gap = (key: WvPsGapKey, fact: string) => {
        const all = from(key), vain = again ? [] : all.filter((k) => inp.asked[k]);
        gaps.push({ key, sources: vain.length ? vain : all, act: again && all.length ? "lookup" : "add", fact, ...(vain.length ? { vain: true as const } : {}) });
    };
    const noOa = none("openalex");
    // No identifier at all: a lookup lists the OpenAlex profiles of that name, to pick from, however recent the last one.
    if (noOa) gaps.push({ key: "openalex", sources: from("openalex"), act: !isOff("openalex") && (again || none("orcid", "idref", "wikidata")) ? "lookup" : "add", fact: "openalex" });
    if (none("orcid")) gap("orcid", "orcid");
    if (none("idref") && inp.france) gap("idref", "idref");
    if (none("wikidata")) gap("wikidata", "wikidata");
    if (none("position", "institution")) gap("job", "institution");
    if (none("phd.institution", "phd.year")) {
        gap("phd", "phd.institution");
        if (inp.aft && inp.aft.phd) gaps[gaps.length - 1].aft = inp.aft.phd;
    }
    if (none("birth.year")) gap("birth", "birth.year");
    if (none("link.advisor", "link.coadvisor") && !(inp.aft && inp.aft.up)) gap("advisor", "link.advisor");
    if (!oa.length && wvPpIds(rec, "openalex").length && !isOff("openalex")) gaps.push({ key: "works", sources: ["openalex"], act: "lookup" });
    // Not sure to be theirs (lib/people-gscheck.ts wvPpScholarAsks): the user is asked.
    if (inp.scholarLinks.length) gaps.push({ key: "scholarCheck", sources: ["scholar"], act: "scholarUse", links: inp.scholarLinks });
    else if (!wvPpScholarOf(rec)) gaps.push({ key: "scholar", sources: ["scholar"], act: "scholar" });
    else if (!inp.figures.some((f) => f.source === "scholar") && !isOff("scholar")) gaps.push({ key: "scholarFigures", sources: ["scholar"], act: "scholarRead" });
    // Semantic Scholar is asked through their OpenAlex works with a DOI: without one, no way to ask. Asked lately in
    // vain: no gap to fill, a source that has nothing (`empty`).
    const s2No = inp.asked.s2 && !inp.asked.s2.found && wvPsDays(inp.asked.s2.date, inp.today) <= WV_PS_OLD_DAYS;
    if (!inp.figures.some((f) => f.source === "s2") && !s2No && !isOff("s2") && oa.some((w) => w.doi)) gaps.push({ key: "s2Figures", sources: ["s2"], act: "s2" });
    const noAbs = inp.works.filter((w) => (!w.abs || !isOff("epmc") && epmcToAsk(w)) && !w.itemAbs);
    const ask = isOff("s2") ? 0 : noAbs.filter((w) => !w.abs && w.oa && w.doi && !w.s2No).length;
    const talks = noAbs.filter(talkToRead).length, noTalk = noAbs.filter((w) => w.talkNo).length;
    const epmc = isOff("epmc") ? 0 : noAbs.filter(epmcToAsk).length, noEpmc = noAbs.filter((w) => w.epmcNo).length;
    if (noAbs.length) {
        const more = (inp.epmcUnread && !isOff("epmc")) || (inp.linksUnread && !isOff("openalex") && noAbs.some((w) => !w.abs && w.oa && !w.doi)) ? { relook: true as const } : {};
        gaps.push(ask || talks || epmc ? { key: "abstracts", sources: [...(epmc ? ["epmc"] : []), ...(ask ? ["s2"] : []), ...(talks ? ["aps"] : [])], act: ask ? "s2abs" : "talks", n: noAbs.length, ...(ask ? { ask } : {}), ...(talks ? { talks } : {}), ...(epmc ? { epmc } : {}), ...more }
            : { key: "abstracts", sources: [], act: "none", n: noAbs.length, no: noAbs.filter((w) => w.s2No || w.talkNo || w.epmcNo).length, date: noAbs.some((w) => w.s2No) ? day(inp.absAsked) : "", ...(noTalk ? { noTalk, talkDate: day(inp.talksAsked) } : {}), ...(noEpmc ? { noEpmc, epmcDate: day(inp.epmcAsked) } : {}), ...more });
    }
    // One line for one button: a profile never read says more than how many older ones are left.
    if (oa.length && (inp.worksLack || inp.worksOpen) && oa.length < WV_PP_WORKS_MAX) gaps.push({ key: inp.worksLack ? "worksLack" : "worksOpen", sources: isOff("openalex") ? [] : ["openalex"], act: "rest", n: inp.worksLack || 0 });
    else if (oa.length && inp.worksCount > oa.length) gaps.push(oa.length >= WV_PP_WORKS_MAX ? { key: "worksMore", sources: [], act: "none", n: inp.worksCount - oa.length } : { key: "worksMore", sources: isOff("openalex") ? [] : ["openalex"], act: "rest", n: inp.worksCount - oa.length });
    return { sources, empty, silent, totals: t, gaps };
}
