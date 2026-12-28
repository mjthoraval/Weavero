// Why the references of one of the user's papers are not known, and what asking for them costs: the list that a press on "References not
// known" opens in the Connections window (MJT 2026-12-27, "I remember asking for a way to get the references of the papers in that unknown
// references circle"). Pure: modules/online-lists.ts has the facts and asks.

/** The reasons, in the order the list says them: what a press can do something about first.
 *   part     its list was got, not all the works in it are named yet
 *   ask      it has a DOI, and nobody was asked yet
 *   none     OpenAlex has no list of it, Crossref was not asked yet
 *   empty    its PDF was read, no reference was found in it
 *   unread   its PDF is still to be read
 *   nodoi    there is nothing to ask by
 *   notext   nobody has a list, and there is no text of its PDF to read
 *   nowhere  nobody has a list */
export const WV_BR_KINDS = ["part", "ask", "none", "empty", "unread", "nodoi", "notext", "nowhere"] as const;
export type WvBrKind = typeof WV_BR_KINDS[number];

export interface WvBrFacts {
    /** Its DOI, "" without one. */
    doi: string;
    /** A PDF of it is not read yet; one was read and has no reference; one has no text. */
    unread: boolean; empty: boolean; notext: boolean;
    /** What OpenAlex answered: how many works it cites, how many of them are not named yet; null: nothing (or too long ago). */
    openalex: { refs: number; left: number } | null;
    /** Did Crossref say that it has none? */
    crossref: boolean;
}
export function wvBrKind(f: WvBrFacts): WvBrKind {
    if (f.empty) return "empty";
    if (f.unread) return "unread";
    if (!f.doi) return "nodoi";
    if (!f.openalex) return "ask";
    if (f.openalex.refs) return "part";
    return !f.crossref ? "none" : f.notext ? "notext" : "nowhere";
}

/** Works named by one request, papers in one request for lists: at OpenAlex and at Crossref. */
const NAMES = 100, LISTS = 100;
/** Works that Crossref is asked about for a paper: (2,783 + 3,041 + 1,354) / 300 = 23.9 in three samples of 100 (engineering, fluid mechanics,
 *  random articles; 2026-12-27). It has no list of one in REST: (12 + 12 + 52) / 300 = 25 %; OpenAlex has 416 works in the lists of those 76, 5.5
 *  each. */
export const WV_BR_CROSSREF = 24;
const REST = 4, REST_REFS = 5.5;
/** References of a paper whose list is not known yet: 1,998 in the lists of 66 random articles, 3,493 in those of 90 of fluid mechanics
 *  (lib/online-lists.ts): (1998 + 3493) / (66 + 90) = 35.2. */
const REFS = 35;
/** What Crossref is asked by for a paper without a DOI, as a reference is printed; "" where its answer could not be checked (ref-web.ts
 *  wvRefWebPick: the first author, a year and the whole title have to agree, and a title of less than three words says nothing). */
export function wvBrQuery(p: { who: string; first: string; year: string; title: string }): string {
    const title = p.title.replace(/<[^<>]*>/g, "").replace(/["“”]/g, "").replace(/\s+/g, " ").trim();
    if (!p.who || !p.year || title.length < 12 || (title.match(/\p{L}{2,}/gu) || []).length < 3) return "";
    return p.who + (p.first ? ", " + p.first[0] + "." : "") + " (" + p.year + "). “" + title + "”.";
}
/** Authors printed: a list of hundreds would leave the journal out of what is read. */
const NAMED = 8;
/** The paper as the item has it, all of it, printed as a reference: what Crossref answers is compared with it, for by title, first author and year
 *  alone nothing is ever sure (ref-sure.ts). `query` is what was sent; this is not. */
export function wvBrPrinted(query: string, p: { by: Array<{ last: string; first: string }>; year: string; journal: string; volume: string; issue: string; pages: string; publisher: string; kind: string }): string {
    const initials = (s: string): string => s.split(/[\s.]+/).filter((x) => !!x).map((x) => (/^\p{Lu}{2,3}$/u.test(x) ? Array.from(x) : [x.split(/[-\u2010\u2011]/).filter((y) => !!y).map((y) => Array.from(y)[0]).join(".-")]).map((y) => y + ".").join(" ")).join(" ");
    const title = query.slice(query.indexOf("“")), names = p.by.filter((b) => !!b.last).slice(0, NAMED).map((b) => b.last + (b.first ? ", " + initials(b.first) : ""));
    if (!query || !names.length) return query;
    // A mark within a journal's name would end it there: "Drops, Films & Law".
    const at = [[p.journal.replace(/&amp;/g, "&").replace(/[,;:()]/g, " "), p.volume + (p.issue && "(" + p.issue + ")")].filter((s) => !!s).join(", "), p.pages].filter((s) => !!s).join(", ");
    return [names.join(", ") + " (" + p.year + "). " + title, at, [p.kind, p.publisher].filter((s) => !!s).join(", ")].filter((s) => !!s).map((s) => s.replace(/\s+/g, " ").replace(/\.?$/, ".")).join(" ");
}
/** "J. Hollis 1981, Rough plates at low pressure, Journal of Plates 12": the work `doi` in Crossref's answer, for the user to compare. */
export function wvBrSaid(json: unknown, doi: string): string {
    const all = (json as { message?: { items?: unknown } } | null)?.message?.items, str = (x: unknown): string => (typeof x === "string" || typeof x === "number" ? String(x) : "");
    type Work = { DOI?: unknown; title?: unknown; author?: Array<{ given?: unknown; family?: unknown; name?: unknown }>; "container-title"?: unknown; volume?: unknown; issued?: { "date-parts"?: unknown[][] } };
    const w = Array.isArray(all) ? (all as Work[]).find((x) => str(x?.DOI).toLowerCase() === doi.toLowerCase()) : undefined;
    if (!w) return "";
    const by = Array.isArray(w.author) ? w.author[0] : undefined, title = Array.isArray(w.title) ? str(w.title[0]) : "";
    const initial = str(by?.family) ? (/\p{L}/u.exec(str(by?.given)) || [""])[0].toUpperCase() : "", journal = Array.isArray(w["container-title"]) ? str(w["container-title"][0]) : "";
    return [[initial && initial + ".", str(by?.family) || str(by?.name), str(w.issued?.["date-parts"]?.[0]?.[0])].filter((s) => !!s).join(" "), title.replace(/<[^<>]*>/g, "").replace(/\s+/g, " ").trim(), [journal.replace(/&amp;/g, "&"), journal && str(w.volume)].filter((s) => !!s).join(" ")].filter((s) => !!s).join(", ");
}

/** From so many requests on, a press says what it costs and asks first. */
export const WV_BR_ASK_FROM = 50;

/** What a press asks for, about: the papers it is for, and the requests. Crossref first, then OpenAlex
 *  for those it has no list of; a list begun at OpenAlex is gone on with there, and a paper whose PDF gave none is asked of OpenAlex alone. */
export function wvBrCost(papers: WvBrFacts[]): { papers: number; requests: number } {
    let n = 0, names = 0, lists = 0, crossref = 0, fresh = 0;
    for (const f of papers) {
        const k = wvBrKind(f), o = f.openalex;
        if (!f.doi || (k !== "part" && k !== "ask" && k !== "none" && k !== "empty") || (o && !o.refs && (f.crossref || f.empty))) continue;
        n++;
        if (o && o.refs) names += o.left;
        else if (f.empty || f.crossref) { lists++; names += REFS; }
        else { crossref++; if (!o) fresh++; }
    }
    const rest = Math.floor(fresh / REST);
    return { papers: n, requests: Math.ceil(crossref / LISTS) + Math.ceil(crossref * WV_BR_CROSSREF / NAMES) + Math.ceil((lists + rest) / LISTS) + Math.ceil((names + rest * REST_REFS) / NAMES) };
}
