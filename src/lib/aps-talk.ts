// The abstract of a conference talk, from its page on the American Physical Society's meeting sites (aps140; MJT
// 2026-12-22 13:18). OpenAlex lists these talks without a DOI and without an abstract; their own link is the talk's page.
// Weavero reads that page only on a click of Look Up What Is Missing, one at a time, and keeps the abstract's text alone.
// Pure: no Zotero, no network. The requests are modules/people.ts _wvPeopleApsGet's.

/** The two sites, exact: a link to any other host is not asked. meetings.aps.org redirects to the archive. */
export const WV_APS_HOSTS: readonly string[] = ["meetings.aps.org", "meetings-archive.aps.org"];
/** The pause between two requests, in ms. */
export const WV_APS_GAP_MS = 2000;
/** Redirects followed for one talk, each checked by wvApsTalkURL. */
export const WV_APS_HOPS = 3;
/** Pages in a row that could not be read before the rest is left for later. */
export const WV_APS_FAILS = 3;
/** Talks read between two writes of what was found. */
export const WV_APS_KEEP_EVERY = 10;

/** `url` (relative to `base`) as the talk's page to ask, over https, or "" when it is not one of the two sites'. */
export function wvApsTalkURL(url: unknown, base?: string): string {
    if (typeof url !== "string") return "";
    let u: URL;
    try { u = base ? new URL(url, base) : new URL(url); } catch (e) { return ""; }
    if ((u.protocol !== "https:" && u.protocol !== "http:") || !WV_APS_HOSTS.includes(u.hostname) || u.port || u.username || u.password || u.pathname.length < 2) return "";
    return "https://" + u.hostname + u.pathname + u.search;
}

/** What an answer's status asks for: the page read, the redirect looked at, nothing there, the site refusing (stop), or a
 *  failure of this one. */
export function wvApsAnswer(status: number): "page" | "moved" | "gone" | "refused" | "failed" {
    if (status === 200) return "page";
    if ([301, 302, 303, 307, 308].includes(status)) return "moved";
    if (status === 404 || status === 410) return "gone";
    return [401, 403, 429, 503].includes(status) ? "refused" : "failed";
}

/** A title's words, without case, accents, markup or punctuation. */
const words = (s: string): string[] => String(s || "").replace(/<[^>]*>/g, " ").normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

/** Whether the page titled `page` is the talk `work`: the same words, or, from four words on, one title whole in the
 *  other with at most two words more (OpenAlex sometimes joins an author's name to a talk's title). */
export function wvApsSameTitle(page: string, work: string): boolean {
    const a = words(page), b = words(work);
    if (!a.length || !b.length) return false;
    if (a.join("") === b.join("")) return true;
    const [few, many] = a.length <= b.length ? [a, b] : [b, a];
    if (few.length < 4 || many.length - few.length > 2) return false;
    const line = " " + many.join(" ") + " ";
    return line.includes(" " + few.join(" ") + " ");
}

/** What a talk's page gives: its abstract, none (another talk's page, or a page without one), or no talk's page at all. */
export type WvApsTalk = { found: "text"; abstract: string } | { found: "none" } | { found: "failed" };

/** The abstract of the talk `title` from its page: schema.org's Event in <article>, its name in the <h1> and its abstract
 *  in itemprop="abstract" (read on the live pages, 2026-12-22). Text only, its TeX as written. */
export function wvApsTalk(doc: Document, title: string): WvApsTalk {
    const text = (e: Element | null) => ((e && e.textContent) || "").replace(/\s+/g, " ").trim();
    const meta = doc.querySelector("meta[name='citation_title']");
    const page = text(doc.querySelector("article h1[itemprop='name']")) || ((meta && meta.getAttribute("content")) || "").trim();
    if (!page) return { found: "failed" };
    if (!wvApsSameTitle(page, title)) return { found: "none" };
    const abstract = text(doc.querySelector("article [itemprop='abstract']"));
    return abstract ? { found: "text", abstract } : { found: "none" };
}
