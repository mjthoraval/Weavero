// Europe PMC's works of a researcher beside OpenAlex's (srcmore140; the Weavero master, 2026-12-22 18:33). Its list is asked
// for by the ORCID iD and kept apart in the cache (`cache.epmc`); it is joined to OpenAlex's when the page is drawn, so
// OpenAlex's title, year and journal stay what the user sees of a work both have. The rule, in this order:
//   1. the same DOI, else the same PubMed number: one work;
//   2. a PREPRINT whose title is the same as exactly one other listed work's, of its year or up to two years later, with an
//      author's surname in common and a title of four words or more: said inside that work, not a row and not counted. The
//      surname in common is nearly always the researcher's own, so the title does the work;
//   3. anything else, and any doubt: a row of its own.
// Measured on three public researchers, 2026-12-22: of 950 works 854 share a DOI and 2 a PubMed number; 53 share a title only,
// the ten read all preprints of a listed article; 41 are nowhere in OpenAlex's list. Pure.

import { wvPpFold, wvPpNormId } from "./people-record";
import type { WvPpWork } from "./people-sources";
import { wvTagRe } from "./tag-re";

/** A work as Europe PMC lists it, as the cache keeps it. */
export interface WvPpEpmcWork {
    /** Its database there ("MED", "PMC", "PPR"...) and its number in it: together, its page. */
    src: string;
    id: string;
    doi: string;
    pmid: string;
    title: string;
    year: number | null;
    venue: string;
    /** The authors as it writes them: "Wintle RS, Orme JA". */
    by: string;
    /** How many authors, when `by` is cut (kept since 2026-12-26; a list kept before has none). */
    n?: number;
    /** A preprint. */
    pre: boolean;
    /** For a work of its own: its abstract, once the user's click asked for it (Look Up What Is Missing), and the day. */
    abs?: string;
    absDate?: string;
    /** Kept whole (wvPpEpmcAbsOld). */
    absWhole?: boolean;
}

/** The newest first (its own order follows the date nearly, not quite); `upto`: those of the years up to that one, for the rest
 *  of a long list (awardscut141). */
export const wvPpEpmcListUrl = (orcid: string, upto?: number): string =>
    "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=" + encodeURIComponent('AUTHORID:"' + orcid + '"' + (upto ? " AND PUB_YEAR:[1000 TO " + upto + "]" : "")) + "&resultType=lite&pageSize=1000&sort=" + encodeURIComponent("P_PDATE_D desc") + "&format=json";
/** Its page on europepmc.org, opened by the user's click alone. */
export const wvPpEpmcPage = (w: Pick<WvPpEpmcWork, "src" | "id">): string => "https://europepmc.org/article/" + encodeURIComponent(w.src) + "/" + encodeURIComponent(w.id);

/** Its authors are cut here: a paper of a large collaboration has thousands. */
const BY_MAX = 600;
/** How many years after the preprint its article may be dated. */
const LATER = 2;
const WORDS = 4;

const str = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const NAMED: Record<string, string> = { lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", amp: "&" };
/** `t` with each `tag` replaced. Up to the last ">" only: after it, each "<" would be read to the text's end for nothing. */
const untag = (t: string, tag: RegExp, by: string): string => { const end = t.lastIndexOf(">") + 1; return t.slice(0, end).replace(tag, by) + t.slice(end); };
const BLOCK = wvTagRe("h\\d|p|br|div|sec|title|list|list-item"), INLINE = wvTagRe("i|b|u|em|strong|sup|sub|sc|span|a|tt|small|italic|bold|underline|inline-formula");
/** A title or an abstract as plain text: Europe PMC sends its markup, sometimes escaped ("&lt;i&gt;"). A "<" that opens none
 *  of its tags is text ("Re < 100", "0.01<p<0.05"). */
export function wvPpEpmcText(v: unknown): string {
    const text = str(v)
        .replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (m, d: string, h: string, n: string) => { const c = d ? Number(d) : h ? parseInt(h, 16) : 0; return n ? NAMED[n.toLowerCase()] ?? m : c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; });
    return untag(untag(text, BLOCK, " "), INLINE, "").replace(/\s+/g, " ").trim();
}

type Raw = Record<string, unknown>;
const rows = (json: unknown): Raw[] => {
    const r = (json as { resultList?: { result?: unknown } } | null)?.resultList?.result;
    return Array.isArray(r) ? r.filter((x): x is Raw => !!x && typeof x === "object") : [];
};
const digits = (v: unknown): string => (/^\d{1,9}$/.test(str(v)) ? str(v) : "");

/** The works of its answer, each once. null: not an answer of its search (nothing is kept then). */
export function wvPpEpmcWorks(json: unknown): WvPpEpmcWork[] | null {
    if (!Array.isArray((json as { resultList?: { result?: unknown } } | null)?.resultList?.result)) return null;
    const out: WvPpEpmcWork[] = [], had = new Set<string>();
    for (const r of rows(json)) {
        const title = wvPpEpmcText(r.title).replace(/\.$/, ""), src = str(r.source), id = str(r.id);
        if (!title || !/^[A-Z]{2,5}$/.test(src) || !/^[\w.-]+$/.test(id)) continue;
        const doi = wvPpNormId("doi", str(r.doi)) || str(r.doi).trim().toLowerCase(), pmid = digits(r.pmid) || (src === "MED" ? digits(id) : "");
        const keys = [src + "/" + id, ...(doi ? ["d" + doi] : []), ...(pmid ? ["p" + pmid] : [])];
        if (keys.some((k) => had.has(k))) continue;
        for (const k of keys) had.add(k);
        const y = Number(r.pubYear), venue = r.journalTitle || (r.bookOrReportDetails as { publisher?: unknown } | undefined)?.publisher;
        const by = wvPpEpmcText(r.authorString).replace(/\.$/, "");
        out.push({ src, id, doi, pmid, title, year: Number.isInteger(y) && y > 1000 && y < 3000 ? y : null, venue: wvPpEpmcText(venue),
            by: by.slice(0, BY_MAX), ...(by.length > BY_MAX ? { n: byOf({ by }).length } : {}), pre: src === "PPR" });
    }
    return out;
}

/** "Wintle RS" as names are written elsewhere: "RS Wintle"; a group's name as it is. */
const named = (a: string): { last: string; name: string } => { const m = /^(.+?)\s+(\p{Lu}[\p{Lu}-]{0,4})$/u.exec(a); return m ? { last: m[1], name: m[2] + " " + m[1] } : { last: a, name: a }; };
const byOf = (w: Pick<WvPpEpmcWork, "by">) => w.by.split(/,\s*/).map((a) => a.trim()).filter(Boolean);
export const wvPpEpmcAuthors = (w: WvPpEpmcWork): string[] => byOf(w).map((a) => named(a).name);

const titleKey = (t: string): string => wvPpFold(t).replace(/ /g, "");
const doiKey = (d: string): string => d.trim().toLowerCase();
/** An author of `w` in common with `names` ("Juniper A. Orme"): by the surname, the last words of a name. */
const share = (w: WvPpEpmcWork, names: readonly string[]): boolean => {
    const ls = byOf(w).map((a) => wvPpFold(named(a).last)).filter(Boolean);
    return names.some((n) => { const f = wvPpFold(n); return ls.some((l) => f === l || f.endsWith(" " + l)); });
};

/** What Europe PMC adds to a listed work: its PubMed number, the preprints of it, and where its abstract can be asked for
 *  ("MED/100": the work itself there, never a preprint of it). */
export interface WvPpEpmcOn { pmid?: string; pre?: WvPpEpmcWork[]; at?: string }
/** `on`: by OpenAlex work id. `extra`: the works of their own, in Europe PMC's order; `pre` of one of them, by "src/id". */
export interface WvPpEpmcJoined { on: Map<string, WvPpEpmcOn>; extra: WvPpEpmcWork[]; preOf: Map<string, WvPpEpmcWork[]> }

/** `works` with `list` joined. `hidden`: the DOI of a work the user said is not theirs; it stays hidden. `works`' `pmid` is
 *  OpenAlex's own, when its look-up kept it. */
export function wvPpEpmcJoin(works: ReadonlyArray<Pick<WvPpWork, "id" | "doi" | "title" | "year" | "authors"> & { pmid?: string; more?: string[] }>, list: readonly WvPpEpmcWork[], hidden: (doi: string) => boolean = () => false): WvPpEpmcJoined {
    const on = new Map<string, WvPpEpmcOn>(), preOf = new Map<string, WvPpEpmcWork[]>(), byDoi = new Map<string, string>(), byPmid = new Map<string, string>();
    for (const w of works) {
        if (w.doi && !byDoi.has(doiKey(w.doi))) byDoi.set(doiKey(w.doi), w.id);
        if (w.pmid && !byPmid.has(w.pmid)) byPmid.set(w.pmid, w.id);
    }
    const left: WvPpEpmcWork[] = [];
    for (const e of list) {
        const id = (e.doi && byDoi.get(doiKey(e.doi))) || (e.pmid && byPmid.get(e.pmid));
        if (id) { const x = on.get(id); on.set(id, { ...x, at: x?.at || e.src + "/" + e.id, ...(e.pmid && !x?.pmid ? { pmid: e.pmid } : {}) }); }
        else if (!(e.doi && hidden(e.doi))) left.push(e);
    }
    // The works a preprint can be of: OpenAlex's, and Europe PMC's own that are not preprints.
    const titled = new Map<string, Array<{ id?: string; own?: string; year: number | null; names: string[] }>>();
    const put = (t: string, x: { id?: string; own?: string; year: number | null; names: string[] }) => { const k = titleKey(t); if (k) titled.set(k, [...(titled.get(k) || []), x]); };
    for (const w of works) put(w.title, { id: w.id, year: w.year, names: [...w.authors, ...(w.more || [])] });
    for (const e of left) if (!e.pre) put(e.title, { own: e.src + "/" + e.id, year: e.year, names: wvPpEpmcAuthors(e) });
    const extra: WvPpEpmcWork[] = [];
    for (const e of left) {
        const y = e.year;
        const same = !e.pre || y === null || wvPpFold(e.title).split(" ").length < WORDS ? [] : titled.get(titleKey(e.title)) || [];
        const of = same.length === 1 && same[0].year !== null && same[0].year >= y! && same[0].year <= y! + LATER && share(e, same[0].names) ? same[0] : null;
        if (!of) extra.push(e);
        else if (of.id) on.set(of.id, { ...on.get(of.id), pre: [...(on.get(of.id)?.pre || []), e] });
        else preOf.set(of.own!, [...(preOf.get(of.own!) || []), e]);
    }
    return { on, extra, preOf };
}

/** A work of its own as the Publications list it. Its item type is all its answer tells: a preprint or not. */
export function wvPpEpmcWork(e: WvPpEpmcWork): WvPpWork {
    const by = wvPpEpmcAuthors(e);
    return { id: "epmc-" + e.src + "-" + e.id, doi: e.doi, title: e.title, year: e.year, venue: e.venue, authors: by.slice(0, 3), nAuthors: e.n || by.length, type: e.pre ? "preprint" : "journalArticle",
        ...(e.abs ? { abstract: e.abs, absSrc: "epmc" as const, absDate: e.absDate, ...(e.absWhole ? { absWhole: true } : {}) } : {}) };
}

/** An abstract from here kept before 2026-12-27: a part of it may be missing (wvPpEpmcText took "<p<0.05 ... >" for a tag). It
 *  stays shown, and the next Look Up What Is Missing asks for it once more. */
export const wvPpEpmcAbsOld = (w: Pick<WvPpWork, "abstract" | "absSrc" | "absWhole">): boolean => !!w.abstract && w.absSrc === "epmc" && !w.absWhole;

/** `list` just read, with the abstracts asked for before. */
export function wvPpEpmcKeep(list: WvPpEpmcWork[], prev: unknown): WvPpEpmcWork[] {
    const had = new Map((Array.isArray(prev) ? (prev as WvPpEpmcWork[]) : []).filter((e) => e && e.abs).map((e) => [e.src + "/" + e.id, e]));
    return list.map((e) => { const p = had.get(e.src + "/" + e.id); return p ? { ...e, abs: p.abs, absDate: p.absDate, ...(p.absWhole ? { absWhole: true } : {}) } : e; });
}

/** The request for the abstracts of up to 25 works; its long answer alone has them (about 7 KB a work). */
export const WV_PP_EPMC_ABS = 25;
export const wvPpEpmcAbsUrl = (ws: ReadonlyArray<{ src: string; id: string }>): string =>
    "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=" + encodeURIComponent(ws.map((w) => "(EXT_ID:" + w.id + " AND SRC:" + w.src + ")").join(" OR ")) + "&resultType=core&pageSize=" + WV_PP_EPMC_ABS + "&format=json";
/** The abstracts of its answer, by "src/id". */
export function wvPpEpmcAbstracts(json: unknown): Map<string, string> {
    const out = new Map<string, string>();
    for (const r of rows(json)) { const t = wvPpEpmcText(r.abstractText); if (t) out.set(str(r.source) + "/" + str(r.id), t); }
    return out;
}
