// INSPIRE-HEP's author record (srcmore140; the Weavero master, 2026-12-22 18:34 and 19:33): the high-energy physics community's
// own curated record of a person -- a career with its years, the PhD advisor, their ids and page, their name in its characters.
// One request, by the ORCID iD or the INSPIRE id the user kept, on the user's click alone. Its terms
// (https://help.inspirehep.net/knowledge-base/terms-of-use/) forbid the download of e-mail addresses: the request names the
// fields it wants, and none of them is one. Never the record's own address, which cannot be told what to leave out. Pure.

import { WvPpLine, wvPpFormLines, wvPpFold, wvPpNameJoin, wvPpNormId } from "./people-record";
import { wvPpProfileId, wvPpProfileRead } from "./people-profiles";

const FIELDS = ["name", "ids", "control_number", "urls.value",
    "positions.institution", "positions.rank", "positions.start_date", "positions.end_date", "positions.current",
    "advisors.name", "advisors.degree_type", "advisors.hidden", "advisors.record"];
/** The records that carry the id: two at the most, one is enough to know. */
export const wvPpInspireUrl = (id: string): string =>
    "https://inspirehep.net/api/authors?q=" + encodeURIComponent("ids.value:" + id) + "&fields=" + FIELDS.join(",") + "&size=2";
/** A person's page there, by the number of their record; opened by the user's click alone. */
const page = (n: string): string => "https://inspirehep.net/authors/" + n;
/** The people there with an id, where the record's number is not known. */
export const wvPpInspireWeb = (bai: string): string => "https://inspirehep.net/authors?q=" + encodeURIComponent("ids.value:" + bai);

type Rec = Record<string, unknown>;

/** The answer as it may be read and kept: without an e-mail address, an abstract or keywords, should a record bring one all the
 *  same (MJT's acceptance of its terms, 2026-12-22 22:34: "no email address is ever kept or shown"). */
export function wvPpInspireKept(json: unknown): unknown {
    if (Array.isArray(json)) return (json as unknown[]).map(wvPpInspireKept).filter((v) => v !== undefined);
    if (typeof json === "string") return /[^\s@]@[^\s@]/.test(json) ? undefined : json;
    if (!json || typeof json !== "object") return json;
    const out: Rec = {};
    for (const [k, v] of Object.entries(json)) {
        if (/mail|abstract|keyword/i.test(k)) continue;
        const kept = wvPpInspireKept(v);
        if (kept !== undefined) out[k] = kept;
    }
    return out;
}

/** Whose record is wanted. `not`: the ids the user said are not them. */
export interface WvPpInspireBy { orcid?: string; bai?: string; not?: readonly string[] }

const obj = (v: unknown): Rec => (v && typeof v === "object" ? v as Rec : {});
const list = (v: unknown): Rec[] => (Array.isArray(v) ? (v as unknown[]).map(obj) : []);
const text = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
/** "2004", "2004-09", "2004-09-01". */
const year = (v: unknown): number | null => { const m = /^(1[5-9]\d\d|20\d\d)(?:-|$)/.exec(text(v)); return m ? Number(m[1]) : null; };
const idsOf = (m: Rec, schema: string): string[] => list(m.ids).filter((x) => x.schema === schema).map((x) => text(x.value));
const upper = (s: string): string => s.toUpperCase();

/** The one record that carries the very id asked for, and its id there. None when it says another ORCID iD, and none when two
 *  do: nobody could tell which. */
function theirs(json: unknown, by: WvPpInspireBy): { m: Rec; bai: string } | null {
    const got: Array<{ m: Rec; bai: string }> = [];
    for (const h of list(obj(obj(json).hits).hits)) {
        const m = obj(h.metadata);
        const bai = idsOf(m, "INSPIRE BAI").map((x) => wvPpNormId("inspire", x)).find(Boolean) || "";
        const orcids = idsOf(m, "ORCID").map((x) => wvPpNormId("orcid", x)).filter(Boolean);
        const is = by.bai ? upper(bai) === upper(by.bai) && (!by.orcid || !orcids.length || orcids.includes(by.orcid)) : !!by.orcid && orcids.includes(by.orcid);
        if (is && !(by.not || []).some((x) => bai && upper(x) === upper(bai))) got.push({ m, bai });
    }
    return got.length === 1 ? got[0] : null;
}

/** "Orme, Ada B." as it is said: "Ada B. Orme"; "Stonnel, Ira, Jr.": "Ira Stonnel Jr."; in Chinese characters the family name stays first. */
function spoken(name: string): string {
    const [last, first, ...rest] = name.split(",").map((x) => x.trim()).filter(Boolean);
    return [wvPpNameJoin(last || "", first || ""), ...rest].filter(Boolean).join(" ");
}

/** A post, or the PhD, of a career. `now`: INSPIRE says it runs. */
export interface WvPpInspirePost { name: string; role: string; phd: boolean; from: number | null; to: number | null; now: boolean }

/** INSPIRE's ranks, a short list of its own; the studies before the PhD are left out. */
const RANKS: Record<string, string> = { SENIOR: "Senior", JUNIOR: "Junior", STAFF: "Staff", VISITOR: "Visitor", POSTDOC: "Postdoc" };
const STUDIES = ["UNDERGRADUATE", "MASTER"];

const posts = (m: Rec): WvPpInspirePost[] => list(m.positions).filter((p) => text(p.institution) && !STUDIES.includes(text(p.rank))).map((p) => {
    const to = year(p.end_date);
    return { name: text(p.institution), role: RANKS[text(p.rank)] || "", phd: p.rank === "PHD", from: year(p.start_date), to, now: p.current === true && to === null };
});

/** The career INSPIRE records, in its order: the newest first. */
export function wvPpInspireCareer(json: unknown, by: WvPpInspireBy): WvPpInspirePost[] {
    const t = theirs(json, by);
    return t ? posts(t.m) : [];
}

/** What the record says of the person, every value suggested. Its ranks are no title of a post, and its prizes have no place
 *  on the page: both left out. */
export function wvPpFromInspire(json: unknown, by: WvPpInspireBy): WvPpLine[] {
    const t = theirs(json, by);
    if (!t) return [];
    const { m, bai } = t, n = typeof m.control_number === "number" ? String(m.control_number) : "";
    const url = n ? page(n) : "https://inspirehep.net/";
    const out: WvPpLine[] = [];
    const add = (fact: string, value: string, more: Partial<WvPpLine> = {}) => {
        if (value && !out.some((l) => l.fact === fact && l.value === value)) out.push({ fact, value, source: "inspire", url, status: "suggested", ...more });
    };
    add("inspire", bai);
    for (const x of idsOf(m, "ORCID")) add("orcid", wvPpNormId("orcid", x));
    for (const x of idsOf(m, "WIKIDATA")) add("wikidata", wvPpNormId("wikidata", x));
    for (const x of idsOf(m, "GOOGLESCHOLAR")) add("scholar", wvPpProfileId("scholar", x));
    const all = posts(m), now = all.find((p) => p.now && !p.phd), phd = all.find((p) => p.phd && p.to !== null) || all.find((p) => p.phd);
    if (now) add("institution", now.name, now.from ? { years: now.from + "–" } : {});
    if (phd) { add("phd.institution", phd.name); add("phd.year", phd.to === null ? "" : String(phd.to)); }
    for (const a of list(m.advisors)) {
        if (a.degree_type !== "phd" || a.hidden === true) continue;
        const r = /\/authors\/(\d+)$/.exec(text(obj(a.record).$ref));
        add("link.advisor", spoken(text(a.name)), r ? { page: page(r[1]) } : {});
    }
    for (const u of list(m.urls)) {
        const v = text(u.value);
        if (!/^https?:\/\/[^\s/]+/i.test(v)) continue;
        const p = wvPpProfileRead(v);
        if (p && p.id) add(p.key, p.id); else add("web", v);
    }
    const native = obj(m.name).native_names;
    out.push(...wvPpFormLines((Array.isArray(native) ? native : []).map(text).filter(Boolean), "inspire", url));
    return out;
}

/** `lines` without the institutions another source names already (`had`: the record's lines once this look-up is done, so an
 *  institution it takes away names nothing):
 *  INSPIRE writes them short in its own way ("Example U., Physics Dept."), and that is no disagreement. The user's word on one stands. */
export function wvPpInspireFills(lines: readonly WvPpLine[], had: readonly WvPpLine[]): WvPpLine[] {
    const named = new Set(had.filter((l) => l.source !== "inspire" && l.status !== "rejected").map((l) => l.fact));
    return lines.filter((l) => l.source !== "inspire" || l.status === "chosen" || l.status === "rejected" || !(l.fact === "institution" || l.fact === "phd.institution") || !named.has(l.fact));
}

const WORDS: Record<string, string> = { u: "university", inst: "institute", natl: "national", lab: "laboratory", coll: "college", tech: "technology", dept: "", dep: "", phys: "physics", sci: "science", acad: "academy" };
const SMALL = /^(?:the|of|for|in|at|and|de|du|des|la|le|les|der|di)$/;
const words = (s: string): string[] => [...new Set(wvPpFold(s).split(/[^\p{L}\p{N}]+/u).map((w) => WORDS[w] ?? w).filter((w) => w && !SMALL.test(w)))];
/** INSPIRE's short name of an institution and another source's long one are the same place's: all the words of one are in the
 *  other, one at least that names it. */
export function wvPpInspireSame(short: string, long: string): boolean {
    const a = words(short), b = words(long);
    const [few, many] = a.length <= b.length ? [a, b] : [b, a];
    return few.length > 1 && few.some((w) => !["university", "institute", "national", "laboratory", "college"].includes(w)) && few.every((w) => many.includes(w));
}
