// One search fold for Weavero's word searches (issue #78 plan §1.3, DEC-49 Q6:
// "the word search folds accents as Zotero 11's quick search"). Pure: no
// Zotero, no DOM.
//
// wvFoldForSearch is Zotero's Zotero.Utilities.Internal.normalizeForSearch
// (utilities_internal.js:44-107, mirror 14c988cdf; zotero 3bd8d641, in 10.0.0
// and later, absent from 9.0.x) written out, and always this copy, never
// Zotero's: one fold on every Zotero, with the bidi addition below. Zotero's
// tabs menu folds its `_filterText` with it from zotero f56e4691 (#6116, forum
// 135166); test/tabs-menu-fold.spec.js compares the two on the running
// Zotero. The formatting-tag whitelist removed, NFKD, combining
// marks U+0300-036F dropped, lower case, the letters NFKD leaves alone mapped
// (ø œ æ ł đ ð þ ß ı ⁄), typographic quotes and dashes to ASCII, NFC.
// One addition: the bidi controls (U+200E, U+200F, U+202A-202E, U+2066-2069)
// are removed. On macOS and Linux a two-creator tab title carries U+2068 /
// U+2069 around each surname (items.js:1407-1411) while Windows strips them
// (item.js:254-255, 1335-1336): without this, a phrase across the two names
// matched on Windows only.
//
// wvLfFold (lib/list-filter.ts) stays apart (checked 2026-12-11, plan U13): it
// decomposes with NFD, not NFKD, maps final sigma to sigma, keeps curly
// double quotes, and the References filter's marks and unit tests are built
// on it -- folding it into this one changes what that filter matches.

/** Zotero 11's map for the letters NFKD leaves alone (_searchNormalizeMap). */
const WV_FOLD_MAP: Record<string, string> = {
    "ø": "o", "œ": "oe", "æ": "ae", "ł": "l", "đ": "d", "ð": "d", "þ": "th", "ß": "ss", "ı": "i", "⁄": "/",
};
const WV_FOLD_MAP_RX = /[øœæłđðþßı⁄]/g;
/** Zotero's formatting-tag whitelist (_searchFormattingTagRE). */
const WV_FOLD_TAG_RX = /<\/?(?:i|b|sub|sup)>|<span (?:style="font-variant:small-caps;"|class="nocase")>|<\/span>/g;
/** The same, anchored for the offset map's scan. */
const WV_FOLD_TAG_AT = /^(?:<\/?(?:i|b|sub|sup)>|<span (?:style="font-variant:small-caps;"|class="nocase")>|<\/span>)/;
const WV_FOLD_BIDI_RX = /[‎‏‪-‮⁦-⁩]/g;
const WV_FOLD_BIDI_ONE = /^[‎‏‪-‮⁦-⁩]$/;
/** A combining mark: belongs to the character before it in the offset map. */
const WV_FOLD_MARK_ONE = /^\p{M}$/u;
/** Letters for Unicode that NFC joins to the one before all the same: the vowels and finals of decomposed
 *  Korean (the half-width vowels too), the voicing marks of half-width katakana. */
const WV_FOLD_JOINS_ONE = /^[\u1161-\u1175\u11A8-\u11C2\uFF9E\uFF9F\uFFC2-\uFFDC]$/;

/** `s` folded as Zotero 11's quick search folds it, bidi controls removed. */
export function wvFoldForSearch(s: string): string {
    let t = s == null ? "" : String(s);
    if (!t) return t;
    if (t.includes("<")) t = t.replace(WV_FOLD_TAG_RX, "");
    return t.replace(WV_FOLD_BIDI_RX, "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
        .replace(WV_FOLD_MAP_RX, (c) => WV_FOLD_MAP[c] || c)
        .replace(/[‘’‚‛′]/g, "'")
        .replace(/[“”„‟″]/g, "\"")
        .replace(/[‐‑‒–—―−]/g, "-")
        .normalize("NFC");
}

/** A folded text with, for each of its characters, the raw piece it came
 *  from: `start[i]` .. `end[i]` (end exclusive) in the raw text. */
export interface WvFoldMapped {
    folded: string;
    start: number[];
    end: number[];
}

/** `s` folded piece by piece, with the offset map folded -> raw (plan §1.3,
 *  §1.4: a bold found in the folded text is drawn on the raw one). A piece is
 *  a formatting tag or a bidi control (removed: no folded character), or a
 *  character with the combining marks after it (folded together, so a
 *  decomposed "é" maps to its two raw code units). Folds that lengthen
 *  (ß -> ss, æ -> ae) give every folded character the same piece. The
 *  folded string equals wvFoldForSearch(s) except where lower-casing depends
 *  on the context (Greek final sigma): matchers that bold use THIS string. */
export function wvFoldMap(s: string): WvFoldMapped {
    const raw = s == null ? "" : String(s);
    let folded = "";
    const start: number[] = [];
    const end: number[] = [];
    let i = 0;
    while (i < raw.length) {
        if (raw[i] === "<") {
            const m = WV_FOLD_TAG_AT.exec(raw.slice(i, i + 48));
            if (m) { i += m[0].length; continue; }
        }
        const cp = raw.codePointAt(i) as number;
        let j = i + (cp > 0xffff ? 2 : 1);
        const ch = raw.slice(i, j);
        if (WV_FOLD_BIDI_ONE.test(ch)) { i = j; continue; }
        while (j < raw.length) {
            // Over a bidi control between the two: it is dropped before they join.
            let k = j;
            while (WV_FOLD_BIDI_ONE.test(raw.charAt(k))) k++;
            const next = k < raw.length ? String.fromCodePoint(raw.codePointAt(k) as number) : "";
            if (!WV_FOLD_MARK_ONE.test(next) && !WV_FOLD_JOINS_ONE.test(next)) break;
            j = k + next.length;
        }
        let piece: string;
        const code = raw.charCodeAt(i);
        // ASCII without marks: by hand (a normalize() per character is the slow part).
        if (j === i + 1 && code < 128) piece = code >= 65 && code <= 90 ? String.fromCharCode(code + 32) : raw[i];
        else piece = wvFoldForSearch(raw.slice(i, j));
        for (let k = 0; k < piece.length; k++) { start.push(i); end.push(j); }
        folded += piece;
        i = j;
    }
    return { folded, start, end };
}

/** The raw ranges of folded ranges [a, b) of `m.folded`, sorted, with
 *  overlapping or touching ones merged (plan §1.4: "drop drops"). */
export function wvFoldRawRanges(m: WvFoldMapped, ranges: Array<[number, number]>): Array<[number, number]> {
    const spans: Array<[number, number]> = [];
    for (const [a, b] of ranges) {
        if (!(b > a) || a < 0 || b > m.folded.length) continue;
        spans.push([m.start[a], m.end[b - 1]]);
    }
    spans.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const out: Array<[number, number]> = [];
    for (const sp of spans) {
        const last = out[out.length - 1];
        if (last && sp[0] <= last[1]) last[1] = Math.max(last[1], sp[1]);
        else out.push([sp[0], sp[1]]);
    }
    return out;
}
