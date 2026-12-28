// Has the preprint a reference cites a published version? (pubver146; MJT 2026-12-26 06:19, "Ok" to a mark "This preprint has
// a published version".) Only what a source states: OpenAlex keeps a preprint and its journal version as ONE work, with the
// place of each. Measured before the code (2026-12-26): Crossref's own relation has 2 of 5 for bioRxiv and none for arXiv,
// whose DOIs are DataCite's. A wrong link is worse than none, so what OpenAlex says is held against the reference too
// (wvPvOf). Pure: modules/pubver.ts asks, keeps and draws.

import { wvPpAnyDoi } from "./people-sources";
import { wvRefArxivIds, wvRefDOIs, wvRefFirstAuthorIs } from "./ref-match";
import { WV_PREPRINT_DOI } from "./ref-other-work";
import { wvRefWebPlaceAgrees, wvRefWebTitle } from "./ref-web";
import { wvTitleDiffers, wvTitleNotice } from "./title-differs";

/** The published version, as OpenAlex gives it. */
export interface WvPvPub { doi: string; title: string; journal: string; year: string; volume: string; page: string; authors: string[] }
/** What was answered of a preprint, and when (ms); `pub` null: no published version known. */
export interface WvPvAnswer { at: number; pub: WvPvPub | null }
export type WvPvAnswers = Map<string, WvPvAnswer>;

const AX = "10.48550/arxiv.";
const DAY = 86400000;
/** An answer is kept 30 days, one of none 7 (the lists of OpenAlex's citing papers: lib/cited-keep.ts). */
const KEEP = 30 * DAY, KEEP_NONE = 7 * DAY;
const MOST = 4000;
/** Preprints in one request. */
const PER_ASK = 50;
/** After a request that failed: a minute, twice as long each time, half an hour at the most. */
const HOLD_MS = 60000, HOLD_MOST_MS = 1800000;

const str = (x: unknown): string => (typeof x === "string" ? x.trim() : typeof x === "number" ? String(x) : "");
const cleanDoi = (x: unknown): string => str(x).toLowerCase().replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "");
type Rec = Record<string, unknown>;
const rec = (x: unknown): Rec => (x && typeof x === "object" ? x as Rec : {});
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x as unknown[] : []);

/** Is `doi`, in lower case, a preprint server's? */
export const wvPvIsPreprint = (doi: string): boolean => WV_PREPRINT_DOI.test(doi);
/** `doi`, in lower case, without the version an arXiv, bioRxiv or medRxiv address ends with ("…v2"): the servers register
 *  the preprint's DOI without it. */
export const wvPvBare = (doi: string): string => doi.replace(/^(10\.(?:48550\/arxiv\.|(?:1101|64898)\/(?=[\d.]+v)).+?)v\d+$/, "$1")
    // The address of a page of it: "…v2.full.pdf".
    .replace(/^(10\.(?:1101|64898)\/(?:\d{4}\.\d\d\.\d\d\.)?\d{5,})v\d+[./].*$/, "$1");

/** The DOI of the one preprint the reference `text` cites, "" for none, several, or one that has another DOI beside it. */
export function wvPvPreprint(text: string): string {
    const t = String(text || ""), ids = new Set(wvRefArxivIds(t).map((a) => AX + a));
    for (const d of wvRefDOIs(t).map(wvPvBare)) {
        if (!WV_PREPRINT_DOI.test(d)) return "";
        ids.add(d);
    }
    return ids.size === 1 ? Array.from(ids)[0] : "";
}

/** The one request for the preprints `dois`: their DOIs, nothing else. */
export function wvPvUrl(dois: readonly string[]): string {
    return "https://api.openalex.org/works?filter=doi:" + wvPpAnyDoi(dois)
        + "&per_page=100&select=doi,display_name,publication_year,primary_location,locations,biblio,authorships";
}

/** The DOI of the preprint the place `x` of a work is (one of OpenAlex's `locations`), or the DOI its page is under; "" for none. */
export function wvPvPlace(x: unknown): string {
    const l = rec(x), url = str(l.landing_page_url);
    const m = /arxiv\.org\/(?:abs|pdf)\/(.+?)(?:v\d+)?$/i.exec(url);
    return m ? AX + m[1].toLowerCase() : cleanDoi(url);
}

/** What the answer `json` says of the preprints `asked`: null, no published version; a preprint it does not hold is not in
 *  the map. Null for what is no answer. */
export function wvPvRead(json: unknown, asked: readonly string[]): Map<string, WvPvPub | null> | null {
    const results = rec(json).results;
    if (!Array.isArray(results)) return null;
    const out = new Map<string, WvPvPub | null>(), want = new Set(asked);
    for (const x of results as unknown[]) {
        const w = rec(x), doi = cleanDoi(w.doi), first = rec(w.primary_location), source = rec(first.source);
        const has = new Set(arr(w.locations).map(wvPvPlace).concat(doi));
        // Printed in a journal or in proceedings, its DOI that page's: never a repository's copy, nor another preprint.
        const printed = /^10\.\d+\//.test(doi) && !WV_PREPRINT_DOI.test(doi) && cleanDoi(first.landing_page_url) === doi
            && first.version === "publishedVersion" && source.type !== "repository" && !!str(source.display_name);
        const b = rec(w.biblio);
        const pub: WvPvPub | null = printed ? {
            doi, title: str(w.display_name), journal: str(source.display_name), year: str(w.publication_year), volume: str(b.volume), page: str(b.first_page),
            authors: arr(w.authorships).slice(0, 3).map((a) => str(rec(rec(a).author).display_name).split(/\s+/).pop() || "").filter(Boolean),
        } : null;
        for (const d of has) {
            if (!want.has(d)) continue;
            const was = out.get(d);
            // Two works that say different things of one preprint: nothing sure.
            out.set(d, out.has(d) && (was ? was.doi : "") !== (pub ? pub.doi : "") ? null : pub);
        }
    }
    return out;
}

/** The words of a journal's name, or of its abbreviation, that name it. */
const nameWords = (s: string): string[] => (s.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().match(/\p{L}+/gu) || []).filter((w) => !/^(?:the|of|and|in|on|for|de|la|et|und|der)$/.test(w));

/** Does `text` print the name of the journal, whole or abbreviated ("J. Fluid Mech.")? Two words at least: "Nature" is a word. */
function namesJournal(text: string, journal: string): boolean {
    const want = nameWords(journal), have = nameWords(text);
    if (want.length < 2) return false;
    return have.some((_, i) => want.every((w, k) => { const h = have[i + k]; return !!h && w.startsWith(h) && (h.length > 1 || w.length === 1 || k === 0); }));
}

/** Words that say nothing of which paper it is, on top of those of one or two letters. */
const PLAIN = /^(?:the|and|for|with|from|into|onto|its|are|was|were|has|have|via|using|between|under|over|that|this|can|how)$/;
/** A title's words, two spellings of one word the same ("modelling", "modeling"; "vapour", "vapor"; "disc", "disk"). */
const titleWords = (s: string): string[] => (s.replace(/<[^<>]*>/g, "").normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [])
    .filter((w) => !PLAIN.test(w)).map((w) => w.replace(/(.)\1/g, "$1").replace(/our/g, "or").replace(/z/g, "s").replace(/^disc(?=s?$)/, "disk").replace(/s$/, ""));

/** Is a word of one title another word in the other? A title made longer or shorter is the same paper; one with a word
 *  swapped can be its companion on another thing. Of 505 public preprints (2026-12-26) OpenAlex gave one such; the check
 *  leaves 66 of the 489 right ones out, renamed on the way to the journal: no mark rather than a wrong one. */
function swapped(a: string, b: string): boolean {
    const only = (x: string[], y: string[]) => { const flat = y.join(""), have = new Set(y); return x.some((w) => !have.has(w) && !(w.length > 3 && flat.includes(w))); };
    // A word cut at a line's end is whole again.
    const A = titleWords(a.replace(/(\p{L})[-\u00ad]\s+(?=\p{Ll})/gu, "$1")), B = titleWords(b);
    return only(A, B) && only(B, A);
}

/** Does `bare`, a reference without its preprint's number and links, print the place of `pub` in its journal? */
const printed = (bare: string, pub: { journal: string; volume: string; page: string }): boolean => namesJournal(bare, pub.journal)
    || (!!(pub.page || pub.volume) && wvRefWebPlaceAgrees(bare, { page: pub.page, volume: pub.volume, "container-title": [pub.journal] }));
const bareOf = (t: string): string => t.replace(/\barxiv(?:\s*(?:preprint|e-?prints?))?\s*[:.]?\s*(?:arxiv\s*:\s*)?\S+/gi, " ").replace(/https?:\/\/\S+|\b10\.\d{4,}\/\S+/g, " ");
/** Does the reference `text`, a preprint's number in it, cite the paper in its journal, `pub`, all the same ("Phys. Rev. X 1,
 *  1, arXiv:...")? */
export const wvPvInJournal = (text: string, pub: { journal: string; volume: string; page: string }): boolean => !!pub.journal && printed(bareOf(text), pub);

/** The published version to name beside the reference `text`, or null: the reference prints it already, or prints another
 *  title (another part, another number, a paper whose erratum it is), or another first author, than the paper OpenAlex gives. */
export function wvPvOf(text: string, pub: WvPvPub | null | undefined): WvPvPub | null {
    if (!pub) return null;
    const t = String(text || ""), bare = bareOf(t);
    if (printed(bare, pub)) return null;
    const read = wvRefWebTitle(t), flat = t.replace(/\s+/g, " ");
    // The title is read to its first stop: the part it says it is comes after ("Drops on plates. Part I.").
    const part = read ? /^[\s.,:;]*((?:[Pp]art|[Pp]t)\.?\s*(?:\d{1,2}|[IVXivx]{1,4})|(?:I|[IVX]{2,4})(?=\s*[.:]))(?![\p{L}\d])/u.exec(flat.slice(flat.indexOf(read) + read.length)) : null;
    const title = part ? read + ". " + part[1] : read;
    if (title) return swapped(title, pub.title) || /^(?:notice|part|number)$/.test(wvTitleDiffers(title, pub.title)) ? null : pub;
    if (wvTitleNotice(pub.title)) return null;
    return pub.authors.length && wvRefFirstAuthorIs(t, pub.authors[0]) ? pub : null;
}

// ---- what was answered -------------------------------------------------------------------

export const wvPvDoc = (all: WvPvAnswers): object => ({ v: 1, answers: Object.fromEntries(Array.from(all).sort((a, b) => b[1].at - a[1].at).slice(0, MOST)) });

/** The answers in `doc`, those past their time at `now` left out. */
export function wvPvAnswers(doc: unknown, now: number): WvPvAnswers {
    const out: WvPvAnswers = new Map(), d = rec(doc);
    if (d.v !== 1) return out;
    for (const [doi, x] of Object.entries(rec(d.answers))) {
        const a = rec(x), at = typeof a.at === "number" ? a.at : 0, p = a.pub === null ? null : rec(a.pub);
        if (at > now + DAY || now - at >= (p ? KEEP : KEEP_NONE)) continue;
        if (p && (!/^10\.\d+\//.test(str(p.doi)) || typeof p.doi !== "string" || !str(p.title) || !str(p.journal))) continue;
        out.set(doi, { at, pub: p && { doi: str(p.doi), title: str(p.title), journal: str(p.journal), year: str(p.year), volume: str(p.volume), page: str(p.page), authors: arr(p.authors).map(str).filter(Boolean) } });
    }
    return out;
}

export interface WvPvDeps {
    ask(dois: string[]): Promise<unknown>;
    /** May it ask by itself now? */
    auto(): boolean;
    now(): number;
    /** Runs `fn` after what runs now, what was kept read back: the rows of a list asked one by one are one request. */
    soon(fn: () => void): void;
    /** Called when there is something new to keep. */
    keep(all: WvPvAnswers): void;
    /** What a `then` threw: its list is gone, and the others are told all the same. */
    threw?(e: unknown): void;
}
export interface WvPvBook {
    /** The published version, null none, undefined not known. */
    get(doi: string): WvPvPub | null | undefined;
    /** Asks what is not known of these; `then` once, when one of them has a published version. */
    want(dois: readonly string[], then?: () => void): void;
    /** What was kept, read back. */
    put(all: WvPvAnswers): void;
    forget(): void;
}

export function wvPvBook(deps: WvPvDeps): WvPvBook {
    let known: WvPvAnswers = new Map(), hold = 0, until = 0, waits = false;
    let queue: Array<{ dois: string[]; tell?: () => void }> = [];
    /** One request at a time, so that who asks meanwhile for the same preprint is told too. */
    let last: Promise<void> = Promise.resolve();
    const get = (doi: string): WvPvPub | null | undefined => {
        const a = known.get(doi);
        return a && deps.now() - a.at < (a.pub ? KEEP : KEEP_NONE) ? a.pub : undefined;
    };
    const threw = (e: unknown) => { if (deps.threw) deps.threw(e); };
    const flush = async () => {
        waits = false;
        const asked = queue, all = known;
        queue = [];
        const dois = Array.from(new Set(asked.flatMap((q) => q.dois))).filter((d) => get(d) === undefined);
        while (deps.now() >= until && deps.auto()) {
            const part = dois.splice(0, PER_ASK);
            if (!part.length) break;
            try {
                const said = wvPvRead(await deps.ask(part), part);
                if (!said) throw new Error("not a list");
                // Forgotten meanwhile.
                if (known !== all) return;
                for (const d of part) known.set(d, { at: deps.now(), pub: said.get(d) || null });
                hold = 0;
                deps.keep(known);
            }
            catch (e) {
                // No answer is not "none": asked again later.
                hold = Math.min(HOLD_MOST_MS, hold ? hold * 2 : HOLD_MS);
                until = deps.now() + hold;
            }
        }
        for (const q of asked) {
            if (!q.tell || !q.dois.some((d) => !!get(d))) continue;
            try { q.tell(); } catch (e) { threw(e); }
        }
    };
    return {
        get,
        want: (dois, then) => {
            const ask = dois.filter((d) => d && get(d) === undefined);
            if (!ask.length) return;
            queue.push({ dois: ask, tell: then });
            if (waits) return;
            waits = true;
            // Never left rejected: nothing would be asked any more until Weavero starts again (review147c, 2026-12-26).
            deps.soon(() => { last = last.then(flush).catch(threw); });
        },
        put: (all) => { for (const [d, a] of all) if (!known.has(d)) known.set(d, a); },
        forget: () => { known = new Map(); queue = []; hold = until = 0; },
    };
}
