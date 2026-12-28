// An accent the PDF's text sets apart from its letter, put back on it (linkentry144, MJT
// 2026-12-26). TeX-made journal PDFs draw an accent as a glyph of its own, BEFORE its letter,
// and the text keeps a space beside it: "L ́opez", " ̈Ozyurt" (the reader's characters 4c 20 301
// 6f, 20 308 4f). A name was cut in two there, and its citation not read. For COMPARING names
// only: the text shown stays the PDF's. Pure (test/unit/accent-apart.unit.ts).

const MARKS = /\p{M}+/gu;
const LETTER = /\p{L}/u;
/** A capitalised word up to the text's end, and one in capitals only. */
const NAME_END = /\p{Lu}[\p{L}\p{M}'’-]{0,40}$/u;
const CAPS_END = /(?:^|[^\p{L}\p{M}])\p{Lu}[\p{Lu}\p{M}'’-]{0,40}$/u;

/** Do a letter and its accent make one character? */
const one = (s: string) => s.normalize("NFC").length === 1;

/** `s` with such accents on their letters, and for each character of the copy its place in `s`
 *  (increasing; one more for the end). An accent and its letter trade places:
 *  - after a space inside a capitalised word, before a small letter ("L ́opez" -> "López"; in
 *    capitals before a capital, "L ́OPEZ");
 *  - at a word's start before a capital that takes it, a space between or not (" ̈Ozyurt" ->
 *    " Özyurt"; not the "~" of a formula's "t" before "Rioboo").
 *  And a space goes after an accent on a letter that never takes it ("Oz̈ yurt": the accent of the
 *  O): "Babić et al.", an accent on its own letter before a space, stays as it is. */
export function wvAccentsHome(s: string): { v: string; map: number[] } {
    const map: number[] = [];
    let v = "", at = 0;
    const copy = (to: number) => { for (; at < to; at++) { v += s[at]; map.push(at); } };
    for (const m of s.matchAll(MARKS)) {
        const i = m.index!, e = i + m[0].length;
        copy(i);
        const before = v.slice(-42), prev = before.slice(-1), next = s[e] || "";
        // The letter the accent goes to, its place in `s`; -1 for none.
        let to = -1;
        if (!LETTER.test(prev)) {
            const gap = /\s/.test(prev), word = before.slice(0, -1);
            if (gap && ((/\p{Ll}/u.test(next) && NAME_END.test(word)) || (/\p{Lu}/u.test(next) && !/\p{Ll}/u.test(s[e + 1] || "") && CAPS_END.test(word)))) {
                v = v.slice(0, -1);
                map.pop();
                to = e;
            }
            else if (/\p{Lu}/u.test(next) && one(next + m[0])) to = e;
            else if (/\s/.test(next) && /\p{Lu}/u.test(s[e + 1] || "") && one(s[e + 1] + m[0])) to = e + 1;
        }
        if (to >= 0) {
            v += s[to] + m[0];
            for (let k = i; k < e; k++) map.push(k);
            map.push(to);
            at = to + 1;
            continue;
        }
        copy(e);
        if (LETTER.test(prev) && /\s/.test(next) && /\p{Ll}/u.test(s[e + 1] || "") && NAME_END.test(before) && !one(prev + m[0])) at = e + 1;
    }
    copy(s.length);
    map.push(s.length);
    return { v, map };
}

/** A copy of wvAccentsHome's with a name cut before its accented letter whole again: "V \u00f6lker", "Qu \u00e9r\u00e9"
 *  (12 of 587 papers, 2026-12-26). For names only: a sentence's "Les \u00e9tudes" is joined too. */
export function wvNameWhole(h: { v: string; map: number[] }): { v: string; map: number[] } {
    const map = h.map.slice();
    let v = h.v;
    for (const m of Array.from(h.v.matchAll(/(?<![\p{L}\p{M}])\p{Lu}\p{Ll}{0,3} (?=(\p{Ll}\p{M}?))/gu)).reverse()) {
        if (m[1].normalize("NFD").length < 2) continue;
        const i = m.index! + m[0].length - 1;
        v = v.slice(0, i) + v.slice(i + 1);
        map.splice(i, 1);
    }
    return { v, map };
}
