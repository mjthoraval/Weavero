// Is a printed name a given person's name (authorcard361): the name under a paper's title, whose two parts are known, against
// one of a reference, of which initials may be all there is. A NAME, never a person: "Lostrel, L." may be somebody else. Wider
// than the researchers' rule (people-record.ts wvPpNameMatch), which writes into records: here a reference is only listed. Pure.

import { wvPpNameWhole, wvPpSplitName } from "./people-cut";
import { wvHanName } from "./people-han";

export interface WvAuthorName { last: string; first: string }
/** "maybe": the last name alone fits, no first name to compare. */
export type WvAuthorFit = "fits" | "maybe" | null;

const LETTERS: Record<string, [string, string]> = { "ø": ["o", "oe"], "ö": ["o", "oe"], "ü": ["u", "ue"], "ä": ["a", "ae"], "å": ["a", "aa"], "æ": ["ae", "ae"], "œ": ["oe", "oe"], "ß": ["ss", "ss"], "ł": ["l", "l"], "đ": ["d", "d"], "ð": ["d", "d"], "þ": ["th", "th"], "ı": ["i", "i"] };
/** Letters alone, no accents, no case; the two ways a letter is written without its sign ("ü": "u", "ue"). */
function fold(s: string, way: 0 | 1): string {
    return s.normalize("NFC").toLowerCase().replace(/[øöüäåæœßłđðþı]/gu, (c) => LETTERS[c][way]).normalize("NFD").replace(/[^\p{L}]/gu, "");
}
/** A word's letters alone, for a first look (byline.ts). */
export const wvAuthorLetters = (s: string): string => fold(s, 0);
const PARTICLES = new Set("van von der den del della de di du dos das da do le la ter ten el al bin ibn zur zu af av t".split(" "));
/** The ways a last name may be printed: both spellings, with and without the particles before it. */
function lasts(last: string): Set<string> {
    const ws = last.trim().split(/[\s]+/u), out = new Set<string>();
    let k = 0;
    while (k < ws.length - 1 && PARTICLES.has(fold(ws[k], 0))) k++;
    for (const w of [0, 1] as const) { out.add(fold(ws.join(""), w)); out.add(fold(ws.slice(k).join(""), w)); }
    out.delete("");
    return out;
}
const meet = (a: Set<string>, b: Set<string>) => { for (const x of a) if (b.has(x)) return true; return false; };

interface Given { w: string; tied: boolean; cut: boolean }
/** Is `last` printed in capitals alone: then a first name may be too. */
const capitals = (last: string) => /\p{Lu}{2}/u.test(last) && !/\p{Ll}/u.test(last);
/** A first name's words, folded, initials as one letter each ("LM", "L.M.", "L M"); `tied`: a hyphen is before the word, `cut`: a
 *  short one with its stop, "Yu.". `full`: beside a last name in capitals, "KIM" is a word, not three initials, unless the other
 *  name has as many words, or initials alone. */
function givens(first: string, full: number): Given[] {
    const s = first.replace(/(?<![\p{L}\p{M}])(?:Jr|Sr|II|III|IV)\.?\s*$/u, ""), out: Given[] = [];
    for (const m of s.matchAll(/([\u2010\u2011-]?)([\p{L}\p{M}'’]+)(\.?)/gu)) {
        const caps = m[2].normalize("NFC");
        const word = full > 0 && caps.length > 2 && caps.length > full && /[aeiouy]/.test(fold(caps, 0));
        if (/^\p{Lu}{2,4}$/u.test(caps) && !word) Array.from(caps).forEach((c, i) => out.push({ w: fold(c, 0), tied: !i && !!m[1], cut: false }));
        else out.push({ w: fold(caps, 0), tied: !!m[1], cut: !!m[3] && /^\p{Lu}\p{Ll}{1,2}$/u.test(caps) });
    }
    return out.filter((x) => x.w);
}
/** Do two first names agree as far as the shorter goes: an initial with a word's first letter, a word with the same word. */
function agree(p: WvAuthorName, q: WvAuthorName): boolean {
    const words = (s: string) => (/\p{Lu}\p{Ll}{2}/u.test(s) ? s.trim().split(/[\s\u2010\u2011-]+/u).length : 0);
    const x = givens(p.first, capitals(p.last) ? words(q.first) : 0), y = givens(q.first, capitals(q.last) ? words(p.first) : 0);
    if (!x.length || !y.length) return false;
    const joined = (g: typeof x) => g.map((q) => q.w).join("");
    if (joined(x) === joined(y) && joined(x).length > 1) return true;
    for (const [one, many] of [[x, y], [y, x]]) {
        // "Xiaoming" and "X.-M.": one word on one side, tied initials on the other: each begins a syllable of it.
        if (one.length === 1 && one[0].w.length > 1 && many.length > 1 && many.some((q) => q.tied) && many.every((q) => q.w.length === 1)) {
            let from = 0;
            return many.every((q, i) => {
                if (!i) return one[0].w[0] === q.w;
                for (let k = from + 1; k < one[0].w.length - 1; k++) if (one[0].w[k] === q.w && (/[aeiouy]/.test(one[0].w[k + 1]) || one[0].w[k + 1] === "h")) { from = k; return true; }
                return false;
            });
        }
    }
    for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i].w.length > 1 && y[i].w.length > 1 ? x[i].w !== y[i].w && !(x[i].cut && y[i].w.startsWith(x[i].w)) && !(y[i].cut && x[i].w.startsWith(y[i].w)) : x[i].w[0] !== y[i].w[0]) return false;
    return true;
}

/** Does the printed name `b` fit the person's name `a`. */
export function wvAuthorFit(a: WvAuthorName, b: WvAuthorName): WvAuthorFit {
    const ha = wvHanName(a.last + a.first), hb = wvHanName(b.last + b.first);
    if (ha || hb) return ha === hb ? "fits" : null;
    let p = a.first.trim() ? a : wvPpSplitName(a.last), q = b;
    if (!p.last.trim() || !q.last.trim()) return null;
    if (meet(lasts(p.last), lasts(q.last))) return !p.first.trim() || !q.first.trim() ? "maybe" : agree(p, q) ? "fits" : null;
    if (!p.first.trim() || !q.first.trim()) return null;
    // Cut the other way: "Berk" | "Dana van der".
    p = wvPpNameWhole(p.last, p.first); q = wvPpNameWhole(q.last, q.first);
    if (meet(lasts(p.last), lasts(q.last)) && agree(p, q)) return "fits";
    // "Quan Xiaoming", the last name printed first: both parts in full, turned round.
    const turned = (s: string) => fold(s, 0).length > 1 && !/\./.test(s);
    return turned(p.first) && turned(q.first) && fold(p.last, 0) === fold(q.first, 0) && fold(p.first, 0) === fold(q.last, 0) ? "fits" : null;
}

/** A word of a text, and what stands between it and the word before. */
interface Said { w: string; before: string }
const WORDS = /[\p{L}\p{M}'’\u2010\u2011-]+\.?/gu;
const INITIAL = /^[\u2010\u2011-]?\p{Lu}\p{M}*(?:[\u2010\u2011-]\p{Lu})?\.$/u, BARE_INITIALS = /^\p{Lu}{1,3}$/u, NAME_WORD = /^\p{Lu}\p{M}*[\p{Ll}'’\u2010\u2011-][\p{L}\p{M}'’\u2010\u2011-]*$/u;
const NEXT = /^\s*,?\s*$/, SPACE = /^\s+$/, INITIALS_SPACE = /^\s*$/;
/** Does the text print the person's name anywhere: the last name with a first name or initials beside it that fit. The last name
 *  alone is none ("Taylor cone"), and a first name that is or begins with an initial in the library is met by initials only:
 *  "From Lostrel" is not F. Lostrel. */
export function wvAuthorIn(text: string, who: WvAuthorName): boolean {
    const p = who.first.trim() ? who : wvPpSplitName(who.last), han = wvHanName(p.last + p.first);
    if (han) return text.replace(/\s+/gu, "").includes(han);
    if (!p.last.trim() || !p.first.trim()) return false;
    const want = lasts(p.last), most = p.last.trim().split(/\s+/u).length, whole = /^\p{Lu}\p{M}*\p{Ll}/u.test(p.first.trim()), ws: Said[] = [];
    const heads = new Set([...want].map((x) => x[0]));
    let from = 0;
    for (const m of text.matchAll(WORDS)) { ws.push({ w: m[0], before: text.slice(from, m.index!) }); from = m.index! + m[0].length; }
    const fits = (first: Said[], last: string) => !!first.length && wvAuthorFit(p, { last, first: first.map((x) => x.w).join(" ") }) === "fits";
    for (let i = 0; i < ws.length; i++) {
        // Folding every word of a long list takes a tenth of a second: the first letter first.
        const c = ws[i].w.normalize("NFD")[0].toLowerCase();
        if ((c >= "a" && c <= "z" && !heads.has(c)) || !/\p{Lu}/u.test(ws[i].w)) continue;
        for (let k = 1; k <= most && i + k <= ws.length; k++) {
            if (k > 1 && !SPACE.test(ws[i + k - 1].before)) break;
            const last = ws.slice(i, i + k).map((x) => x.w).join(" ").replace(/(?:['’]s)?\.?$/u, "");
            if (!want.has(fold(last, 0)) && !want.has(fold(last, 1))) continue;
            // Before it: all the initials there, then the words of a first name.
            let a = i;
            while (a > 0 && PARTICLES.has(ws[a - 1].w) && SPACE.test(ws[a].before)) a--;
            const end = a;
            while (a > 0 && INITIAL.test(ws[a - 1].w) && INITIALS_SPACE.test(ws[a].before)) a--;
            if (fits(ws.slice(a, end), last)) return true;
            if (whole || a < end) for (let b = a; b > 0 && b > a - 3 && NAME_WORD.test(ws[b - 1].w) && SPACE.test(ws[b].before);) if (fits(ws.slice(--b, end), last)) return true;
            // After it, a comma between or not.
            let b = i + k;
            if (b >= ws.length || !NEXT.test(ws[b].before)) continue;
            if (whole && NAME_WORD.test(ws[b].w)) b++;
            const to = b;
            while (b < ws.length && INITIAL.test(ws[b].w) && (b === i + k || INITIALS_SPACE.test(ws[b].before))) b++;
            if (b === i + k && BARE_INITIALS.test(ws[b].w) && !/^\s+\p{Ll}/u.test((ws[b + 1] ? ws[b + 1].before + ws[b + 1].w : "").replace(/^\s+(?:and|und|et|y|e)$/u, ""))) b++;
            if (fits(ws.slice(i + k, b), last) || (to > i + k && fits(ws.slice(i + k, to), last))) return true;
        }
    }
    return false;
}
