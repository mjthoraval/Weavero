// Citing Papers' online part (citefmt140; MJT 2026-12-20 22:26, "References' format + OpenAlex
// (Recommended)": "OpenAlex citing works you don't have are added below yours, loaded on demand like
// References' online lookups. The header counts both"). Pure: the requests are made by
// modules/cited-by.ts (_wvCbOnlineLoad) through the People tab's client (people.ts _wvPeopleGet:
// keyless, anonymous, no `mailto`), their URLs in lib/people-sources.ts WV_PP_API. The shapes read
// here are OpenAlex's work object (developers.openalex.org, "Work object": id, doi, display_name,
// publication_year, primary_location.source.display_name, authorships[].author.display_name) and a
// list's `meta` (count, next_cursor).

import { CB_PARTICLES } from "./ref-citedby";
import { wvAdBibcode, wvAdPage } from "./ads";
import { wvDoiUrl } from "./text";
import { WvOaAuthorship, wvOaAbstract, wvOaAuthorName, wvOaPages } from "./openalex";

/** Where in `pub` a work is, as OpenAlex's `biblio` says; `place`: what `pub` is when that is no journal (the source's type:
 *  "repository", "conference"...). Each absent when OpenAlex has none, and all of them in an answer kept before 1.4.0. */
export interface WvCoWhere { volume?: string; issue?: string; pages?: string; place?: string }

/** One work citing the item, as OpenAlex lists it. */
export interface WvCoWork extends WvCoWhere {
    /** OpenAlex's id, "W123". */
    id: string;
    /** Its DOI, bare and lower-case ("10.1017/jfm.2020.1"), "" for none. */
    doi: string;
    title: string;
    year: string;
    /** Its authors' names as OpenAlex writes them ("Mette-Jane Thoranel"), in order. */
    authors: string[];
    /** Where it was published (the primary location's source), "" for none. */
    pub: string;
    /** Its abstract, until the relevance has read it (modules/cited-by.ts _wvCbRelText): never kept on disk. */
    abs?: string;
    /** What its title and abstract gave to its relevance (lib/feed-score.ts wvFdScore's `text`), instead of the abstract,
     *  five times the rest of the kept file; null: OpenAlex has no abstract of it. Absent, `abs` too: the abstract
     *  was not asked for (Rank by Relevance was off, or an answer kept before 1.4.0). */
    rel?: number | null;
    /** How often it is cited in all, by OpenAlex's count of that day; absent: an answer kept before 1.4.0. */
    total?: number;
}

/** A page of the list: its works, how many OpenAlex counts in all, the next page's cursor ("" at the end), and how
 *  many it lists (those without a title too, which are no `works`). */
export interface WvCoPage { works: WvCoWork[]; count: number; next: string; listed: number }

/** A JSON value as text: a string or a number, "" for anything else (null, an object). */
const str = (u: unknown): string => typeof u === "string" ? u : typeof u === "number" ? String(u) : "";
const tail = (u: unknown) => str(u).replace(/\/+$/, "").split("/").pop() || "";

/** A DOI as OpenAlex gives it ("https://doi.org/10.1/x"), bare and lower-case. */
export function wvCoDoi(u: unknown): string {
    const s = str(u).trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "");
    return /^10\.\d{4,9}\//.test(s) ? s.toLowerCase() : "";
}

/** OpenAlex's id of the work `json` answers with (works/doi:...), "" for none. */
export function wvCoWorkId(json: unknown): string {
    const id = tail(json && (json as { id?: unknown }).id);
    return /^W\d+$/i.test(id) ? id.toUpperCase() : "";
}

/** OpenAlex's count of the works citing the work `json` answers with (cited_by_count), -1 for none. */
export function wvCoCited(json: unknown): number {
    const n = json ? (json as { cited_by_count?: unknown }).cited_by_count : undefined;
    return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : -1;
}

/** A failed request's HTTP status: Zotero.HTTP's UnexpectedStatusException's `status`, else "HTTP nnn"
 *  in its message; 0 for none (offline, a timeout). */
export function wvCoHttpStatus(e: unknown): number {
    const s = e && typeof e === "object" ? Number((e as { status?: unknown }).status) : NaN;
    if (Number.isFinite(s) && s > 0) return s;
    const m = /\bHTTP (\d{3})\b/.exec(e instanceof Error ? e.message : typeof e === "string" ? e : "");
    return m ? Number(m[1]) : 0;
}

/** Why a request failed: `text` for the log, `kind` for the user's line (weavero-citedby-online-failed's $why). */
export interface WvCoWhy { kind: "http" | "timeout" | "offline" | "stopped" | "other"; status: number; text: string }
/** Gecko's word for a request without a status, kept on Zotero.HTTP's error as `channelStatus`: NS_BINDING_ABORTED and
 *  NS_ERROR_ABORT (Zotero closes), NS_ERROR_NET_TIMEOUT. */
const STOPPED = [0x804b0002, 0x80004004], TIMED_OUT = 0x804b000e;

/** Why the request that threw `e` failed. Zotero.HTTP's errors (xpcom/http.js) are made on another global's Error, so
 *  `e instanceof Error` is false in the plugin: their fields are read (updlog141; each was logged "unknown error"). */
export function wvCoWhy(e: unknown): WvCoWhy {
    const o = (e && typeof e === "object" ? e : {}) as { message?: unknown; status?: unknown; channelStatus?: unknown };
    const status = wvCoHttpStatus(e);
    if (status) return { kind: "http", status, text: "HTTP " + status };
    const why = (kind: WvCoWhy["kind"], text: string): WvCoWhy => ({ kind, status: 0, text });
    // A status of 0: no answer at all. The message holds only the address then.
    if (o.status === 0) {
        const c = Number(o.channelStatus) >>> 0, code = c ? ", 0x" + c.toString(16) : "";
        if (STOPPED.includes(c)) return why("stopped", "stopped" + code);
        return c === TIMED_OUT ? why("timeout", "timed out" + code) : why("offline", "no connection" + code);
    }
    const text = (typeof e === "string" ? e : typeof o.message === "string" ? o.message : "").split("\n")[0].slice(0, 160);
    if (/\btimed out\b/i.test(text)) return why("timeout", text);
    if (/\bcancelled\b/i.test(text)) return why("stopped", text);
    if (/\bis offline\b/i.test(text)) return why("offline", text);
    return why("other", text || "unknown error");
}

/** Those of `o`'s fields that are there: to write a work in a kept file, and to read it back. */
export function wvCoWhere(o: { volume?: unknown; issue?: unknown; pages?: unknown; place?: unknown }): WvCoWhere {
    const w: WvCoWhere = {};
    for (const k of ["volume", "issue", "pages", "place"] as const) { const v = str(o[k]).trim(); if (v) w[k] = v; }
    return w;
}

/** The user's line for a failure (a string's id, its arguments): OpenAlex is off in Settings (`on` false: turned off while it was
 *  asked), it answers no more for now (`limited`, HTTP 429), or its own reason. */
export function wvCoFailed(why: WvCoWhy | null, limited: boolean, on: boolean): [string, Record<string, string> | null] {
    if (!on) return ["weavero-source-off", { how: "alone", source: "OpenAlex" }];
    if (limited || (why && why.status === 429)) return ["weavero-citedby-online-limit", null];
    return ["weavero-citedby-online-failed", { why: why ? why.kind : "other", status: String(why ? why.status : 0) }];
}

/** The page `json` (works?filter=cites:...), read; null when it is not a list. */
export function wvCoPage(json: unknown): WvCoPage | null {
    const j = json as { results?: unknown; meta?: { count?: unknown; next_cursor?: unknown } } | null;
    if (!j || !Array.isArray(j.results)) return null;
    const works: WvCoWork[] = [];
    type Raw = { id?: unknown; doi?: unknown; display_name?: unknown; title?: unknown; publication_year?: unknown;
        authorships?: Array<WvOaAuthorship | null>;
        primary_location?: { source?: { display_name?: unknown; type?: unknown } | null } | null;
        biblio?: { volume?: unknown; issue?: unknown } | null; abstract_inverted_index?: unknown; cited_by_count?: unknown };
    for (const r of j.results as Raw[]) {
        if (!r) continue;
        const id = wvCoWorkId(r);
        if (!id) continue;
        const title = (str(r.display_name) || str(r.title)).replace(/\s+/g, " ").trim();
        if (!title) continue;
        const authors: string[] = [];
        for (const a of Array.isArray(r.authorships) ? r.authorships : []) {
            const n = wvOaAuthorName(a);
            if (n) authors.push(n);
        }
        const src = r.primary_location && r.primary_location.source;
        const w: WvCoWork = {
            id, doi: wvCoDoi(r.doi), title, authors,
            year: str(r.publication_year),
            pub: str(src && src.display_name).trim(),
            ...wvCoWhere({ volume: r.biblio && r.biblio.volume, issue: r.biblio && r.biblio.issue, pages: wvOaPages(r.biblio), place: src && src.type !== "journal" ? src.type : "" }),
        };
        // Asked for (lib/people-sources.ts openalexCiting): null when OpenAlex has none.
        if (r.abstract_inverted_index !== undefined) {
            const abs = wvOaAbstract(r.abstract_inverted_index);
            if (abs) w.abs = abs; else w.rel = null;
        }
        const total = wvCoCited(r);
        if (total >= 0) w.total = total;
        works.push(w);
    }
    const m = j.meta || {};
    return { works, count: Number(m.count) || 0, next: str(m.next_cursor), listed: j.results.length };
}

// Which page to ask for. OpenAlex's cursor goes to the end of a list, but needs a key after the first page (HTTP 401
// without one, since December 2026); a page number needs none and stops at the first 10,000
// (help.openalex.org/guides/page-through-results, read 2026-12-22 22:57). So: by number without a key ("#2"), by cursor
// with one. Guards: test/unit/cited-online.unit.ts, test/cited-by.spec.js.
export const WV_CO_NUMBERED = 10000;
const numberOf = (next: string): number => { const m = /^#(\d+)$/.exec(next); return m ? Number(m[1]) : 0; };

/** The page to ask for: `next` as wvCoAfter gave it ("" for the first), after `pages` of them; `keyed`: a key is sent.
 *  A list begun by number goes on so; one begun by cursor goes on by number when the key is gone. */
export function wvCoAsk(next: string, pages: number, keyed: boolean): string {
    if (numberOf(next)) return next;
    return keyed ? next || "*" : "#" + (pages + 1);
}

/** After `page`, the answer to `asked`, `listed` works in all so far: the next page ("" for none), and whether the list
 *  goes on past what a page number reaches (`capped`). An empty page ends it, whatever the count says. */
export function wvCoAfter(asked: string, page: WvCoPage, listed: number): { next: string; capped: boolean } {
    const n = numberOf(asked);
    if (!n) return { next: page.next, capped: false };
    if (!page.listed || listed >= page.count) return { next: "", capped: false };
    return n * WV_CO_PAGE >= WV_CO_NUMBERED ? { next: "", capped: true } : { next: "#" + (n + 1), capped: false };
}

/** The parts of a name OpenAlex writes given names first ("Ada van der Quill"): a lower-case particle is the surname's
 *  (lib/feed-score.ts particlesToSurname has the same rule), "Jr." is none, nor is "II" (but "Ii" is a surname); "Quill, Ada" is read too. */
export function wvCoNameParts(name: string): { given: string[]; last: string; suffix: string } {
    const s = String(name || "").trim(), m = /^(.*\S),?\s+([JjSs][Rr]\.?|I{2,3}|IV)$/.exec(s), whole = m ? m[1].replace(/,$/, "") : s;
    const at = whole.indexOf(","), ws = (at > 0 ? whole.slice(at + 1) + " " + whole.slice(0, at) : whole).split(/\s+/).filter(Boolean);
    let i = at > 0 ? whole.slice(at + 1).split(/\s+/).filter(Boolean).length : Math.max(0, ws.length - 1);
    while (i > 0 && /^\p{Ll}{2,}$/u.test(ws[i - 1]) && CB_PARTICLES.has(ws[i - 1])) i--;
    return { given: ws.slice(0, i), last: ws.slice(i).join(" "), suffix: m ? m[2] : "" };
}

/** "M.-J. Thoranel": a name OpenAlex writes "Mette-Jane Thoranel" as the References card writes an
 *  author (refs.ts _wvRefsCardAuthors): the given names' initials, then the last word. */
export function wvCoInitials(name: string): string {
    const { given, last, suffix } = wvCoNameParts(name);
    const ini = given.map((w) => w.split("-").map((p) => (p ? p[0].toUpperCase() + "." : "")).join("-"));
    return [...ini, last, suffix].filter(Boolean).join(" ");
}

/** The authors as a Citing Papers row prints them: three, then `etAl` ("et al."). */
export function wvCoAuthors(names: string[], etAl: string): string {
    const ns = names.slice(0, 3).map(wvCoInitials).filter(Boolean);
    if (!ns.length) return "";
    return ns.join(", ") + (names.length > 3 ? " " + etAl : "");
}

/** The words the library's matcher (lib/ref-match.ts wvRefMatch) reads a work by, as a
 *  reference list would print it: authors, year, title, journal, DOI. */
export function wvCoRefText(w: WvCoWork): string {
    const parts = [w.authors.slice(0, 3).join(", "), w.year ? "(" + w.year + ")" : "", w.title + ".", w.pub, w.doi ? "doi:" + w.doi : ""];
    return parts.filter(Boolean).join(" ");
}

/** The work's web address: its DOI's, else its OpenAlex page; its page at SciX (NASA ADS) when it came from there, as that is to be named. */
export function wvCoUrl(w: WvCoWork): string {
    const ads = wvAdBibcode(w.id);
    return ads ? wvAdPage(ads) : w.doi ? wvDoiUrl(w.doi) : "https://openalex.org/" + w.id;
}

// ---- the section's one list (citerow141, MJT 2026-12-23 21:08) ----------------------------------------
// Each citing paper is in it once, yours or only on OpenAlex, so the two always add up to the header's total.
// Drawn by modules/cited-by.ts (_wvCbModel, _wvCbSecBuild).

/** A citing paper that came through OpenAlex; `hit`: what it is in your libraries, null for none. */
export interface WvCoRow<H> { co: WvCoWork; hit: H | null; year: number }

/** OpenAlex's `works` beside the papers of yours the index of your PDFs already lists (`rowIds`: every
 *  copy's item id): one that is such a paper is left out; one of yours that is not listed yet joins
 *  yours (`yours`), once, even when OpenAlex lists it twice (a preprint and its article); the rest is on
 *  OpenAlex only. Decided at each draw, from what the index says then: a paper whose PDF is read later
 *  is not shown twice. */
export function wvCoSplit<H extends { ids: number[] }>(works: WvCoWork[], hits: Map<string, H>, rowIds: { has(id: number): boolean }): { yours: WvCoRow<H>[]; only: WvCoRow<H>[] } {
    const yours: WvCoRow<H>[] = [], only: WvCoRow<H>[] = [];
    const seen = new Set<number>();
    for (const co of works) {
        const hit = hits.get(co.id) || null;
        const row = { co, hit, year: Number(co.year) || 0 };
        if (!hit) { only.push(row); continue; }
        if (hit.ids.some((id) => rowIds.has(id) || seen.has(id))) continue;
        for (const id of hit.ids) seen.add(id);
        yours.push(row);
    }
    return { yours, only };
}

/** `extra` among `mine`, both newest first: each after the last of `mine` of its year or later. The
 *  order of `mine` is kept as it is; the same array when there is nothing to add. */
export function wvCoMerge<A extends { year: number }, B extends { year: number }>(mine: A[], extra: B[]): Array<A | B> {
    if (!extra.length) return mine;
    const add = extra.slice().sort((a, b) => b.year - a.year);
    const out: Array<A | B> = [];
    let k = 0;
    for (const m of mine) {
        while (k < add.length && add[k].year > m.year) out.push(add[k++]);
        out.push(m);
    }
    while (k < add.length) out.push(add[k++]);
    return out;
}

/** What the section knows when it draws: how many papers are yours, how many are only on OpenAlex, whether OpenAlex's list was
 *  read (`started`) and has more pages (`more`), its count (`count`: the list's own once read, else a
 *  count known from elsewhere, -1 for none). */
export interface WvCoKnown { yours: number; only: number; started: boolean; more: boolean; count: number }

/** The header. "counted": one total, the sum of the parts, all of them listed; "none": no number. `part`: the total is
 *  OpenAlex's own count, its list not being read to its end -- a sum would then be false; whose count it is, is said in
 *  the title's tooltip (MJT 2026-12-23), never in the title. A count of OpenAlex's that is not above what your
 *  libraries already give, or what the list holds with its pages read so far, says nothing more. */
export interface WvCoHead { state: "counted" | "none"; count: number; part: boolean }
export function wvCoHead(k: WvCoKnown): WvCoHead {
    const n = k.yours + (k.started ? k.only : 0);
    if ((k.more || !k.started) && k.count > n) return { state: "counted", count: k.count, part: true };
    return { state: n ? "counted" : "none", count: n, part: false };
}

/** How many works the next page brings: OpenAlex sends WV_CO_PAGE at a time. `read`: read so far. */
export const WV_CO_PAGE = 200;
export function wvCoNext(count: number, read: number): number {
    return Math.max(1, Math.min(WV_CO_PAGE, count - read));
}
