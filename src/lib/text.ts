// Pure text helpers — NO Zotero imports, NO plugin state. This module is
// the first slice of the dependency-injected core (see TESTING.md
// "Roadmap"): it runs under plain Node for fast unit tests
// (test/unit/*.unit.ts) and is re-exported onto the plugin class by thin
// adapters, so behavior in Zotero is byte-identical.

/** Source for the invisible-character class: zero-widths, bidi controls,
 *  line/paragraph separators, BOM. Kept as a string so consumers can
 *  build fresh RegExp instances — a shared `/g` regex is a lastIndex
 *  trap for `.test()`/`.exec()` callers. */
export const INVISIBLE_RE_SOURCE = "[\\u200B-\\u200F\\u2028\\u2029\\u202A-\\u202E\\u2066-\\u2069\\uFEFF]";

/** Fresh global-flagged invisible-character regex (safe to own per
 *  instance; `.replace` ignores lastIndex but `.test` does not). */
export function makeInvisibleRe(): RegExp {
    return new RegExp(INVISIBLE_RE_SOURCE, "g");
}

/** Does an annotation's comment show nothing: empty, white, or tags with nothing between them? Zotero's own editor writes only
 *  i, b, sub, sup, br and div (reader, components/common/editor.js clean()), but the item keeps any text it is given, by a plugin
 *  or a sync: "<p></p>" is one (addsure149, 2026-12-26). Only the tags a comment is written with are passed over: "<3" is a comment. */
export function wvCommentBlank(comment: string | null | undefined): boolean {
    return !String(comment || "").replace(/<\/?(?:p|div|br|span|i|em|b|strong|u|s|sub|sup)(?:\s[^<>]*)?\/?>|&nbsp;|&#160;/gi, "").replace(makeInvisibleRe(), "").trim();
}

/** Trailing punctuation to strip from detected URLs. No `g` flag — a
 *  single shared instance is stateless. Kept for tests and matching only: to
 *  STRIP, use `wvTrimTrailing` -- this pattern is quadratic on a long run of
 *  punctuation that is not at the end, which crafted text can hold. */
export const TRAILING_RE = /[.,;:!?)\]\}>'"`]+$/;

/** The characters `TRAILING_RE` matches. */
export const TRAILING_CHARS = ".,;:!?)]}>'\"`";

/** The characters `\s` matches, for `wvTrimTrailing` (white space alone: `trimEnd()`). */
export const WHITE_CHARS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff";

/** `s` without the run of `chars` at its end (default: a URL's trailing
 *  punctuation, TRAILING_CHARS) -- a loop from the end, linear in the run,
 *  where a `[…]+$` replace retries the run at every position in it. A ")" that
 *  closes a "(" of `s` stays, with what is before it: "…/Drop_(liquid)"
 *  (lib/links.ts URL_BODY). */
export function wvTrimTrailing(s: string, chars: string = TRAILING_CHARS): string {
    const str = String(s == null ? "" : s);
    let end = str.length;
    /** The ")" more than the "(" in what is left; counted at the first ")" met. */
    let over: number | null = null;
    while (end > 0 && chars.indexOf(str[end - 1]) >= 0) {
        if (str[end - 1] === ")") {
            if (over === null) {
                over = 0;
                for (let i = 0; i < end; i++) { if (str[i] === ")") over++; else if (str[i] === "(") over--; }
            }
            if (over <= 0) break;
            over--;
        }
        end--;
    }
    return end === str.length ? str : str.slice(0, end);
}

const _INVISIBLE = makeInvisibleRe();

/** Strip invisible/bidi characters; coerce anything to a string; null,
 *  undefined and "" all normalize to "". */
export function normalize(t: unknown): string {
    return t ? String(t).replace(_INVISIBLE, "") : "";
}

/** The web address of a DOI. "#" and "?" end an address's path, and old Wiley DOIs end with "#" ("...3.0.co;2-#"): the page
 *  asked for was another one (joinrev141, 2026-12-23). A "%" that already escapes a character stays. */
export function wvDoiUrl(doi: string): string {
    return "https://doi.org/" + doi.replace(/[?#]|%(?![0-9a-f]{2})/gi, encodeURIComponent);
}
