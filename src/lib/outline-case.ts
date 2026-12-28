/**
 * Title Case / Sentence case for an outline entry (MJT 2026-12-02: "change the
 * case of the outline items from the context menu, same as for Publication in
 * the item pane").
 *
 * The casing itself is ZOTERO'S, called at run time: the item pane's field menu
 * (zoteroPane.js buildFieldTransformMenu, Zotero 10.0 and 11) runs
 * `Zotero.Utilities.capitalizeTitle(text, true)` and
 * `Zotero.Utilities.sentenceCase(text)`, and the caller hands one of them in, so
 * an entry reads as Zotero would write the same text and follows Zotero's fixes.
 * Not a port: a copy would drift from Zotero's and give two answers for one
 * word. This module only adds two rules around the call, for what an outline
 * holds and a title field rarely does (measured on 11.0-beta.6, 2026-12-02):
 *
 * - A numbering label at the start ("II.", "(a)", "2.1", "A.") is kept as
 *   written and the rest is cased on its own. Zotero reads "II." as a word
 *   ("Ii. Methods"), and a lower-case "(a)" makes the whole string not all caps,
 *   so Zotero left "(a) EXPERIMENTAL APPARATUS" unchanged.
 * - A Roman numeral written in capitals inside the text keeps them ("PART II:"
 *   would read "Part Ii:"), as does the pronoun "I" (Sentence case lowered it).
 *   Words that are also valid numerals (MIX, LI...) are cased as words, and
 *   so is a letter elided before an apostrophe (French L', D', C').
 */

/** A text-case function: Zotero's capitalizeTitle(s, true) or sentenceCase(s). */
export type WvCaseFn = (text: string) => string;

const ROMAN_STD = /^M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/;
const ROMAN_VAL: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** Value of a numeral written the standard way, 0 otherwise. */
function romanValue(s: string): number {
    if (!s || !ROMAN_STD.test(s)) return 0;
    let v = 0;
    for (let i = 0; i < s.length; i++) {
        const a = ROMAN_VAL[s[i]], b = ROMAN_VAL[s[i + 1]] || 0;
        v += a < b ? -a : a;
    }
    return v;
}

/** Valid numerals that are words in an outline more often than numbers (the
 *  English "mix", the French "dix", names such as Li, Mi, Di; mm and cm). */
const ROMAN_WORDS = new Set(["MIX", "DIX", "MI", "DI", "LI", "MM", "CM"]);

/** Whether a word keeps its capitals whatever the case function does: a Roman
 *  numeral written in capitals the standard way, not one of the words above. */
export function wvOlKeepsCase(word: string): boolean {
    const w = String(word || "");
    return w === w.toUpperCase() && romanValue(w) > 0 && !ROMAN_WORDS.has(w);
}

// The label a title starts with, and the space after it. The forms: "(a)" /
// "(iv)" / "(2)"; "II." / "a)" / "2.1." / "A.1."; "2.1" / "A.1" / "II.3";
// "2"; a bare capital numeral of two letters or more ("IV RESULTS").
const LABEL = /^(\s*)(\(\s*(?:\d+|[A-Za-z]+)\s*\)|(?:\d+|[A-Za-z]+)(?:\.(?:\d+|[A-Za-z]))*[.)]|(?:\d+|[A-Za-z]+)(?:\.(?:\d+|[A-Za-z]))+|\d+|[IVX]{2,})(\s+)(?=\S)/;

/** The numbering label at the start of a title with the space after it
 *  ("II. "), "" without one. A letter part is one letter, or a numeral below
 *  XL written the standard way in one case ("ii", "IV", not "Iv"), as
 *  lib/outline-build.ts wvOlIsSectionWord reads a section number. */
export function wvOlNumberPrefix(title: string): string {
    const m = LABEL.exec(String(title || ""));
    if (!m) return "";
    const ok = (m[2].match(/[A-Za-z]+/g) || []).every((p) => {
        if (p.length < 2) return true;
        if (p !== p.toUpperCase() && p !== p.toLowerCase()) return false;
        const v = romanValue(p.toUpperCase());
        return v > 0 && v < 40;
    });
    return ok ? m[0] : "";
}

const WORD = /[\p{L}\p{N}]+/gu;
// An apostrophe right after one of these letters: an elided article or pronoun
// (French L', D', C', M'; Italian L'), never a numeral, though L, D, C, M
// are valid ones (I and V are not elided: "I'm", "Henry V's"). Zotero's Sentence case lowers them: "L'impact d'une goutte
// sur l'eau" (review 2026-12-02; the rule had put back "D'une", "L'eau").
const ELISION = /^[LDCM]['’ʼ]/;
// The letter that ends a contraction: "I'm", "we'd".
const CONTRACTED = /\p{L}['’ʼ]$/u;

/** Put back the capitals of the protected words of `before` into `after`,
 *  word by word. Only when the function changed nothing but letter case (the
 *  same words, in the same order): otherwise its result is taken as is. */
function keepProtected(before: string, after: string): string {
    const a = [...before.matchAll(WORD)], b = [...after.matchAll(WORD)];
    if (a.length !== b.length) return after;
    for (let i = 0; i < a.length; i++) {
        if (a[i][0].toLowerCase() !== b[i][0].toLowerCase()) return after;
    }
    let out = "", at = 0;
    for (let i = 0; i < b.length; i++) {
        if (!wvOlKeepsCase(a[i][0]) || a[i][0] === b[i][0]) continue;
        const from = a[i].index || 0;
        if (a[i][0].length === 1 && (ELISION.test(before.slice(from)) || CONTRACTED.test(before.slice(0, from)))) continue;
        const idx = b[i].index || 0;
        out += after.slice(at, idx) + a[i][0];
        at = idx + b[i][0].length;
    }
    return out + after.slice(at);
}

/** `title` in the case `fn` gives (Zotero's capitalizeTitle(s, true) or
 *  sentenceCase(s)), with the numbering label and the capital Roman numerals
 *  kept. Returns `title` itself when nothing changes or `fn` throws. */
export function wvOlChangeCase(title: string, fn: WvCaseFn): string {
    const t = String(title == null ? "" : title);
    if (!t.trim()) return t;
    const pre = wvOlNumberPrefix(t);
    const rest = t.slice(pre.length);
    let cased: string;
    try { cased = String(fn(rest)); }
    catch (e) { return t; }
    const out = pre + keepProtected(rest, cased);
    return out === t ? t : out;
}
