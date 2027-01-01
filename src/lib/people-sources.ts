// People: what the public sources answer, read into record lines
// (lib/people-record.ts). Pure: the requests are made by modules/people.ts, on
// the user's click only (Add, Refresh, Build), with no key, no account and
// nothing of the user's -- the researcher's name or id alone (never an
// OpenAlex `mailto`: the polite pool would carry the user's address). The
// shapes read here were recorded from the live APIs on 2026-11-22 (the
// fixtures of test/people.spec.js, a public researcher of the research doc):
//   OpenAlex   api.openalex.org/authors/<A…>, /authors?search=, /works/doi:<doi>,
//              /works?filter=author.id:   (CC0; keyless calls allowed,
//              help.openalex.org/api/authentication)
//   ORCID      pub.orcid.org/v3.0/<id>/record, Accept: application/json
//              (anonymous public API; no supervisor field exists)
//   theses.fr  theses.fr/api/v1/personnes/recherche/?q=, /personnes/personne/<PPN>
//              (the person's own thesis and the theses they supervised)
//   IdRef      www.idref.fr/services/id2idref/<ORCID>&format=text/json (the number),
//              /<PPN>.json (the notice, UNIMARC); its robots.txt asks 5 s between two
//   zbMATH     api.zbmath.org/v1/author/_search?search_string=en:<ORCID>, /author/<id>
//              (CC BY-SA 4.0; recorded 2026-12-22)
//   Wikidata   SPARQL: query.wikidata.org, or the QLever mirror (qlever.dev,
//              recorded 2026-11-22) when the first refuses -- doctoral advisor
//              P184, doctoral student P185, ORCID P496, IdRef P269, OpenAlex
//              P10283 (CC0; research doc 2: WDQS rate-limited this month)

import { wvDegreeOf } from "./people-degree";
import { wvPostState } from "./people-when";
import { wvPpToday } from "./people-record";
import { wvHanName } from "./people-han";
import { WvPpLine, WvPpRecord, WvPpRef, wvPpFormLines, wvPpGroups, wvPpMatchLines, wvPpNameJoin, wvPpNameMatch, wvPpNormId, wvPpSplitName, wvPpIds, wvPpSame } from "./people-record";
import { wvPpRorId } from "./people-org";
import { wvPpGrantsFromOrcid } from "./people-grants";
import { WV_PP_PROFILES, WV_PP_PROFILE_OTHER, wvPpProfileId, wvPpProfileOfOrcid, wvPpProfileRead } from "./people-profiles";
import { wvFdIsAlertsDoc } from "./feed-score";
import { wvOaAbstract, wvOaAuthorName, wvOaNobodys, wvOaNobodysName, wvOaPages } from "./openalex";
import { wvApsTalkURL } from "./aps-talk";

// The forms of a researcher's name each source gives (people4, the Other
// names row; payloads recorded 2026-11-24, test/people-names.spec.js):
//   ORCID     person.name["given-names"].value + ["family-name"].value, the
//             credit name person.name["credit-name"].value ("The full name of
//             the researcher as they prefer it to appear", personal-details-
//             3.0.xsd), and person["other-names"]["other-name"][].content
//             ("Other name(s) that the researcher is or was known by",
//             other-name-3.0.xsd) -- ORCID's "Also known as".
//   OpenAlex  display_name and display_name_alternatives ("Other name strings
//             seen for this author", help.openalex.org author object).
//   Wikidata  the item's aliases, skos:altLabel in every language, and its
//             label in English, "mul" or Chinese (rdfs:label; WDQS stores labels as
//             rdfs:label only -- mediawiki.org Wikibase/Indexing/RDF Dump Format).

const enc = encodeURIComponent;
/** An id or a DOI in a request's path or filter: each part between "/" and ":" escaped, the separators kept as
 *  the services write them; a part "." or ".." (a path of its own to an address parser) escapes the slashes too.
 *  "#" ends an address, and old Wiley DOIs end with it ("...3.0.co;2-#", safe141). */
const encPath = (s: string) => {
    const t = String(s || "").replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "\ufffd");
    return /(?:^|\/)\.{1,2}(?:\/|$)/.test(t) ? enc(t) : t.split(/([/:])/).map((p, i) => (i % 2 ? p : enc(p))).join("");
};
/** Several DOIs as one value of OpenAlex's filter: any of them. A comma parts two filters and "|" two values, unless the value is quoted:
 *  one such DOI, and the whole request is refused. */
export const wvPpAnyDoi = (dois: readonly string[]): string => dois.map((d) => (/[,|]/.test(d) ? "%22" + encPath(d) + "%22" : encPath(d))).join("|");

/** The requests, one place (the specs' stub matches on these). */
export const WV_PP_API = {
    /** `id`: an OpenAlex author id, or "orcid:<ORCID>" (OpenAlex looks a
     *  profile up by its ORCID; checked live 2026-11-22). */
    openalexAuthor: (id: string) => "https://api.openalex.org/authors/" + encPath(id)
        + "?select=id,display_name,display_name_alternatives,orcid,works_count,last_known_institutions,affiliations,cited_by_count,summary_stats",
    openalexSearch: (name: string) => "https://api.openalex.org/authors?search=" + enc(name)
        + "&per_page=8&select=id,display_name,orcid,works_count,last_known_institutions",
    openalexWork: (doi: string) => "https://api.openalex.org/works/doi:" + encPath(doi) + "?select=id,doi,authorships",
    /** A person's works, newest first, 200 a page (`page` from 1; OpenAlex's cursor asks for a key, page numbers do not);
     *  `upto`: those of that year and before (lib/people-rest.ts). The day after the year in the order: a long year's works
     *  keep their places from one page to the next (OpenAlex sorts by no id: tried on 2026-12-23). */
    openalexWorks: (ids: string[], page?: number, upto?: number) => "https://api.openalex.org/works?filter=author.id:" + ids.map(encPath).join("|")
        + (upto ? ",publication_year:%3C" + (upto + 1) : "")
        + "&per_page=200" + (page && page > 1 ? "&page=" + page : "")
        + "&select=id,doi,ids,display_name,publication_year,publication_date,primary_location,authorships,type,biblio,cited_by_count,abstract_inverted_index,awards&sort=publication_year:desc,publication_date:desc",
    /** The grants OpenAlex says the holders of these profiles have, 200 a page, the newest first: a look-up reads the first page (lib/people-part.ts)
     *  (srcmore140; `start_year` is sortable: help.openalex.org/data/awards/, read on 2026-12-23). Its investigators: which of the
     *  profiles holds each (people-holder.ts wvGhAwards). */
    openalexAwards: (ids: string[], page = 1) => "https://api.openalex.org/awards?filter=investigators.author.id:" + ids.map(encPath).join("|")
        + "&per_page=200&select=id,display_name,funder,funder_award_id,start_year,end_year,landing_page_url,funding_type,lead_investigator,investigators&sort=start_year:desc" + (page > 1 ? "&page=" + page : ""),
    /** The grants whose holder's ORCID iD this is: 49,118 of those with an iD are linked to no profile, 243,533 have one
     *  (counted on 2026-12-23; grantrev141). */
    openalexAwardsByOrcid: (orcid: string, page = 1) => "https://api.openalex.org/awards?filter=lead_investigator.orcid:" + encPath(orcid)
        + "&per_page=200&select=id,display_name,funder,funder_award_id,start_year,end_year,landing_page_url,funding_type,lead_investigator&sort=start_year:desc" + (page > 1 ? "&page=" + page : ""),
    /** What OpenAlex records of these grants (its ids, 100 at most): how many papers name each, its years, its holder, its page
     *  (NSFC's own for the grants OpenAlex has from there; nsfc140). */
    openalexGrants: (ids: string[]) => "https://api.openalex.org/awards?filter=id:" + ids.map(encPath).join("|") + "&per_page=100&select=id,funded_outputs_count,start_year,end_year,lead_investigator,landing_page_url",
    /** Who signs the papers naming these grants, one page of 200 (nsfc140). */
    openalexGrantWorks: (ids: string[]) => "https://api.openalex.org/works?filter=awards.id:" + ids.map(encPath).join("|") + "&per_page=200&select=id,authorships,awards",
    /** A work's OpenAlex id, how often it is cited and the ids of the works similar to it, by its DOI (Citing Papers' online
     *  part, citefmt140: modules/cited-by.ts _wvCbOnlineLoad; lib/similar.ts). */
    openalexWorkId: (doi: string) => "https://api.openalex.org/works/doi:" + encPath(doi) + "?select=id,doi,cited_by_count,related_works",
    /** The ids of the works similar to each of 100 papers at most, by their DOIs (lib/suggest.ts wvSgRelated). `locations`:
     *  a preprint that has been published comes under the journal's DOI, the preprint among its places. */
    openalexRelated: (dois: string[]) => "https://api.openalex.org/works?filter=doi:" + wvPpAnyDoi(dois) + "&per_page=100&select=id,doi,related_works,locations",
    /** How often each of 100 papers at most is cited, by their DOIs or by OpenAlex's ids (lib/work-totals.ts). */
    openalexTotals: (dois: string[]) => "https://api.openalex.org/works?filter=doi:" + wvPpAnyDoi(dois) + "&per_page=100&select=id,doi,cited_by_count",
    /** The references of each of 100 papers at most, as OpenAlex's ids; then what 100 works are (lib/online-lists.ts). */
    openalexRefs: (dois: string[]) => WV_PP_API.openalexTotals(dois).replace(/cited_by_count$/, "referenced_works"),
    openalexNamesById: (ids: string[]) => WV_PP_API.openalexTotalsById(ids).replace(/cited_by_count$/, "display_name,publication_year,authorships"),
    openalexTotalsById: (ids: string[]) => "https://api.openalex.org/works?filter=ids.openalex:" + ids.map(encPath).join("|") + "&per_page=100&select=id,doi,cited_by_count",
    /** The works `ids` (OpenAlex's, 100 at most) in one list request: the similar papers' words (modules/connections-similar.ts).
     *  Filter and page size: help.openalex.org, read 2026-12-26. */
    openalexWorksById: (ids: string[]) => "https://api.openalex.org/works?filter=ids.openalex:" + ids.map(encPath).join("|")
        + "&per_page=100&select=id,doi,display_name,publication_year,primary_location,authorships,is_retracted,biblio,abstract_inverted_index",
    /** The works citing work `id` (an OpenAlex W id), newest first, 200 a page: `next`, a page number ("#2") or
     *  OpenAlex's cursor ("*" for the first page), which it gives only to a key (lib/cited-online.ts wvCoAsk). `abs`:
     *  their abstracts too, for their relevance (relsort141: only while Rank by Relevance is on; twice the bytes). */
    openalexCiting: (id: string, next: string, abs = false) => "https://api.openalex.org/works?filter=cites:" + encPath(id)
        + "&per_page=200&" + (/^#\d+$/.test(next) ? "page=" + next.slice(1) : "cursor=" + enc(next || "*"))
        + "&select=id,doi,display_name,publication_year,primary_location,authorships,type,biblio,cited_by_count" + (abs ? ",abstract_inverted_index" : "") + "&sort=publication_year:desc",
    orcidRecord: (orcid: string) => "https://pub.orcid.org/v3.0/" + orcid + "/record",
    thesesSearch: (name: string) => "https://theses.fr/api/v1/personnes/recherche/?q=" + enc(name) + "&debut=0&nombre=200",
    thesesPerson: (ppn: string) => "https://theses.fr/api/v1/personnes/personne/" + ppn,
    /** The IdRef number of the person carrying this ORCID iD (srcmore140): {"sudoc":null} for nobody. */
    idrefByOrcid: (orcid: string) => "https://www.idref.fr/services/id2idref/" + orcid + "&format=text/json",
    /** The whole notice. */
    idrefNotice: (ppn: string) => "https://www.idref.fr/" + ppn + ".json",
    /** Semantic Scholar, on a click only (citation counts, step 2; srcauto140): up to 500 papers by their DOI in one
     *  request (POST, body {"ids": ["DOI:10...", ...]}: api.semanticscholar.org/graph/v1/swagger.json, read
     *  2026-12-22) -- their authors, their abstracts, or both --, then the author's figures. Keyless public pool. */
    s2Batch: (fields: string) => "https://api.semanticscholar.org/graph/v1/paper/batch?fields=" + fields,
    s2Author: (id: string) => "https://api.semanticscholar.org/graph/v1/author/" + enc(id) + "?fields=name,url,hIndex,citationCount,paperCount",
    /** A Google Scholar public profile's first page (MJT 2026-11-25: "Yes, add the
     *  Google Scholar page"): robots.txt allows /citations?user= -- that page
     *  only, never /scholar or a cstart page. Read on a click, as HTML. */
    scholarProfile: (user: string) => "https://scholar.google.com/citations?user=" + enc(user) + "&hl=en",
    /** HAL's author reference (ids140): the forms of an author that carry this ORCID iD, with their IdHAL and IdRef. The
     *  field holds the iD's whole address; a bare iD finds nobody (checked live 2026-12-22). Keyless. */
    halAuthor: (orcid: string) => "https://api.archives-ouvertes.fr/ref/author/?q=" + enc("orcidId_s:\"https://orcid.org/" + orcid + "\"")
        + "&fl=fullName_s,idHal_s,orcidId_s,idrefId_s&wt=json",
    /** zbMATH Open's author records (srcmore140): the ones that carry this ORCID iD (`en:`, its external ids), or one by its
     *  id. Nobody is an HTTP 404. Keyless; its terms: api.zbmath.org/v1/static/terms-and-conditions.html (MJT 2026-12-22
     *  18:08, "Accept"). One request a click, for one researcher. */
    zbmathByOrcid: (orcid: string) => "https://api.zbmath.org/v1/author/_search?search_string=" + enc("en:" + orcid) + "&page=0&results_per_page=10",
    zbmathAuthor: (id: string) => "https://api.zbmath.org/v1/author/" + enc(id),
    wikidata: (query: string) => "https://query.wikidata.org/sparql?format=json&query=" + enc(query),
    wikidataMirror: (query: string) => "https://qlever.dev/api/wikidata?query=" + enc(query),
};

/** The web page of a record (what a source name links to). */
export const WV_PP_WEB = {
    openalex: (id: string) => "https://openalex.org/" + id,
    orcid: (orcid: string) => "https://orcid.org/" + orcid,
    thesesfr: (ppn: string) => "https://theses.fr/" + ppn,
    idref: (ppn: string) => "https://www.idref.fr/" + ppn,
    wikidata: (q: string) => "https://www.wikidata.org/wiki/" + q,
    hal: (id: string) => "https://cv.hal.science/" + id,
    zbmath: (id: string) => "https://zbmath.org/authors/" + id,
};

const tail = (u: any) => String(u || "").replace(/\/+$/, "").split("/").pop() || "";

/** Years as the tab writes them: "2018–2026", "2025–", "2013". */
export function wvPpYears(from: number | null, to: number | null, open?: boolean): string {
    if (from && open) return from + "–";
    if (from && to && from !== to) return from + "–" + to;
    if (from || to) return String(from || to);
    return "";
}

// ---- OpenAlex -----------------------------------------------------------------

export interface WvPpCandidate {
    id: string;
    name: string;
    orcid: string;
    works: number;
    institutions: string[];
}

/** The profiles an author search returned (homonyms, split profiles): for the
 *  user to pick, never taken on the name. */
export function wvPpCandidates(json: any): WvPpCandidate[] {
    const out: WvPpCandidate[] = [];
    for (const r of (json && json.results) || []) {
        const id = wvPpNormId("openalex", tail(r && r.id));
        if (!id) continue;
        out.push({
            id,
            name: String(r.display_name || ""),
            orcid: wvPpNormId("orcid", tail(r.orcid)),
            works: Number(r.works_count) || 0,
            institutions: ((r.last_known_institutions || []) as any[]).map((i) => String(i && i.display_name || "")).filter(Boolean),
        });
    }
    return out;
}

/** The author of the work `json` (an OpenAlex work with its authorships)
 *  whose name fits the person: the profile that wrote THIS paper -- an id
 *  reached through the paper, not a name search. Null unless exactly one
 *  author fits. */
export function wvPpAuthorOfWork(json: any, last: string, first: string): { id: string; orcid: string; work: string } | null {
    const fits: any[] = [];
    for (const a of (json && json.authorships) || []) {
        const au = a && a.author;
        const name = wvOaAuthorName(a);
        const parts = name.trim().split(/\s+/);
        // OpenAlex writes "First Last": try every split, last words as the last name; all of them for a name in one word.
        let ok = false;
        for (let k = 0; k < parts.length && !ok; k++) {
            if (wvPpNameMatch(parts.slice(k).join(" "), parts.slice(0, k).join(" "), last, first)) ok = true;
        }
        if (ok && au && au.id) fits.push(a);
    }
    // A profile named "Anonymous" holds anybody's papers: not one to read them by.
    if (fits.length !== 1 || wvOaNobodys(fits[0])) return null;
    return { id: wvPpNormId("openalex", tail(fits[0].author.id)), orcid: wvPpNormId("orcid", tail(fits[0].author.orcid)), work: tail(json.id) };
}

/** How many papers one Semantic Scholar batch request takes ("Can only process 500 paper ids at a time"). */
export const WV_PP_S2_BATCH = 500;

/** One paper of a batch's answer (null in its place when Semantic Scholar does not know the DOI). */
export interface WvPpS2Paper { externalIds?: { DOI?: string } | null; abstract?: string | null; authors?: Array<{ authorId?: string | null; name?: string }> | null }

/** Does a name as Semantic Scholar writes it ("G. Wilson") fit the researcher's? Every split of its words tried. */
function s2NameFits(name: string, last: string, first: string): boolean {
    const parts = String(name || "").trim().split(/\s+/);
    for (let k = 0; k < parts.length; k++) if (wvPpNameMatch(parts.slice(k).join(" "), parts.slice(0, k).join(" "), last, first)) return true;
    return false;
}

/** The researcher's record at Semantic Scholar, chosen by the works in common (srcauto140, the master 2026-12-22 13:07:
 *  "choosing the record by shared works, never by name"): `papers` is what it answered for THEIR works' DOIs, and the
 *  record is the author on the most of them. The name only tells the researcher from the co-authors of those same
 *  works; no search by name is ever made. Semantic Scholar often splits a person into a main record and small ones: the
 *  main one shares the most works. "" when it cannot be told -- two records share as many, or one work alone in several
 *  -- or when nobody of that name is on them, unless one author is on nearly all of five works or more and nobody else
 *  on more than half (a name written otherwise). `shared` of `of`: the works that decided; `others`: the other records of
 *  that name on them, each on fewer. `not`: the records the user rejected. */
export function wvPpS2Pick(papers: ReadonlyArray<WvPpS2Paper | null>, last: string, first: string, not: readonly string[] = []): { id: string; shared: number; of: number; others: number } {
    const by = new Map<string, { n: number; fits: boolean }>();
    let of = 0;
    for (const p of papers || []) {
        const seen = new Set<string>();
        for (const a of (p && p.authors) || []) {
            const id = a && a.authorId ? String(a.authorId) : "";
            if (!id || not.includes(id)) continue;
            const e = by.get(id) || { n: 0, fits: false };
            if (!seen.has(id)) { e.n++; seen.add(id); }
            if (!e.fits && s2NameFits(String(a.name || ""), last, first)) e.fits = true;
            by.set(id, e);
        }
        if (seen.size) of++;
    }
    const none = { id: "", shared: 0, of, others: 0 };
    const all = [...by.entries()].sort((a, b) => b[1].n - a[1].n);
    const fits = all.filter((e) => e[1].fits);
    if (fits.length) {
        const [id, e] = fits[0];
        if (fits[1] && fits[1][1].n === e.n) return none;
        return e.n >= Math.min(2, of) ? { id, shared: e.n, of, others: fits.length - 1 } : none;
    }
    // With a record rejected, the author left on most works is as well a co-author.
    if (!not.length && of >= 5 && all[0][1].n >= 0.9 * of && !(all[1] && all[1][1].n > of / 2)) return { id: all[0][0], shared: all[0][1].n, of, others: 0 };
    return none;
}

/** The abstracts of a batch's answer, by DOI (lower case): the papers come in the order asked, and one that names
 *  another DOI than the one asked is not taken. */
export function wvPpS2Abstracts(papers: ReadonlyArray<WvPpS2Paper | null>, dois: readonly string[]): Map<string, string> {
    const out = new Map<string, string>();
    dois.forEach((d, i) => {
        const p = papers && papers[i];
        const doi = String(d || "").toLowerCase();
        const own = p && p.externalIds && p.externalIds.DOI ? String(p.externalIds.DOI).toLowerCase() : doi;
        const text = String((p && p.abstract) || "").replace(/\s+/g, " ").trim();
        if (doi && own === doi && text) out.set(doi, text);
    });
    return out;
}

/** Asking a throttling service again (people.ts _wvPeopleGetPolite): tries in all, the backoff without a Retry-After,
 *  the waits' budget (psplit140, MJT's brief: "~1 min cap, max 3 tries"). */
export const WV_PP_RETRY = { tries: 3, backoff: [5000, 20000], budgetMs: 60000 };

/** The same, short: Semantic Scholar asked without a key by Look Up What Is Missing (MJT 2026-12-22 14:58: "Add Semantic
 *  Scholar has never worked for me"; the master 14:59: "asked last, with a short limit, when no key is set"): once more. */
export const WV_PP_RETRY_SHORT = { tries: 2, backoff: [3000], budgetMs: 5000 };

/** The same for Semantic Scholar with the user's key (keycheck140, the master 2026-12-22 16:48: "Think about a longer gap
 *  after a 429 (honour Retry-After if it is sent) rather than a faster retry"): it often refuses for a moment, a good key
 *  too; longer and longer waits, inside the same minute. */
export const WV_PP_RETRY_KEY = { tries: 5, backoff: [5000, 10000, 20000, 20000], budgetMs: 60000 };

/** How long to wait (ms) before asking again after a refusal, or null to stop and say so: only a 429 or a 503, by the
 *  Retry-After when there is one (at least 1 s), else the backoff; `i`: the tries failed before this one, `waited`:
 *  the ms already waited; `rule`: how long to insist. */
export function wvPpRetryWait(status: number, after: number | null, i: number, waited: number, rule: typeof WV_PP_RETRY = WV_PP_RETRY): number | null {
    if ((status !== 429 && status !== 503) || i + 1 >= rule.tries) return null;
    const ms = after !== null ? Math.max(after, 1) * 1000 : rule.backoff[Math.min(i, rule.backoff.length - 1)];
    return waited + ms > rule.budgetMs ? null : ms;
}

/** A researcher's Semantic Scholar figures, as the cache keeps them (`date`:
 *  the day they were read); null when the answer has none. */
export interface WvPpS2 { id: string; name: string; url: string; h: number; cites: number; papers: number; date: string; /** The OpenAlex profile whose works chose it (people-asked.ts wvPpS2By). */ by?: string[];
    /** How it was found (wvPpS2Pick); not in what was stored before gsqrow141. */ shared?: number; of?: number; others?: number }

export function wvPpS2Figures(json: any, date: string): WvPpS2 | null {
    const n = (v: any) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);
    if (!json || !json.authorId || !Number.isFinite(n(json.hIndex)) || !Number.isFinite(n(json.citationCount))) return null;
    const url = /^https:\/\/www\.semanticscholar\.org\//.test(String(json.url || "")) ? String(json.url) : "https://www.semanticscholar.org/author/" + encodeURIComponent(String(json.authorId));
    return { id: String(json.authorId), name: String(json.name || ""), url, h: n(json.hIndex), cites: n(json.citationCount), papers: Number.isFinite(n(json.paperCount)) ? n(json.paperCount) : 0, date };
}

/** The name to search a profile by: the first given name and the last name. That search wants every word, and a profile is
 *  often written without the middle initial or the second given name a record has (MJT 2026-12-22 15:18: "It only
 *  searched the full name, so could not find the profile"). A hyphenated given name stays whole; initials alone are left
 *  out ("U. K.", "UK" beside a last name not in capitals). A letter without capitals (one Chinese character) is a name. */
export function wvPpScholarFindName(first: string, last: string): string {
    const surname = String(last || "").trim().replace(/\s+/g, " ");
    const caps = surname !== surname.toUpperCase();
    const isInitial = (p: string) => /^(\p{Lu}|\p{Ll})$/u.test(p) || (caps && /^\p{Lu}{2,3}$/u.test(p));
    let given = "";
    for (const word of String(first || "").trim().split(/\s+/)) {
        // "U.K." and "K.Ute" are several.
        for (const part of word.split(".").map((p) => p.split("-").filter((x) => x && !isInitial(x)).join("-"))) if (part && !given) given = part;
    }
    return [given, surname].filter(Boolean).join(" ");
}

/** Google Scholar's search of the profiles by name, for the user's own browser: never requested by Weavero (robots.txt
 *  closes it, and Google asks for a sign-in there: it answers 302 to accounts.google.com without one, seen 2026-12-22). */
export function wvPpScholarFindURL(first: string, last: string): string {
    return "https://scholar.google.com/citations?view_op=search_authors&mauthors=" + enc(wvPpScholarFindName(first, last));
}

// The id of a profile, from its address or typed (the record's own rule for the fact "scholar").
/** A Google Scholar profile's user id, from its address or bare; "" when the text is neither. */
export const wvPpScholarId = (text: string): string => wvPpProfileId("scholar", text);

/** A researcher's Google Scholar figures, as the cache keeps them. */
export interface WvPpScholar { user: string; h: number; i10: number; cites: number; date: string }

/** The figures of a profile page: its table of Citations, h-index and i10-index
 *  ("All" column, the first of each row's two `gsc_rsb_std` cells). Null when the
 *  page has no such table (a refusal, a CAPTCHA, a page changed). */
export function wvPpScholarFigures(html: string, user: string, date: string): WvPpScholar | null {
    const t = String(html || "");
    const at = t.indexOf("gsc_rsb_st");
    if (at < 0) return null;
    const cells: number[] = [];
    const re = /<td[^>]*class="[^"]*\bgsc_rsb_std\b[^"]*"[^>]*>\s*([\d,.\s ]*)\s*<\/td>/g;
    re.lastIndex = at;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) && cells.length < 6) cells.push(Number(m[1].replace(/[^\d]/g, "")));
    if (cells.length < 6 || cells.some((n) => !Number.isFinite(n))) return null;
    return { user, cites: cells[0], h: cells[2], i10: cells[4], date };
}

/** An ISO 3166-1 alpha-2 code as a source wrote it, upper case; "" when it is
 *  none. */
export function wvPpCountryOf(v: any): string {
    const s = String(v == null ? "" : v).trim().toUpperCase();
    return /^[A-Z]{2}$/.test(s) ? s : "";
}

/** The country or the title `value` in `out` is that of a post at `name`: as the institution's own line writes it (WvPpLine.at). */
function postOf(out: readonly WvPpLine[], fact: "country" | "position", value: unknown, name: unknown): void {
    const n = typeof name === "string" ? name.trim() : "", v = typeof value === "string" ? value.trim() : "", l = v && n ? out.find((x) => x.fact === fact && wvPpSame(fact, x.value, v)) : undefined;
    const as = (out.find((x) => x.fact === "institution" && wvPpSame("institution", x.value, n)) || { value: n }).value;
    if (l && !(l.at || []).includes(as)) l.at = [...(l.at || []), as];
}

/** An OpenAlex author profile's lines: its id, its ORCID, its current
 *  institutions (last_known_institutions, with the years its works list for
 *  each) and their countries (each institution's `country_code`, people3).
 *  All suggested (OpenAlex is not one of the confirmed sources). Also the
 *  names it knows the person by. */
export function wvPpFromOpenAlexAuthor(json: any): { lines: WvPpLine[]; names: string[] } {
    const id = wvPpNormId("openalex", tail(json && json.id));
    if (!id) return { lines: [], names: [] };
    const url = WV_PP_WEB.openalex(id);
    const out: WvPpLine[] = [{ fact: "openalex", value: id, source: "openalex", url, status: "suggested" }];
    const orcid = wvPpNormId("orcid", tail(json.orcid));
    if (orcid) out.push({ fact: "orcid", value: orcid, source: "openalex", url, status: "suggested" });
    const years = new Map<string, number[]>();
    for (const a of json.affiliations || []) {
        const iid = tail(a && a.institution && a.institution.id);
        if (iid) years.set(iid, ((a.years || []) as any[]).map(Number).filter((n) => n > 0));
    }
    for (const i of json.last_known_institutions || []) {
        const name = String(i && i.display_name || "").trim();
        if (!name) continue;
        const ys = years.get(tail(i.id)) || [];
        const line: WvPpLine = { fact: "institution", value: name, source: "openalex", url, status: "suggested" };
        const y = ys.length ? wvPpYears(Math.min(...ys), Math.max(...ys)) : "";
        if (y) line.years = y;
        const ror = wvPpRorId(i.ror);
        if (ror) line.ref = { ror };
        out.push(line);
    }
    for (const i of json.last_known_institutions || []) {
        const c = wvPpCountryOf(i && i.country_code);
        if (c && !out.some((l) => l.fact === "country" && l.value === c)) out.push({ fact: "country", value: c, source: "openalex", url, status: "suggested" });
        postOf(out, "country", c, i && i.display_name);
    }
    const names: string[] = [];
    for (const n of [json.display_name, ...((json.display_name_alternatives || []) as any[])]) {
        const s = String(n || "").replace(/\s+/g, " ").trim();
        if (!wvOaNobodysName(s) && !names.includes(s)) names.push(s);
    }
    // The same names as forms of the name (people4): one line per form.
    out.push(...wvPpFormLines(names, "openalex", url));
    return { lines: out, names };
}

/** One work of a person, as the People tab lists it (the cache keeps these). */
export interface WvPpWork {
    id: string;
    doi: string;
    title: string;
    year: number | null;
    venue: string;
    /** The first authors' names, and how many there are. */
    authors: string[];
    nAuthors: number;
    /** The authors after them, up to WV_PP_AUTHORS_MAX in all, and every kept author's OpenAlex id in the same order (its
     *  digits, "-" for none, a space between): the co-authors' counts (lib/people-scope.ts). Absent when there are three
     *  or fewer, and in a cache written before scope140 (a new Look Up Online writes them). */
    more?: string[];
    aids?: string;
    /** Those of the profiles it was asked by that sign it and are not among `aids` (its digits, a space between): the 51st author
     *  or later (j6-people-data.md 2). Absent when there is none, and in an older cache. */
    own?: string;
    /** The OpenAlex ids ("I…") of the places the researcher's OWN line on it names, never a co-author's: their papers by
     *  place and year (lib/people-places.ts, affdates140). Absent when it names none, and in an older cache. */
    at?: string[];
    /** Those of `at` that every author of the work has, the researcher having another one there (placesure141): often the
     *  publisher's list for the whole paper. Absent when there is none, for a single author, and in an older cache. */
    atAll?: string[];
    /** Zotero's item type for it (`wvPpWorkItemType`), for its icon and the
     *  Type filter; absent in a cache written before 2026-11-25. */
    type?: string;
    /** OpenAlex's own type ("article", "conference-abstract", "dataset"...):
     *  "Count as My Paper" decides by it (lib/citing.ts wvCtTypeDefault) -- Zotero's
     *  `type` folds abstracts into conference papers. Absent in a cache written
     *  before 1.3.0-citing.1 (a Refresh writes it). */
    oaType?: string;
    /** As a citation gives them (OpenAlex `biblio`): "1044", "5", "A13" or
     *  "125-140"; absent when the source has none. */
    volume?: string;
    issue?: string;
    pages?: string;
    /** Times cited, as OpenAlex counted at the Refresh (`cited_by_count`);
     *  absent in a cache written before 2026-11-26. */
    cited?: number;
    /** Where `abstract` is from when it is not OpenAlex ("s2": Semantic Scholar, srcauto140; "aps": the talk's
     *  page on the APS meeting sites, aps140; "epmc": Europe PMC, srcmore140), and the day it was read. A
     *  later Refresh keeps it while OpenAlex has none (wvPpKeepAbstracts). Shown with its source's name; never written
     *  to a library item. */
    absSrc?: "s2" | "aps" | "epmc";
    absDate?: string;
    /** Europe PMC's, kept whole (people-epmc.ts wvPpEpmcAbsOld). */
    absWhole?: boolean;
    /** Its abstract, rebuilt from OpenAlex's `abstract_inverted_index` of the same works request (lib/openalex.ts
     *  wvOaAbstract), shown by the Researchers tab's item pane for a work none of your libraries holds (pabs140).
     *  Absent when OpenAlex has none, and in a cache written before 1.4.0-pabs140.1 (a Refresh writes it). */
    abstract?: string;
    /** Its own link, kept only when it is a talk's page on the APS meeting sites (lib/aps-talk.ts, aps140). */
    page?: string;
    /** Its PubMed number, as OpenAlex gives it (srcmore140); absent when it has none, and in an older cache. */
    pmid?: string;
    /** The day it was published (YYYY-MM-DD), when OpenAlex gives one: the item pane's (paperinfo141). Absent in an older cache. */
    date?: string;
    /** The grants it names, their OpenAlex ids ("G…") with a space between, "" for none: how many of the works kept name each
     *  (lib/people-rest.ts wvPpGrantsOver). Absent in a cache written before worksall141. */
    gr?: string;
}

/** The words the libraries' matcher (lib/ref-match.ts wvRefMatch) reads a work by: authors, year, title, journal, DOI. The
 *  DOI as it is, never as an address to open (lib/text.ts wvDoiUrl): the matcher undoes no escape, and a work whose DOI
 *  holds "#" or "?" inside was not found by it (joinrev141, 2026-12-23). */
export function wvPpRefText(w: Pick<WvPpWork, "authors" | "year" | "title" | "venue" | "doi">): string {
    return [w.authors.join(", "), w.year ? "(" + w.year + ")" : "", w.title, w.venue, w.doi ? "https://doi.org/" + w.doi : ""].filter(Boolean).join(". ");
}

/** A researcher's citation figures (MJT 2026-11-25, approved: citation counts
 *  and h-index, each with its source and date). `from`: "openalex" -- OpenAlex's
 *  own figures for the one profile (summary_stats, cited_by_count); "works" --
 *  computed from the works listed, when the researcher has several profiles
 *  (an h-index does not add up) or OpenAlex gave none. `works`: how many works
 *  the figures stand on (the computed ones only). */
export interface WvPpMetrics { h: number; i10: number; cites: number; from: "openalex" | "works"; profiles: number; works: number }

export function wvPpMetrics(authors: any[], works: WvPpWork[] | null): WvPpMetrics | null {
    const prof = (authors || []).filter((a) => a && typeof a === "object");
    // One entry per profile of theirs: with one that was not read, the other's figures are not the whole person's.
    const ss = prof.length === 1 && authors.length === 1 ? prof[0].summary_stats : null;
    const num = (v: any) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);
    if (ss && Number.isFinite(num(ss.h_index)) && Number.isFinite(num(prof[0].cited_by_count))) {
        return { h: num(ss.h_index), i10: Number.isFinite(num(ss.i10_index)) ? num(ss.i10_index) : 0, cites: num(prof[0].cited_by_count), from: "openalex", profiles: 1, works: 0 };
    }
    // Once per work: a work listed under two profiles is one work.
    const seen = new Set<string>();
    const cs: number[] = [];
    for (const w of works || []) {
        if (!w || typeof w.cited !== "number" || seen.has(w.id)) continue;
        seen.add(w.id);
        cs.push(w.cited);
    }
    if (!cs.length) return null;
    cs.sort((a, b) => b - a);
    let h = 0;
    while (h < cs.length && cs[h] >= h + 1) h++;
    return { h, i10: cs.filter((n) => n >= 10).length, cites: cs.reduce((s, n) => s + n, 0), from: "works", profiles: prof.length, works: cs.length };
}

/** Zotero's item type for an OpenAlex work: its `type`, and for an article
 *  where it appeared (`primary_location.source.type`). The values recorded
 *  live on 2026-11-25 (group_by=type for one author: article,
 *  conference-abstract, book-chapter, conference-paper, report, book,
 *  editorial, preprint, book-review, erratum, other, dataset, dissertation,
 *  letter, review; source types journal, conference, repository, ebook
 *  platform, book series). Anything else: Zotero's generic "document". */
export function wvPpWorkItemType(type: string, sourceType: string): string {
    const t = String(type || "").replace(/^https:\/\/openalex\.org\/types\//, "");
    const s = String(sourceType || "").replace(/^https:\/\/openalex\.org\/source-types\//, "").replace(/%20/g, " ");
    // What a journal prints, by where it is: a repository's copy and a meeting's are not journal articles.
    if (["article", "review", "editorial", "letter", "erratum"].includes(t)) return s === "conference" ? "conferencePaper" : s === "repository" ? "preprint" : "journalArticle";
    const map: Record<string, string> = {
        "preprint": "preprint", "conference-paper": "conferencePaper", "conference-abstract": "conferencePaper",
        "book-chapter": "bookSection", "book": "book", "report": "report", "dataset": "dataset", "dissertation": "thesis",
        "book-review": "journalArticle",
    };
    return map[t] || "document";
}

/** Series that print a meeting's abstracts, whatever type OpenAlex gives each: a society's bulletin, "... Meeting
 *  Abstracts", "... Conference Abstracts". Narrow on purpose: a journal that also prints abstracts is not one. */
const MEETING_ABSTRACTS = /^bulletin of the american physical society\b|\b(?:meeting|conference) abstracts\b/i;

/** The item type an OpenAlex work is listed under (typescope141): its own, but for a "journal article" that is not one
 *  -- a meeting's abstract by its series, or a work with neither a journal nor a DOI, which OpenAlex calls an article for want
 *  of anything better. Read at each draw, so works kept from before follow too. */
export function wvPpWorkListType(w: { id?: string; type?: string; venue?: string; doi?: string }): string {
    if (w.type !== "journalArticle" || !/^W\d/.test(String(w.id || ""))) return w.type || "";
    if (MEETING_ABSTRACTS.test(w.venue || "")) return "conferencePaper";
    return w.venue || w.doi ? "journalArticle" : "document";
}

/** A work whose title is nothing but a DOI -- its own, or any: a publisher's
 *  supplementary file (AIP's "10.1063/5.9912942.8": Crossref holds them as
 *  datasets titled by their DOI, OpenAlex copies them as works). Never listed,
 *  never counted (MJT 2026-11-26: "Hide them entirely"). */
export function wvPpWorkIsDoiOnly(w: { title?: string; doi?: string } | null): boolean {
    const t = String((w && w.title) || "").trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").toLowerCase();
    if (!t) return false;
    return /^10\.\d{4,9}\/\S+$/.test(t) || t === String((w && w.doi) || "").trim().toLowerCase();
}

/** How many of a works page's works are only a DOI (wvPpWorkIsDoiOnly): taken
 *  off OpenAlex's count. */
export function wvPpWorksHidden(json: any): number {
    let n = 0;
    for (const w of (json && json.results) || []) {
        if (tail(w && w.id) && wvPpWorkIsDoiOnly({ title: String((w && (w.display_name || w.title)) || ""), doi: String((w && w.doi) || "").replace(/^https?:\/\/(dx\.)?doi\.org\//i, "") })) n++;
    }
    return n;
}

/** The authors kept of one work. OpenAlex's lists stop at 100; beyond some fifty a paper is a large collaboration's,
 *  whose list says little about who works with whom, and its names would be most of the cache. */
export const WV_PP_AUTHORS_MAX = 50;

/** A work's kept authors, each with its OpenAlex id ("" when unknown). */
export function wvPpWorkAuthors(w: Pick<WvPpWork, "authors" | "more" | "aids">): Array<{ name: string; id: string }> {
    const ids = String(w.aids || "").split(" ");
    return [...(w.authors || []), ...(w.more || [])].map((name, i) => ({ name, id: /^\d+$/.test(ids[i] || "") ? "A" + ids[i] : "" }));
}

/** The profiles known to sign `w`, by their digits: those of its kept authors, and the ones it was asked by. */
export const wvPpWorkBy = (w: Pick<WvPpWork, "aids" | "own"> | null | undefined): string[] => (String((w && w.aids) || "") + " " + String((w && w.own) || "")).split(" ").filter((a) => /\d/.test(a));

/** Every author of `w` is kept, or as many as Weavero keeps: false for a work of a cache that kept the first three. */
export function wvPpWorkAuthorsAll(w: Pick<WvPpWork, "authors" | "more" | "nAuthors">): boolean {
    return (w.authors || []).length + (w.more || []).length >= Math.min(Number(w.nAuthors) || 0, WV_PP_AUTHORS_MAX);
}

/** A works page's works, newest first; a work titled by its DOI alone left out. `self`: the researcher's OpenAlex ids,
 *  whose places each work keeps (`at`), and which of them sign it (`own`). OpenAlex names 100 authors of a work in a list: past
 *  them, one asked by alone signs it; of several, it is not known which. */
export function wvPpWorks(json: any, self: readonly string[] = []): WvPpWork[] {
    const out: WvPpWork[] = [];
    for (const w of (json && json.results) || []) {
        const id = tail(w && w.id);
        if (!id) continue;
        const title = String(w.display_name || w.title || "").replace(/\s+/g, " ").trim();
        const doi = String(w.doi || "").replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").trim().toLowerCase();
        if (wvPpWorkIsDoiOnly({ title, doi })) continue;
        const who = ((w.authorships || []) as any[]).map((a) => ({
            name: wvOaAuthorName(a),
            id: (/^A(\d+)$/.exec(wvOaNobodys(a) ? "" : tail(a && a.author && a.author.id)) || ["", "-"])[1],
        })).filter((a) => a.name);
        const au = who.map((a) => a.name), kept = who.slice(0, WV_PP_AUTHORS_MAX);
        out.push({
            id,
            doi,
            title,
            year: Number(w.publication_year) || null,
            venue: String((w.primary_location && w.primary_location.source && w.primary_location.source.display_name) || "").trim(),
            authors: au.slice(0, 3),
            nAuthors: au.length,
            more: kept.length > 3 ? kept.slice(3).map((a) => a.name) : undefined,
            aids: kept.some((a) => a.id !== "-") ? kept.map((a) => a.id).join(" ") : undefined,
            type: w.type ? wvPpWorkItemType(w.type, (w.primary_location && w.primary_location.source && w.primary_location.source.type) || "") : undefined,
            oaType: w.type ? String(w.type).replace(/^https:\/\/openalex\.org\/types\//, "") : undefined,
            volume: String((w.biblio && w.biblio.volume) || "").trim() || undefined,
            issue: String((w.biblio && w.biblio.issue) || "").trim() || undefined,
            pages: wvOaPages(w.biblio) || undefined,
            cited: typeof w.cited_by_count === "number" && Number.isFinite(w.cited_by_count) ? w.cited_by_count : undefined,
        });
        // Only when there is one: the cache keeps no empty field for each of a person's hundreds of works.
        const abs = wvOaAbstract(w.abstract_inverted_index);
        if (abs) out[out.length - 1].abstract = abs;
        const own = ((w.authorships || []) as any[]).filter((a) => self.includes(tail(a && a.author && a.author.id)));
        const at = [...new Set(own.flatMap((a) => (a.institutions || []) as any[]).map((i) => tail(i && i.id)).filter((i) => /^I\d+$/.test(i)))];
        if (at.length) out[out.length - 1].at = at;
        const names = own.map((a) => tail(a.author.id)), by = (names.length || self.length !== 1 ? names : self).map((a) => a.replace(/\D/g, "")).filter((a) => !kept.some((k) => k.id === a));
        if (by.length) out[out.length - 1].own = [...new Set(by)].join(" ");
        // A list given whole to each author (placesure141): it says little when the researcher has another place on it.
        const every = ((w.authorships || []) as { institutions?: { id?: string }[] }[]).map((a) => ((a && a.institutions) || []).map((i) => tail(i && i.id)));
        const all = at.length > 1 && every.length > 1 ? at.filter((i) => every.every((x) => x.includes(i))) : [];
        if (all.length) out[out.length - 1].atAll = all;
        const page = wvApsTalkURL(w.primary_location && w.primary_location.landing_page_url);
        if (page) out[out.length - 1].page = page;
        const pm = /(?:^|\/)(\d{1,9})\/?$/.exec(String((w.ids && w.ids.pmid) || ""));
        if (pm) out[out.length - 1].pmid = pm[1];
        if (/^\d{4}-\d\d-\d\d$/.test(String(w.publication_date || ""))) out[out.length - 1].date = String(w.publication_date);
        out[out.length - 1].gr = [...new Set(((w.awards || []) as any[]).map((g) => tail(g && g.id)).filter(Boolean))].join(" ");
    }
    return out;
}

/** `works` just read from OpenAlex, with the abstracts another source gave before (`prev`: the works kept until now) for
 *  those OpenAlex still has none for. */
export function wvPpKeepAbstracts(works: WvPpWork[], prev: readonly WvPpWork[] | null | undefined): WvPpWork[] {
    // By DOI, else by OpenAlex's id: a talk has no DOI (aps140).
    const had = new Map<string, WvPpWork>();
    for (const w of prev || []) if (w && w.absSrc && w.abstract) { had.set(w.id, w); if (w.doi) had.set(w.doi.toLowerCase(), w); }
    for (const w of had.size ? works : []) {
        const p = w.abstract ? undefined : (w.doi && had.get(w.doi.toLowerCase())) || had.get(w.id);
        if (p) { w.abstract = p.abstract; w.absSrc = p.absSrc; w.absDate = p.absDate; if (p.absWhole) w.absWhole = true; }
    }
    return works;
}

/** How many works the list has in all (OpenAlex's count). */
export function wvPpWorksCount(json: any): number {
    return Number(json && json.meta && json.meta.count) || 0;
}

// ---- ORCID --------------------------------------------------------------------

/** Whether a role on ORCID reads as a research doctorate (lib/people-degree.ts). */
export const wvPpOrcidIsPhd = (role: unknown): boolean => wvDegreeOf(role) === "phd";

/** An ORCID record's affiliations of one group ("employments"), each as ORCID wrote it. */
export function wvPpOrcidAffs(json: any, group: string, inner: string): any[] {
    const out: any[] = [];
    const g = json && json["activities-summary"] && json["activities-summary"][group];
    for (const grp of (g && g["affiliation-group"]) || []) {
        for (const s of grp.summaries || []) if (s && s[inner]) out.push(s[inner]);
    }
    return out;
}
const yearOf = (d: any) => { const v = d && d.year && d.year.value; return v ? Number(v) || null : null; };

/** A person's ORCID record's lines (confirmed: ORCID is a confirmed source):
 *  the CURRENT position(s) and institution(s) -- employments that run on the
 *  day `today` (lib/people-when.ts) -- and the country of each (its organization.address.country, people3);
 *  the PhD (an education or qualification whose role reads as a doctorate:
 *  its institution, its country, its end year), the web pages. */
export function wvPpFromOrcid(json: any, orcid: string, today = wvPpToday()): WvPpLine[] {
    const url = WV_PP_WEB.orcid(orcid);
    const out: WvPpLine[] = [{ fact: "orcid", value: orcid, source: "orcid", url, status: "confirmed" }];
    // The institution's ROR id, where ORCID gives one ("disambiguated-organization"; its other registries are not ours).
    type OrcidAff = { organization?: { "disambiguated-organization"?: Record<string, unknown> | null } | null } | null;
    const rorOf = (e: OrcidAff) => { const o = e && e.organization && e.organization["disambiguated-organization"]; return wvPpRorId(o && o["disambiguated-organization-identifier"]); };
    const add = (fact: string, value: any, years?: string, ror?: string) => {
        const v = String(value || "").trim();
        if (!v) return;
        // The same value twice in one record (two current employments in one
        // country) is one line.
        if (!years && out.some((l) => l.fact === fact && l.value === v && !l.years)) return;
        // One title or one institution of two posts: once, with the years of the post that started last (they come first).
        if ((fact === "position" || fact === "institution") && out.some((l) => l.fact === fact && wvPpSame(fact, l.value, v, l.ref, ror ? { ror } : undefined))) return;
        const l: WvPpLine = { fact, value: v, source: "orcid", url, status: "confirmed" };
        if (years) l.years = years;
        if (ror) l.ref = { ror };
        out.push(l);
    };
    const countryOf = (e: any) => wvPpCountryOf(e && e.organization && e.organization.address && e.organization.address.country);
    // The posts of today, the one that started last first; one without a start last.
    const open = wvPpOrcidAffs(json, "employments", "employment-summary").filter((e) => wvPostState(e, today) === "now");
    for (const e of open.sort((a, b) => (yearOf(b["start-date"]) || 0) - (yearOf(a["start-date"]) || 0))) {
        const since = yearOf(e["start-date"]), end = yearOf(e["end-date"]), y = since ? wvPpYears(since, end, !end) : "";
        if (e["role-title"]) add("position", e["role-title"], y);
        add("institution", e.organization && e.organization.name, y, rorOf(e));
        add("country", countryOf(e));
        const at = e.organization && e.organization.name;
        postOf(out, "position", e["role-title"], at);
        postOf(out, "country", countryOf(e), at);
    }
    const phd = [...wvPpOrcidAffs(json, "educations", "education-summary"), ...wvPpOrcidAffs(json, "qualifications", "qualification-summary")]
        .filter((e) => wvPpOrcidIsPhd(e["role-title"]));
    for (const e of phd) {
        add("phd.institution", e.organization && e.organization.name, undefined, rorOf(e));
        add("phd.country", countryOf(e));
        const y = yearOf(e["end-date"]);
        if (y) add("phd.year", String(y));
    }
    const urls = (json && json.person && json.person["researcher-urls"] && json.person["researcher-urls"]["researcher-url"]) || [];
    for (const u of urls) {
        const v = u && u.url && u.url.value;
        add("web", v);
        // One of their links that is a profile's address (Google Scholar, ResearchGate...; ids140).
        const pr = wvPpProfileRead(String(v || ""));
        if (pr) add(pr.key, pr.id);
    }
    // The ids other sites gave them ("external-identifiers": ResearcherID, Scopus Author ID...), theirs alone ("self").
    const ext = json && json.person && json.person["external-identifiers"] && json.person["external-identifiers"]["external-identifier"];
    for (const e of Array.isArray(ext) ? ext : []) {
        if (!e || (e["external-id-relationship"] && String(e["external-id-relationship"]).toLowerCase() !== "self")) continue;
        const pr = wvPpProfileOfOrcid(e["external-id-type"], e["external-id-value"], e["external-id-url"] && e["external-id-url"].value);
        if (!pr) continue;
        add(pr.fact, pr.value);
        const l = pr.page ? out.find((x) => x.fact === pr.fact && x.value === pr.value) : null;
        if (l && !l.page) l.page = pr.page;
    }
    // The forms of the name (people4): the record's name, its credit name, its
    // other names ("Also known as").
    const nm = (json && json.person && json.person.name) || {};
    const val = (x: any) => String((x && x.value) || "").trim();
    const forms: string[] = [wvPpNameJoin(val(nm["family-name"]), val(nm["given-names"])), val(nm["credit-name"])];
    const others = (json && json.person && json.person["other-names"] && json.person["other-names"]["other-name"]) || [];
    for (const o of Array.isArray(others) ? others : []) forms.push(String((o && o.content) || ""));
    for (const l of wvPpFormLines(forms, "orcid", url)) { l.status = "confirmed"; out.push(l); }
    out.push(...wvPpGrantsFromOrcid(json, url));
    return out;
}

// ---- theses.fr / IdRef ----------------------------------------------------------

/** The people of that name on theses.fr with an IdRef record: a sign that it could know the researcher, nothing more
 *  (never taken as them: a name is no proof). Its list is not in the order of the likeness: of the first ten for a common name
 *  none had the first name too, 138 in all (2026-12-23), so 200 are asked for (awardscut141). */
export function wvPpThesesCandidates(json: any, last: string, first: string): string[] {
    const out: string[] = [];
    for (const p of (json && json.personnes) || []) {
        if (!p || !p.has_idref || !/^\d{8}[\dX]$/i.test(String(p.id || ""))) continue;
        if (wvPpNameMatch(String(p.nom || ""), String(p.prenom || ""), last, first)) out.push(String(p.id).toUpperCase());
    }
    return out;
}

/** The IdRef number of the person carrying an ORCID iD (id2idref), "" for nobody. Two notices of one person: the first. */
export function wvPpIdrefOf(json: unknown): string {
    const many = <T>(x: T | T[] | null | undefined): T[] => (Array.isArray(x) ? x : x ? [x] : []);
    const sudoc = (json as { sudoc?: IdrefFound | IdrefFound[] | null } | null)?.sudoc;
    for (const q of many(sudoc)) for (const r of many(q.query && q.query.result)) { const id = wvPpNormId("idref", String(r.ppn || "")); if (id) return id; }
    return "";
}
/** Whose the notice says it is, by the ORCID iDs it carries: "theirs" (one of `iDs`), "other" (somebody else's), "" (none, or
 *  no iD to compare with). */
export function wvPpIdrefWhose(json: unknown, iDs: readonly string[]): "theirs" | "other" | "" {
    const said = iDs.length ? wvPpFromIdref(json, "").filter((l) => l.fact === "orcid").map((l) => l.value) : [];
    return !said.length ? "" : said.some((x) => iDs.includes(x)) ? "theirs" : "other";
}
interface IdrefFound { query?: { result?: { ppn?: string } | Array<{ ppn?: string }> | null } }

/** A notice as www.idref.fr/<PPN>.json writes it: UNIMARC, a subfield alone an object, a number a number. */
interface IdrefSub { code?: string | number; content?: string | number }
interface IdrefField { tag?: string; subfield?: IdrefSub | IdrefSub[] }
/** The other ids a notice carries (field 035, $2) and the fact each is. */
const IDREF_IDS: ReadonlyArray<readonly [string, string]> = [["ORCID", "orcid"], ["WIKIDATA", "wikidata"], ["SCOPUSID", "scopus"], ["ZBMATH", "zbmath"], ["IDHAL", "hal"]];
/** A post held: the words such a note begins with. "Directeur de thèse" is a thesis supervised, no post. */
const IDREF_JOB = /^(?!direct(?:eur|rice) de thèse)(?:professeure?|ma[iî]tre(?:sse)?|direct(?:eur|rice)|chargée?|chercheu(?:r|se)|enseignante?|ingénieure?|assistante?|attachée?|doctorante?|post-?doctorante?|médecin|praticien(?:ne)?|conservat(?:eur|rice)|archiviste|astronome|physicien(?:ne)?|géologue)(?![\p{L}])/iu;

/** A birth or a death: the year of such a note is no post's ("Physicien né en 1950"). */
const IDREF_LIFE = /(?<!\p{L})(?:née?|naissance|morte?|décédée?|décès)(?!\p{L})/iu;

/** What stands before a year and is no part of the post: any word after a bracket or "depuis", else a month, a season, "vers". */
const IDREF_DATED = new RegExp("^(.+?)(?:[\\s,;]*\\(\\s*(depuis|en)?\\s*(?:\\p{L}+\\s+)?|[\\s,;]+(?:(depuis)\\s+(?:\\p{L}+\\s+)?|(?:en\\s+)?(?:(?:janv(?:ier)?|f[ée]v(?:r(?:ier)?)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|ao[uû]t"
    + "|sept(?:embre)?|oct(?:obre)?|nov(?:embre)?|d[ée]c(?:embre)?|printemps|été|automne|hiver|début|fin|vers|environ)\\.?\\s+)?))((?:19|20)\\d\\d)(?:\\s*[-–]\\s*((?:19|20)\\d\\d))?\\)?$", "iu");

/** A dated note's text and its years, null when it ends with no date: "… (en 2002)", "…, 2009", "… (2010-2015)",
 *  "… depuis septembre 2018". */
function idrefDated(text: string): { value: string; years: string; last: number } | null {
    const t = text.replace(/\s+/g, " ").trim().replace(/\.$/, "");
    const m = IDREF_DATED.exec(t);
    if (!m) return null;
    const [, value, how, since, from, to] = m, open = /^depuis$/i.test(how || since || "");
    return { value: value.trim(), years: from + (open ? "–" : to ? "–" + to : ""), last: Number(to || from) };
}

/** What IdRef's notice `ppn` says: the ids it carries (confirmed: MJT's answer 3), and, suggested, the year of birth and
 *  the newest dated post among the notes of its cataloguers. Its country is a nationality, its $c a description: not taken. */
export function wvPpFromIdref(json: unknown, ppn: string): WvPpLine[] {
    const rec = (json as { record?: { datafield?: IdrefField | IdrefField[] } | null } | null)?.record;
    if (!rec) return [];
    const fields = Array.isArray(rec.datafield) ? rec.datafield : rec.datafield ? [rec.datafield] : [];
    const url = WV_PP_WEB.idref(ppn), out: WvPpLine[] = [{ fact: "idref", value: ppn, source: "idref", url, status: "confirmed" }];
    const add = (fact: string, value: string, status: WvPpLine["status"], years?: string) => {
        if (value && !out.some((l) => l.fact === fact && l.value === value)) out.push({ fact, value, source: "idref", url, status, ...(years ? { years } : {}) });
    };
    const all = (tag: string, code: string) => fields.filter((d) => String(d.tag) === tag).flatMap((d) => (Array.isArray(d.subfield) ? d.subfield : d.subfield ? [d.subfield] : []))
        .filter((x) => String(x.code) === code).map((x) => String(x.content === undefined || x.content === null ? "" : x.content).trim());
    const one = (d: IdrefField, code: string) => { const x = (Array.isArray(d.subfield) ? d.subfield : d.subfield ? [d.subfield] : []).find((y) => String(y.code) === code); return String((x && x.content) || "").trim(); };
    for (const [kind, fact] of IDREF_IDS) for (const d of fields) if (String(d.tag) === "035" && one(d, "2").toUpperCase() === kind) add(fact, wvPpNormId(fact, one(d, "a")), "confirmed");
    const born = [...all("103", "a"), ...all("200", "f")].map((x) => /^((?:1[89]|20)\d\d)(?![\dX.])|^((?:1[89]|20)\d\d)\d{4}$/i.exec(x)).find(Boolean);
    if (born) add("birth.year", born[1] || born[2], "suggested");
    const posts = [...all("340", "a"), ...all("810", "b")].filter((x) => IDREF_JOB.test(x) && !IDREF_LIFE.test(x)).map(idrefDated).filter((x): x is NonNullable<ReturnType<typeof idrefDated>> => !!x);
    const post = posts.sort((a, b) => b.last - a.last)[0];
    if (post) add("position", post.value, "suggested", post.years);
    return out;
}

const nameOf = (p: any) => wvPpNameJoin(String((p && p.nom) || ""), String((p && p.prenom) || ""));
const ppnRef = (p: any): WvPpRef | undefined => {
    const id = p && p.has_idref !== false ? wvPpNormId("idref", String(p.id || "")) : "";
    return id ? { idref: id } : undefined;
};

/** A theses.fr person's lines (confirmed: theses.fr is a confirmed source):
 *  from their own defended thesis the institution, its
 *  country -- France: theses.fr lists the theses defended in France (people3;
 *  its records carry no country field) --, the year, the title and each
 *  advisor (directeur) as a link; and each thesis they supervised, its author
 *  as a student (in progress: no year). */
export function wvPpFromThesesPerson(json: any, ppn: string): WvPpLine[] {
    const url = WV_PP_WEB.thesesfr(ppn);
    const out: WvPpLine[] = [{ fact: "idref", value: ppn, source: "idref", url: WV_PP_WEB.idref(ppn), status: "confirmed" }];
    const th = (json && json.theses) || {};
    const role = (re: RegExp) => Object.keys(th).filter((k) => re.test(k)).flatMap((k) => th[k] || []);
    const line = (fact: string, v: any, more?: Partial<WvPpLine>) => {
        const s = String(v || "").replace(/\s+/g, " ").trim();
        if (s) out.push(Object.assign({ fact, value: s, source: "thesesfr", url, status: "confirmed" } as WvPpLine, more || {}));
    };
    for (const t of role(/^auteur/i)) {
        if (!t || (t.status && !/soutenue/i.test(String(t.status)))) continue;
        line("phd.institution", t.etablissement_soutenance && t.etablissement_soutenance.nom);
        if (!out.some((l) => l.fact === "phd.country")) line("phd.country", "FR");
        const y = String(t.date_soutenance || "").slice(0, 4);
        if (/^\d{4}$/.test(y)) line("phd.year", y);
        line("phd.thesis", t.titre);
        for (const d of t.directeurs || []) line("link.advisor", nameOf(d), { ref: ppnRef(d), years: /^\d{4}$/.test(y) ? y : undefined });
    }
    for (const t of role(/^directeur/i)) {
        const y = String((t && t.date_soutenance) || "").slice(0, 4);
        for (const a of (t && t.auteurs) || []) line("link.student", nameOf(a), { ref: ppnRef(a), years: /^\d{4}$/.test(y) ? y : undefined });
    }
    // Lines without the optional parts they did not get.
    for (const l of out) { if (!l.ref) delete l.ref; if (!l.years) delete l.years; }
    return out;
}

// ---- Wikidata --------------------------------------------------------------------

/** The one query per Refresh (research doc 3.7: one batched query, cached):
 *  the person -- by their Wikidata item, else their ORCID iD -- with their
 *  IdRef and OpenAlex ids, their profiles elsewhere (lib/people-profiles.ts's
 *  properties, ids140), their date of birth (P569, people3), and each
 *  doctoral advisor (P184) and doctoral student (P185) with their ids.
 *  Prefixes written out: the QLever mirror has none of its own. */
export function wvPpWikidataQuery(by: { qid?: string; orcid?: string }): string | null {
    const qid = wvPpNormId("wikidata", by.qid || ""), orcid = wvPpNormId("orcid", by.orcid || "");
    if (!qid && !orcid) return null;
    const who = qid ? "VALUES ?p { wd:" + qid + " }" : "?p wdt:P496 \"" + orcid + "\" .";
    // Named in each part: the QLever mirror reads an OPTIONAL or a branch of a UNION on its own, and one without the person
    // for the whole of Wikidata (its 30 s limit ended the request, measured 2026-12-26).
    const linked = who + " ?p wdt:P184|wdt:P185 ?o .";
    // The person's names (people4: aliases in every language, the English,
    // "mul" or Chinese label) and their links are two branches of one UNION, so their rows
    // add up instead of multiplying (a name per row, a link per row; the same
    // answer shape from WDQS and QLever, both recorded 2026-11-24).
    return [
        "PREFIX wd: <http://www.wikidata.org/entity/>",
        "PREFIX wdt: <http://www.wikidata.org/prop/direct/>",
        "PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>",
        "PREFIX skos: <http://www.w3.org/2004/02/skos/core#>",
        "SELECT ?p ?pOrcid ?pIdref ?pOa ?pBirth ?pName ?idp ?idv ?rel ?o ?oLabel ?oOrcid ?oIdref ?oOa WHERE {",
        "  " + who,
        "  OPTIONAL { " + who + " ?p wdt:P496 ?pOrcid }",
        "  OPTIONAL { " + who + " ?p wdt:P269 ?pIdref }",
        "  OPTIONAL { " + who + " ?p wdt:P10283 ?pOa }",
        "  OPTIONAL { " + who + " ?p wdt:P569 ?pBirth }",
        "  OPTIONAL {",
        "    { " + who + " ?p skos:altLabel ?pName }",
        "    UNION",
        "    { " + who + " ?p rdfs:label ?pName FILTER(LANG(?pName) = \"en\" || LANG(?pName) = \"mul\" || STRSTARTS(LANG(?pName), \"zh\")) }",
        "    UNION",
        // One row an id: a branch of the union too.
        "    { " + who + " VALUES ?idp { " + WV_PP_PROFILES.filter((d) => d.wd).map((d) => "wdt:" + d.wd).join(" ") + " } ?p ?idp ?idv }",
        "    UNION",
        "    {",
        "      " + who,
        "      VALUES ?rel { wdt:P184 wdt:P185 }",
        "      ?p ?rel ?o .",
        "      OPTIONAL { " + linked + " ?o rdfs:label ?oLabel FILTER(LANG(?oLabel) = \"en\" || LANG(?oLabel) = \"mul\") }",
        "      OPTIONAL { " + linked + " ?o wdt:P496 ?oOrcid }",
        "      OPTIONAL { " + linked + " ?o wdt:P269 ?oIdref }",
        "      OPTIONAL { " + linked + " ?o wdt:P10283 ?oOa }",
        "    }",
        "  }",
        "} LIMIT 400",
    ].join("\n");
}

/** The SPARQL answer's lines (suggested: Wikidata is not a confirmed
 *  source): the person's item and the ids it carries, their birth year (the
 *  year of P569's xsd:dateTime, "1963-09-15T00:00:00Z" -- recorded from the
 *  QLever mirror 2026-11-24; an unknown value is a blank node, no year), each
 *  advisor and student as a link with theirs. Null when the person has no
 *  item. */
export function wvPpFromWikidata(json: any): { qid: string; lines: WvPpLine[] } | null {
    const rows: any[] = (json && json.results && json.results.bindings) || [];
    const v = (r: any, k: string) => (r && r[k] && typeof r[k].value === "string" ? r[k].value : "");
    const qid = rows.length ? wvPpNormId("wikidata", tail(v(rows[0], "p"))) : "";
    if (!qid) return null;
    const url = WV_PP_WEB.wikidata(qid);
    const out: WvPpLine[] = [{ fact: "wikidata", value: qid, source: "wikidata", url, status: "suggested" }];
    const seen = new Set<string>();
    const add = (fact: string, value: string, ref?: WvPpRef) => {
        const key = fact + "|" + value + "|" + JSON.stringify(ref || {});
        if (!value || seen.has(key)) return;
        seen.add(key);
        const l: WvPpLine = { fact, value, source: "wikidata", url, status: "suggested" };
        if (ref && Object.keys(ref).length) l.ref = ref;
        out.push(l);
    };
    const links = new Map<string, { fact: string; ref: WvPpRef; label: string }>();
    const names: string[] = [];
    for (const r of rows) {
        const nm = v(r, "pName"); if (nm) names.push(nm);
        const o = wvPpNormId("orcid", v(r, "pOrcid")); if (o) add("orcid", o);
        const i = wvPpNormId("idref", v(r, "pIdref")); if (i) add("idref", i);
        const a = wvPpNormId("openalex", v(r, "pOa")); if (a) add("openalex", a);
        const pf = WV_PP_PROFILES.find((d) => !!d.wd && d.wd === tail(v(r, "idp")));
        if (pf) add(pf.key, wvPpProfileId(pf.key, v(r, "idv")));
        const b = /^(\d{4})-\d\d-\d\d/.exec(v(r, "pBirth")); if (b) add("birth.year", b[1]);
        const rel = tail(v(r, "rel"));
        const oq = wvPpNormId("wikidata", tail(v(r, "o")));
        if (!oq || (rel !== "P184" && rel !== "P185")) continue;
        const fact = rel === "P184" ? "link.advisor" : "link.student";
        const k = fact + "|" + oq;
        const cur = links.get(k) || { fact, ref: { wikidata: oq } as WvPpRef, label: "" };
        const lo = wvPpNormId("orcid", v(r, "oOrcid")); if (lo && !cur.ref.orcid) cur.ref.orcid = lo;
        const li = wvPpNormId("idref", v(r, "oIdref")); if (li && !cur.ref.idref) cur.ref.idref = li;
        const la = wvPpNormId("openalex", v(r, "oOa")); if (la && !cur.ref.openalex) cur.ref.openalex = la;
        const lab = v(r, "oLabel");
        if (lab && (!cur.label || (r.oLabel && r.oLabel["xml:lang"] === "en"))) cur.label = lab;
        links.set(k, cur);
    }
    for (const l of links.values()) add(l.fact, l.label || (l.ref.wikidata as string), l.ref);
    // The forms of the name (people4): each once, whatever its language tag; those in Chinese characters are never cut off.
    const han = names.filter((n) => wvHanName(n));
    out.push(...wvPpFormLines(names.filter((n) => !wvHanName(n)), "wikidata", url).slice(0, 30), ...wvPpFormLines(han, "wikidata", url).slice(0, 5));
    return { qid, lines: out };
}

// ---- HAL -------------------------------------------------------------------------

/** What HAL's author reference holds for ORCID iD `orcid` (suggested): the IdHAL and the IdRef. A person has several forms
 *  there ("Ute Ondarra", "U. Ondarra"); only those that carry this very iD count, each id once. */
export function wvPpFromHal(json: unknown, orcid: string): WvPpLine[] {
    const list = (x: unknown): unknown[] => (Array.isArray(x) ? (x as unknown[]) : x == null ? [] : [x]);
    const texts = (x: unknown): string[] => list(x).filter((y): y is string => typeof y === "string");
    const resp = json && typeof json === "object" ? (json as { response?: { docs?: unknown } }).response : null;
    const forms = list(resp && resp.docs).filter((d): d is { idHal_s?: unknown; orcidId_s?: unknown; idrefId_s?: unknown } =>
        !!d && typeof d === "object" && texts((d as { orcidId_s?: unknown }).orcidId_s).some((o) => wvPpNormId("orcid", o) === orcid));
    const out: WvPpLine[] = [];
    const take = (fact: string, vals: string[]) => {
        for (const x of vals) {
            const value = wvPpNormId(fact, x);
            if (value && !out.some((l) => l.fact === fact && l.value === value)) out.push({ fact, value, source: "hal", status: "suggested" });
        }
    };
    take("hal", forms.flatMap((d) => texts(d.idHal_s)));
    take("idref", forms.flatMap((d) => texts(d.idrefId_s)));
    // Their public page there, when they have one.
    const own = out.find((l) => l.fact === "hal");
    if (own) for (const l of out) l.url = WV_PP_WEB.hal(own.value);
    return out;
}

// ---- zbMATH Open ------------------------------------------------------------------

/** The classes of the Mathematics Subject Classification (their two digits), in short words. "00", general, says nothing
 *  of anybody. The record keeps these words, whatever the interface's language; the page writes them in it
 *  (weavero-people-msc, by the class: wvPpMscCode). */
const MSC: Record<string, string> = {
    "01": "History of mathematics", "03": "Mathematical logic", "05": "Combinatorics", "06": "Ordered structures", "08": "General algebraic systems", "11": "Number theory",
    "12": "Field theory and polynomials", "13": "Commutative algebra", "14": "Algebraic geometry", "15": "Linear algebra", "16": "Associative rings and algebras",
    "17": "Nonassociative rings and algebras", "18": "Category theory", "19": "K-theory", "20": "Group theory", "22": "Lie groups", "26": "Real functions",
    "28": "Measure and integration", "30": "Complex analysis", "31": "Potential theory", "32": "Several complex variables", "33": "Special functions",
    "34": "Ordinary differential equations", "35": "Partial differential equations", "37": "Dynamical systems", "39": "Difference and functional equations",
    "40": "Sequences and series", "41": "Approximation theory", "42": "Fourier analysis", "43": "Abstract harmonic analysis", "44": "Integral transforms",
    "45": "Integral equations", "46": "Functional analysis", "47": "Operator theory", "49": "Calculus of variations and optimal control", "51": "Geometry",
    "52": "Convex and discrete geometry", "53": "Differential geometry", "54": "General topology", "55": "Algebraic topology", "57": "Manifolds",
    "58": "Global analysis", "60": "Probability theory", "62": "Statistics", "65": "Numerical analysis", "68": "Computer science", "70": "Mechanics of particles and systems",
    "74": "Mechanics of deformable solids", "76": "Fluid mechanics", "78": "Optics and electromagnetism", "80": "Thermodynamics and heat transfer", "81": "Quantum theory",
    "82": "Statistical mechanics", "83": "Relativity and gravitation", "85": "Astronomy and astrophysics", "86": "Geophysics", "90": "Operations research",
    "91": "Game theory and economics", "92": "Mathematical biology", "93": "Systems and control theory", "94": "Information and communication", "97": "Mathematics education",
};
const MSC_CODE = new Map(Object.entries(MSC).map(([code, name]) => [name, code]));
/** The class whose words are `name`, "" when it is none's. */
export const wvPpMscCode = (name: string): string => MSC_CODE.get(name) || "";
/** A main field is one of at least this share (%) of their works there; so many at the most. */
const MSC_SHARE = 10, MSC_MAX = 5;

/** What zbMATH Open's answer (WV_PP_API.zbmathByOrcid, or zbmathAuthor for the id `by.code` the user kept) holds for the
 *  person, suggested: their id there, the other ids, the name in characters, their page, their main fields in words. Only
 *  a record that carries the ORCID iD `by.orcid` itself counts, never one by its name; asked for by its id, one that says
 *  another ORCID iD is somebody else's. `by.not`: the ids the user said are not them. Its Mathematics Genealogy and GND
 *  ids and its prizes are left out: no place on the page for them yet. */
export function wvPpFromZbmath(json: unknown, by: { orcid?: string; code?: string; not?: readonly string[] }): WvPpLine[] {
    type Rec = Record<string, unknown>;
    const recs = (x: unknown): Rec[] => (Array.isArray(x) ? (x as unknown[]) : []).filter((y): y is Rec => !!y && typeof y === "object");
    const text = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
    const result = json && typeof json === "object" ? (json as { result?: unknown }).result : null;
    const out: WvPpLine[] = [];
    for (const a of recs(Array.isArray(result) ? result : [result])) {
        const code = wvPpNormId("zbmath", text(a.code)), ids = recs(a.external_ids);
        if (!code || (by.not || []).includes(code)) continue;
        const iDs = ids.filter((x) => x.type === "orcid").map((x) => wvPpNormId("orcid", text(x.external_id))).filter(Boolean);
        const theirs = by.code ? code === by.code && (!by.orcid || !iDs.length || iDs.includes(by.orcid)) : !!by.orcid && iDs.includes(by.orcid);
        if (!theirs) continue;
        const url = WV_PP_WEB.zbmath(code);
        const add = (fact: string, value: string, page?: string) => {
            if (value && !out.some((l) => l.fact === fact && l.value === value)) out.push({ fact, value, source: "zbmath", url, status: "suggested", ...(page ? { page } : {}) });
        };
        add("zbmath", code);
        for (const x of ids) {
            const v = text(x.external_id);
            if (x.type === "orcid" || x.type === "wikidata" || x.type === "idref") add(x.type, wvPpNormId(x.type, v));
            else if (x.type === "google_scholar") add("scholar", wvPpProfileId("scholar", v));
            else if (x.type === "dblp" && /^[\w/-]+$/.test(v)) add(WV_PP_PROFILE_OTHER, "DBLP " + v, "https://dblp.org/pid/" + v);
            else if (x.type === "homepage" && /^https?:\/\/[^\s/]+/i.test(v)) {
                const p = wvPpProfileRead(v);
                if (p && p.id) add(p.key, p.id); else add("web", v);
            }
        }
        // "lat": another spelling in Latin letters, sometimes a namesake's.
        out.push(...wvPpFormLines(recs(a.further_spellings).filter((x) => text(x.charset) && x.charset !== "lat").map((x) => text(x.name)), "zbmath", url));
        for (const f of recs(a.main_fields).filter((x) => MSC[text(x.field)] && Number(x.percent) >= MSC_SHARE).slice(0, MSC_MAX)) add("topics", MSC[text(f.field)]);
    }
    return out;
}

// ---- what the sources' answers say together (srcauto140) -----------------------

/** The Google Scholar profiles a source gives that nobody confirmed (Wikidata's, ids140): each once, with the sources that
 *  give it; none once ORCID or the user says which one is theirs. For the Data Sources page's question: a profile given by
 *  Wikidata alone can be someone else's. */
export function wvPpScholarLinks(rec: WvPpRecord): Array<{ user: string; url: string; sources: string[] }> {
    const gs = wvPpGroups(rec, "scholar").map((g) => g.filter((l) => l.status !== "rejected")).filter((g) => g.length);
    if (gs.some((g) => g.some((l) => l.status === "chosen" || l.status === "confirmed"))) return [];
    return gs.map((g) => ({ user: g[0].value, url: "https://scholar.google.com/citations?user=" + g[0].value, sources: [...new Set(g.map((l) => l.source as string))] }));
}

/** Is there a sign that theses.fr or IdRef could know this researcher (srcauto140: "the 'No IdRef id' gap is noise" for
 *  someone with no tie to France)? Any one of: a value of theirs from theses.fr or IdRef, or an IdRef id; France as
 *  their country or their PhD's; somebody of that name on theses.fr (`hits`); a French institution in what ORCID holds
 *  (any job or study) or OpenAlex (a last known one, or one of theirs in two different years or more: a single year can
 *  be one paper's mistake). `raw`: the sources' answers as the cache keeps them. */
export function wvPpFranceSign(rec: WvPpRecord, raw: { openalex?: Record<string, unknown>; orcid?: unknown } | null | undefined, hits: number): boolean {
    if (hits > 0) return true;
    for (const l of wvPpMatchLines(rec)) {
        if (l.status === "rejected") continue;
        if (l.source === "thesesfr" || l.source === "idref" || l.fact === "idref") return true;
        if ((l.fact === "country" || l.fact === "phd.country") && wvPpCountryOf(l.value) === "FR") return true;
    }
    const fr = (c: unknown) => wvPpCountryOf(c) === "FR";
    // The record of an iD that is no longer theirs says nothing of them (pplrev141d), as in their affiliations (people-places.ts).
    const kept = raw && raw.orcid as { "orcid-identifier"?: { path?: unknown } | null } | null | undefined;
    const path = kept && kept["orcid-identifier"] && kept["orcid-identifier"].path, iD = typeof path === "string" ? path : "";
    const orcid = !iD || wvPpIds(rec, "orcid").some((x) => wvPpSame("orcid", x, iD)) ? kept : null;
    for (const [group, inner] of [["employments", "employment-summary"], ["educations", "education-summary"], ["qualifications", "qualification-summary"]]) {
        for (const e of wvPpOrcidAffs(orcid, group, inner)) if (fr(e.organization && e.organization.address && e.organization.address.country)) return true;
    }
    const ids = rec.lines.filter((l) => l.fact === "openalex" && l.status === "rejected").map((l) => l.value.toUpperCase());
    for (const [id, a] of Object.entries((raw && raw.openalex) || {})) {
        if (ids.includes(id.toUpperCase())) continue;
        const au = a as { last_known_institutions?: Array<{ id?: string; country_code?: string }>; affiliations?: Array<{ institution?: { id?: string; country_code?: string }; years?: number[] }> } | null;
        // One paper's place is no sign, unless they have no better one (placesure141).
        const years = new Map((au?.affiliations || []).map((x) => [x?.institution?.id || "", new Set(x?.years || []).size]));
        const better = [...years.values()].some((n) => n >= 2);
        if (((au && au.last_known_institutions) || []).some((i) => i && fr(i.country_code) && !(better && years.get(i.id || "") === 1))) return true;
        if (((au && au.affiliations) || []).some((x) => x && x.institution && fr(x.institution.country_code) && new Set(x.years || []).size >= 2)) return true;
    }
    return false;
}

// ---- the followed lists ------------------------------------------------------

export interface WvPpFollowEntry { name: string; last: string; first: string; openalex: string[]; confidence: string }

/** The followed authors of an alerts file (lib/feed-score.ts wvFdIsAlertsDoc;
 *  the file feeds.ts imports and exports, weavero/feeds/alerts.json or one the
 *  user picks) -- enabled entries, each with the OpenAlex ids the file's tool
 *  resolved and its confidence in them -- plus names of Weavero's own Feeds
 *  list that the file does not hold (no id: a profile to pick). */
export function wvPpFollowEntries(alertsDoc: any, feedsNames: string[]): WvPpFollowEntry[] {
    const out: WvPpFollowEntry[] = [];
    const isAlerts = wvFdIsAlertsDoc(alertsDoc);
    for (const e of isAlerts && Array.isArray(alertsDoc.followed_authors) ? alertsDoc.followed_authors : []) {
        if (!e || typeof e !== "object" || e.enabled === false) continue;
        const name = String(e.name || "").replace(/\s+/g, " ").trim();
        if (!name) continue;
        const ids = (Array.isArray(e.openalex) ? e.openalex : []).map((x: any) => wvPpNormId("openalex", String(x || ""))).filter(Boolean);
        const n = wvPpSplitName(name);
        out.push({ name, last: n.last, first: n.first, openalex: ids, confidence: String(e.confidence || "") });
    }
    for (const raw of feedsNames || []) {
        const name = String(raw || "").replace(/\s+/g, " ").trim();
        if (!name) continue;
        const n = wvPpSplitName(name);
        if (out.some((x) => wvPpNameMatch(x.last, x.first, n.last, n.first))) continue;
        out.push({ name, last: n.last, first: n.first, openalex: [], confidence: "" });
    }
    return out;
}
