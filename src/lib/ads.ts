// SciX (Science Explorer), the new name of NASA ADS (the Astrophysics Data System), with the user's own key: the papers citing a paper, and the references of one, where
// OpenAlex has none or fewer (ads150; MJT 2026-12-26: "Add the key in the settings to use this source"). Pure: what is asked, how
// an answer is read, what of it is new. modules/ads.ts asks.
//
// What ADS says (ui.adsabs.harvard.edu/help/api, /help/terms, /help/policies/rate-limits and /help/search/comprehensive-solr-term-list,
// github.com/adsabs/adsabs-dev-api, read 2026-12-26):
//   - the key goes in the header "Authorization: Bearer ..."; none, or a wrong one: 401 (seen live, with a made-up key);
//   - `q` holds 1,000 characters at most, `rows` 2,000; references(...) and citations(...) give the works of all the papers inside;
//   - 5,000 requests a day for most kinds, X-RateLimit-Remaining and -Reset (seconds) in each answer, a new day at midnight UTC;
//   - who downloads and stores its data on a regular basis is asked to write to them first. An answer is kept
//     for the days of one constant (WV_AD_KEEP_DAYS, ads-keep.ts), 0 for none. No abstract is asked for.
// ADS became SciX: on 2026-12-26 ui.adsabs.harvard.edu led to scixplorer.org, page by page, and both api.adsabs.harvard.edu and
// api.scixplorer.org answered. The requests go to HOST, one address, never the other one after a failure: the key is sent nowhere the
// documentation does not say. Both constants stay the old ones while the Zotero Plugins Atlas knows these alone: another host in
// scripts/atlas-known.json is the maintainer's decision. A link to SITE lands on scixplorer.org.
// Seen with a real key (2026-12-26, 100 papers each of astronomy, physics and fluid mechanics, counts alone): q=doi:("..." OR "...")
// with doi, reference and citation_count. ADS printed over 10 % more references than OpenAlex for 18 of the astronomy papers, 1 of
// physics, none of fluid mechanics; it counted as many more citations for 2, 1 and none. So OpenAlex comes first, ADS's list of citing
// papers is asked for only when it counts more, and its reference lists only where OpenAlex has none.
// NOT PROVEN yet: citations(...), references(...) with one DOI or several, the status of a day used up.

import { wvCoDoi } from "./cited-online";
import type { WvCoWork } from "./cited-online";
import { wvOaKeyClean } from "./openalex";
import { wvRefCompact } from "./ref-match";
import { WV_ANY_TAG } from "./tag-re";

/** THE switch: true offers ADS in every build. False until it was tried with a real key: then in a development build alone, and where the hidden
 *  setting `adsTrial` is true; that setting false takes it out of Settings and of every request (modules/ads.ts wvAdThere). */
export const WV_AD_ON = false;
/** THE time an answer is kept on the disk, in days (7 at most for one with nothing to give). 0: in memory only, until Zotero closes,
 *  and the files there are removed at the next start (ads-keep.ts). */
export const WV_AD_KEEP_DAYS: number = 30;

export const WV_AD_KEY_PREF = "weaveroKeys.ads";
/** Where a user gets a key, with an account of their own there. */
const SITE = "https://ui.adsabs.harvard.edu";
export const WV_AD_KEY_PAGE = SITE + "/user/settings/token";
/** THE address that is asked. */
export const WV_AD_HOST = "api.adsabs.harvard.edu";
const API = "https://" + WV_AD_HOST + "/v1/search/query";
/** The most characters of a question, counted as they are sent; the rows of an answer. */
export const WV_AD_Q_MOST = 1000, WV_AD_ROWS = 2000;

export const wvAdIsApi = (url: string): boolean => String(url || "").toLowerCase().startsWith("https://" + WV_AD_HOST + "/");
/** The headers for `url`: `base`, and the key when the address is ADS's own. */
export function wvAdHeaders(url: string, key: string, base?: Record<string, string>): Record<string, string> {
    const k = wvOaKeyClean(key), out: Record<string, string> = { ...base };
    if (k && wvAdIsApi(url)) out.Authorization = "Bearer " + k;
    return out;
}

// A DOI is asked for in quotes: one holding a quote or a backslash cannot be.
const askable = (doi: string): boolean => !!doi && !/["\\]/.test(doi);
const enc = (s: string): string => encodeURIComponent(s).replace(/%2F/g, "/").replace(/%3A/g, ":").replace(/%20/g, "+");
const these = (dois: string[]): string => "doi:(" + dois.map((d) => '"' + d + '"').join(" OR ") + ")";
const LONG = "references()".length;
const WORK = "bibcode,doi,title,year,pub";
export const WV_AD_URL = {
    /** Does ADS have the paper, and how often is it cited? */
    paper: (doi: string): string => API + "?fl=bibcode,citation_count&rows=5&q=" + enc(these([doi])),
    citing: (doi: string): string => API + "?fl=" + WORK + ",author&rows=" + WV_AD_ROWS + "&sort=date+desc&q=" + enc("citations(" + these([doi]) + ")"),
    /** The reference lists of papers, as ADS's codes; then what these are. */
    lists: (dois: string[]): string => API + "?fl=doi,reference&rows=" + WV_AD_ROWS + "&q=" + enc(these(dois)),
    names: (dois: string[], start: number): string => API + "?fl=bibcode,doi,title,year,first_author&rows=" + WV_AD_ROWS + (start ? "&start=" + start : "") + "&sort=bibcode+asc&q=" + enc("references(" + these(dois) + ")"),
};
/** `dois` in questions short enough; one that cannot be asked for is left out. */
export function wvAdGroups(dois: string[]): string[][] {
    const out: string[][] = [];
    for (const d of new Set(dois.filter(askable))) {
        const g = out[out.length - 1];
        if (g && enc(these([...g, d])).length + LONG <= WV_AD_Q_MOST) g.push(d); else out.push([d]);
    }
    return out;
}

interface Doc { bibcode?: unknown; doi?: unknown; title?: unknown; year?: unknown; pub?: unknown; author?: unknown; first_author?: unknown; citation_count?: unknown; reference?: unknown }
/** The papers in the answer `json`, and how many there are in all; null when it is no list. */
export function wvAdDocs(json: unknown): { docs: Doc[]; count: number } | null {
    const r = json ? (json as { response?: { docs?: unknown; numFound?: unknown } }).response : null;
    return r && Array.isArray(r.docs) ? { docs: (r.docs as Array<Doc | null>).filter((d): d is Doc => !!d), count: Number(r.numFound) || 0 } : null;
}
const str = (x: unknown): string => (typeof x === "string" ? x : typeof x === "number" ? String(x) : "");
const all = (x: unknown): string[] => (Array.isArray(x) ? x : [x]).map(str).filter((s) => !!s);
/** "Thoranel, Mette-Jane" as the other services write it, "Mette-Jane Thoranel". */
const name = (s: string): string => { const k = s.indexOf(","); return k < 0 ? s.trim() : (s.slice(k + 1).trim() + " " + s.slice(0, k).trim()).trim(); };

/** How often ADS says the paper is cited; -1: it does not have it. Two records of one DOI: the one cited more. */
export function wvAdCited(json: unknown): number | null {
    const r = wvAdDocs(json);
    return r ? Math.max(-1, ...r.docs.map((d) => Number(d.citation_count) || 0)) : null;
}

const ID = "ads:";
/** ADS's code of a work that came from it, "" for another's. */
export const wvAdBibcode = (id: string): string => (id.startsWith(ID) ? id.slice(ID.length) : "");
/** A paper's page at SciX. */
export const wvAdPage = (bibcode: string): string => SITE + "/abs/" + encodeURIComponent(bibcode) + "/abstract";
function work(d: Doc): WvCoWork | null {
    // A title may hold tags of formulas (<SUB>2</SUB>).
    const code = str(d.bibcode), title = (all(d.title)[0] || "").replace(WV_ANY_TAG, "").replace(/\s+/g, " ").trim();
    return code && title ? { id: ID + code, doi: all(d.doi).map(wvCoDoi).find((x) => !!x) || "", title, year: str(d.year), authors: all(d.author !== undefined ? d.author : d.first_author).map(name), pub: str(d.pub) } : null;
}
/** The works of an answer, and how many ADS counts; null when it is no list. */
export function wvAdWorks(json: unknown): { works: WvCoWork[]; count: number } | null {
    const r = wvAdDocs(json);
    return r && { works: r.docs.map(work).filter((w): w is WvCoWork => !!w), count: r.count };
}
/** The lists in the answer `json` for the papers `dois`, as the works' ids: none for one ADS does not have. */
export function wvAdLists(json: unknown, dois: string[]): Map<string, string[]> | null {
    const r = wvAdDocs(json), out: Map<string, string[]> = new Map(dois.map((d) => [d, []]));
    if (!r) return null;
    for (const d of r.docs) {
        const refs = Array.from(new Set(all(d.reference))).map((c) => ID + c);
        for (const doi of all(d.doi).map(wvCoDoi)) { const was = out.get(doi); if (was && refs.length > was.length) out.set(doi, refs); }
    }
    return out;
}

const alike = (w: WvCoWork): string => { const t = wvRefCompact(w.title); return t.length < 10 ? "" : t; };
/** The works of `ads` that `known` lacks, each once: another DOI's, and no title of the same year or the one beside it (a preprint
 *  and its article have two). */
export function wvAdExtra(ads: WvCoWork[], known: WvCoWork[]): WvCoWork[] {
    const dois = new Set<string>(), years: Map<string, number[]> = new Map(), out: WvCoWork[] = [];
    const add = (w: WvCoWork): void => { if (w.doi) dois.add(w.doi); const t = alike(w); if (t) { const l = years.get(t); if (l) l.push(Number(w.year) || 0); else years.set(t, [Number(w.year) || 0]); } };
    for (const w of known) add(w);
    for (const w of ads) {
        const y = Number(w.year) || 0;
        if ((w.doi && dois.has(w.doi)) || (years.get(alike(w)) || []).some((x) => !x || !y || Math.abs(x - y) <= 1)) continue;
        add(w);
        out.push(w);
    }
    return out;
}

/** What stops ADS's requests: "key", it refuses the key; "budget", its day is used up; "busy", it refuses for now. `until` (ms). */
export interface WvAdHold { kind: "key" | "budget" | "busy"; until: number }
/** After an answer of `status`, with X-RateLimit-Remaining and -Reset; null when nothing stops them. */
export function wvAdHoldOf(status: number, left: string | null, reset: string | null, now: number): WvAdHold | null {
    if (status === 401) return { kind: "key", until: Infinity };
    if (status !== 429 && status !== 503) return null;
    const at = Number(reset) * 1000, day = 86400000;
    // Its own word on the end of the day, else midnight UTC.
    if (status === 429 && (left === null || Number(left) === 0)) return { kind: "budget", until: at > now && at <= now + 2 * day ? at : (Math.floor(now / day) + 1) * day };
    return { kind: "busy", until: now + 10 * 60000 };
}
/** What is left of the day by its header; null when it does not say. */
export const wvAdLeft = (left: string | null): number | null => (left !== null && /^\s*\d+\s*$/.test(left) ? Number(left) : null);
