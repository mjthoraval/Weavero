// Open in Browser for a reference that is in none of your libraries
// (1.2.1-refs.9, MJT 2026-11-20; refs.ts _wvRefsWebOpen does the network and
// the opening). Pure: no Zotero, no DOM, so the suite drives it with plain
// strings (test/refs-web.spec.js).
//
// What a click opens, in this order:
//   1. the entry's own link: the link Zotero's structure data puts on its
//      text (a link annotation over the entry: WvRefEntry.url; first since
//      refs-read-4, 2026-12-02), a DOI written in it (https://doi.org/<DOI>),
//      or a URL written in it -- never the citing paper's own DOI (a page
//      footer read into the entry);
//   2. else Crossref's answer for the entry (api.crossref.org/works,
//      query.bibliographic = the entry, rows=2), when one of its two rows is
//      CONFIDENT: a relevance score of WV_REF_WEB_MIN_SCORE or more, AND the
//      work's first author is the entry's first author (the matcher's rule,
//      ref-match.ts wvRefFirstAuthorIs), AND a year of the work (issued,
//      print, online) is a year the entry writes (ref-match.ts wvRefYears);
//   3. else a Google Scholar search for the entry's title (or the entry
//      itself when no title was read), its first author and its year.
// The threshold, from five real queries (2026-11-20):
// true matches scored 107.2 (a Vancouver entry with its title), 59.9 and
// 48.0 (APS entries without a title); wrong ones 43.3 (a 1967 REVIEW of the
// cited book, same title and year, author Squire -- refused by the author
// check), 41.9 (another APS paper), 36.4 (a made-up reference).

import { wvRefCleanDOI, wvRefYears, wvRefFirstAuthorIs, WV_REF_DOI_BODY } from "./ref-match";
import { buildUrlRegex, joinSchemeAlt, schemeAltPart } from "./links";
import { wvTrimTrailing } from "./text";

/** Crossref's relevance score a confident answer needs (see the head of this file). */
export const WV_REF_WEB_MIN_SCORE = 40;

/** What a click opens: `how` "doi" / "url" (written in the entry), "pdf"
 *  (the PDF's own link on it), "crossref" (a confident answer), "scholar". */
export interface WvRefWebTarget {
    url: string;
    how: "doi" | "url" | "pdf" | "crossref" | "scholar";
    /** For "crossref": the answer's DOI and score. */
    doi?: string;
    score?: number;
}

const HTTP_URL = buildUrlRegex(joinSchemeAlt([schemeAltPart("https", "://"), schemeAltPart("http", "://")]));
/** A DOI as the matcher reads one (ref-match.ts WV_REF_DOI_BODY): a SICI's "<...>"
 *  part kept. Its own copy cut at "<": "10.1002/(SICI)...29:1<1::AID-FLD777>..." opened
 *  as "10.1002/(sici)...29:1", not found at doi.org (refs-read-4, code review 2026-12-02). */
const DOI_ANY = new RegExp("\\b" + WV_REF_DOI_BODY, "gi");

/** The DOI found at `m` in `raw`, joined to what a line break cut off (refs-read-4):
 *  "10.1017/jfm. 2017.424", "10.1016/j. jcp.2012.01.001", "10.1093/mnras/ stw1234",
 *  "10.1007/978-3-319- 24574-4_28". The next piece is taken only when it looks like
 *  the rest of a DOI -- a digit in it, nothing but DOI characters, no DOI of its own --
 *  and the DOI stops where no DOI ends: after "/", "-" or "_", or after a "." that
 *  follows a journal code of letters, the piece then holding a "." "/" or "-" itself
 *  ("2017.424", not a year: "05172.x. 2006", nor "12(3)" after "abcd.12."), or AIP's
 *  "10.1063/5." before five digits or more. */
function doiJoinCut(raw: string, m: RegExpMatchArray): string {
    let d = m[0];
    let at = (m.index || 0) + d.length;
    for (let k = 0; k < 3; k++) {
        const next = /^\s{1,3}(\S+)/.exec(raw.slice(at));
        if (!next) break;
        const tok = wvTrimTrailing(next[1], ".,;:)]}");
        if (!/\d/.test(tok) || !/^[\p{L}\p{N}][\p{L}\p{N}._\-;()/:<>]*$/u.test(tok) || /^10\.\d{4,9}\//.test(tok)) break;
        const sep = d[d.length - 1];
        const seg = (d.slice(0, -1).match(/[^./_-]*$/) || [""])[0];
        if (!("/-_".indexOf(sep) >= 0 || (sep === "." && /^\p{L}+$/u.test(seg) && /[./-]/.test(tok))
            // AIP's "10.1063/5. 0129427" (refs-match.spec.js, the layout's split).
            || (sep === "." && /^\d{1,2}$/.test(seg) && /^\d{5,}$/.test(tok) && /^10\.\d{4,9}\/\d{1,2}\.$/.test(d)))) break;
        d += next[1];
        at += next[0].length;
    }
    return d;
}

/** The entry without its number ("[12]", "(12)", "12.", AIP's "12"
 *  glued to the first initial) and with its spaces collapsed. */
export function wvRefWebBare(text: any): string {
    return String(text || "").replace(/\s+/g, " ").trim()
        .replace(/^(?:\[\s*\d{1,4}\s*\]|\(\s*\d{1,4}\s*\)|\d{1,4}[.)](?=\s|\p{L})|\d{1,3}(?=\s+\p{Lu}|\p{Lu}))\s*/u, "");
}

/** The link labels a publisher prints after an entry (MDPI's "[Google Scholar]", "[CrossRef]",
 *  "[PubMed]", "[Green Version]"...): links of the PDF, not words of the reference. */
const LINK_LABELS = /(?:\s*\[(?:cross\s?ref|google\s+scholar|pub\s?med(?:\s+central)?|pmc(?:\s+free\s+article)?|green\s+version|scopus|web\s+of\s+science|isi|medline|cas|ref\s+list|(?:free\s+|publisher\s+)?full\s+text|abstract|link|article)\])+\s*$/i;

/** The entry as the grey ring's card prints it (refs.ts _wvRefsWebCard; MJT 2026-12-03, ring
 *  card): `num`, its number as the paper prints it ("[3]", "6.", "12") -- the list's `label`,
 *  which the text starts with; "" without one (an unnumbered list: an author-year entry may
 *  start with a number of its own, "3M Company", "100 Years of ...", never taken for one, the
 *  skeptic review of 2026-12-03) -- and `body`, the rest as printed, its spaces collapsed,
 *  without the trailing link labels (LINK_LABELS). */
export function wvRefWebCardText(text: string | null | undefined, label?: string | null): { num: string; body: string } {
    const flat = String(text || "").replace(/\s+/g, " ").trim();
    const lab = String(label || "").trim();
    const numbered = !!lab && flat.startsWith(lab);
    const rest = numbered ? flat.slice(lab.length).trim() : flat;
    return { num: numbered ? lab : "", body: rest.replace(LINK_LABELS, "").trim() };
}

/** Where Open in Browser leads, at the end of its entry in the ring's card: the address without
 *  "https://", a long one cut in its middle so that its host and its end stay (`max` characters). */
export function wvRefWebShownUrl(url: string, max = 56): string {
    const s = String(url || "").replace(/^https:\/\//i, "");
    if (s.length <= max) return s;
    const tail = Math.min(20, max - 2);
    return s.slice(0, max - tail - 1) + "…" + s.slice(-tail);
}

/** https://doi.org/<doi>, each part of the DOI escaped (a DOI may hold
 *  "<", ";" or "#"). */
export function wvRefDoiUrl(doi: string): string {
    return "https://doi.org/" + String(doi).split("/").map((p) => encodeURIComponent(wellFormed(p))).join("/");
}

/** The entry's own link: the PDF's link on it (`pdfUrl`, WvRefEntry.url),
 *  else a DOI it writes, else a URL it writes; null when none. `selfDOIs`: the
 *  citing paper's (lower case), never taken. The PDF's link first since
 *  refs-read-4 (code review 2026-12-02): the publisher put it on the entry,
 *  where the text's DOI may be cut by the layout or misread. */
export function wvRefWebOwnLink(text: any, pdfUrl?: string | null, selfDOIs?: string[]): WvRefWebTarget | null {
    const raw = String(text || "");
    const self = new Set((selfDOIs || []).map((d) => String(d).toLowerCase()));
    const p = String(pdfUrl || "");
    if (/^https?:\/\//i.test(p)) {
        const d = wvRefCleanDOI(p);
        if (!d || !self.has(d)) return { url: p, how: "pdf" };
    }
    for (const m of raw.matchAll(DOI_ANY)) {
        const d = wvRefCleanDOI(doiJoinCut(raw, m));
        if (d && !self.has(d)) return { url: wvRefDoiUrl(d), how: "doi" };
    }
    const u = raw.match(HTTP_URL);
    if (u) {
        const url = wvTrimTrailing(u[0], ".,;:");
        if (url.length > 10 && !/doi\.org\//i.test(url)) return { url, how: "url" };
    }
    return null;
}

/** The years of one Crossref work: issued, published in print, online, published. */
function workYears(w: any): number[] {
    const out: number[] = [];
    for (const f of ["issued", "published-print", "published-online", "published"]) {
        try {
            const y = Number(w[f]["date-parts"][0][0]);
            if (Number.isFinite(y) && out.indexOf(y) < 0) out.push(y);
        } catch (e) {}
    }
    return out;
}

/** The first author's surname of one Crossref work ("" when it has none). */
function workFirst(w: any): string {
    try {
        const a = (w.author || []).find((x: any) => x && x.sequence === "first") || (w.author || [])[0];
        return a ? String(a.family || a.name || "") : "";
    } catch (e) { return ""; }
}

/** Crossref's confident answer for `entry` in `json` (the /works response):
 *  the first of its rows that passes the three checks (the head of this
 *  file), or null; `why` says why each row was refused. */
export function wvRefWebPick(json: any, entry: any): { doi: string; score: number; why: string[] } | null {
    const why: string[] = [];
    let items: any[] = [];
    try { items = Array.from(json.message.items || []).slice(0, 2) as any[]; } catch (e) { items = []; }
    const years = wvRefYears(entry).map(Number);
    for (const w of items) {
        const doi = wvRefCleanDOI(w && w.DOI);
        const score = Number(w && w.score);
        if (!doi) { why.push("no DOI"); continue; }
        if (!(score >= WV_REF_WEB_MIN_SCORE)) { why.push(doi + ": score " + score); continue; }
        const first = workFirst(w);
        if (!first || !wvRefFirstAuthorIs(entry, first)) { why.push(doi + ": first author " + (first || "none")); continue; }
        const wy = workYears(w);
        if (!wy.some((y) => years.indexOf(y) >= 0)) { why.push(doi + ": year " + wy.join("/")); continue; }
        return { doi, score, why };
    }
    return null;
}

const PARTICLES = /^(?:van|von|de|der|den|del|della|di|du|da|le|la|ter|dos|das|el|al)$/i;

/** The entry's first author's surname as it is written ("Peters" in "I. R.
 *  Peters, ...", "van der Meer" in "van der Meer, D."); "" when none. */
export function wvRefWebFirstAuthor(text: any): string {
    const t = wvRefWebBare(text);
    const toks = t.match(/[\p{L}\p{M}'’-]+/gu) || [];
    const out: string[] = [];
    for (const w of toks.slice(0, 12)) {
        if (PARTICLES.test(w)) { out.push(w); continue; }
        if (w.replace(/[^\p{L}]/gu, "").length < 2) { if (out.length) break; continue; }
        out.push(w);
        break;
    }
    return out.length && !PARTICLES.test(out[out.length - 1]) ? out.join(" ") : "";
}

/** Words of two letters or more ("Nature 400:12-15" has one: not a title). */
function words(s: string): number {
    return (s.match(/\p{L}{2,}/gu) || []).length;
}

/** The entry's title, when its style shows where it is; "" otherwise:
 *  - in quotes ("..." or “...”: AIP, APS with titles, IEEE);
 *  - after the year, "(2001). Title." / "2001. Title." / "2001 Title." (APA,
 *    Elsevier, JFM);
 *  - after the authors, "Smith J, Jones AB. Title." (Vancouver).
 *  Three words at least. */
export function wvRefWebTitle(text: any): string {
    const t = wvRefWebBare(text);
    const ok = (s: string) => { const x = s.replace(/[\s.,;:]+$/, "").trim(); return words(x) >= 3 ? x : ""; };
    let m = t.match(/[“"]\s*([^”"]{12,300}?)\s*[”"]/u);
    if (m && ok(m[1])) return ok(m[1]);
    m = t.match(/(?<!\d)(?:1[6-9]|20)\d\d[a-z]?\)?[.,:]?\s+(\p{Lu}[^.?!]{11,300}[.?!])/u);
    if (m && ok(m[1])) return ok(m[1]);
    m = t.match(/^(?:\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)?\s\p{Lu}{1,3},\s*){0,12}\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)?\s\p{Lu}{1,3}(?:,\s*et\s+al)?\.\s+([^.?!]{12,300}[.?!])/u);
    if (m && ok(m[1])) return ok(m[1]);
    return "";
}

/** `s` with every half of a surrogate pair standing alone dropped -- a cut at a
 *  number of UTF-16 units may split a pair, and a PDF's text may hold one --
 *  so that encodeURIComponent takes it: it throws URIError on a lone
 *  surrogate, and the ring then opened nothing, without a message
 *  (refs-read-13, code review 2026-12-02). */
function wellFormed(s: string): string {
    return s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
}

/** A Google Scholar search for the entry: its title, first author and year,
 *  or -- no title read -- the entry itself (its links and DOIs out, cut at
 *  250 characters on a word). */
export function wvRefWebScholarUrl(text: any): string {
    const title = wvRefWebTitle(text);
    let q: string;
    if (title) {
        const y = wvRefYears(text)[0] || "";
        q = [title, wvRefWebFirstAuthor(text), y].filter((x) => x).join(" ");
    }
    else {
        q = wvRefWebBare(text).replace(/\bhttps?:\/\/\S+/gi, " ").replace(DOI_ANY, " ").replace(/\bdoi:\s*/gi, " ").replace(/\s+/g, " ").trim();
        if (q.length > 250) q = q.slice(0, 250).replace(/\s+\S*$/, "");
    }
    return "https://scholar.google.com/scholar?q=" + encodeURIComponent(wellFormed(q));
}

/** What the popup's Open in Browser button of an unowned reference stands
 *  for, in the row's "same button" key (refs.ts _wvRefsRowSet): another key,
 *  another button. The text itself, not its length: two link-less entries of
 *  the same length kept the previous one's button, and the globe opened the
 *  previous reference (review 2026-12-02, refs-read-11). */
export function wvRefWebKey(web: { url?: string | null; text: string }): string {
    return "web|" + (web.url || "") + "|" + web.text;
}

/** Crossref's query for the entry: its text without the number, at most
 *  500 characters. */
export function wvRefWebCrossrefUrl(text: any): string {
    let q = wvRefWebBare(text);
    if (q.length > 500) q = q.slice(0, 500).replace(/\s+\S*$/, "");
    return "https://api.crossref.org/works?query.bibliographic=" + encodeURIComponent(wellFormed(q)) + "&rows=2";
}
