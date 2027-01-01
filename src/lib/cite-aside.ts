// Is a number beside the body (a caption, a table, its notes, a formula's block) a citation? (capfix369, 2026-12-30; on 2,562 papers
// 65 of 1,844 were an interval, a step's label, an equation's number, an index, a setting.) In the body's sentences a number in brackets
// is one unless something speaks against it. Here it needs a reason FOR it: a word it follows, "Ref.", its entry's author, a column of
// references, a sentence it closes, another citation beside it. Without one it stays a number: a false link sends the
// reader to a wrong work, a missing one only leaves a number. Pure: no Zotero, no DOM (test/unit/cite-aside-stands.unit.ts).

import type { Stream } from "./cite-stream";
import { lineOf } from "./cite-stream";

/** Words that lead to a source, at the end of what stands before. */
const LEADS = /(?:^|[^\p{L}])(?:refs?|r[ée]fs?|references?|r[ée]f[ée]rences?|sources?|quellen?|lit|cf|see|voir|siehe|from|after|by|d['’]\s?apr[èe]\s?s|selon|nach|aus|von|et\.?\s+al)[.:]?\s*(?:nos?\.?\s*)?$/iu;
/** What a number of another kind follows: a jump to a step, an interval. */
const OTHER_LEADS = /(?:go\s?to|goto|aller\s+(?:en|à)|gehe\s+zu|steps?|[ée]tapes?|schritt|range|ranges|interval|intervalle?s?|intervall|between|entre|within|∈)\s*$/iu;
/** A unit, as the whole of the last word. */
const UNIT = /^(?:[µμnmckMGk]?(?:m|g|s|l|L|Pa|Hz|N|J|W|V|A|K|eV|bar|mol|M)|min|deg|rpm|ppm|wt|vol|dB|cP|°?C|°F)(?:[-−–]?[1-9¹²³])?$/u;
const UNIT_AFTER = /^\s?(?:[·×*]\s?10|%|°|(?:[µμnmck]m|[µμmk]g|[µμnm]s|[µμm][lL]|[kMG]?Pa|[kMG]?Hz|mN|[mk]J|[mk]W|[mk]V|eV|bar|mol|min|rpm|ppm)(?![\p{L}]))/u;
/** One letter is a unit only after several numbers: "[5, 15] s", never "Fenwick [27] K = 2100". */
const LETTER_AFTER = /^\s(?:m|g|s|l|L|N|J|W|V|A|K)(?=[\s.,;)]|$)(?!\s?[=<>≤≥(])/u;
/** Small words a citation follows in a sentence. */
const SMALL = /^(?:in|of|by|to|on|as|or|is|at|et|al|de|du|la|le|en|zu|im|am)$/iu;
const HEAD = /(?:^|[^\p{L}])(?:refs?|r[ée]fs?|references?|r[ée]f[ée]rences?|sources?|stud(?:y|ies)|authors?|auteurs?|works?|papers?|publications?|quellen?|literatur|literature|citations?)(?![\p{L}])|文献|来源|作者/iu;
const HAN = /\p{Script=Han}$/u;

/** The words over `x1`-`x2` in the lines above position `a`: each line's piece there, cut at its wide gaps. */
function heads(st: Stream, a: number, x1: number, x2: number): string[] {
    const at = st.pos[a], own = at >= 0 ? st.chs[at] : null, out: string[] = [];
    if (!own) return out;
    let piece = "", over = false, last: Stream["chs"][number] | null = null;
    const end = () => { if (over && piece) out.push(piece); piece = ""; over = false; };
    for (const c of st.chs) {
        if (last && (c.line !== last.line || c.r[0] - last.r[2] > 1.2 * c.fs || c.r[0] < last.r[0])) end();
        else if (last && c.r[0] - last.r[2] > 0.15 * c.fs) piece += " ";
        last = c;
        if (c.r[1] < own.r[3]) { piece = ""; over = false; last = null; continue; }
        piece += c.c;
        if (c.r[0] < x2 && c.r[2] > x1) over = true;
    }
    end();
    return out;
}

/** The text of the row position `a` stands in, all its cells. */
function rowOf(st: Stream, a: number): string {
    const own = st.chs[st.pos[a]], my = (own.r[1] + own.r[3]) / 2, tol = 0.45 * (own.r[3] - own.r[1]);
    const row = st.chs.filter((c) => Math.abs((c.r[1] + c.r[3]) / 2 - my) < tol);
    return row.map((c, i) => (i && (c.line !== row[i - 1].line || c.r[0] - row[i - 1].r[2] > 0.15 * c.fs) ? " " : "") + c.c).join("");
}

/** Alone on its line, right under words: the end of a cell of more than one line. An equation's number stands apart. */
function underItsWords(st: Stream, a: number, b: number): boolean {
    const [s, e] = lineOf(st, a), k = st.chs[st.pos[a]], z = st.chs[st.pos[b - 1]];
    if (s <= 0 || text0(st, s, a) || text0(st, b, e)) return false;
    const [p] = lineOf(st, s - 1), up = st.chs.filter((c) => c.line === k.line - 1);
    return p < s && up.length > 0 && Math.min(...up.map((c) => c.r[0])) < z.r[2] && Math.max(...up.map((c) => c.r[2])) > k.r[0]
        && Math.min(...up.map((c) => c.r[1])) - k.r[3] < 1.2 * k.fs;
}
const text0 = (st: Stream, a: number, b: number): boolean => /\S/u.test(st.text.slice(a, b));

/** Has the number at [a, b) of `st` (text beside the body alone) a reason to be a citation? `names`: its entries' authors, folded by
 *  `fold`; `chained`: a citation already taken ends right before it, only a comma, a semicolon or "and" between. */
export function wvAsideStands(st: Stream, a: number, b: number, names: readonly string[], fold: (s: string) => string, chained: boolean): boolean {
    const { text } = st, cite = text.slice(a, b), after = text.slice(b, b + 24);
    // "[001]", a direction or a code; "[5, 15] · 10^3", "[20, 100] km": quantities; "3(1 − cos θ)": a factor.
    if (/(?<!\d)0\d/.test(cite) || UNIT_AFTER.test(after) || /^[([{]/.test(after) || (/\d\D+\d/.test(cite) && LETTER_AFTER.test(after))) return false;
    const [s] = lineOf(st, a), open = text.slice(Math.max(0, a - 90), a).replace(/[\s([]+$/u, ""), bare = open.replace(/[,;:]$/u, "");
    if (OTHER_LEADS.test(bare)) return false;
    if (chained) return true;
    // Raised right after a sentence's stop: "... in (h).^2".
    if (st.marks[a] === "u" && /[.,;]["”]?$/u.test(text.slice(0, a))) return true;
    const named = (t: string) => { const f = (t.match(/[\p{L}\p{M}'’-]{3,}/gu) || []).map(fold); return names.some((n) => n.length > 2 && f.includes(n)); };
    if (named(open.slice(-60)) || named(rowOf(st, a))) return true;
    // An accent set apart from its letter ("ref \u0301.", "d’apr`e s") hides no word; "Fenwick (1977) [44]".
    const plain = open.normalize("NFD").replace(/\s?[\p{M}`´]/gu, "").replace(/\s+(?=[.:]$)/u, "");
    if (LEADS.test(plain) || HAN.test(bare) || /\p{L}[^()]{0,12}\((?:1[5-9]|20)\d\d[a-z]?\)$/u.test(bare)) return true;
    const closes = cite[0] !== "(" && /^\s?[.;:)\]、，。；：]|^,\s(?:\p{L}?\p{Ll}{2}|\[)/u.test(after);
    // At a line's start what the line before said counts only where the sentence goes on: a step's label, a list's own number starts it.
    const starts = !text.slice(s, a).replace(/[\s([]+/gu, "");
    if (!starts || closes || underItsWords(st, a, b)) {
        const word = (/[^\s([]+$/u.exec(bare) || [""])[0];
        // Two letters are a name in capitals ("GW150914") or a small word, not a symbol with its index ("Zk").
        if ((/\p{L}{3}|\p{Lu}{2}/u.test(word) || SMALL.test(word)) && !UNIT.test(word)) return true;
        // After a number or a symbol, at the end of a sentence's part: "an angle of attack of 13° [12];".
        // Not after a sign: "A → A ✷ [1], ..." goes on with the formula.
        if (closes && !/(?![°◦%])[\p{Sm}\p{So}]$/u.test(bare) && (open.match(/(?<!\p{L})\p{L}?\p{Ll}{3,}(?!\p{L})/gu) || []).length >= 3) return true;
    }
    const k = st.chs[st.pos[a]], z = st.chs[st.pos[b - 1]];
    return !!k && !!z && heads(st, a, k.r[0], Math.max(k.r[2], z.r[2])).some((h) => h.length < 40 && HEAD.test(h));
}

/** "In 2019", alone with its year, is a sentence's start and no author, though a line of the list begins with the word "In" and
 *  has a year too. "In et al. (2019)" and "In (2019)" stay a name. */
export function wvAsideNoName(cite: string): boolean {
    return /^(?:in|on|at|by|from|since|during|until|after|before|for|the|en|dans|depuis|im|seit)\s+(?:1[5-9]|20)\d\d[a-z]?$/iu.test(cite.trim());
}
