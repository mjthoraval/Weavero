// Is a record the paper that was printed? A reference's printed DOI may be another paper's (addsure149; the master, 2026-12-26 15:24:
// "a printed DOI that gives a paper whose title is plainly another: not added, said"). Pure (test/unit/record-fit.unit.ts).

import { wvRefFirstAuthorIs } from "./ref-match";
import { wvRefWebBare, wvRefWebTitle, wvRefWebTitleAgrees, wvRefWebTitleStands } from "./ref-web";

/** A record as a translator gives it. */
export interface WvRecord { itemType?: string; title?: string; DOI?: string; creators?: Array<{ lastName?: string; creatorType?: string }>; [field: string]: unknown }

const flatOf = (s: string): string => s.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase();
const wordsOf = (s: string): string[] => flatOf(s.replace(/<[^<>]*>/g, "")).match(/[\p{L}\p{N}]{4,}/gu) || [];
const UMLAUT: Record<string, string> = { "ä": "ae", "ö": "oe", "ü": "ue", "Ä": "Ae", "Ö": "Oe", "Ü": "Ue" };
const wide = (s: string): string => s.normalize("NFC").replace(/[äöüÄÖÜ]/g, (c) => UMLAUT[c]);

const SCRIPTS = ["Latin", "Cyrillic", "Greek", "Han", "Hiragana", "Katakana", "Hangul", "Arabic", "Hebrew", "Armenian", "Georgian", "Devanagari", "Thai"];
const LETTERS = SCRIPTS.map((name) => new RegExp("\\p{Script=" + name + "}", "gu"));
/** The letters of `s` in each of SCRIPTS, a Han character counted as three. */
const lettersOf = (s: string): number[] => LETTERS.map((rx, i) => (s.match(rx) || []).length * (SCRIPTS[i] === "Han" ? 3 : 1));
/** The scripts names are written in: those of a third of the letters or more ("Smith" among three Russian names, "Jr." and "II" say
 *  nothing). One not listed is none: nothing is compared. */
const scriptsOf = (s: string): string[] => { const n = lettersOf(s), all = n.reduce((a, b) => a + b, 0); return SCRIPTS.filter((_, i) => n[i] && n[i] * 3 >= all); };
/** The script most of a title is in, kana counted with Han; "" for one not listed. A Chinese title that names a program in Latin
 *  letters is Chinese. */
function mainScript(title: string): string {
    const s = title.replace(/<[^<>]*>|\$[^$]*\$/g, ""), n = lettersOf(s), by = new Map<string, number>();
    SCRIPTS.forEach((name, i) => { const k = /^(?:Hira|Kata)/.test(name) ? "Han" : name; by.set(k, (by.get(k) || 0) + n[i]); });
    const [name, most] = [...by].reduce((a, b) => (b[1] > a[1] ? b : a));
    return most > (LETTERS.reduce((t, rx) => t.replace(rx, ""), s).match(/\p{L}/gu) || []).length ? name : "";
}

/** Can the record's title be compared with the one shown, or one of its names with those printed? Not in two scripts: "Ivanov" and
 *  "Иванов" say nothing of each other (recfit359). The printed names are the words with a capital, or of a script without any,
 *  before the title, else the first one after it: neither "et al." nor the journal nor "doi" makes a Russian reference a Latin one. */
function comparable(text: string, shown: string, title: string, names: string[]): boolean {
    const main = mainScript(title);
    if (main && main === mainScript(shown)) return true;
    const bare = wvRefWebBare(text), at = Math.max(bare.indexOf(shown), 0);
    const named = (s: string) => (s.match(/(?<![\p{L}\p{M}])(?:\p{Lu}[\p{L}\p{M}]+|[\p{Lo}\p{Script=Georgian}][\p{L}\p{M}]*)/gu) || []).filter((w) => !/^(?:et|al|eds?|and|by|in|[js]r|doi)$/i.test(w));
    const before = named(bare.slice(0, at)), printed = scriptsOf((before.length ? before : named(bare.slice(at + shown.length).replace(/\[[^[\]]*\]|\([^()]*\)/g, " ")).slice(0, 1)).join(" "));
    return names.some((n) => scriptsOf(n).some((x) => printed.includes(x)));
}

/** Is `r`, the record of the DOI printed in `text`, plainly another paper's? Only when the reference shows a title, the record's is
 *  not it and shares less than half of its words, and none of its first three authors stands in the reference: a title printed in
 *  another language, or shortened, is still the paper's. In doubt, no: so too when nothing of the two can be compared. Read twice,
 *  the second time with ä, ö, ü written ae, oe, ue on both sides ("Mueller" is Müller, "Muller" is not Mueller). */
export function wvRecordOther(text: string, r: WvRecord): boolean {
    const shown = wvRefWebTitle(text), title = String(r.title || "");
    const names = (r.creators || []).slice(0, 3).map((c) => String(c.lastName || "")).filter((n) => n);
    if (!shown || !title || !names.length || !otherAs(text, shown, title, names)) return false;
    return comparable(text, shown, title, names) && otherAs(wide(text), wide(shown), wide(title), names.map(wide));
}

function otherAs(text: string, shown: string, title: string, names: string[]): boolean {
    if (wvRefWebTitleAgrees(shown, title) || wvRefWebTitleStands(text, title)) return false;
    const printed = new Set(wordsOf(text)), want = wordsOf(title);
    if (!want.length || want.filter((w) => printed.has(w)).length * 2 >= want.length) return false;
    const inRow = (s: string) => (flatOf(s).match(/[\p{L}\p{N}]+/gu) || []).join(" "), flat = " " + inRow(text) + " ";
    return !wvRefFirstAuthorIs(text, names[0]) && !names.some((n) => { const w = inRow(n); return !w || flat.includes(" " + w + " "); });
}
