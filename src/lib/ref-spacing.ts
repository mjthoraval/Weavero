// A reference's letter-spaced text closed up (lspace, MJT 2026-12-11 06:05, "Can the
// extracted text be fixed?"). An old scan's text layer can space a reference's
// letters wide apart, and Zotero's structured text then puts a space between
// every two of them: Baumeister & Simon 1973 (J. Heat Transfer, an ASME scan),
// entry 18, read "M e r t e , H . , Jr., a n d Clark, J. A., "Boiling H e a t -
// T r a n s f e r Data for Liquid Nitrogen a t S t a n d a r d a n d N e a r -
// Z e r o G r a v i t y , " ...". The card showed it so, and Open in Browser sent
// it so to Crossref and Google Scholar.
//
// A run of one-character tokens is closed up, space by space:
// - with the glyph positions (the runs' text maps: per line [rect, ?, x1, y1,
//   x2, y2, then one item per non-space character: its advance, or [gap before
//   it, advance]]), a space whose gap is near the line's LETTER gap (the median
//   gap inside such runs) is closed; a word gap is kept. Measured on entry 18:
//   letter gaps 1.4-2.7, word gaps 3.5-7, a plain word's own letters 0.6. The
//   threshold leans on case: a capital after a lower-case letter or a comma is
//   a new word at 1.3 x the letter gap ("a n d N e a r", 3.5 against 2.0), a
//   lower-case letter after a capital only at 2 x ("M e r t e", 3.0);
// - without them (the text map does not match the text: OCR's stray marks,
//   entry 24 "P a d i l l a ..."), a run of three or more is closed except
//   before a capital that follows a lower-case letter or a comma. Words that
//   meet inside a run without a change of case stay joined there ("a t S t a n
//   d a r d a n d" -> "at Standardand"): only the positions can tell them.
// Pure: no Zotero, no DOM (test/unit/ref-spacing.unit.ts).

import { wvSdtRunAligned } from "./sdt-run-text";

/** Adobe's private-use small capitals and old-style figures (U+F761-F77A a-z,
 *  U+F730-F739 0-9) as the letters and digits they draw, one for one (ref-list's
 *  clean() and the glyph alignment here read them the same way). */
export function wvRefPuaRead(s: string): string {
    return s.replace(/[--]/g, (c) => {
        const k = c.charCodeAt(0);
        return String.fromCharCode(k >= 0xf761 ? k - 0xf761 + 97 : k - 0xf730 + 48);
    });
}

/** A text run of Zotero's structured document text. */
interface Run {
    text: string;
    anchor?: { textMap?: unknown };
}

/** One non-space character of the blocks' text: the glyph gap before it (null
 *  when unknown: no text map, a map that does not match its run's text, or the
 *  first character of a map line), whether the text has a space before it, and
 *  its map line. */
interface Glyph {
    ch: string;
    gap: number | null;
    sp: boolean;
    line: string;
}

/** What the space before an entry text's token stands on: `own` when the blocks
 *  have no space there (the entry's own label space: never closed). */
interface SpaceAt {
    gap: number | null;
    line: string;
    own: boolean;
}

function runsOf(n: unknown, out: Run[]): Run[] {
    if (!n || typeof n !== "object") return out;
    const o = n as { text?: unknown; content?: unknown };
    if (typeof o.text === "string") {
        out.push(o as Run);
        return out;
    }
    if (Array.isArray(o.content)) for (const c of o.content) runsOf(c, out);
    return out;
}

function glyphsOf(blocks: readonly unknown[]): Glyph[] {
    const out: Glyph[] = [];
    blocks.forEach((b, bi) => {
        let sp = true;
        runsOf(b, []).forEach((r, ri) => {
            // The run's REPAIRED text, as the entry's text has it (ref-list.ts textOf), each
            // character with its glyph: sdt-run-text.ts reads the map once for both -- a line
            // with no items is one character, a flagged line's last item the hyphen pdf.js
            // dropped (structure.js lineBreakHyphenChars), put back before a capital or a
            // digit. Read from the raw text, an entry with one repaired character ("553-558",
            // "Quéré") no longer matched its glyphs and lost every position (merge review of
            // refaccent with lspace, 2026-12-11; Baumeister 1973 entry 9).
            const a = wvSdtRunAligned(r);
            const text = wvRefPuaRead(a.text);
            const chars = text.replace(/\s+/g, "").length;
            // A map that does not match its run's text says nothing of it.
            const gl = a.glyphs && a.glyphs.length === chars ? a.glyphs : null;
            let k = 0;
            for (const ch of text) {
                if (/\s/.test(ch)) {
                    sp = true;
                    continue;
                }
                const x = gl ? gl[k] : null;
                // The map counts UTF-16 units (sdt-run-text.ts): a rare Chinese character is two.
                k += ch.length;
                out.push({ ch, gap: x ? x.gap : null, sp, line: x ? bi + ":" + ri + ":" + x.line : "" });
                sp = false;
            }
        });
    });
    return out;
}

/** The space before each token of `toks` but the first, read from the blocks;
 *  null when the entry's characters cannot be found in them. */
function spacesOf(toks: string[], blocks: readonly unknown[]): SpaceAt[] | null {
    const gs = glyphsOf(blocks);
    if (!gs.length) return null;
    const flat = gs.map((g) => g.ch).join("");
    const want = toks.join("");
    // `skip` characters at the start that are not in the blocks: the entry's
    // own label, when it is (ref-list's ownLabel: OCR's letters for it left out).
    let skip = 0;
    let pos = flat.indexOf(want);
    if (pos < 0 && toks.length > 1) {
        skip = toks[0].length;
        pos = flat.indexOf(want.slice(skip));
    }
    if (pos < 0) return null;
    // One glyph a character; a rare one is two units of the text.
    const len = (t: string) => Array.from(t).length;
    pos = len(flat.slice(0, pos));
    if (skip) skip = len(toks[0]);
    const out: SpaceAt[] = [];
    let at = len(toks[0]);
    for (let i = 1; i < toks.length; i++) {
        const g = at >= skip ? gs[pos + at - skip] : undefined;
        out.push(g ? { gap: g.sp ? g.gap : null, line: g.line, own: !g.sp } : { gap: null, line: "", own: true });
        at += len(toks[i]);
    }
    return out;
}

function median(a: number[]): number | null {
    if (!a.length) return null;
    const s = a.slice().sort((x, y) => x - y);
    return s[Math.floor(s.length / 2)];
}

const LOWER = /^\p{Ll}$/u;
const UPPER = /^\p{Lu}$/u;
const LETTER = /^\p{L}$/u;
const DIGIT = /^\p{Nd}$/u;
const QUOTE = /^["“”„«»]$/u;

/** A digit beside a letter is never one word: a bare label before a spaced name
 *  ("9 H o s i e r" -> "9 Hosier", not "9Hosier"), a spaced word before a spaced
 *  year ("a n d 1 9 6 2" -> "and 1962"). Merge review, 2026-12-11. */
function digitLetter(a: string, b: string): boolean {
    return (DIGIT.test(a) && LETTER.test(b)) || (LETTER.test(a) && DIGIT.test(b));
}

/** A Latin letter beside a Chinese or Japanese character: a word of its own ("ビタミン A と"). */
function latinCj(a: string, b: string): boolean {
    return (CJ.test(a) && LETTER.test(b) && !CJ.test(b)) || (CJ.test(b) && LETTER.test(a) && !CJ.test(a));
}

/** Is the space between `a` (one character) and `b` (one character) a new word
 *  by case alone: a capital after a lower-case letter or a comma, semicolon or
 *  colon ("a n d N e a r", "M e r t e , H .")? */
function caseBreak(a: string, b: string): boolean {
    return UPPER.test(b) && (LOWER.test(a) || /^[,;:]$/.test(a));
}

// Chinese and Japanese (jprefs359, 2026-12-27). Their words have no space between them; an old scan's
// text has one between every two characters ("国 民 食 事 の 現 状"), a sign or a number glued to some of
// them ("状, 昭 和55年"). A kana's voicing mark can be a character of its own (U+3099), and so can the
// sign that asks for a rare form of a character: one piece with it. Korean writes with spaces: a text with Korean letters keeps its own.
const CJ_SPACE = /(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー・ｰ･、。][\p{M}ﾞﾟ]*) (?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー・ｰ･、。])/gu;
const CJ_TIGHT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ーｰ][\p{M}ﾞﾟ]*(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ーｰ])/gu;
const CJ = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー・ｰ･、。]/u;
const HAN = /^\p{Script=Han}/u;
/** A mark between two words or names: no character of either. */
const CJ_MARK = /^[・･、。]/u;
const HANGUL = /\p{Script=Hangul}/u, ASIAN = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** `text` without its spaces between two characters of Chinese or Japanese writing, all of them: for a search.
 *  A space beside anything else stays. */
export function wvCjUnspace(text: string): string {
    return text.replace(CJ_SPACE, "");
}

/** An entry's spaces between two such characters closed where the scan put them:
 *  - three characters or more standing alone one after the other ("試 験 学 会");
 *  - when most of the entry is so, two of them as well ("成 績"), and with kana a piece of two
 *    ("カー ド"), which a scan leaves together here and there.
 *  Any other space separates two names ("甲乙 丙") or two fields, and stays; so does one much wider than
 *  the others where the glyphs' places are known. The spaces closed: k, the one after the text's k-th
 *  token; `sp` (spacesOf) gives the glyphs' places. */
function cjClosed(text: string, sp: SpaceAt[] | null): Set<number> {
    const spaces = Array.from(text.matchAll(CJ_SPACE), (m) => m.index), close = new Set<number>();
    if (spaces.length < 2 || HANGUL.test(text)) return close;
    const toks = text.split(" ").map((t) => t.match(/.[\p{M}ﾞﾟ]*/gsu) || []), at = new Map<number, number>();
    for (let k = 0, i = 0; k < toks.length; k++) { i += toks[k].join("").length; at.set(i, k); i++; }
    // The pieces on both sides of the space after toks[k]: how many such characters, up to three. A mark is a piece of its own.
    const piece = (c: (n: number) => string | undefined): number => {
        let n = 1;
        if (!CJ_MARK.test(c(0) || "")) for (let x = c(n); n < 3 && x && CJ.test(x) && !CJ_MARK.test(x); x = c(n)) n++;
        return n;
    };
    const before = (k: number) => piece((n) => toks[k][toks[k].length - 1 - n]), after = (k: number) => piece((n) => toks[k + 1][n]);
    const ks = spaces.map((i) => at.get(i) as number);
    const alone = new Set(ks.filter((k) => before(k) === 1 && after(k) === 1));
    for (const k of alone) if (alone.has(k + 1) && toks[k + 1].length === 1 && ![k, k + 1, k + 2].some((i) => CJ_MARK.test(toks[i][i === k ? toks[i].length - 1 : 0]))) close.add(k).add(k + 1);
    if (!close.size) return close;
    if (ks.length > (text.match(CJ_TIGHT) || []).length) {
        for (const k of ks) {
            const a = before(k), b = after(k), t = toks[k];
            if (alone.has(k) || (a + b === 3 && !(HAN.test(t[t.length - 1]) && HAN.test(toks[k + 1][0])))) close.add(k);
        }
    }
    if (sp) {
        const lines = new Map<string, number[]>(), all: number[] = [];
        for (const k of close) {
            const { gap, line } = sp[k];
            if (gap === null || !line) continue;
            (lines.get(line) || lines.set(line, []).get(line) as number[]).push(gap);
            all.push(gap);
        }
        for (const k of Array.from(close)) {
            const { gap, line } = sp[k], own = lines.get(line) || [];
            const usual = own.length >= 3 ? median(own) : all.length >= 3 ? median(all) : null;
            if (gap !== null && usual !== null && usual > 0 && gap >= 1.8 * usual && !CJ_MARK.test(toks[k][toks[k].length - 1])) close.delete(k);
        }
    }
    return close;
}

/** `text` (spaces collapsed, as ref-list hands it out) with its letter-spaced
 *  runs closed up; `blocks` the entry's blocks, for the glyph positions. */
export function wvRefUnspace(text: string, blocks?: readonly unknown[] | null): string {
    text = String(text || "");
    const korean = HANGUL.test(text);
    const toks = text.split(" ");
    const one = toks.map((t) => Array.from(t).length === 1);
    // Runs of one-character tokens, two letters or more: [first, last] token.
    const runs: Array<[number, number]> = [];
    for (let i = 0; i < toks.length;) {
        if (!one[i]) {
            i++;
            continue;
        }
        let j = i;
        while (j + 1 < toks.length && one[j + 1]) j++;
        if (j > i && toks.slice(i, j + 1).filter((t) => LETTER.test(t)).length >= 2) runs.push([i, j]);
        i = j + 1;
    }
    // The spaces between Chinese or Japanese characters, read from the same text: what either closes is closed. So a
    // label ("3 . 東 山") reads as it did before those were: the item a user chose for the reference is found by the
    // text without its label (ref-choices.ts wvRcHash).
    const cjk = text.search(CJ_SPACE) >= 0;
    if (!runs.length && !cjk) return text;
    // sp[k]: the space before toks[k + 1].
    const sp = blocks && blocks.length ? spacesOf(toks, blocks) : null;
    const inRun = new Set<number>();
    for (const [i, j] of runs) for (let k = i; k < j; k++) inRun.add(k);
    // Per map line: the letter gap (inside the runs) and the word gap (beside a longer token).
    const letterGaps = new Map<string, number[]>(), wordGaps = new Map<string, number[]>();
    const all: number[] = [];
    if (sp) {
        sp.forEach((s, k) => {
            if (s.gap === null || s.own || !s.line) return;
            const m = inRun.has(k) ? letterGaps : !one[k] || !one[k + 1] ? wordGaps : null;
            if (!m) return;
            (m.get(s.line) || m.set(s.line, []).get(s.line) as number[]).push(s.gap);
            if (m === letterGaps) all.push(s.gap);
        });
    }
    const allL = all.length >= 3 ? median(all) : null;
    // A line with few letter gaps of its own takes the entry's; failing that its
    // own few, which the word-gap check below then weighs ("x y z" spaced as words).
    const letterOf = (line: string): number | null => {
        const a = letterGaps.get(line) || [];
        return a.length >= 3 ? median(a) : allL !== null ? allL : median(a);
    };
    const cj = cjk ? cjClosed(text, sp) : new Set<number>(), close = new Set<number>(cj);
    for (const [i, j] of runs) {
        for (let k = i; k < j; k++) {
            const a = toks[k], b = toks[k + 1];
            const s = sp ? sp[k] : null;
            if (s && s.own) continue;
            if (digitLetter(a, b) || latinCj(a, b) || (korean && ASIAN.test(a) && ASIAN.test(b))) continue;
            const L = s && s.gap !== null && s.line ? letterOf(s.line) : null;
            if (s && s.gap !== null && L !== null && L > 0) {
                // Spacing no tighter than the line's own word gaps is no letter spacing.
                // And on a line with too few letter gaps of its own (L borrowed from the
                // entry's other lines), a space as wide as the line's words is a word
                // space: two initials spaced as the line's words ("Brown E F 2001") stay
                // apart (merge review, 2026-12-11). Not on a letter-spaced line: there a
                // capital's own letter gap reaches 0.75 x its word gap (entry 18, "M e r t e").
                const W = median(wordGaps.get(s.line) || []);
                const borrowed = (letterGaps.get(s.line) || []).length < 3;
                if (W !== null && (L > 0.75 * W || (borrowed && s.gap >= 0.75 * W))) continue;
                const f = caseBreak(a, b) ? 1.3 : UPPER.test(a) && LOWER.test(b) ? 2 : 1.6;
                if (s.gap < f * L) close.add(k);
                continue;
            }
            // No position for this space: a run of three or more, by case alone. A
            // quote mark after , . ; : ! or ? closes a title: glued to what comes
            // before it, a space after it (entry 24: 'P l a t e , " P h D' ->
            // 'Plate," PhD'); any other opens one: the other way round.
            if (j - i < 2) continue;
            const closing = (q: number) => q > 0 && /^[,.;:!?]$/.test(toks[q - 1]);
            if (QUOTE.test(a) && closing(k)) continue;
            if (QUOTE.test(b) && !closing(k + 1)) continue;
            if (QUOTE.test(a) || QUOTE.test(b) || !caseBreak(a, b)) close.add(k);
        }
    }
    if (!close.size) return text;
    let out = toks[0];
    for (let k = 0; k + 1 < toks.length; k++) out += (close.has(k) ? "" : " ") + toks[k + 1];
    // Such an entry's full-width signs have their own room ("（ 1980 ） ："), and a bracket spaced inside was spaced as the rest.
    if (cj.size) out = out.replace(/ ?([（）：，；「」『』【】〔〕]) ?/g, "$1").replace(/([([]) ?([^()[\]]*?) ?([)\]])/g, "$1$2$3");
    return out;
}
