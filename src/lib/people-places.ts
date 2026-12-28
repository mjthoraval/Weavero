// Where a researcher worked, as a history (affdates140; the Weavero master, 2026-12-22 18:48). The dates are ORCID's, the
// researcher wrote them; the years OpenAlex read in their papers only on a place the user kept: they lag a job by a year or two,
// and a co-author's address or a slip of the reading makes a year of its own.
//
// Read from what the cache already holds (`raw.orcid`, `raw.openalex`, the works): no request. Nothing here is a value of the
// record: the display (one function of its own) and the user's word on a place are elsewhere. Pure.
//
// The two numbers below were measured on five public researchers, 2026-12-22 (25 places their ORCID record or Wikipedia
// states): two years or more keeps 21 of the 25 and 23 others, every place 25 and 101.
//
// Which places are affiliations (pplook141, MJT 2026-12-23 21:50: "Only show the data that you are sure of"): those a record
// about the person states (ORCID, INSPIRE, or an institution of the record), and those the user typed or kept. A publisher that
// gives the whole paper's list to each of its authors makes a co-author's place theirs, so one that OpenAlex alone read in the
// papers is never shown, however many papers name it. It still helps to tell that a grant is theirs (`wvPpPlaceNames`), where
// one or two papers, or one year, are not enough (`few`, placesure141).

import { wvPpCountryOf, wvPpOrcidAffs } from "./people-sources";
import { wvDegreeOf } from "./people-degree";
import { WvPostState, wvPostState } from "./people-when";
import { wvPpCacheOf } from "./people-asked";
import { wvPpInspireNearest, wvPpOrgKey, wvPpRorId } from "./people-org";
import { WvPpInspirePost, wvPpInspireCareer } from "./people-inspire";
import { WvPpLine, WvPpRecord, wvPpFact, wvPpGroups, wvPpIds, wvPpMatchLines, wvPpOnlyPapers, wvPpSame, wvPpShown, wvPpTheirLines, wvPpToday } from "./people-record";

/** A gap of more than this many years between two papers starts another period. */
const GAP = 2;
/** Fewer different years than this in the papers, and no other source: `few`. */
const ENOUGH = 2;
/** So many papers in their latest year alone are a move, not a co-author's place. Before it they can be a namesake's. */
const MOVED = 3;
/** Fewer papers than this, even of different years, are more often a co-author's place, a namesake's or a slip of the reading. Measured
 *  on 24 public authors against their ORCID records (placesure141, 2026-12-24): of the places two years let through, it takes away
 *  13 of the 49 wrong ones, 4 of the 43 ORCID does not settle, and 3 of the 57 right ones, all three named by ORCID itself. */
const PAPERS = 3;

/** A period: its first and last year; null where the source gives none, and as the end of what still runs. */
export type WvPpSpan = [number | null, number | null];
/** A post held there, as ORCID words it. `now`: it runs today; its end may be written, and still to come. */
export interface WvPpPlaceJob { role: string; from: number | null; to: number | null; now: boolean }

export interface WvPpPlace {
    name: string;
    /** Its ROR id and its OpenAlex ids ("I…"), when known. */
    ror: string;
    oa: string[];
    /** An ISO 3166-1 code, "" when no source gives one. */
    country: string;
    /** Whose place it is: ORCID's as soon as ORCID has it. */
    source: "orcid" | "openalex" | "inspire";
    /** Its periods, the oldest first, and the years alone beside a longer one (for the tooltip). */
    runs: WvPpSpan[];
    lone: number[];
    /** The years are those of papers, not the researcher's. */
    inPapers: boolean;
    /** The years of their papers from there, whoever dates the place: for the tooltip. */
    seen: Array<[number, number]>;
    jobs: WvPpPlaceJob[];
    /** ORCID: a post there runs today. */
    now: boolean;
    /** ORCID: every post there has ended. Never said from papers, nor from a PhD: they may have stayed. */
    over: boolean;
    /** Where they took their PhD, ORCID giving no post there. A post INSPIRE gives there, and papers from there past the PhD, are a
     *  place of their own, of the same name. */
    phd: boolean;
    /** With `phd`: the degree is another doctor's one ("Doctor of Medicine"), as ORCID prints it: this, never "PhD". */
    degree?: string;
    /** Not enough to be an affiliation: OpenAlex alone names it, in one paper or one year (see `wvPpPlaces`). */
    few: boolean;
    /** As little as `few`, but nothing better is known: who has few papers, or left all the others on ORCID. */
    weak: boolean;
    /** The listed place it is the wide parent of (a society, for its institute): not beside it. "" for none. */
    part: string;
    /** How many of the works listed name it, by year. */
    byYear: Record<number, number>;
    papers: number;
}

/** What is read: ORCID's record and OpenAlex's profiles as they answered, and the works kept (`at`: the OpenAlex ids of the
 *  places the researcher's own line on it names, `atAll` those every author has). `thisYear`: a paper dated after it, not out
 *  yet, counts as this year's. `today`: "YYYY-MM-DD", the posts' day. `vouched`: the places another source names. */
export interface WvPpPlacesInput {
    orcid?: unknown; inspire?: readonly WvPpInspirePost[]; openalex?: readonly unknown[]; thisYear?: number; today?: string;
    works?: ReadonlyArray<{ year: number | null; at?: readonly string[]; atAll?: readonly string[] }> | null;
    vouched?: ReadonlyArray<{ name: string; ror: string }>;
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? v as Record<string, unknown> : {});
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(obj) : []);
const text = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const year = (v: unknown): number | null => { const n = Number(v); return Number.isInteger(n) && n > 1000 && n < 3000 ? n : null; };
const orcidYear = (d: unknown): number | null => year(obj(obj(d).year).value);
const oaId = (v: unknown): string => { const m = /(?:^|\/)(I\d+)$/.exec(text(v)); return m ? m[1] : ""; };

/** Years as periods, and those alone beside a longer one: 1996, 1998, 2000, 2002, 2017 are 1996-2002 and, apart, 2017. */
export function wvPpYearRuns(years: readonly number[]): { runs: Array<[number, number]>; lone: number[] } {
    const all: Array<[number, number]> = [];
    for (const y of [...new Set(years)].sort((a, b) => a - b)) {
        const last = all[all.length - 1];
        if (last && y - last[1] <= GAP) last[1] = y;
        else all.push([y, y]);
    }
    const long = all.some((r) => r[1] > r[0]);
    return { runs: long ? all.filter((r) => r[1] > r[0]) : all, lone: long ? all.filter((r) => r[1] === r[0]).map((r) => r[0]) : [] };
}

/** Periods that touch, or overlap, joined; the oldest first. `now`: without an end. An unknown start stays one of its own unless another covers its end. */
function joined(spans: ReadonlyArray<{ from: number | null; to: number | null; now: boolean }>): WvPpSpan[] {
    const end = (s: WvPpSpan) => (s[1] === null ? Infinity : s[1]);
    const out: WvPpSpan[] = [];
    // A post with neither year says nothing of when.
    const known = spans.filter((s) => s.from !== null || s.to !== null).sort((a, b) => (a.from ?? a.to ?? 0) - (b.from ?? b.to ?? 0));
    for (const s of known) {
        if (s.from === null) continue;
        const last = out[out.length - 1], span: WvPpSpan = [s.from, s.now ? null : s.to ?? s.from];
        if (last && s.from <= end(last) + 1) { if (end(span) > end(last)) last[1] = span[1]; }
        else out.push(span);
    }
    for (const s of known) {
        const to = s.to;
        if (s.from !== null || to === null || out.some((x) => (x[0] ?? to) <= to && to <= end(x) && (x[0] !== null || x[1] === to))) continue;
        out.push([null, to]);
    }
    return out.sort((a, b) => (a[0] ?? a[1] ?? 0) - (b[0] ?? b[1] ?? 0));
}

const blank = (name: string, source: WvPpPlace["source"]): WvPpPlace => ({ name, ror: "", oa: [], country: "", source, runs: [], lone: [], inPapers: false, seen: [],
    jobs: [], now: false, over: false, phd: false, few: false, weak: false, part: "", byYear: {}, papers: 0 });

/** A name without its little words: ORCID's "University of Illinois at Urbana-Champaign" is OpenAlex's "University of Illinois
 *  Urbana-Champaign". For the history alone: "Sources disagree" keeps wvPpOrgKey. */
const plain = (name: string): string => { const k = wvPpOrgKey(name); return k.split(" ").filter((w) => !/^(at|of|in|the|and|de|du|des|la|le)$/.test(w)).join(" ") || k; };

/** The place of `ps` that `name` or `ror` is: by the ROR id when both have one and they agree, else by the name. */
const find = (ps: readonly WvPpPlace[], name: string, ror: string): WvPpPlace | undefined =>
    (ror && ps.find((p) => p.ror === ror)) || ps.find((p) => plain(p.name) === plain(name) && !(ror && p.ror));

/** A place of its own beside `p`, the PhD taken there: the same institution, another time. */
const beside = (p: WvPpPlace, source: WvPpPlace["source"]): WvPpPlace => Object.assign(blank(p.name, source), { ror: p.ror, oa: p.oa, country: p.country });

/** INSPIRE's post `j` is the PhD's own time: within its years, or said without any and over. */
function duringPhd(j: WvPpInspirePost, p: WvPpPlace): boolean {
    if (j.from === null && j.to === null) return !j.now;
    const [from, to] = p.runs[0] || [null, null];
    return !j.now && to !== null && (j.to ?? j.from ?? Infinity) <= to && (from === null || j.from === null || j.from >= from);
}

/** What still runs first, then what ended last, then what began last. */
function newest(a: WvPpPlace, b: WvPpPlace): number {
    const last = (p: WvPpPlace) => (p.now ? Infinity : Math.max(0, ...p.runs.map((r) => r[1] ?? r[0] ?? 0)));
    const first = (p: WvPpPlace) => Math.max(0, ...p.runs.map((r) => r[0] ?? 0));
    const cmp = (x: number, y: number) => (x === y ? 0 : y - x);   // Infinity - Infinity is no number
    return cmp(last(a), last(b)) || cmp(first(a), first(b));
}

/** Its last year, Infinity while it runs; 0 when nobody dates it. */
const lastOf = (p: WvPpPlace): number => (p.now ? Infinity : Math.max(0, ...p.runs.map((r) => r[1] ?? r[0] ?? 0)));

/** Which of `out` have too little to be an affiliation. `years`: each one's in the papers; `all`: how many of its papers have it
 *  on every author's line; `up`: the wider institutions of each (OpenAlex's lineage); `sure`: named by another source. */
function weigh(out: readonly WvPpPlace[], years: ReadonlyMap<WvPpPlace, readonly number[]>, all: ReadonlyMap<WvPpPlace, number>, up: ReadonlyMap<WvPpPlace, ReadonlySet<string>>,
    sure: (p: WvPpPlace) => boolean, works: WvPpPlacesInput["works"]): void {
    const count = (p: WvPpPlace) => new Set(years.get(p) || []).size;
    const last = Math.max(0, ...[...years.values()].flat());
    const read = out.filter((p) => p.source === "openalex" && !sure(p));
    for (const p of read) {
        const n = count(p), carried = all.get(p) || 0;
        p.few = n < ENOUGH ? !((years.get(p) || []).includes(last) && p.papers - carried >= MOVED)
            // Fewer papers than years are only some of them: the years then say.
            : p.papers < PAPERS && p.papers >= n;
    }
    // A wide parent: only where the listed ones under it account for it. A university is the parent of its joint centre too.
    const has = (p: WvPpPlace, w: { at?: readonly string[] }) => (w.at || []).some((id) => p.oa.includes(id));
    for (const p of read) {
        const under = out.filter((x) => x !== p && !x.few && p.oa.some((id) => up.get(x)?.has(id)));
        if (!under.length) continue;
        const covered = new Set(under.flatMap((x) => years.get(x) || []));
        const own = p.papers >= count(p) ? (works || []).filter((w) => has(p, w) && !under.some((x) => has(x, w))).length : (years.get(p) || []).some((y) => !covered.has(y)) ? ENOUGH : 0;
        if (own < ENOUGH) { p.part = under[0].name; p.few = false; }
    }
    // Nothing better: who has few papers keeps their only places; who left the others, on ORCID, the last one named since.
    const good = out.filter((p) => !p.few && !p.part && !p.phd), left = Math.max(0, ...good.filter((p) => p.over).map(lastOf));
    if (good.some((p) => !p.over && lastOf(p) >= left)) return;
    const since = out.filter((p) => p.few && lastOf(p) >= left), newestYear = Math.max(0, ...since.map(lastOf));
    for (const p of since) if (!good.length || lastOf(p) === newestYear) { p.few = false; p.weak = true; }
}

/** The history: what still runs first, then what ended last; the places without enough behind them after all the others. */
export function wvPpPlaces(from: WvPpPlacesInput | null | undefined): WvPpPlace[] {
    const { orcid, inspire, openalex, works, thisYear, vouched, today = wvPpToday() } = from || {};
    const upToNow = (y: number): number => Math.min(y, thisYear || y);
    const out: WvPpPlace[] = [];
    const put = (name: string, ror: string, source: WvPpPlace["source"]): WvPpPlace => {
        const had = find(out, name, ror);
        const p = had || blank(name, source);
        if (!had) out.push(p);
        if (!p.ror) p.ror = ror;
        return p;
    };
    // ORCID: the posts, then the PhD.
    const fromOrcid = (e: Record<string, unknown>): WvPpPlace | null => {
        const org = obj(e.organization), name = text(org.name);
        if (!name) return null;
        const p = put(name, wvPpRorId(obj(org["disambiguated-organization"])["disambiguated-organization-identifier"]), "orcid");
        if (!p.country) p.country = wvPpCountryOf(obj(org.address).country);
        return p;
    };
    const spans = new Map<WvPpPlace, Array<{ from: number | null; to: number | null; now: boolean; state: WvPostState }>>();
    for (const e of list(wvPpOrcidAffs(orcid, "employments", "employment-summary"))) {
        const p = fromOrcid(e);
        if (!p) continue;
        const from = orcidYear(e["start-date"]), to = orcidYear(e["end-date"]), state = wvPostState(e, today);
        spans.set(p, [...(spans.get(p) || []), { from, to, now: !e["end-date"], state }]);
        if (text(e["role-title"])) p.jobs.push({ role: text(e["role-title"]), from, to, now: state === "now" });
    }
    for (const e of [...list(wvPpOrcidAffs(orcid, "educations", "education-summary")), ...list(wvPpOrcidAffs(orcid, "qualifications", "qualification-summary"))]) {
        const kind = wvDegreeOf(e["role-title"]), p = kind ? fromOrcid(e) : null;
        // At one institution, the PhD before another degree.
        if (!p || spans.has(p) || (kind === "own" && p.phd && !p.degree)) continue;
        p.phd = true;
        if (kind === "own") p.degree = text(e["role-title"]); else delete p.degree;
        p.runs = joined([{ from: orcidYear(e["start-date"]), to: orcidYear(e["end-date"]), now: false }]);
    }
    for (const [p, ss] of spans) {
        p.runs = joined(ss);
        p.now = ss.some((s) => s.state === "now");
        p.over = ss.every((s) => s.state === "past");
        p.jobs.sort((a, b) => Number(b.now) - Number(a.now) || (b.to ?? b.from ?? 0) - (a.to ?? a.from ?? 0));
    }
    // OpenAlex: every place of every profile of theirs, its years put together.
    const years = new Map<WvPpPlace, number[]>(), up = new Map<WvPpPlace, Set<string>>();
    for (const a of (Array.isArray(openalex) ? openalex : []).flatMap((x: unknown) => list(obj(x).affiliations))) {
        const i = obj(a.institution), name = text(i.display_name), id = oaId(i.id);
        const ys = (Array.isArray(a.years) ? a.years : []).map(year).filter((y): y is number => y !== null).map(upToNow);
        if (!name || !ys.length) continue;
        const p = out.find((x) => id && x.oa.includes(id)) || put(name, wvPpRorId(i.ror), "openalex");
        if (id && !p.oa.includes(id)) p.oa.push(id);
        if (!p.country) p.country = wvPpCountryOf(i.country_code);
        years.set(p, [...(years.get(p) || []), ...ys]);
        const wide = (Array.isArray(i.lineage) ? i.lineage : []).map(oaId).filter((x) => x && x !== id);
        up.set(p, new Set([...(up.get(p) || []), ...wide]));
    }
    // INSPIRE's career, for who lists no post on ORCID: a curator's dates, before those of papers. Its short names are
    // OpenAlex's long ones where they can be told to be.
    const posts = new Map<WvPpPlace, WvPpPlace>();
    if (!spans.size) {
        const dated = new Map<WvPpPlace, WvPpInspirePost[]>();
        for (const j of inspire || []) {
            let p = wvPpInspireNearest(j.name, out)[0] || put(j.name, "", "inspire");
            // ORCID has only the PhD there: a post there is said all the same (facts141).
            if (p.source === "orcid") {
                if (j.phd || duringPhd(j, p)) continue;
                const post = posts.get(p) || beside(p, "inspire");
                if (!posts.has(p)) { posts.set(p, post); out.push(post); }
                p = post;
            }
            p.source = "inspire";
            dated.set(p, [...(dated.get(p) || []), j]);
        }
        for (const [p, all] of dated) {
            const held = all.filter((j) => !j.phd);
            p.phd = !held.length;
            p.runs = joined(p.phd ? all : held);
            p.jobs = held.map((j) => ({ role: j.role, from: j.from, to: j.to, now: j.now }));
            p.now = held.some((j) => j.now);
        }
    }
    const ofYear = new Map<WvPpPlace, (y: number) => boolean>(), again = new Set<WvPpPlace>();
    for (const [p0, all] of Array.from(years)) {
        let p = p0, ys = all;
        // The last year of the PhD's papers. A PhD without one, beside a post: they are the post's.
        const post = posts.get(p0), done = p.phd && p.runs.length ? p.runs[0][1] : null, end = done !== null ? done + GAP : post ? 0 : null;
        if (end !== null) {
            const after = all.filter((y) => y > end);
            if (after.length) {
                const there = wvPpYearRuns(all.filter((y) => y <= end));
                p0.seen = there.runs; p0.lone = there.lone;
                ys = after;
                p = post || beside(p0, "openalex");
                if (!post) { out.push(p); again.add(p); }
                const wide = up.get(p0);
                if (wide) up.set(p, wide);
                years.set(p0, all.filter((y) => y <= end)); years.set(p, after);
                ofYear.set(p0, (y) => y <= end);
                ofYear.set(p, (y) => y > end);
            }
        }
        const r = wvPpYearRuns(ys);
        p.seen = r.runs; p.lone = r.lone;
        if (p.runs.length) continue;   // ORCID's dates stay ORCID's, INSPIRE's stay INSPIRE's
        p.runs = r.runs; p.inPapers = true;
    }
    // The papers of each place, by year: a work counts once for a place.
    const carried = new Map<WvPpPlace, number>();
    for (const w of works || []) {
        for (const p of out) {
            const its = ofYear.get(p), y = upToNow(w.year || 0);
            if (!(w.at || []).some((id) => p.oa.includes(id)) || (its && !its(y))) continue;
            p.papers++;
            if (y) p.byYear[y] = (p.byYear[y] || 0) + 1;
            if ((w.atAll || []).some((id) => p.oa.includes(id))) carried.set(p, (carried.get(p) || 0) + 1);
        }
    }
    // ORCID's studies and invitations, INSPIRE's posts and what the record has from elsewhere name a place too.
    const orcidNames = [["educations", "education-summary"], ["qualifications", "qualification-summary"], ["invited-positions", "invited-position-summary"]]
        .flatMap(([g, inner]) => list(wvPpOrcidAffs(orcid, g, inner))).map((e) => obj(e.organization))
        .map((o) => ({ name: text(o.name), ror: wvPpRorId(obj(o["disambiguated-organization"])["disambiguated-organization-identifier"]) }));
    const others = [...orcidNames, ...(vouched || [])].filter((o) => o.name);
    // A paper long after the PhD, from where it was taken: the PhD does not say they are there again.
    const sure = (p: WvPpPlace) => !again.has(p) && (others.some((o) => find([p], o.name, o.ror)) || [...(inspire || []), ...others].some((j) => wvPpInspireNearest(j.name, out).includes(p)));
    weigh(out, years, carried, up, sure, works);
    return out.sort((a, b) => Number(a.few) - Number(b.few) || newest(a, b));
}

/** The history of `rec` from what its look-up kept (the cache): the ORCID record and the OpenAlex profiles that are still
 *  theirs -- one the user said is another person's is not read. */
export function wvPpPlacesOf(rec: WvPpRecord, cache: { raw?: unknown; works?: unknown } | null | undefined, thisYear: number): WvPpPlace[] {
    const raw = obj(obj(cache).raw), profiles = obj(raw.openalex);
    const id = text(obj(obj(raw.orcid)["orcid-identifier"]).path);
    const works = obj(wvPpCacheOf(rec, cache)).works;
    const kept = rec.lines.find((l) => l.fact === "inspire" && l.status === "chosen");
    const not = rec.lines.filter((l) => l.fact === "inspire" && l.status === "rejected").map((l) => l.value);
    // What another source says of them, not what they typed (the row has it), nor what somebody else's record gave.
    const vouched = wvPpTheirLines(rec).filter((l) => (l.fact === "institution" || l.fact === "phd.institution") && l.source !== "openalex" && l.source !== "me" && l.status !== "rejected").map((l) => ({ name: l.value, ror: (l.ref && l.ref.ror) || "" }));
    return wvPpPlaces({ vouched, inspire: wvPpInspireCareer(raw.inspire, { orcid: wvPpIds(rec, "orcid")[0], bai: kept && kept.value, not }), orcid: !id || wvPpIds(rec, "orcid").includes(id) ? raw.orcid : null, openalex: wvPpIds(rec, "openalex").map((a) => profiles[a]).filter(Boolean),
        works: Array.isArray(works) ? works as WvPpPlacesInput["works"] : null, thisYear });
}

/** One line of the list. `kind`: "own" -- the user's word on Institution or Country, first --, "fact" -- one a source says and
 *  the history has not --, "place". `lines`: the record's, for the first two and for the user's word on a place. `papers`: its years
 *  are those of papers. */
export interface WvPpPlaceRow { kind: "own" | "fact" | "place"; fact: "institution" | "country" | "place"; name: string; country: string; years: string; papers: boolean; place: WvPpPlace | null; lines: WvPpLine[]; status: "" | "chosen" | "rejected" }

/** Periods as text: "2004–2010, 2019–". */
export const wvPpSpanText = (runs: readonly WvPpSpan[]): string => runs.map(([a, b]) => (b === null ? a + "–" : a === null || a === b ? String(b) : a + "–" + b)).join(", ");

/** What tells a place from the other one of its name. */
type WvPpPlaceKey = Pick<WvPpPlace, "name" | "ror" | "source"> & { phd?: boolean };
/** `l` is the user's word on place `p` of `places`: the PhD's or the post's, where both are at one institution. A line of before `as`
 *  does not say which: the PhD's when it is of the PhD's source. */
const isOn = (l: WvPpLine, p: WvPpPlaceKey, places: readonly WvPpPlaceKey[]): boolean => {
    const same = (x: WvPpPlaceKey) => l.fact === "place" && wvPpSame("place", l.value, x.name, l.ref, x.ror ? { ror: x.ror } : undefined);
    if (!same(p)) return false;
    if (l.as) return (l.as === "phd") === !!p.phd;
    const its = places.filter(same), phd = its.find((x) => x.phd);
    return !phd || its.length < 2 || (l.source === phd.source) === !!p.phd;
};

/** The user's word on place `p` of `places`, in `lines`. */
const wordOn = (lines: readonly WvPpLine[], p: WvPpPlace, places: readonly WvPpPlace[]): "" | "chosen" | "rejected" => {
    const said = lines.filter((l) => isOn(l, p, places));
    return said.some((l) => l.status === "rejected") ? "rejected" : said.some((l) => l.status === "chosen") ? "chosen" : "";
};

/** The list that stands for Institution and Country: the user's values, what the sources say and no history has, the history;
 *  the places removed last (the edit mode's). A name removed from Institution is in none. A place only papers name is there
 *  when the user kept it, and only then with its papers' years; the user's own years are always the ones shown. An institution of
 *  the record is where they work: never the PhD's line, which has its own (facts141). `all`: the whole history, where `places` is
 *  what some sources tell of it. */
export function wvPpPlaceRows(rec: WvPpRecord, places: readonly WvPpPlace[], all: readonly WvPpPlace[] = places): WvPpPlaceRow[] {
    const ror = (g: readonly WvPpLine[]) => (g.find((l) => l.ref && l.ref.ror) || { ref: undefined }).ref?.ror || "";
    const row = (r: Partial<WvPpPlaceRow> & Pick<WvPpPlaceRow, "kind" | "fact" | "name">): WvPpPlaceRow => ({ country: "", years: "", papers: false, place: null, lines: [], status: "", ...r });
    const shown = wvPpShown(rec, "institution");
    const own: WvPpPlaceRow[] = [], facts: WvPpPlaceRow[] = [];
    const taken = new Set<WvPpPlace>(), gone = new Set<WvPpPlace>(), sure = (p: WvPpPlace) => p.source !== "openalex";
    const years = (p: WvPpPlace) => (p.inPapers && sure(p) ? "" : wvPpSpanText(p.runs));
    const jobs = places.filter((p) => !p.phd), phds = places.filter((p) => p.phd);
    const order = wvPpFact("institution")!.prefer;
    for (const g of wvPpGroups(rec, "institution")) {
        const among = (ps: readonly WvPpPlace[]) => find(ps, g[0].value, ror(g)) || (g.every((l) => l.source === "inspire") && wvPpInspireNearest(g[0].value, ps)[0]) || null;
        const p = among(jobs);
        if (g.every((l) => l.status === "rejected")) { if (p) gone.add(p); continue; }
        const mine = g.some((l) => l.status === "chosen" || l.source === "me");
        if (!shown.some((s) => wvPpSame("institution", s.value, g[0].value, s.ref, g[0].ref)) || (p && sure(p) && !mine)) continue;
        if (p) taken.add(p);
        // Whoever names it but OpenAlex, which has its papers' years alone: these only where the user kept what the papers say.
        const named = g.filter((l) => l.source !== "openalex").sort((a, b) => order.indexOf(a.source) - order.indexOf(b.source)), typed = named.find((l) => l.source === "me" && l.years);
        const at = p && (sure(p) || (!named.length && g.some((l) => l.status === "chosen")) || wordOn(rec.lines, p, all) === "chosen") ? p : null, phd = among(phds);
        const said = g.some((l) => l.noYears) ? "" : (typed && typed.years) || (at && sure(at) && years(at)) || (named.find((l) => l.years) || { years: "" }).years || "";
        const read = said || named.length || g.some((l) => l.noYears) ? "" : (at && years(at)) || (g.find((l) => l.years) || { years: "" }).years || "";
        (mine ? own : facts).push(row({ kind: mine ? "own" : "fact", fact: "institution", name: g[0].value, country: (at || phd || { country: "" }).country, place: at, lines: g, status: mine ? "chosen" : "", years: said || read, papers: !!read }));
    }
    const lands = wvPpGroups(rec, "country").filter((g) => !g.every((l) => l.status === "rejected"));
    const myLands = lands.filter((g) => g.some((l) => l.status === "chosen" || l.source === "me"));
    const land = (g: WvPpLine[], kind: "own" | "fact") => row({ kind, fact: "country", name: "", country: g[0].value, lines: g, status: kind === "own" ? "chosen" : "" });
    // The user's country goes on their one institution; else it is a line of its own.
    if (own.length === 1 && myLands.length === 1) { own[0].country = myLands[0][0].value; own[0].lines = own[0].lines.concat(myLands[0]); }
    else for (const g of myLands) if (!own.some((r) => r.country === g[0].value)) own.push(land(g, "own"));
    const hist: WvPpPlaceRow[] = [], removed: WvPpPlaceRow[] = [];
    for (const p of places) {
        if (taken.has(p) || gone.has(p)) continue;
        const status = wordOn(rec.lines, p, all);
        if (!sure(p) && status !== "chosen") continue;
        (status === "rejected" ? removed : hist).push(row({ kind: "place", fact: "place", name: p.name, country: p.country, years: years(p), papers: p.inPapers && !!years(p), place: p, status }));
    }
    hist.sort((a, b) => newest(a.place!, b.place!));
    // A country no line has: said by a source alone.
    if (![...own, ...facts, ...hist].some((r) => r.country)) for (const g of lands) facts.push(land(g, "fact"));
    return [...own, ...facts, ...hist, ...removed];
}

/** The list on a page that shows some sources of data only (people-srcfilter.ts): `shown` is `rec` as they tell it, `pass`
 *  whether some of these sources are wanted. What the user removed stays removed, whoever said it. */
export function wvPpPlaceRowsBy(rec: WvPpRecord, shown: WvPpRecord, places: readonly WvPpPlace[], pass: (sources: readonly string[]) => boolean): WvPpPlaceRow[] {
    if (shown === rec) return wvPpPlaceRows(rec, places);
    const gone = ["institution", "country"].flatMap((f) => wvPpGroups(rec, f).filter((g) => g.every((l) => l.status === "rejected"))).flat();
    const lines = shown.lines.filter((l) => l.fact !== "place").concat(gone, rec.lines.filter((l) => l.fact === "place"));
    return wvPpPlaceRows({ ...shown, lines }, places.filter((p) => pass([p.source])), places);
}

/** The user's word on a place of `places`: "keep" (shown whatever its years), "reject" (out of the list, and a post out of all that
 *  is said of them: people-record.ts placesLeft), "restore" (as the sources say). */
export function wvPpPlaceAct(rec: WvPpRecord, p: WvPpPlaceKey, act: "keep" | "reject" | "restore", date: string, places: readonly WvPpPlaceKey[] = [p]): void {
    const ref = p.ror ? { ror: p.ror } : undefined;
    rec.lines = rec.lines.filter((l) => !isOn(l, p, places));
    if (act !== "restore") rec.lines.push({ fact: "place", value: p.name, source: p.source, status: act === "keep" ? "chosen" : "rejected", date, ...(p.phd === undefined ? {} : { as: p.phd ? "phd" as const : "post" as const }), ...(ref ? { ref } : {}) });
}

/** The user said this OpenAlex profile, or this ORCID iD, is another person's. */
export const wvPpNotTheirId = (l: WvPpLine): boolean => (l.fact === "openalex" || l.fact === "orcid") && l.status === "rejected";

/** The names of the places that can say a grant is theirs: the institutions of the record (the PhD's too) and the history's,
 *  the past ones too. Never one with too little behind it, a wide parent, nor one the user removed; one they kept is. */
export function wvPpPlaceNames(rec: WvPpRecord, places: readonly WvPpPlace[]): string[] {
    const is = (l: WvPpLine) => (p: WvPpPlace) => !!find([p], l.value, (l.ref && l.ref.ror) || "");
    // An institution they do not work at can be where they took their PhD.
    const no = places.filter((p) => wordOn(rec.lines, p, places) === "rejected" || (!p.phd && rec.lines.some((l) => l.fact === "institution" && l.status === "rejected" && is(l)(p))));
    // One the papers name is judged with the places.
    const said = wvPpMatchLines(rec).filter((l) => (l.fact === "institution" || l.fact === "phd.institution") && l.status !== "rejected" && !no.some((p) => p.phd === (l.fact === "phd.institution") && is(l)(p)) && !(wvPpOnlyPapers(l) && places.some(is(l))));
    const sure = places.filter((p) => !no.includes(p) && ((!p.few && !p.part) || wordOn(rec.lines, p, places) === "chosen"));
    return [...new Set([...said.map((l) => l.value), ...sure.map((p) => p.name)])];
}

/** Those names as the page has them: `shown`, the places it shows (as every line of the record writes them) and the PhD's;
 *  `all`, wvPpPlaceNames, with the ones only papers name. */
export function wvPpPlaceNamesBy(rec: WvPpRecord, places: readonly WvPpPlace[]): { shown: string[]; all: string[] } {
    const rows = wvPpPlaceRows(rec, places).filter((r) => r.name && r.status !== "rejected");
    const said = wvPpMatchLines(rec).filter((l) => l.fact === "institution" && l.status !== "rejected"
        && rows.some((r) => (r.place && find([r.place], l.value, (l.ref && l.ref.ror) || "")) || r.lines.some((x) => wvPpSame("institution", x.value, l.value, x.ref, l.ref))));
    return { shown: [...new Set([...rows.map((r) => r.name), ...said.map((l) => l.value), ...wvPpShown(rec, "phd.institution").map((x) => x.value)])], all: wvPpPlaceNames(rec, places) };
}
