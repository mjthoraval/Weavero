// Endnotes that cite works, in a document that also has a bibliography (endnotes140, MJT
// 2026-12-14 "Yes, read endnotes too": Weavero reads them and merges the duplicates with the
// bibliography). This file reads TEXT only: is a heading a notes section's, where does a note
// start, which parts of a note cite a work, is a part the same work as an entry. The blocks, the
// sections and the boxes are lib/ref-list.ts's (endnotesIn). Pure: no Zotero, no DOM
// (test/unit/ref-endnotes.unit.ts).
//
// A note is prose that may cite none, one or several works, each one
//   full   printed whole: "Ann Author, Some Title (City: Press, 2011), 3-5." -- an entry of its
//          own when the bibliography does not have it;
//   dated  an author and a year, "Author (2016, p. 6)": names an entry of the bibliography, never
//          an entry of its own;
//   short  an author and a title without a year, "Author, Some Title, 3.": names the work cited
//          in full before it, never an entry of its own.
// A part that is none of these (a remark, an address, an acknowledgement) is left out. When in
// doubt two works stay two entries: a note under the wrong work is worse than a work listed twice.

import { wvRefVolPages } from "./ref-match";

/** A notes section's heading, alone on its line: "Notes", "NOTES", "Endnotes", "Notes:", also
 *  numbered. Never "Notes and references" (a reference list: lib/ref-list.ts TITLES), nor a table's
 *  "Notes: t-statistics in parentheses". */
const NOTES_TITLES = new Set(["notes", "endnotes", "end notes", "notes de fin", "anmerkungen", "endnoten", "notas", "notas finales", "note finali"]);

export function wvEndnotesIsTitle(text: string): boolean {
    const t = fold(text).replace(/^(?:\d+(?:\.\d+)*|[ivxlc]+)[.)]?\s+/, "").replace(/[\s.:]+$/, "").trim();
    return t.length <= 20 && NOTES_TITLES.has(t);
}

/** The number a note starts with, and where its text does: "12 See ...", "12. See ...", "1.Monge", "[12] ...",
 *  "32 “A Portrait ...", "2 http://...". Wider than wvRefListLabel, which wants a capital after a bare
 *  number: the caller knows which number is due. */
export function wvEndnoteLabel(text: string): { n: number; label: string; from: number } | null {
    const m = /^\s*(?:\[(\d{1,3})\]|\((\d{1,3})\)|(\d{1,3})(?:[.)](?!\d)|(?=\s)))\s*(?=\S)/.exec(text);
    if (!m) return null;
    const d = m[1] || m[2] || m[3];
    return { n: Number(d), label: d, from: m[0].length };
}

export type WvEndnoteKind = "full" | "dated" | "short";

/** A part of a note that cites a work. `start` / `end`: its place in the note's text. `surname`: its first
 *  author's, "" when none is printed; `names`: the words of the first author's name as printed; `title`: the
 *  title's words, folded (`quoted`: from a quoted title); `year`, "" without one. */
export interface WvEndnotePart {
    text: string;
    start: number;
    end: number;
    kind: WvEndnoteKind;
    surname: string;
    names: string[];
    title: string[];
    quoted: boolean;
    year: string;
    /** Its bracket "(City: Press, 2011)", "" when it prints none with a city; where in `text` a title may start
     *  (after the authors); the words cut right before it ("See "), which may be a title's own ("See Under: Love"). */
    pub: string;
    titleAt: number;
    cue: string;
    /** Every author-and-year pair of a `dated` part. */
    pairs: Array<{ surname: string; year: string }>;
}

/** A work a part may be: a bibliography's entry, or a work an earlier note cites. */
export interface WvEndnoteWork {
    /** The words its first author's name may be printed with. */
    author: Set<string>;
    /** Its words, in order and as a set. */
    seq: string[];
    words: Set<string>;
    /** Its words that tell a title from another, in order. */
    told: string[];
    years: Set<string>;
    /** A bibliography's entry as printed (its number off); absent on a work a note cites. */
    text?: string;
}

/** The works read so far, in order, found by a word of their author's name: a book's notes are matched with several
 *  hundred works, and the author settles most of them. */
export class WvEndnoteShelf {
    readonly works: WvEndnoteWork[] = [];
    private readonly byName = new Map<string, number[]>();
    constructor(works: WvEndnoteWork[] = []) {
        for (const w of works) this.add(w);
    }
    add(w: WvEndnoteWork): void {
        this.works.push(w);
        for (const x of w.author) this.put(x, this.works.length - 1);
    }
    /** The places of the works whose author's name may be printed with one of `names`, in order. */
    by(names: Iterable<string>): number[] {
        const lists: number[][] = [];
        for (const x of names) { const l = this.byName.get(x); if (l) lists.push(l); }
        return lists.length < 2 ? lists[0] || [] : [...new Set(lists.flat())].sort((a, b) => a - b);
    }
    /** The author of work `i` is printed with `name` too -- and of the entries after it that print a dash for the
     *  same author (wvEndnoteWorkOfEntry: one set for all of them). `alone`: the notes call this work so, not its
     *  author ("Title, trans. ...", a title where a name is looked for). */
    call(i: number, name: string, alone = false): void {
        if (alone) this.works[i].author = new Set(this.works[i].author);
        const a = this.works[i].author;
        if (a.has(name)) return;
        a.add(name);
        this.works.forEach((w, k) => { if (w.author === a) this.put(name, k); });
    }
    private put(name: string, i: number): void {
        const l = this.byName.get(name);
        if (!l) this.byName.set(name, [i]);
        else if (!l.includes(i)) { l.push(i); l.sort((a, b) => a - b); }
    }
}

function fold(s: string): string {
    return String(s || "").normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** The words of `s`, folded. A hyphen or an apostrophe inside a word is dropped: a line-end hyphen the text
 *  lost ("SelfDefinition") reads as the word printed with it. */
function wordsOf(s: string): string[] {
    return closed(s).match(/[\p{L}\p{N}]+/gu) || [];
}
function closed(s: string): string {
    return fold(s).replace(/(?<=[\p{L}\p{N}])['’‘ʼʿʾ‐‑-](?=[\p{L}\p{N}])/gu, "");
}

/** Words that tell no title from another. */
const STOP = new Set(["the", "a", "an", "of", "and", "in", "to", "for", "on", "with", "at", "by", "from", "as", "or", "is", "its", "eds", "ed",
    "trans", "vol", "vols", "no", "nos", "pp", "p", "rev", "revised", "edition", "la", "le", "les", "de", "des", "du", "et", "der", "die", "das",
    "und", "el", "los", "las", "il", "i", "y", "e"]);
/** A word of a title: no number but a year, no stop word. */
const tells = (w: string): boolean => !STOP.has(w) && (!/^\d+$/.test(w) || /^(?:1[5-9]|20)\d\d$/.test(w));

const YEAR = /(?<!\d)(?:1[5-9]|20)\d\d(?!\d)/;
const YEARS = /(?<!\d)(?:1[5-9]|20)\d\d(?!\d)/g;
const URL_RX = /https?:\/\/\S|\bdoi\.org\/|\bwww\.\S/i;

/** Which characters of `t` stand inside brackets or double quotation marks. An opening mark whose closing one is
 *  not found within MASK_MAX characters is an ordinary character (OCR loses them). */
const MASK_MAX = 300;
function maskOf(t: string): Uint8Array {
    const m = new Uint8Array(t.length);
    const pair: Record<string, string> = { "(": ")", "[": "]", "“": "”", "«": "»", "„": "“" };
    let i = 0;
    while (i < t.length) {
        const c = t[i];
        const close = pair[c] || (c === "\"" ? "\"" : "");
        if (close) {
            let depth = 1, j = i + 1;
            for (; j < t.length && j - i <= MASK_MAX; j++) {
                if (t[j] === close) { if (--depth === 0) break; }
                else if (t[j] === c) depth++;
            }
            if (depth === 0) {
                for (let k = i; k <= j; k++) m[k] = 1;
                i = j + 1;
                continue;
            }
        }
        i++;
    }
    return m;
}

/** Words that send the reader to a work, the work right after them. With a capital only where a sentence starts:
 *  "Ann Author, See Below (...)" is a title. */
const CUE_OF = (s: string, q: string, c: string, f: string, p: string, v: string, w: string, i: string) => "(?:" + s + "ee(?: also)?(?:,? (?:for (?:example|instance)|e\\.g\\.),?)?|"
    + q + "uoted in|" + c + "ited in|" + f + "f\\.|" + p + "ompare|" + v + "oir(?: aussi)?|" + w + "gl\\.(?: auch)?|" + i + "iehe(?: auch)?)";
const CUE = CUE_OF("[Ss]", "[Qq]", "[Cc]", "[Cc]", "[Cc]", "[Vv]", "[Vv]", "[Ss]");
const CUE_RX = new RegExp("(?:^\\s*(?:" + CUE + "|For (?:example|instance)|E\\.g\\.)|[\\s,;(]" + CUE_OF("s", "q", "c", "c", "c", "v", "v", "s") + "),?\\s+(?=[“\"‘«]?\\p{Lu}|https?:)", "gu");
/** Such a word at the start of a text. */
const CUE_FIRST = new RegExp("^(?:" + CUE + "|E\\.g\\.),?\\s+", "u");
/** After a title's closing quote, a new sentence only before one of these ("...’.” Nations and Nationalism 10"
 *  goes on). */
const NEW_SENTENCE = new RegExp("^(?:" + CUE + "|On|For|In|The|This|These|It|He|She|They|Yet|However)\\s", "u");
/** After a semicolon, what still belongs to the work before it. */
const SAME_WORK = /^\s*(?:https?:|www\.|doi\b|accessed\b|last accessed\b|first published\b|reprint(?:ed)?\b|repr\.|hereafter\b)/i;

/** Abbreviations a sentence does not end with. */
const ABBR = /(?:^|[^\p{L}])(?:trans|transl|trad|comp|introd|pref|annot|eds?|vols?|nos?|univ|dept|assoc|illus|suppl|proc|hrsg|herausg|repr|chaps?|figs?|approx|prof|[Ss]t|[Ii]bid|[Cc]f)\.$/u;

/** What follows an abbreviated word when both are of a journal's name, up to its volume ("J. Comput." | "Phys. 12, 101",
 *  "Environ." | "Sci. Technol. 40"): the next word is abbreviated too, a number after at most five more. */
const JOURNAL_REST = /^(?!(?:Ibid|Idem|Id|Op|Cf|Vol|No)\.)\p{Lu}\p{L}{0,9}\.\s+(?:(?:\p{Lu}\p{L}*[.,]?|of|and|&)\s+){0,5}\d/u;

/** "Author, A. (Year). Title. ...": what a part that starts so says. `end`: where its title starts; `stop`: the last
 *  character of what no cut may split, the title's own full stop included; `sure`: its authors are printed as no
 *  sentence prints them. */
interface YearHead { end: number; stop: number; sure: boolean; surname: string; names: string[]; year: string; title: string; quoted: boolean }

/** As many characters as may stand before the year (a paper of a hundred authors), and as many as a title may have. */
const WHO_MAX = 1500;
const TITLE_MAX = 400;
/** ... and as many as are read to tell that a part starts so. */
const READ_MAX = WHO_MAX + 2 * TITLE_MAX;
const ONE_YEAR = "(?:1[5-9]|20)\\d\\d";
/** A month or a season, by its first letters: English, French, German, Spanish, Italian. */
const MONTH = "(?:[Jj]an|[Ff][eé]v?b?|[Mm][aäe]r|[Aa]pr|[Aa]vr|[Aa]br|[Mm]a[iyg]|[Jj]u[iln]|[Aa]ug|[Aa]o[uû]|[Aa]go|[Ss]e[pt]|[Oo][ckt]t|[Nn]ov|[Dd][eéi][czc]|[Ee]ne|[Gg]e[n]|[Gg]iu|[Ll]ug|[Ss]pring|[Ss]ummer|[Aa]utumn|[Ff]all|[Ww]inter)\\p{Ll}{0,7}\\.?";
/** The year alone in its bracket: "(1994)", "(1994a)", "(1920/1994)", "(1994–5)", "(1994, May 3)", "(3. Mai 1994)", "(03.05.1994)",
 *  "(c. 1994)", "(1994 [1920])", "(n.d.)", "(in press)"; "(eds)" may follow in one of its own. */
const DAY = "\\d{1,2}(?:\\.|er|st|nd|rd|th|º)?";
const YEAR_ALONE = new RegExp("\\(\\s?(?:(?:[Cc]a?\\.\\s?|circa\\s)?(?:" + ONE_YEAR + "\\s?[/,]\\s?)?" + ONE_YEAR + "(?:[‐-―-]\\d{1,4})?\\s?[a-z]?(?:\\s?\\[" + ONE_YEAR + "\\])?"
    + "(?:,\\s?(?:(?:" + DAY + "\\s(?:de\\s)?)?" + MONTH + "(?:\\s\\d{1,2}(?:\\s?[‐-―-]\\s?\\d{1,2})?)?(?:\\s?[‐-―/-]\\s?" + MONTH + "(?:\\s\\d{1,2})?)?|\\d{1,2}(?:st|nd|rd|th) ed\\.|[Ii]n press))?"
    + "|(?:" + DAY + "\\s(?:de\\s)?)?" + MONTH + "\\s(?:del?\\s)?" + ONE_YEAR + "|\\d{1,2}[./]\\d{1,2}[./]" + ONE_YEAR + "|" + ONE_YEAR + "-\\d\\d-\\d\\d|[Nn]\\.\\s?[Dd]\\.|[Ii]n press|[Ff]orthcoming)\\s?\\)(?:\\s?\\((?:[Ee]ds?|[Hh]rsg|[Hh]g)\\.?\\))?", "u");
/** A year with anything after it: "(1994, p. 6)". */
const YEAR_FIRST = /\((?:1[5-9]|20)\d\d(?!\d)[^()]{0,60}\)/;
const EDITORS = /[\s,]\(?(?:[Ee]ds?|[Ee]ditors?|[Hh]rsg|[Hh]g|[Dd]irs?|[Cc]oords?|[Tt]rans|[ÜüUu]bers|[Tt]rad)\.?\)?[.,]?$/u;
const ET_AL = /[\s,](?:et\sal\.?|and\sothers|u\.\s?a\.)[.,]?$/u;
/** "A.", "A. B.", "J.-P.", "Y.-c.", "D. van", "AB", "A B". */
const DOTTED = /^\p{Lu}\p{Ll}?\.(?:[\s‐-―-]?\p{L}\p{Ll}?\.)*(?:\s\p{Lu})?(?:\s(?:van|von|der|den|de|da|di|an|zu)){0,3}$/u;
const BARE = /^\p{Lu}(?:[\s‐-―-]?\p{Lu}){0,2}$/u;
const isInitials = (x: string): boolean => DOTTED.test(x) || BARE.test(x);
const NAME_WORD = /^(?:\p{Lu}[\p{L}\p{M}.’'ʼ‐-―-]*|of|the|for)$/u;

/** The authors before the year's bracket when nothing but names stands there: the first one's surname, the words of
 *  that name (the surname last), and whether they are printed as no sentence prints them ("Holm, G.", "Water Office."). */
function namesBefore(t: string, bracket: RegExp): { surname: string; names: string[]; sure: boolean; at: number; end: number; year: string } | null {
    const m = bracket.exec(t.slice(0, WHO_MAX));
    if (!m) return null;
    let who = t.slice(0, m.index).trim();
    for (const rx of [EDITORS, ET_AL]) who = who.replace(rx, "").trim();
    // "Holm, G., Fox, E., ... Birch, T."
    who = who.replace(/,?\s?(?:\.\s?\.\s?\.|…)\s?/u, ", ");
    if (!who || /[()[\]“”"«»:?!\d]/.test(who) || CUE_FIRST.test(who)) return null;
    const people = who.split(/[,;]/).map((x) => x.trim().replace(/^(?:and|&|et|und|y|e)\s/u, "").trim()).filter(Boolean).flatMap((x) => x.split(/\s(?:and|&|et|und|y|e)\s/u));
    const isName = (x: string, i: number): boolean => {
        if (isInitials(x)) return true;
        const ws = x.split(/\s+/);
        return ws.length <= 8 && (!NO_NAME.has(ws[0].toLowerCase()) || (i > 0 && isInitials(people[i + 1] || ""))) && /^\p{Lu}/u.test(ws[ws.length - 1]) && ws.every((w) => PARTICLE.test(w) || NAME_WORD.test(w));
    };
    if (!people.length || !people.every(isName) || DOTTED.test(people[0]) || people[0].length < 2) return null;
    const inverted = people.length > 1 && isInitials(people[1]);
    // "Water Office. (1994).": a full stop that is no initial's.
    const stopped = /\p{L}{3,}\.$/u.test(who);
    let first = people[0].split(/\s+/), given = inverted ? wordsOf(people[1]) : [];
    // "Holm G, Fox E", "Holm G. B.": the initials after the surname.
    let after = first.length;
    while (!inverted && after > 1 && (/^(?:\p{Lu}\p{Ll}?\.[‐-―-]?)+$/u.test(first[after - 1]) || /^\p{Lu}{1,3}$/u.test(first[after - 1]))) after--;
    const dotted = after < first.length && first[after].endsWith(".");
    if (after < first.length) { given = wordsOf(first.slice(after).join(" ")); first = first.slice(0, after); }
    const names = given.concat(wordsOf(first.join(" ")));
    return { surname: wordsOf(first[first.length - 1])[0] || "", names, sure: inverted || stopped || dotted, at: m.index, end: m.index + m[0].length, year: (m[0].match(YEARS) || []).pop() || "" };
}

/** Its volume and pages are printed at its end: the citation ends there, not only its title. */
const PAGES_LAST = /\d\s?\)?[,:]\s?(?:pp?\.\s?)?\d{1,6}\s?[‐-―-]\s?\d{1,6}$/;

/** A title in quotation marks, or in the square brackets of a translated one. */
const QUOTED_FIRST = /^(?:“[^“”]{3,300}”|"[^"]{3,300}"|«[^«»]{3,300}»|»[^«»]{3,300}«|„[^„“”]{3,300}[“”]|‘[^‘’]{3,300}(?:’\p{L}[^‘’]*)*’|\[[^[\]]{3,300}\])[.,]?/u;

/** After a semicolon, a small letter that goes on with the title: no word that sends to another work, or adds to this one. */
const MORE_TITLE = /^\s+(?!(?:see|cf|vgl|siehe|voir|compare|quoted|cited|also|and|und|et|for|but|as|ibid|repr|pp?|nos?|vols?|eds?|trans)(?!\p{L}))\p{Ll}/u;

/** The title that starts `t`: its text and the place of its last character; `over`: the citation ends with it.
 *  `sure`: YearHead's. */
function titleOf(t: string, sure: boolean): { text: string; stop: number; quoted: boolean; over: boolean } {
    const q = QUOTED_FIRST.exec(t);
    // "“Sand” in moving water": a word of the title.
    if (q && (/[.,;]$|[.,?!][”"»«“’\]]$/.test(q[0]) || /^\s*(?:$|[;(]|in(?::\s|\s\p{Lu})|\p{Lu})/u.test(t.slice(q[0].length)))) return { text: q[0], stop: q[0].length - 1, quoted: q[0][0] !== "[", over: false };
    let depth = 0;
    const n = Math.min(t.length, TITLE_MAX);
    for (let i = 0; i < n; i++) {
        const c = t[i];
        if (c === "(" || c === "[") depth++;
        else if ((c === ")" || c === "]") && depth) depth--;
        if (depth || !/[.?!;]/.test(c)) continue;
        const text = t.slice(0, i);
        if (c === ";") {
            // "Sand; a study."
            if (sure && MORE_TITLE.test(t.slice(i + 1, i + 14))) continue;
            return { text, stop: i - 1, quoted: false, over: PAGES_LAST.test(text) };
        }
        // "What is sand?’ In E. Fox": past the mark that closes.
        const next = i + 1 + /^[’'”"»]*/.exec(t.slice(i + 1, i + 4))![0].length;
        if (next < t.length && !/^\s+(?:[“"‘«»„([]?\p{Lu}|https?:|doi\b)/u.test(t.slice(next, next + 11))) continue;
        const tail = t.slice(Math.max(0, i + 1 - TAIL), i + 1);
        if (ABBR.test(tail) || /(?:^|[\s.(‐-―-])\p{Lu}\.$/u.test(tail)) continue;
        const over = PAGES_LAST.test(text);
        return { text, stop: over ? i - 1 : i, quoted: false, over };
    }
    return { text: t.slice(0, n), stop: 0, quoted: false, over: PAGES_LAST.test(t.slice(0, n)) };
}

/** After a title, where it was published: "Annals of Water, 9(2), 1", "London: Reed", "In E. Fox (Ed.)", an address. */
const VENUE = [/^(?:In:?\s)?\p{Lu}[^;()\d]{1,120}\d{1,4}\s?(?:\([^()]{1,15}\)\s?)?[,:]\s?(?:[Nn]o\.\s?\d{1,4},\s?)?(?:pp?\.\s?)?\p{L}?\d/u,
    /^\p{Lu}[^.;:()\d]{0,80}(?<!\p{L})(?:Press|Verlag|Publishers?|Publishing|Books|Éditions|Editorial)\.?\s*$/u, /^\p{Lu}[^.;:()\d]{1,80}\.\s(?:https?:|doi\b)/iu,
    /^\p{Lu}[\p{L}.’'-]{0,30}(?:,?\s\p{Lu}[\p{L}.’'-]{0,30}){0,4}:\s\p{Lu}/u, /^In:?\s[^;()]{3,200}\([Ee]ds?\.?\)/, /^(?:https?:|doi\b)/i];
/** What a sentence about the work named before it starts with, more often than a title does. */
const REMARK = /^(?:This|These|That|It|He|She|They|We|Yet|However|But|See|Also|Here)\s/;
/** ... and what is no title when nothing after it tells where it was published: a sentence with its verb ("The claim is an
 *  old one"), whose translation it is, a chapter. */
const STATED = /^(?:(?:The|A|An|On|In|His|Her|Their|Its|Our|My|Some|Most|All|Both|Such|There)\s[^.?!]{0,200}?\s(?:is|are|was|were|has|have|had|does|do|did|differs?|says?|shows?|argues?|gives?)(?!\p{L})|(?:My|Our|Own|Personal|Private|Author[’']s)\s(?:own\s)?(?:translations?|emphas[ie]s|italics|communications?|calculations?|count)(?!\p{L})|(?:Italics|Emphasis)\s\p{Ll}|(?:Chapters?|Kapitel|Chapitre|Sections?|Appendix|Vol\.|Volume|Part|Teil|Table|Figure|Fig\.)\s[\dA-Z])/u;
/** Another work printed inside, with its own year: "Karl Holm, Glass Under Rain (Oslo: Reed, 1968)", "Annals of Water 11 (1942)". */
const OTHER_WORK = /\([^():]{1,60}:\s[^()]{0,60}(?:1[5-9]|20)\d\d\)|\d\s\((?:\p{L}+\s)?(?:1[5-9]|20)\d\d\):/u;
/** A word that sends to another work, inside a sentence. */
const SENDS = new RegExp("(?:^|[\\s,;(])" + CUE + "\\s+[“\"‘«]?\\p{Lu}", "u");
/** A journal, its volume and pages at the end of what has no full stop before them: "Water for all, Policy Review 4: 1-9". */
const JOURNAL_LAST = /[,.:?!”"]\s\p{Lu}[\p{L}.’'-]*(?:\s(?:\p{Lu}[\p{L}.’'-]*|of|the|and|&|for|in|on|de|des|du|la|le|et|für|und|der)){0,9},?\s(?:[Vv]ol\.\s)?\d{1,4}\s?(?:\(\d[^()]{0,12}\))?[,:]\s?(?:pp?\.\s?)?\d{1,6}\s?[‐-―-]\s?\d{1,6}$/u;

/** Where the data are, with their address after it: "The data are at the archive. https://..." names no other work. */
const DATA_KEPT = /^(?:The|All|Our|These|Their)\s(?:[\p{L}-]+\s){0,3}(?:data|codes?|scripts?|materials?|files?)\s(?:is|are|was|were|can)\s/u;

/** Does `t` start with authors, their year alone in brackets, and a title? Printed as no sentence prints them, or
 *  with where the work was published after its title: "Dunn (2016). The claim is an old one." only names a work. */
function yearHead(t: string): YearHead | null {
    const who = namesBefore(t, YEAR_ALONE);
    if (!who) return null;
    const mark = /^\s?[.,:]?\s*/.exec(t.slice(who.end))![0], end = who.end + mark.length, rest = t.slice(end, end + 2 * TITLE_MAX);
    // After a full stop or a colon a title may start with a small letter, a sentence does not.
    const opens = who.sure && /[.:]/.test(mark) ? /^(?!(?:see|cf|pp?|vols?|nos?|in|and|or)\b)[^\s.,;:)]/u : /^(?:[“"‘«»„]\p{L}|[[¿¡]?[\p{Lu}\d])/u;
    if (!opens.test(rest) || ONLY_PAGES.test(rest) || /^\d{4}\s?;\s?\d/.test(rest)) return null;
    // "Harbours (1952), 3. See also ...": its pages.
    if (PAGES_FIRST.test(rest) && (!who.sure || mark[0] === ",")) return null;
    // "Dunn, J. (2016). Birch, T. (1987).": the next author.
    const next = namesBefore(rest, YEAR_ALONE);
    if (next && (next.sure || !who.sure || !mark.startsWith("."))) return null;
    const title = titleOf(rest, who.sure), after = rest.slice(title.stop + 1).trimStart();
    if (CUE_FIRST.test(rest) && YEAR.test(rest)) return null;
    const venue = !CUE_FIRST.test(after) && VENUE.some((rx) => rx.test(after)), stated = STATED.test(title.text), other = SENDS.test(title.text) && YEAR.test(title.text) || OTHER_WORK.test(title.text);
    if (other || (stated && !venue && !(who.sure && URL_RX.test(after)) && !(title.over && JOURNAL_LAST.test(title.text)))) return null;
    if (!who.sure || REMARK.test(rest)) {
        if (title.over ? !JOURNAL_LAST.test(title.text) : !venue || (stated && !VENUE[0].test(after))) return null;
    }
    return { end, stop: end + title.stop, sure: who.sure, surname: who.surname, names: who.names, year: who.year, quoted: title.quoted, title: DATA_KEPT.test(title.text) ? "" : title.text.replace(/\s\([^()]*\)$|\s\[[^[\]]*\]$/, "") };
}

/** In a part that starts so, what still belongs to its work after a full stop. */
const GOES_ON = /^(?:In:?\s+[“"]?\p{Lu}|DOI\b|Retrieved\b|Available\b|Accessed\b)/u;

/** As many characters as tell how a sentence ends (the longest of ABBR, a page in Roman figures). */
const TAIL = 24;

/** Initials only, or nothing: no title ("Smith, J. (1994)", between the author and the bracket). */
const noTitle = (ws: string[]): boolean => ws.every((w) => /^\p{L}$/u.test(w));

/** "a. a. O.", German for "op. cit.": a work named before, printed as initials are. */
const SAID_BEFORE = /(?<!\p{L})a\.\s?a\.\s?O\./u;

/** What stands before a part's author: "; and Fox, E. (2001). ...". */
const AND_FIRST = /^\s*(?:(?:and|und|et|y)\s+(?=\p{Lu}))?/u;

/** Where the parts of a note's text start: after a semicolon, and after a sentence that ends as a citation (a
 *  page, a bracket, an address) or is a remark of its own -- never after an initial or an abbreviation, nor between
 *  the authors, their year in brackets and the title after it. */
function cuts(t: string): number[] {
    const m = maskOf(t);
    const out = [0];
    const sent = new Set<number>();
    for (const x of t.matchAll(CUE_RX)) sent.add(x.index! + x[0].length);
    // Where a part starts, or the work a word sends to: past the authors, the year and the title.
    let head: YearHead | null = null;
    const enter = (at: number): number => {
        let from = at + AND_FIRST.exec(t.slice(at, at + 20))![0].length;
        from += CUE_FIRST.exec(t.slice(from, from + 40))?.[0].length || 0;
        head = yearHead(t.slice(from, from + READ_MAX));
        return head ? from + head.stop : -1;
    };
    for (let i = Math.max(1, enter(0) + 1); i < t.length - 1; i++) {
        if (!head && sent.has(i) && !m[i]) { const to = enter(i); if (to > i) { i = to; continue; } }
        const c = t[i], closes = c === "”" || c === "\"" || c === "»";
        if (!closes && c !== ";" && c !== "." && c !== "?" && c !== "!") continue;
        if (m[i] && !(m[i + 1] === 0 && closes)) continue;
        const rest = t.slice(i + 1, i + 60);
        if (c === ";") {
            if (/^\s/.test(rest) && !SAME_WORK.test(rest)) { out.push(i + 1); i = Math.max(i, enter(i + 1)); }
            continue;
        }
        if (!/^\s+[“"‘«]?\p{Lu}/u.test(rest)) continue;
        const next = rest.trimStart();
        if (closes) {
            if (/[.?!]/.test(t[i - 1]) && NEW_SENTENCE.test(next)) { out.push(i + 1); i = Math.max(i, enter(i + 1)); }
            continue;
        }
        const left = t.slice(out[out.length - 1], i + 1);
        // How it ends is read from its last characters and its last word: a long note is not read again at every stop.
        const tail = left.slice(-TAIL);
        if (ABBR.test(tail)) continue;
        // The next work starts in the same form.
        const more = c === "." && !/(?:^|[\s.‐-―-])\p{Lu}\.$/u.test(tail) && yearHead(t.slice(i + 1, i + 1 + READ_MAX).trimStart().replace(CUE_FIRST, ""))?.sure;
        // "(2nd ed.). London: Reed", "In E. Fox (Ed.), Cold places (pp. 3-9). London: Reed": the same work.
        if (head && !more && (GOES_ON.test(next) || (/[)\]]\.$/.test(tail) && !NEW_SENTENCE.test(next)))) continue;
        if (more || /(?:\d[a-z]?|[)\]”"»]|,\s[ivxlc]+)\.$/.test(tail) || /https?:\S+\.$/.test(left.slice(left.lastIndexOf(" ") + 1))
            || (/\p{Ll}{4,}[.?!]$/u.test(tail) && (NEW_SENTENCE.test(next)
                || (c === "." && !JOURNAL_REST.test(next) && left.trim().length >= 40 && !YEAR.test(left) && !/[“"«]/.test(left))))) { out.push(i + 1); i = Math.max(i, enter(i + 1)); }
    }
    return out;
}

/** Words a sentence starts with, never a name. */
const NO_NAME = new Set(["on", "in", "for", "the", "see", "this", "these", "that", "yet", "however", "according", "a", "an", "as", "it", "its", "at", "by",
    "from", "there", "here", "when", "while", "although", "though", "but", "and", "also", "he", "she", "they", "we", "i", "my", "our", "his", "her",
    "their", "some", "many", "most", "all", "both", "one", "two", "to", "of", "with", "after", "before", "since", "such", "translated", "quoted",
    "cited", "reprinted", "ibid", "ibid.", "idem", "ebenda", "ebd", "ebd.", "ebda", "ebda.", "technically", "transliteration", "estimated", "name", "names"]);
const PARTICLE = /^(?:van|von|der|den|de|da|di|du|la|le|del|della|dos|das|ten|ter|bin|ben|ibn|al|el|zu|y|e|et|al\.)$/;

/** "3.", "101n4.", "3, 7, and 9.", before anything else. */
const PAGES_FIRST = /^(?:pp?\.\s?)?\d{1,4}(?:n\d*)?(?:(?:,?\s(?:and|und|et|&)\s|[\s,‐-―-]{1,3})\d{1,4}(?:n\d*)?)*[.;](?:\s|$)/;
const ONLY_PAGES = /^\s*(?:pp?\.\s*)?[\divxlc][\divxlcn\s,‐-―-]*\.?\s*$/;

/** The authors a part starts with -- "Ann B. Author", "Author and Other Name", "Name, Name, and Name, eds." --
 *  as the first one's name and where the authors end; null when it starts otherwise. */
function authorsOf(t: string): { first: string; end: number } | null {
    let end = 0, first = "";
    for (let g = 0; g < 8; g++) {
        const at = end;
        const rest = t.slice(at);
        // A name ends at a comma, or at the quotation mark of a title ("A. B. Author. “Title").
        const m = /^(\s*(?:and|&|et|und)\s+|\s*)([^,“"«(;:]{2,80}?)\s*(?:,|(?=[“"«(]))/u.exec(rest);
        if (!m) break;
        const people = m[2].split(/\s+(?:and|&|und)\s+/u);
        const isName = (s: string): boolean => {
            const ws = s.replace(/[’']s$/, "").split(/\s+/).filter(Boolean);
            return ws.length > 0 && ws.length <= 6 && !NO_NAME.has(ws[0].toLowerCase())
                && ws.every((w) => PARTICLE.test(w) || /^\p{Lu}[\p{L}\p{M}.’'ʼ‐-―-]*$/u.test(w));
        };
        if (/^eds?\.?$/.test(m[2].trim())) { end = at + m[0].length; break; }
        if (!people.every(isName)) break;
        if (!first) { first = people[0].trim(); end = at + m[0].length; continue; }
        // A second name only as part of a list that says so: "and" before it, or a list that ends with one.
        // ("Surname, Place and Custom, 9." is a title: two names in one go are whole names, after a whole name.)
        const whole = (s: string): boolean => s.trim().split(/\s+/).length > 1;
        const pair = people.length > 1 && whole(first) && people.every(whole);
        const more = /^\s*(?:and|&|et|und)\s/u.test(m[1]) || pair || people.length === 1 && /^[^“"«(]{0,160}?,\s+(?:and|&)\s+[^,(“"«]{3,60},/u.test(rest);
        if (!more) break;
        // Nothing after the two names but the publication's bracket or the pages: they were the title ("Ann Cole, Old
        // Rivers and New Roads (London: Reed, 1987), 4.": refslearn147, 2026-12-26).
        const after = t.slice(at + m[0].length);
        if (pair && !m[1].trim() && (/^\s*\([^()]*:\s*[^()]*\)/.test(after) || ONLY_PAGES.test(after))) break;
        end = at + m[0].length;
        if (/^\s*(?:and|&|et|und)\s/u.test(m[1]) || people.length > 1) {
            const ed = /^\s*eds?\.,/.exec(t.slice(end));
            if (ed) end += ed[0].length;
            break;
        }
    }
    // Nothing but pages after them: a title that looks like names ("Rivers and Roads, 12.").
    return first && end < t.length && !ONLY_PAGES.test(t.slice(end)) ? { first, end } : null;
}

/** A publication's bracket: "(City: Press, 2011)", "(Summer 2014)", "(City, 2011)", "(2011)", "(City: Press, n.d.)". */
const PUB = /\((?:[^()]*?(?<!\d)(?:1[5-9]|20)\d\d(?!\d)[^()]*|[^()]*:[^()]*\bn\.\s?d\.)\)/;

/** The text between a part's first quotation marks (`last`: its last ones), "" without one. */
function quotedIn(t: string, last = false): string {
    const all = t.matchAll(/“([^“”]{3,300})”|"([^"]{3,300})"|«([^«»]{3,300})»/g);
    const m = last ? [...all].pop() : all.next().value;
    return m ? m[1] || m[2] || m[3] : "";
}

/** The author-and-year pairs of a text: "Author (2016, p. 6)", "(Author, 1994)", "Author et al. (2010)", "Author 1994". */
const PAIR = /(\p{Lu}[\p{L}\p{M}’'-]+)(?:\s+et\s+al\.?|\s+(?:and|&)\s+\p{Lu}[\p{L}\p{M}’'-]+)?,?\s+\(?((?:1[5-9]|20)\d\d)(?!\d)/gu;
const MONTHS = new Set(["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december",
    "spring", "summer", "autumn", "fall", "winter", "in", "since", "until", "by", "from", "the"]);

/** After the authors: a title, a town, a press, the year, and the pages or nothing. */
const PLAIN_BOOK = /^\s*(\p{Lu}[^,()\d“"«;]{2,150}),\s*\p{Lu}[^,()\d;]{1,30},\s*(\p{Lu}[^,()\d;]{1,40}),\s*(?:1[5-9]|20)\d\d(?:,\s*(?:pp?\.\s*)?[\d\s,‐-―-]+)?\.?$/u;

/** The parts of a note's text (its number off) that cite a work, in order. */
export function wvEndnoteParts(note: string): WvEndnotePart[] {
    const out: WvEndnotePart[] = [];
    const at = cuts(note);
    for (let k = 0; k < at.length; k++) {
        const end = k + 1 < at.length ? at[k + 1] : note.length;
        let start = at[k];
        let t = note.slice(start, end);
        // From the last word that sends to a work, before its title and year: "On this, see Ann Author, ..." --
        // after a word in quotation marks too, when an author follows ("On “Glass,” see Ann Author, ...").
        let inside: Uint8Array | null = null;
        let cue = -1, quoteAt = -1, pubAt = -1, sent = "";
        if (!yearHead(t.trimStart())) for (const m of t.matchAll(CUE_RX)) {
            const to = m.index! + m[0].length;
            if (!inside) { inside = maskOf(t); quoteAt = t.search(/[“"«]/); pubAt = t.search(PUB); }
            if (inside[m.index!] && !/[”"»]/.test(t[m.index!])) continue;
            if (pubAt >= 0 && m.index! > pubAt) break;
            if (quoteAt < 0 || m.index! <= quoteAt || authorsOf(t.slice(to))) { cue = to; sent = m[0]; }
        }
        if (cue > 0) { start += cue; t = t.slice(cue); }
        const and = AND_FIRST.exec(t)![0].length, lead = /^\s*(?:and|und|et|y)\s/.test(t) && yearHead(t.slice(and)) ? and : /^\s*/.exec(t)![0].length;
        start += lead;
        t = t.slice(lead).replace(/\s*;?\s*$/, "");
        if (t.length < 4) continue;
        const head = yearHead(t), said = head ? wordsOf(head.title).filter(tells) : [];
        if (head && !noTitle(said)) {
            out.push({ text: t, pub: "", titleAt: head.end, cue: sent, start, end: start + t.length, surname: head.surname, names: head.names, title: said, quoted: head.quoted, year: head.year, pairs: [], kind: "full" });
            continue;
        }
        const who = authorsOf(t);
        const pub = PUB.exec(t);
        const quote = quotedIn(t);
        const url = URL_RX.test(t);
        const year = ((pub ? pub[0].match(YEARS) : t.match(YEARS)) || []).pop() || "";
        const names = who ? wordsOf(who.first.replace(/[’']s$/, "")) : [];
        const surname = names.length ? wordsOf(who!.first.replace(/[’']s$/, "").split(/\s+/).pop()!)[0] || "" : "";
        // The title's words: the quoted title's, else what stands between the authors and the publication's bracket,
        // or the pages of a short form.
        const body = t.slice(who ? who.end : 0, pub && pub.index > (who ? who.end : 0) ? pub.index : t.length)
            .replace(/https?:\S+/g, " ").trim().split(/\s+/);
        while (body.length > 1 && /^(?:pp?\.|\d[\dn,.‐-―-]*|[ivxlc]+[,.]?)$/.test(body[body.length - 1])) body.pop();
        const city = !!pub && /:\s*\S/.test(pub[0]);
        const read = wordsOf(quote || body.join(" ")).filter(tells);
        const title = !quote && !city && ((noTitle(read) && !SAID_BEFORE.test(t)) || DATA_KEPT.test(body.join(" ").replace(/^[^()]{0,60}\([^()]*\)[.:]?\s*/, ""))) ? [] : read;
        // A journal's article printed without quotation marks: "T. Author et al., Some title, Journal, Vol. 380, p. 11, 2021."
        const article = !!who && !!year && read.length > SHORT_TITLE && wvRefVolPages(t).some((v) => !/^(?:1[5-9]|20)\d\d\|/.test(v));
        // The form without brackets: "Tom Birch, Towns, Leeds, Quay, 2003." -- the title is the first field, the press no
        // author (refslearn147).
        const plain = who && !pub && !quote && /\s/.test(who.first) ? PLAIN_BOOK.exec(t.slice(who.end)) : null;
        const book = !!plain && !MONTHS.has(plain[2].trim().toLowerCase()) && wordsOf(plain[1]).filter(tells).length > 0;
        const base = { text: t, pub: city ? pub![0] : "", titleAt: who ? who.end : 0, cue: sent, start, end: start + t.length, surname, names, title: book ? wordsOf(plain![1]).filter(tells) : title, quoted: !!quote, year, pairs: [] as WvEndnotePart["pairs"] };
        if (title.length && (city || (year && quote) || (pub && who && pub.index > who.end + 1)) || article || book || url) { out.push({ ...base, kind: "full" }); continue; }
        const pairs: WvEndnotePart["pairs"] = [];
        for (const m of t.matchAll(PAIR)) if (!MONTHS.has(m[1].toLowerCase())) pairs.push({ surname: wordsOf(m[1])[0] || "", year: m[2] });
        // "Dunn, J. (2016, p. 6)": an author and a year too, the initials between them.
        const by = pairs.length || title.length ? null : namesBefore(t, YEAR_FIRST);
        if (by) pairs.push({ surname: by.surname, year: by.year });
        if (pairs.length) { out.push({ ...base, kind: "dated", pairs }); continue; }
        if (!year && title.length && title.length <= 25 && t.length <= 200 && (who || quote || /^\p{Lu}.*,\s*(?:pp?\.\s*)?\d[\dn\s,‐-―-]*\.?$/u.test(t))) out.push({ ...base, kind: "short" });
    }
    return out;
}

/** Does a note point to a work or a document that can be found: a year, an address, an author and a title with its page?
 *  One that only comments ("In plain words ...") or sends to another note ("See note 16.") is no reference (MJT
 *  2026-12-25 and 2026-12-26; a web address alone is one). In doubt it counts. */
export function wvEndnotePoints(note: string): boolean {
    return YEAR.test(note) || URL_RX.test(note) || wvEndnoteParts(note).some((p) => p.kind !== "short" || (!!p.surname && /\d/.test(p.text)));
}

/** A bibliography's entry as a work. `before`: the entry above it, whose author a dash stands for ("———. Title"). */
export function wvEndnoteWorkOfEntry(text: string, before?: WvEndnoteWork): WvEndnoteWork {
    const t = text.replace(/^\s*(?:\[\d+\]|\(?\d{1,4}[.)])\s*/, "");
    const dash = /^\s*[‐-―_-]{2,}/.test(t);
    const head = /^[^,.(“"«:]{1,60}/.exec(t);
    const seq = wordsOf(t);
    return { author: dash && before ? before.author : new Set(head ? wordsOf(head[0]) : []), seq, words: new Set(seq), told: seq.filter(tells), years: new Set(t.match(YEARS) || []), text: t };
}

/** A work a note cites in full. `by`: the author of the part before it, when it prints none ("Author, Title
 *  (...); Other Title (...)"). */
export function wvEndnoteWorkOfPart(p: WvEndnotePart, by: string[]): WvEndnoteWork {
    const seq = wordsOf(p.text);
    return { author: new Set(p.names.length ? p.names : by), seq, words: new Set(seq), told: seq.filter(tells), years: new Set(p.year ? [p.year] : []) };
}

/** The longest run of words `a` and `b` share, in order, both cut to RUN_WORDS. */
const RUN_WORDS = 80;
function sharedRun(a: string[], b: string[]): number {
    let best = 0;
    const n = Math.min(b.length, RUN_WORDS);
    let prev = new Uint16Array(n + 1);
    for (let i = 0; i < Math.min(a.length, RUN_WORDS); i++) {
        const cur = new Uint16Array(n + 1);
        for (let j = 0; j < n; j++) if (a[i] === b[j]) { cur[j + 1] = prev[j] + 1; if (cur[j + 1] > best) best = cur[j + 1]; }
        prev = cur;
    }
    return best;
}

/** This share of a title's words found in the work ... */
const TITLE_SHARE = 0.75;
/** ... all of them when there are this many at most, and then the same year when both print one. */
const SHORT_TITLE = 3;
/** A title named in a sentence ("as Ann Author points out in Some Long Title (...)"): this many words of the
 *  work in a row, its author's name before them. */
const RUN_MIN = 4;

/** The work of `shelf` the part cites, as its index, or -1. `by`: the names of the part before it, for one that
 *  prints no author. */
export function wvEndnoteFind(p: WvEndnotePart, shelf: WvEndnoteShelf, by: string[]): number {
    if (p.kind === "dated") return -1;
    const surname = p.surname || (by.length ? by[by.length - 1] : "");
    let best = -1, top = 0;
    const own = p.surname || p.quoted ? null : new Set(wordsOf(p.text));
    const n = p.title.length;
    const anon = !surname && p.quoted && n >= SHORT_TITLE;
    const names = new Set(surname ? [surname] : []);
    if (own && p.kind === "full") for (const x of own) if (x.length >= 3) names.add(x);
    for (const i of anon ? shelf.works.keys() : shelf.by(names)) {
        const w = shelf.works[i];
        const sameYear = !!p.year && w.years.has(p.year);
        const otherYear = !!p.year && w.years.size > 0 && !sameYear;
        let score = 0;
        if (n && (anon || (surname && w.author.has(surname)))) {
            let hit = 0;
            for (const x of p.title) if (w.words.has(x)) hit++;
            const share = hit / n;
            // A part without an author of its own, under the author before it: every word.
            const need = n <= SHORT_TITLE || !p.surname ? 1 : TITLE_SHARE;
            if (share >= need && !(otherYear && (n <= SHORT_TITLE || share < 0.9))) {
                score = share + (sameYear ? 0.3 : 0) + 0.3 * n / Math.max(n, w.words.size) + (sharedRun(p.title, w.told) === n ? 0.3 : 0);
            }
        }
        if (!score && own && p.kind === "full" && !otherYear) {
            let a = false;
            for (const x of w.author) if (x.length >= 3 && own.has(x)) { a = true; break; }
            if (a && sharedRun(p.title, w.told) >= RUN_MIN) score = 0.8 + (sameYear ? 0.3 : 0);
        }
        if (score > top) { top = score; best = i; }
    }
    return best;
}

/** Words in order, and the mark before each (and after the last): 2 a full stop, a semicolon, a bracket or a
 *  quotation mark, 1 any other, 0 none. `aside`: inside round brackets. */
interface Marked { w: string[]; mark: number[]; aside: boolean[] }
function marked(s: string): Marked {
    const t = closed(s), out: Marked = { w: [], mark: [], aside: [] };
    let end = 0, depth = 0;
    const gap = (g: string) => {
        for (const c of g) if (c === "(") depth++; else if (c === ")" && depth) depth--;
        out.mark.push(/[.;()[\]“”"«»]/.test(g) ? 2 : /[^\s]/.test(g) ? 1 : 0);
    };
    for (const m of t.matchAll(/[\p{L}\p{N}]+/gu)) {
        gap(t.slice(end, m.index));
        out.w.push(m[0]);
        out.aside.push(depth > 0);
        end = m.index! + m[0].length;
    }
    gap(t.slice(end));
    out.mark[0] = out.mark[out.w.length] = 2;
    return out;
}

/** Where the words `b` stand in a row in `a`, from `from` on, or -1. */
function runAt(a: string[], b: string[], from = 0): number {
    for (let i = from; b.length && i + b.length <= a.length; i++) {
        let j = 0;
        while (j < b.length && a[i + j] === b[j]) j++;
        if (j === b.length) return i;
    }
    return -1;
}

/** The same surname, or one letter apart in a long one ("Mendelson" / "Mendelsson"). */
function sameName(a: string, b: string): boolean {
    if (a === b) return true;
    if (a.length < 6 || b.length < 6 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j <= 1;
}

/** What a book's title is followed by before its publisher: its editor, its translator, its volume, its edition. */
const AFTER_TITLE = /^(?:eds?|edited|editors?|trans|transl|translated|translators?|rev|revised|vols?|volumes?)$/;
const ORDINAL = /^(?:second|third|fourth|fifth|\d{1,2}(?:st|nd|rd|th))$/;
const afterTitle = (w: string[], i: number): boolean => AFTER_TITLE.test(w[i]) || (ORDINAL.test(w[i]) && /^(?:revised|rev|ed|edition)$/.test(w[i + 1] || ""));

/** A title named inside a sentence has this many telling words; a quoted one, this many. */
const SENTENCE_TITLE = 3;
const QUOTED_TITLE = 2;

/** The volumes a text names. */
const volumesOf = (t: string): string[] => [...fold(t).matchAll(/\bvol(?:ume|s)?\.?\s*(\d+|[ivx]+)\b/g)].map((m) => m[1]);

/** A citation given whole in brackets has its publisher in square ones: "(Some Title, trans. A. Name [City: Press,
 *  1965], 1–52)". */
const PUB_INSIDE = /\[[^[\]]*:[^[\]]*(?<!\d)(?:1[5-9]|20)\d\d(?!\d)[^[\]]*\]/;

/** The same printing, by an author the part names as the note's own ("named") or not ("unnamed"); "" when it is not. */
type Printed = "named" | "unnamed" | "";

/** A part as samePrinting reads it, once for every work it is held against. `n`: the words of the note's own
 *  sentence and of the part up to its publisher, the first `cue` of them the sentence's. */
interface PrintedPart { inside: boolean; pub: string[]; volumes: string[]; cue: number; n: Marked; quote: string }
function printedPart(p: WvEndnotePart): PrintedPart {
    const inside = PUB_INSIDE.exec(p.pub);
    const head = p.text.slice(0, p.text.indexOf(p.pub) + (inside ? inside.index : 0));
    return {
        inside: !!inside, pub: wordsOf(inside ? inside[0] : p.pub), volumes: volumesOf(p.text), cue: wordsOf(p.cue).length, n: marked(p.cue + head),
        // The title cited is the last one quoted before the publisher ("The term “old towns” was coined by ... in “Title,” in ...").
        quote: quotedIn(inside ? p.pub.slice(0, inside.index) : head, true),
    };
}

/** The words of a work's text, read once: the notes of one year are held against the same entries. */
const worksMarked = new WeakMap<WvEndnoteWork, Marked>();
function markedWork(w: WvEndnoteWork): Marked {
    let e = worksMarked.get(w);
    if (!e) worksMarked.set(w, e = marked(w.text!));
    return e;
}

/** Is `w` the part `p`, the same printing: the same city, press and year, word for word, after the same whole title?
 *  With that much the author may be spelled one letter otherwise, named in the sentence around the title ("the
 *  cover of Ann Author's Some Long Title (...)"), or not printed at all ("Title (City: Press, 2011)" in a text
 *  about the author) -- but never be another one. A chapter is not the book it is in, nor the book a chapter: a
 *  title in quotation marks matches a title in quotation marks only. */
function samePrinting(p: WvEndnotePart, c: PrintedPart, w: WvEndnoteWork): Printed {
    const { inside, pub, volumes: va, cue, n, quote } = c;
    if (!w.text || pub.length < 3) return "";
    const e = markedWork(w), at = runAt(e.w, pub);
    if (at < 1) return "";
    const vb = volumesOf(w.text);
    if (va.length && vb.length && !va.some((v) => vb.includes(v))) return "";
    const entryQuote = quotedIn(w.text);
    if (!quote !== !entryQuote) return "";
    /** The title at word `i` of the part, word `k` of the entry: is the author before it the entry's? */
    const sameAuthor = (i: number, k: number, telling: number, least: number): Printed => {
        const names = new Set([...w.author, ...e.w.slice(0, k)]);
        // Nothing before it: no author printed (a title of one word was read as one: "Pictures, trans. ...").
        if (i === cue || i === 0) return "unnamed";
        if (p.surname) return i === cue + wordsOf(p.text.slice(0, p.titleAt)).length && [...names].some((x) => sameName(x, p.surname)) ? "named" : "";
        const said = n.w.slice(0, i);
        return telling >= least && [...w.author].some((x) => x.length >= 3 && (said.includes(x) || said.includes(x + "s"))) ? "unnamed" : "";
    };
    if (quote) {
        const q = wordsOf(quote), i = runAt(n.w, q), k = runAt(e.w, q), telling = q.filter(tells).length;
        return telling >= QUOTED_TITLE && wordsOf(entryQuote).join(" ") === q.join(" ") && k < at ? sameAuthor(i, k, telling, QUOTED_TITLE) : "";
    }
    // The entry's titles: each whole stretch between two full stops or semicolons before the publisher, the author's
    // aside, less what follows a title.
    for (let k = 1; k < at; k++) {
        if (e.mark[k] !== 2 || e.aside[k] || afterTitle(e.w, k)) continue;
        let end = k + 1;
        while (end < at && e.mark[end] !== 2 && !(e.mark[end] && afterTitle(e.w, end))) end++;
        const title = e.w.slice(k, end), telling = title.filter(tells).length;
        if (!telling || title.join("").length < 3 || title.some((x) => /^(?:1[5-9]|20)\d\d$/.test(x))) continue;
        for (let i = runAt(n.w, title); i >= 0; i = runAt(n.w, title, i + 1)) {
            const next = i + title.length;
            if (next < n.w.length && !(n.mark[next] && afterTitle(n.w, next))) continue;
            // Right after the bracket that opens the citation, a short title is as sure as a quoted one.
            const same = sameAuthor(i, k, telling, inside && n.mark[i] === 2 ? QUOTED_TITLE : SENTENCE_TITLE);
            if (same) return same;
        }
    }
    return "";
}

/** The bibliography's entry a part is the same printing of (samePrinting), as its index, and whether the part's
 *  author is the entry's; null when none is, or more than one. For a part wvEndnoteFind finds nothing for. */
export function wvEndnoteFindPrinted(p: WvEndnotePart, shelf: WvEndnoteShelf): { work: number; named: boolean } | null {
    if (p.kind !== "full" || !p.pub || !p.year) return null;
    let found: { work: number; named: boolean } | null = null, c: PrintedPart | null = null;
    for (let i = 0; i < shelf.works.length; i++) {
        const w = shelf.works[i];
        const same = w.text && w.years.has(p.year) ? samePrinting(p, c ||= printedPart(p), w) : "";
        if (!same) continue;
        if (found) return null;
        found = { work: i, named: same === "named" };
    }
    return found;
}

/** The works a `dated` part names, by author and year: each only when one work alone fits. */
export function wvEndnoteFindDated(p: WvEndnotePart, shelf: WvEndnoteShelf): number[] {
    const out = new Set<number>();
    for (const q of p.pairs) {
        const fits = shelf.by([q.surname]).filter((i) => shelf.works[i].years.has(q.year));
        if (fits.length === 1) out.add(fits[0]);
    }
    return [...out];
}
