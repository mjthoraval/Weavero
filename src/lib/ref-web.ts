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

import { wvDoiSlashed, wvRefCleanDOI, wvRefDePUA, wvRefYears, wvRefFirstAuthorIs, WV_REF_DOI_BODY } from "./ref-match";
import { buildUrlRegex, joinSchemeAlt, schemeAltPart } from "./links";
import { wvRefWebBare, wvRefWebTitle, wvRefWords as words } from "./ref-title";
import { wvRefSure, type WvSure, type WvSureWork } from "./ref-sure";
import { wvTrimTrailing } from "./text";

export { wvRefWebBare, wvRefWebTitle };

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
    /** For "scholar": Crossref did not answer, so that nothing is known of the reference. */
    down?: boolean;
}

const HTTP_URL = buildUrlRegex(joinSchemeAlt([schemeAltPart("https", "://"), schemeAltPart("http", "://")]));
/** A DOI as the matcher reads one (ref-match.ts WV_REF_DOI_BODY): a SICI's "<...>"
 *  part kept. Its own copy cut at "<": "10.1002/(SICI)...29:1<1::AID-FLD777>..." opened
 *  as "10.1002/(sici)...29:1", not found at doi.org (refs-read-4, code review 2026-12-02). */
const DOI_ANY = new RegExp("\\b" + WV_REF_DOI_BODY, "gi");

/** "2019-05-12", "12.05.2019": when a page was read, never the rest of a DOI. */
const WHOLE_DATE = /^(?:\d{4}([./-])\d{1,2}\1\d{1,2}|\d{1,2}([./-])\d{1,2}\2\d{4})$/;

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
        // The check character that ends a SICI: "...3.0.CO;2- C".
        if (d.endsWith(";2-") && /^[\dA-Z]$/i.test(tok)) return d + tok;
        if (!/\d/.test(tok) || !/^[\p{L}\p{N}][\p{L}\p{N}._\-;()/:<>]*$/u.test(tok) || /^10\.\d{4,9}\//.test(tok) || /^www\.|:\/\//i.test(tok)) break;
        const sep = d[d.length - 1];
        const seg = (d.slice(0, -1).match(/[^./_-]*$/) || [""])[0];
        if (!("/-_".indexOf(sep) >= 0 || (sep === "." && /^\p{L}+$/u.test(seg) && /[./-]/.test(tok) && !WHOLE_DATE.test(tok))
            // "10.1101/gr. 361602", "10.1109/ICASSP.2007. 366430": five digits or more
            // after a "." are no year, page or volume (refweb 2026-12-11).
            // Only after a journal code or a year: "10.1038/s41467-019-1. 12345678" is a DOI
            // ending a sentence before an unlabelled PMID (code review 2026-12-11).
            // A volume after a journal code counts too: APS's "10.1103/PhysRevFluids.5. 054003"
            // (second review, 2026-12-11).
            || (sep === "." && /^\d{5,}$/.test(tok) && (/^(?:\p{L}+|\d{4})$/u.test(seg) || /\p{L}\.\d{1,3}\.$/u.test(d)))
            // AIP's "10.1063/5. 0129427" (refs-match.spec.js, the layout's split).
            || (sep === "." && /^\d{1,2}$/.test(seg) && /^\d{5,}$/.test(tok) && /^10\.\d{4,9}\/\d{1,2}\.$/.test(d)))) break;
        d += next[1];
        at += next[0].length;
    }
    return d;
}

/** The link labels a publisher prints after an entry (MDPI's "[Google Scholar]", "[CrossRef]",
 *  "[PubMed]", "[Green Version]"...): links of the PDF, not words of the reference. */
const LINK_LABELS = /(?:\s*\[(?:cross\s?ref|google\s+scholar|pub\s?med(?:\s+central)?|pmc(?:\s+free\s+article)?|green\s+version|scopus|web\s+of\s+science|isi|medline|cas|ref\s+list|(?:free\s+|publisher\s+)?full\s+text|abstract|link|article)\])+\s*$/i;

/** The entry as the grey ring's card prints it (refs.ts _wvRefsWebCard; MJT 2026-12-03, ring
 *  card): `num`, its number as the paper prints it ("[3]", "6.", "12") -- the list's `label`,
 *  which the text starts with; "" without one (an unnumbered list: an author-year entry may
 *  start with a number of its own, "3M Company", "100 Years of ...", never taken for one, the
 *  skeptic review of 2026-12-03) -- and `body`, the rest as printed, its spaces collapsed,
 *  small capitals and old-style figures in Adobe's own codes as the letters they draw,
 *  without the trailing link labels (LINK_LABELS). */
export function wvRefWebCardText(text: string | null | undefined, label?: string | null): { num: string; body: string } {
    const flat = wvRefDePUA(String(text || "")).replace(/\s+/g, " ").trim();
    const lab = wvRefDePUA(String(label || "")).trim();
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

/** `raw` with the cuts a line break makes in an address that no address can hold
 *  joined: a space right after the scheme ("https:// agilemanifesto.org/"), a DOI
 *  cut right after its "10." behind "doi.org/" or "doi:" ("https://doi.org/10.
 *  1002/0471142727.mb1910s89") -- PLOS pcbi.1008549 -- and a URL cut after a "/"
 *  before a piece of path holding a "." or a "/" ("http://ivory.idyll.org/
 *  blog/research-software-reuse.html", "https://arxiv.org/abs/ 2310.13468"), refweb
 *  2026-12-11. The other cuts of a DOI are doiJoinCut's. Never before a date
 *  ("https://www.example.org/ 12.05.2020") nor an abbreviation ("e.g.", "i.e."),
 *  which are words of the text (code review 2026-12-11). */
function joinCutAddresses(raw: string): string {
    return raw.replace(/\b(https?:\/\/)\s+(?=[\p{L}\p{N}])/giu, "$1")
        .replace(/\b(https?:\/\/www\.)\s+(?=[\p{L}\p{N}-]+\.\p{L})/giu, "$1")
        .replace(/(\bdoi(?:\.org\/|\s*:\s*))10\.\s+(\d{4,9}\/)/giu, "$110.$2")
        .replace(/(\bhttps?:\/\/\S+\/)\s+(?!\d{1,4}[./-]\d{1,2}[./-]\d{1,4}(?![\p{L}\p{N}_~%#?=&/-]|\.[\p{L}\p{N}]))(?!\p{L}{1,2}\.\p{L}{1,2}\.(?=[\s,;:)\]]|$))(?=[\p{L}\p{N}][\p{L}\p{N}_~%-]*(?:[./][\p{L}\p{N}_~%#?=&-]+)+)/giu, "$1");
}

/** The address of a link as compared with another: lower case, without its scheme,
 *  "www." and "dx.", escapes read ("10.1017%2Fjfm" is "10.1017/jfm", as Zotero escapes
 *  the DOIs it reads in a text). */
function addressOf(url: string): string {
    let s = String(url || "");
    try { s = decodeURIComponent(s); } catch (e) {}
    return s.toLowerCase().replace(/^https?:\/\//, "").replace(/^(?:www\.|dx\.)/, "");
}

/** Whether the PDF's link on the entry (`p`, WvRefEntry.url) is one to open, given what
 *  the entry writes (`written`, its own DOI or URL). Zotero's structure data puts on an
 *  entry the PDF's link annotations AND the addresses Zotero reads in its text, and its
 *  reading crosses line breaks the wrong way (refweb, MJT's README shots of v1.3.2,
 *  2026-12-11: the PDF's annotations held the right addresses, the structure did not):
 *  - a doi.org link holding no DOI ("https://doi.org/10", a DOI cut at the break);
 *  - the written address cut short: `p` a start of it ("https://doi.org/10.1002/04");
 *  - the written address with the next entry's number glued on: `p` it, then a few
 *    digits after punctuation ("https://agilemanifesto.org/.15" for ".../." then "15."),
 *    digits the entry itself does not write there (its "10.1000/abc. 1" is a DOI
 *    the text cut, and the PDF's "10.1000/abc.1" the right one);
 *  - an address the entry prints only as the start of a longer one (printedAs "cut":
 *    "https://doi.org/10.1101/gr" where it prints "10.1101/gr. 361602");
 *  - an address the entry does not print, ending with the entry's number or the next
 *    one: on Zotero 10.0.10 the structure gives an entry the PREVIOUS entry's address
 *    with the entry's own number glued on ("…/gb-2004-5-10-r8015" on entry 15). The
 *    probe of ten PLOS papers (refweb 2026-12-11) counted 101 wrong links there, 3 on
 *    11.0-beta.8, which gives the PDF's own links;
 *  - an address the entry does not print and one beside it does: the neighbour's, the PDF's link lying over words of
 *    both ("TM" of the entry below), or the neighbour's with this entry's first word glued on ("…-0733-yAndrade");
 *    78 references in 10 of 2,562 papers (2026-12-31). A neighbour that is an address alone is the
 *    rest of this very reference.
 *  A link the entry prints whole, or does not print at all with no number glued on (a
 *  publisher's "[CrossRef]"), keeps its place before the written one (refs-read-4). */
function pdfLinkOk(p: string, written: WvRefWebTarget | null, raw: string, self: Set<string>, beside: readonly string[]): boolean {
    let dec = p;
    try { dec = decodeURIComponent(p); } catch (e) {}
    const d = wvRefCleanDOI(dec);
    if (d && self.has(d)) return false;
    const isDoi = /^https?:\/\/(?:dx\.)?doi\.org\//i.test(p);
    if (isDoi && !d) return false;
    const a = addressOf(p);
    if (written) {
        const b = addressOf(written.url);
        if (a === b) return true;
        if (b.startsWith(a)) return false;
        const tail = a.slice(b.length);
        if (a.startsWith(b) && /^[.,;:)\]]*\d{1,4}$/.test(tail)
            && addressOf(raw.replace(/\s+/g, "")).indexOf(b.slice(-8) + tail) < 0) return false;
    }
    const seen = [printedAs(raw, a), isDoi && d ? printedAs(raw, d) : "absent"];
    if (seen.indexOf("whole") >= 0) return true;
    if (seen.indexOf("cut") >= 0) return false;
    // Read only for a link the entry does not print itself.
    const near = beside.map((t) => joinCutAddresses(String(t || ""))), prev = near[0] || "";
    // A number glued on only with evidence: the address before it is one this entry or the
    // previous one prints. An unprinted link that merely ends in the entry's digits is the
    // publisher's (a "[CrossRef]" on entry 9 ending in "9"), and an author-year entry starting
    // with a number ("100 Years of ...") has no number: the number takes its "." "]" or ")"
    // (code review 2026-12-11).
    // AIP's bare "15 J. Doe" (or "15J. Doe") counts too, a number before an initial -- never
    // "100 Years of ...", which starts an author-year entry; evidence is an address printed
    // WHOLE: a longer DOI of the same journal and year proves nothing (reviews of 2026-12-11).
    const num = /^\s*(?:\[\s*(\d{1,4})\s*\]|\(\s*(\d{1,4})\s*\)|(\d{1,4})[.)]\s|(\d{1,3})\s*(?=\p{Lu}\.))/u.exec(raw);
    if (num) {
        const n = parseInt(num[1] || num[2] || num[3] || num[4], 10);
        for (const k of [n, n + 1]) {
            const g = new RegExp("[.,;:)\\]]*" + k + "$").exec(a);
            if (!g || g.index < 4) continue;
            const s = a.slice(0, g.index);
            const sd = isDoi ? wvRefCleanDOI(s) : null;
            for (const t of [raw, prev]) {
                if (!t) continue;
                if (printedAs(t, s) === "whole" || (sd && printedAs(t, sd) === "whole")) return false;
            }
        }
    }
    const works = near.filter((t) => /\p{L}{2}/u.test(t.replace(/\bhttps?:\/\/\S+|\bdoi\s*:\s*\S+/giu, "")));
    const prints = (ts: string[], s: string): boolean => {
        const sd = isDoi ? wvRefCleanDOI(s) : null;
        return ts.some((t) => printedAs(t, s) === "whole" || (!!sd && printedAs(t, sd) === "whole"));
    };
    if (prints(works, a)) return false;
    for (const t of [raw, ...works]) {
        const word = (/\p{L}[\p{L}-]+/u.exec(t) || [""])[0].toLowerCase();
        for (let len = word.length; len > 1; len--) if (a.endsWith(word.slice(0, len))) { if (prints([raw, ...works], a.slice(0, -len))) return false; break; }
    }
    return true;
}

/** Longer than any address a reference prints. */
const ADDR_MAX = 2048;

/** `s` without what printedAs reads over: white space, hyphens and case. */
const flatAddr = (s: string): string => s.replace(/[\s-]+/g, "").toLowerCase();

/** How `raw` prints `addr`: "whole" -- its characters in order, white space between
 *  them (a line break may cut an address anywhere) or a hyphen of it missing (the text
 *  drops one at a line end: "working-group" printed "workinggroup"), then no address
 *  character ("." or "/" before a space or the end is punctuation, but not "." before
 *  five digits or more: "10.1101/gr. 361602"); "cut" -- printed, but the text goes on
 *  with more of the address; "absent". Case-blind. White space is compared as one
 *  space, and a run of n hyphens is one step of the pattern ("up to n of them", each with
 *  the space in front of it), so that each text is read one way only: the time follows
 *  the text's length. */
function printedAs(text: string, addr: string): "whole" | "cut" | "absent" {
    const a = String(addr || "").trim().replace(/\/$/, "");
    if (a.length < 4 || a.length > ADDR_MAX) return "absent";
    // Most texts do not hold the address at all: seen without making a pattern (rows of 300 publisher links, 2026-12-31).
    if (!flatAddr(text).includes(flatAddr(a))) return "absent";
    const raw = text.replace(/\s+/g, " ");
    let pat = "", tight = true;
    for (const [c] of a.matchAll(/-+|\s+|[^\s-]/gu)) {
        if (c[0] === "-") { pat += tight ? "(?:-(?: ?-){0," + (c.length - 1) + "})?" : "(?: ?-){0," + c.length + "}"; tight = false; continue; }
        const blank = /^\s/.test(c);
        pat += blank ? " " : (tight ? "" : " ?") + c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        tight = blank;
    }
    let seen: "cut" | "absent" = "absent";
    for (const m of raw.matchAll(new RegExp(pat, "giu"))) {
        const rest = raw.slice((m.index || 0) + m[0].length);
        if (/^\/?(?:[.,;:)\]]*(?:\s|$))/u.test(rest) && !/^\/?\.\s+\d{5,}/u.test(rest) && !/^\/\s+[\p{L}\p{N}][\p{L}\p{N}_~%-]*[./]/u.test(rest)) return "whole";
        seen = "cut";
    }
    return seen;
}

/** A host with a dot, or one a path follows: "https://" alone, or "https://www" cut at a line break, is none;
 *  "http://repository/handle/1" is one (third review, 2026-12-11). */
const HAS_HOST = /^https?:\/\/[^\s/.]+(?:\.[^\s/.][^\s/]*|\/\S)/i;

/** What a publisher's address goes on with after the DOI in it, one part: the page's kind ("/full", "/abstract"), ".pdf",
 *  bioRxiv's version with it ("v1.full"). Known limit: a DOI that itself ends so ("10.5555/rep12.pdf"), printed at a
 *  publisher's address, loses that end: nothing there tells the two apart. */
const PAGE_KIND = /(?:\/(?:full|abs|abstract|pdf|epdf|pdfdirect|fulltext|meta|summary|html|epub|references)\/?|(?:\/?v\d{1,2})?\.(?:full|abstract)(?:-text)?|\.pdf(?:\+html)?)$/i;

/** The host of the address that goes on up to `at` in `raw`, lower case; "" when none does. The last address, of one
 *  written in another ("...?url=https://doi.org/"). */
function hostBefore(raw: string, at: number): string {
    const s = raw.slice(Math.max(0, at - ADDR_MAX), at).toLowerCase(), from = Math.max(s.lastIndexOf("http://"), s.lastIndexOf("https://"));
    const m = from < 0 ? null : /^https?:\/\/\s{0,3}([^\s/"<>]+)\/[^\s"<>]*$/.exec(s.slice(from));
    return m ? m[1].replace(/^.*@/, "").replace(/:\d+$/, "") : "";
}

/** The DOI `d`, found at `at` in `raw`: printed inside a publisher's address, without the end of that address, which
 *  doi.org does not know (rolling review 12271909-1 I1, 2026-12-27). At doi.org or the handle server the address is the DOI's. */
function doiOfPage(raw: string, at: number, d: string): string {
    const host = hostBefore(raw, at);
    if (!host || /(?:^|\.)(?:doi\.org|handle\.net)$/.test(host)) return wvRefCleanDOI(d);
    // The "#" that ends a SICI ("...3.0.CO;2-#") is its own. In a query ("?id=10.1/x&type=pdf") the next field goes too.
    const query = /\?[^\s]*$/.test(raw.slice(Math.max(0, at - 80), at));
    let cut = wvRefCleanDOI(d.replace(query ? /(?:[?&]|(?<!;2-)#).*$/ : /(?:\?|(?<!;2-)#|;jsessionid=).*$/i, ""));
    for (let turn = 0; turn < 4; turn++) {
        const less = wvRefCleanDOI(cut.replace(PAGE_KIND, ""));
        if (!less || less === cut) break;
        cut = less;
    }
    return cut;
}

/** The first DOI `text` writes that is none of `self`'s (lower case); "" when none. `join`: what a line break cut off it
 *  joined to it (doiJoinCut), which can take a number that follows. */
export function wvRefWrittenDOI(text: string, self: Set<string>, join = false): string {
    const raw = wvDoiSlashed(text);
    for (const m of raw.matchAll(DOI_ANY)) {
        const whole = join ? doiJoinCut(raw, m) : m[0], d = doiOfPage(raw, m.index || 0, whole);
        if (d && !self.has(d) && !self.has(wvRefCleanDOI(whole))) return d;
    }
    return "";
}

/** The DOI, else the URL, the entry writes; null when none. */
function writtenLink(raw: string, self: Set<string>): WvRefWebTarget | null {
    const d = wvRefWrittenDOI(raw, self, true);
    if (d) return { url: wvRefDoiUrl(d), how: "doi" };
    const u = raw.match(HTTP_URL);
    if (u) {
        const url = wvTrimTrailing(u[0], ".,;:");
        if (HAS_HOST.test(url) && !/doi\.org\//i.test(url)) return { url, how: "url" };
    }
    return null;
}

/** The entry's own link: the PDF's link on it (`pdfUrl`, WvRefEntry.url),
 *  else a DOI it writes, else a URL it writes; null when none. `selfDOIs`: the
 *  citing paper's (lower case), never taken. The PDF's link first since
 *  refs-read-4 (code review 2026-12-02): the publisher put it on the entry,
 *  where the text's DOI may be cut by the layout or misread -- unless it is
 *  Zotero's own misreading of the entry's text (pdfLinkOk, refweb 2026-12-11).
 *  `near`: the texts of the entries beside it in the list, the one before it first (refs.ts
 *  _wvRefsNearTexts), the evidence for an address of theirs carried onto this entry. */
export function wvRefWebOwnLink(text: any, pdfUrl?: string | null, selfDOIs?: string[], near?: string | readonly string[] | null): WvRefWebTarget | null {
    const raw = joinCutAddresses(String(text || ""));
    const self = new Set((selfDOIs || []).map((d) => String(d).toLowerCase()));
    const written = writtenLink(raw, self);
    const p = String(pdfUrl || "");
    if (HAS_HOST.test(p) && pdfLinkOk(p, written, raw, self, typeof near === "string" ? [near] : near || [])) return { url: p, how: "pdf" };
    return written;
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

/** Short words a title check skips: they say nothing of which paper it is. */
const TITLE_SKIP = new Set(["the", "and", "for", "with", "from", "into", "onto", "its", "are", "was", "were", "has", "have",
    "der", "die", "das", "und", "les", "des", "une", "par", "sur", "dans", "del", "los", "las", "con", "per"]);

/** A title's words that name the paper: three letters or more, lower case, accents off, the
 *  skipped words out. */
function titleWords(s: string): string[] {
    const flat = String(s || "").normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase();
    return (flat.match(/[\p{L}\p{N}]{3,}/gu) || []).filter((w) => !TITLE_SKIP.has(w));
}

/** Whether a Crossref work's `title` is the entry's `entryTitle` (Add's check, cut 4): seven in
 *  ten of the entry title's words in the work's title. True when the entry shows no title with
 *  two such words -- nothing to check against. */
export function wvRefWebTitleAgrees(entryTitle: string, title: string): boolean {
    const want = titleWords(entryTitle);
    if (want.length < 2) return true;
    const have = new Set(titleWords(title));
    if (!have.size) return false;
    const hit = want.filter((w) => have.has(w)).length;
    return hit / want.length >= 0.7;
}

/** Whether `entry`, which shows no title, writes the place a Crossref work was printed at: its first page or article
 *  number (a short one with the volume too, or its pages whole), else, for a work with none, its volume and journal. An author's other paper of
 *  the year passed every other check, and Add saved it (safe141, 2026-12-23). */
export function wvRefWebPlaceAgrees(entry: string, w: { page?: unknown; volume?: unknown; "article-number"?: unknown; "container-title"?: unknown }): boolean {
    const text = wvRefWebBare(entry).toLowerCase();
    // Each run of letters is read from its start only.
    const nums = new Set([...(text.match(/\d+/g) || []), ...(text.match(/(?<!\p{L})\p{L}+\d+/gu) || [])]);
    const str = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x) : "");
    const num = (x: unknown) => /(?<!\p{L})\p{L}*\d+/u.exec(str(x).toLowerCase())?.[0] || "";
    const pages = [num(w["article-number"]), num(w.page)].filter((x) => x), vol = num(w.volume);
    if (pages.length) {
        const dash = (x: string) => x.replace(/\s*[-\u2010-\u2015\u2212]+\s*/g, "-"), printed = new Set(dash(text).split(/[^\p{L}\p{N}-]+/u));
        // No volume to go with a short page: the pages as they stand ("5-12"), or "5" would be another paper's volume.
        const whole = () => [w["article-number"], w.page].some((x) => { const s = dash(str(x).toLowerCase()); return s.length > 2 && printed.has(s); });
        return pages.some((p) => nums.has(p) && (p.length > 2 || nums.has(vol))) || (!vol && whole());
    }
    if (!vol || !nums.has(vol)) return false;
    const toks = text.match(/\p{L}{2,}/gu) || [];
    const names = Array.isArray(w["container-title"]) ? (w["container-title"] as unknown[]) : [];
    return names.some((n) => {
        const ws = titleWords(typeof n === "string" ? n : "");
        return ws.length > 0 && ws.filter((x) => toks.some((t) => x.startsWith(t))).length * 2 >= ws.length;
    });
}

/** Whether a Crossref work's whole `title` stands in `entry` as a title of its own: letters and digits alone compared, a
 *  mark before it and after it, and no part or subtitle following. For an entry whose title wvRefWebTitle does not read
 *  ("A. Author, B. Author. The title. In Proc. X, 2012."); three words and fifteen letters at least. */
export function wvRefWebTitleStands(entry: string, title: string): boolean {
    const flat = (s: string) => s.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase();
    const t = flat(String(title || "").replace(/<[^<>]*>/g, "")), chars = t.match(/[\p{L}\p{N}]/gu) || [];
    if (words(t) < 3 || chars.length < 15) return false;
    const m = new RegExp("(?:^|[^\\p{L}\\p{N}\\s]\\s*)" + chars.join("[^\\p{L}\\p{N}]*") + "\\s*(?:$|[.,;?!)\\]\"”](.*))", "su").exec(flat(wvRefWebBare(entry)));
    return !!m && !/^[\s.,;]*(?:(?:part|pt)\b|[ivx]+\s*[.:,])/.test(m[1] || "");
}

/** Crossref's confident answer for `entry` in `json` (the /works response):
 *  the first of its rows that passes the three checks (the head of this
 *  file), or null; `why` says why each row was refused.
 *  `opts.title`: a fourth check, for an Add that saves the paper (refmulti140 cut 4): when the
 *  entry shows its title (wvRefWebTitle), the work's title must agree (wvRefWebTitleAgrees); when it
 *  shows none, the work's own title must stand in it (wvRefWebTitleStands), or where the work was
 *  printed agree (wvRefWebPlaceAgrees).
 *  And then how sure it is (lib/ref-sure.ts): the surest of the rows, `doubt` true when the user must be asked first.
 *  `opts.not`: DOIs never taken (the citing paper's own). */
export function wvRefWebPick(json: any, entry: any, opts?: { title?: boolean; not?: readonly string[] | null }): { doi: string; score: number; why: string[]; doubt?: boolean } | null {
    const fits: Array<{ doi: string; score: number; sure: WvSure; by: string; w: WvSureWork }> = [];
    const why: string[] = [];
    let items: any[] = [];
    try { items = Array.from(json.message.items || []).slice(0, 2) as any[]; } catch (e) { items = []; }
    const years = wvRefYears(entry).map(Number);
    const entryTitle = opts && opts.title ? wvRefWebTitle(entry) : "";
    const not = new Set(((opts && opts.not) || []).map((d) => wvRefCleanDOI(d)).filter((d) => d));
    for (const w of items) {
        const doi = wvRefCleanDOI(w && w.DOI);
        const score = Number(w && w.score);
        if (!doi) { why.push("no DOI"); continue; }
        if (not.has(doi)) { why.push(doi + ": the citing paper's own"); continue; }
        if (!(score >= WV_REF_WEB_MIN_SCORE)) { why.push(doi + ": score " + score); continue; }
        const first = workFirst(w);
        if (!first || !wvRefFirstAuthorIs(entry, first)) { why.push(doi + ": first author " + (first || "none")); continue; }
        const wy = workYears(w);
        if (!wy.some((y) => years.indexOf(y) >= 0)) { why.push(doi + ": year " + wy.join("/")); continue; }
        const text1 = (x: unknown) => (x && typeof x === "object" ? String((x as ArrayLike<string>)[0] || "") : "");
        const t = text1(w.title);
        // Sure of the whole title and the place, it passes the count of words below: "concen- trated", a subtitle the work has apart.
        const s = opts && opts.title ? wvRefSure(entry, w) : null;
        if (s && s.sure === "sure") { fits.push({ doi, score, sure: s.sure, by: s.why, w }); continue; }
        if (entryTitle) {
            if (!wvRefWebTitleAgrees(entryTitle, t)) { why.push(doi + ": title"); continue; }
        }
        else if (opts && opts.title && !(t !== text1(w["container-title"]) && wvRefWebTitleStands(String(entry || ""), t)) && !wvRefWebPlaceAgrees(String(entry || ""), w)) { why.push(doi + ": no title, another page or volume"); continue; }
        if (s) {
            why.push(doi + ": " + s.sure + ", " + s.why);
            if (s.sure !== "no") fits.push({ doi, score, sure: s.sure, by: s.why, w });
            continue;
        }
        return { doi, score, why };
    }
    // The place first, then the title; two papers of one title by people the reference does not tell apart: asked.
    const best = fits.find((f) => f.sure === "sure" && f.by === "place") || fits.find((f) => f.sure === "sure") || fits[0];
    if (!best) return null;
    const who = (w: WvSureWork) => { const a = (Array.isArray(w.author) ? w.author[0] : null) as { given?: unknown; family?: unknown } | null | undefined; return JSON.stringify([a?.given, a?.family]); };
    const twin = best.by !== "place" && fits.some((f) => f !== best && f.sure === "sure" && who(f.w) !== who(best.w));
    return best.sure === "sure" && !twin ? { doi: best.doi, score: best.score, why } : { doi: best.doi, score: best.score, why, doubt: true };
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
        // Initials after "Le" or "Du": a surname, with its capital.
        if (w.replace(/[^\p{L}]/gu, "").length < 2) { if (!out.length) continue; if (/^\p{Lu}/u.test(out[out.length - 1])) return out.join(" "); break; }
        out.push(w);
        break;
    }
    return out.length && !PARTICLES.test(out[out.length - 1]) ? out.join(" ") : "";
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
