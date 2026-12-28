// Whose grant is it, told by a paper's own acknowledgements (nsfc140; MJT 2026-12-22 22:47: "They are also in my papers
// acknowledgements as it should be for most researchers"): "R.F. acknowledges the Wold Research Council (Grant No. WRC-7)" says
// it plainly. Read in the text Zotero already keeps of the library's PDFs; nothing is sent. The initials (or the last name)
// before the verb decide; "the authors", "this work" and initials two authors share say nothing. Measured
// on 59 public papers that name each award's recipient, fetched after the rule was fixed: 275 claims, none wrong. Two rules added
// since (last names of two letters, postal codes) give 287 there, none wrong. It finds few: 30 of the 155 holders; the others are
// not said by these papers in words it reads. Pure: no Zotero.

/** An author of the paper. */
export interface WvAkName { last: string; first: string }
/** What a paper says of a grant: this person's, a co-author's, both ("" too), or nothing. */
export type WvAkSay = "me" | "other" | "";

const akLetters = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}]/gu, "");
const akCaps = (s: string): string => (s.match(/\p{L}+/gu) || []).map((w) => akLetters(w).charAt(0)).join("").toUpperCase();

const AK_SYL = "(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ang|eng|ing|ong|ian|iao|uai|uan|ai|an|ao|ei|en|er|ia|ie|in|iu|ou|ua|ue|ui|un|uo|ve|[aeiouv])";
/** "Xiaoyan": XY, as Chinese authors sign; every way to read it as two syllables. */
function akSyllables(first: string): string[] {
    const w = akLetters(first).toLowerCase(), out: string[] = [];
    for (let i = 1; i < w.length; i++) if (new RegExp("^" + AK_SYL + "$").test(w.slice(0, i)) && new RegExp("^" + AK_SYL + "$").test(w.slice(i))) out.push((w.charAt(0) + w.charAt(i)).toUpperCase());
    return out;
}

/** The initials a name is written by: "Rae-Ann Fewcombe" RAF, RF, ARF... ; the last name first too ("Zhang San": SZ, ZS). */
export function wvAkInitials(n: WvAkName): string[] {
    const f = akCaps(n.first), l = akCaps(n.last);
    if (!f || !l || /\p{Script=Han}/u.test(n.first + n.last)) return [];
    // "van der Berg": vdB, or B alone.
    const ls = new Set([l, l.slice(-1)]), out = new Set<string>();
    for (const x of ls) { out.add(f + x); out.add(f.charAt(0) + x); out.add(x + f); }
    if (f.length === 1) for (const y of akSyllables(n.first)) for (const x of ls) { out.add(y + x); out.add(x + y); }
    return [...out];
}

const AK_INI = "(?:\\p{Lu}\\s?[.\\-‐‑–]?\\s?-?\\s?){1,4}\\p{Lu}\\.?";
const AK_WHO = "(?:" + AK_INI + "|(?:\\p{Lu}\\.[\\s\\-‐‑]*){1,3}\\p{Lu}[\\p{L}'’\\-]+|(?:Prof|Dr)\\.? \\p{Lu}[\\p{L}.\\s'’\\-]{1,40}?)";
const akWhos = (who: string): string => who + "(?:\\s*(?:,|and|&|, and)\\s*" + who + ")*";
const AK_VERB = "\\s+(?:also\\s+|gratefully\\s+|kindly\\s+|further\\s+|would like to\\s+|wish(?:es)? to\\s+)*(?:acknowledges?|thanks?|appreciates?|receive[sd]?|(?:is|was|are|were|has been|have been)\\s+(?:\\w+ly\\s+|also\\s+|in part\\s+)*(?:supported|funded|financed|sponsored|grateful|a recipient|recipients))";
/** Whoever a clause is about: somebody, or everybody. "S.L. by grant 7" goes on from the clause before it; "; S.L. the Wold Fund (7)"
 *  starts another person's without a verb: nobody is said then. */
const akSubject = (who: string): RegExp => new RegExp("(?<![\\p{L}.])(" + akWhos(who) + ")(?:" + AK_VERB + "|\\s+by\\b)|[;,]\\s*(?:and\\s+|while\\s+)?" + who + "\\s+(?:the|from|under|through|via|with|for)\\b|\\b(?:[Ww]e|[Tt]he authors?|[Aa]ll authors|(?:[Tt]his|[Tt]he|[Oo]ur)(?: \\w+){1,3}?)" + AK_VERB, "gu");
/** Where a sentence ends: not after "No." nor an initial. */
const AK_END = /(?<!\b(?:Nos?|Grants?|Dr|Prof|Ref|Proj|\p{Lu}))[.](?=\s+\p{Lu}[\p{Ll}\s])/gu;

function akWho(said: string, me: readonly WvAkName[], others: readonly WvAkName[]): WvAkSay {
    const mine = new Set(me.flatMap(wvAkInitials)), theirs = new Set(others.flatMap(wvAkInitials));
    let my = 0, other = 0;
    for (const part of said.split(/\s*(?:,|&|\band\b)\s*/u)) {
        if (!part.trim()) continue;
        const word = (part.replace(/^(?:Prof|Dr)\b\.?/, "").match(/\p{Lu}\p{Ll}[\p{L}'’-]*/gu) || []).pop();
        if (word) {
            const w = akLetters(word).toLowerCase(), ini = (/^\s*(\p{Lu})\./u.exec(part) || [])[1] || "";
            // "T. Li": the first initial is theirs too.
            const is = (n: WvAkName) => akLetters(n.last).toLowerCase() === w && (!ini || akCaps(n.first).charAt(0) === akLetters(ini));
            const a = me.some(is), b = others.some(is);
            if (a && !b) my++; else if (b && !a) other++; else return "";
            continue;
        }
        const k = akLetters(part).toUpperCase(), a = mine.has(k), b = theirs.has(k);
        // Two authors of these initials, or nobody's: not said.
        if (a === b) return "";
        if (a) my++; else other++;
    }
    return my && !other ? "me" : other && !my ? "other" : "";
}

/** A grant's number as it can stand in a text: its spaces and dashes free, no digit or letter against it. */
function akNumber(no: string): RegExp | null {
    const parts = no.normalize("NFKC").match(/[\p{L}\p{N}]+/gu) || [];
    // Short numbers ("7", "12") are anything's.
    if (parts.join("").length < 5 || !/\d/.test(no)) return null;
    return new RegExp("(?<![\\p{L}\\p{N}])" + parts.join("[\\s\\-‐‑–/._]*") + "(?![\\p{L}\\p{N}])", "giu");
}

/** Five or six figures are a postal code as well ("Wold 100417"): a number after a word that says so, or a list of them, or with somebody
 *  right after it. */
const AK_SHORT = /^\d{5,6}$/, AK_SAID = /(?:\b(?:grants?|projects?|contracts?|awards?|agreements?|nos?|numbers?|codes?)\b\.?|#)[\s:#(]*(?:(?:nos?|numbers?)\b\.?[\s:#]*)?(?:[\p{L}\p{N}./-]*\d[\p{L}\p{N}./-]*\s*(?:, and|,|;|and|&)\s*)*$/iu;

const akAfter = (who: string): RegExp => new RegExp("^(?:\\s*(?:,|;|/|and|&|, and)\\s*(?:(?:[Nn]os?\\.?|[Gg]rants?)\\s*)?[\\p{L}\\p{N}\\-./]*\\d[\\p{L}\\p{N}\\-./]*)*\\s*(?:[)\\]]?\\s*,?\\s*(?:(?:was |is |were )?(?:awarded|granted|given|received|obtained|held) )?(?:to|by|for)\\s+|,\\s*(?=[^)\\]]{2,40}[)\\]])|[)\\]]?\\s*[(\\[]\\s*(?:to )?)(" + akWhos(who) + ")\\s*(?=[)\\],;.]|$|and\\b)", "u");

/** The authors a text can name in full: their first name's first word, and their last name, as a text writes them. */
function akFull(ns: readonly WvAkName[]): WvAkName[] {
    const plain = (s: string) => s.normalize("NFKC").trim().replace(/\s+/g, " ");
    return ns.filter((n) => n.last.trim() && /^\p{L}{2}/u.test(n.first.trim()) && !/\p{Script=Han}/u.test(n.first + n.last))
        .map((n) => ({ last: plain(n.last), first: plain(n.first.trim().split(/\s+/)[0]) }));
}
/** Whoever `near` can name: AK_WHO, and each author whose two names stand there, in full ("Otto Quarrel", "Otto B. Quarrel").
 *  A plain search first: a paper can have 3,000 authors, and the pattern is tried at each letter (review350 F1). */
function akNamed(full: readonly WvAkName[], near: string): string {
    const rx = (s: string) => s.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&").replace(/ /g, "\\s+");
    const here = full.filter((n) => near.includes(n.last) && near.includes(n.first)).map((n) => rx(n.first) + "(?:\\s+\\p{Lu}[\\p{L}.\\-]*){0,2}?\\s+" + rx(n.last));
    return here.length ? "(?:" + [...new Set(here)].join("|") + "|" + AK_WHO + ")" : AK_WHO;
}
/** `make` of a pattern of names, made once for each. */
function akOnce(make: (who: string) => RegExp): (who: string) => RegExp {
    const had = new Map<string, RegExp>();
    return (who) => { let r = had.get(who); if (!r) had.set(who, r = make(who)); return r; };
}

/** What the paper `text` says of each of the grants `nos` it names: `me` the person's names (its forms), `others` its other
 *  authors. Those it says nothing sure of are left out. */
export function wvAkPaper(text: string, nos: readonly string[], me: readonly WvAkName[], others: readonly WvAkName[]): Map<string, "me" | "other"> {
    const out = new Map<string, "me" | "other">();
    let t = "", bare = "", full: WvAkName[] | null = null;
    const subject = akOnce(akSubject), right = akOnce(akAfter);
    for (const no of nos) {
        const re = akNumber(no);
        if (!re) continue;
        if (!t) {
            t = text.normalize("NFKC").replace(/-\s*\n\s*/g, "-").replace(/\s+/g, " ");
            bare = t.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
        }
        // Most papers name none of them: a plain search first.
        if (!bare.includes(no.normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase())) continue;
        if (!full) full = akFull([...me, ...others]);
        const said = new Set<WvAkSay>();
        for (const m of t.matchAll(re)) {
            const at = m.index || 0, after = t.slice(at + m[0].length, at + m[0].length + 160);
            // "(WRC-7 to R.F.)", "WRC-7 (R.F.)", "(WRC-7, WRC-8) received by R.F.": said right after the number wins.
            const to = right(akNamed(full, after)).exec(after);
            if (to) { said.add(akWho(to[1], me, others)); continue; }
            if (AK_SHORT.test(no.trim()) && !AK_SAID.test(t.slice(Math.max(0, at - 120), at))) continue;
            let before = t.slice(Math.max(0, at - 700), at);
            for (const e of before.matchAll(AK_END)) before = " ".repeat((e.index || 0) + 1) + before.slice((e.index || 0) + 1);
            let last = "";
            for (const x of before.matchAll(subject(akNamed(full, before)))) last = x[1] || "";
            if (last) said.add(akWho(last, me, others));
        }
        said.delete("");
        const one = said.size === 1 ? [...said][0] : "";
        if (one) out.set(no, one);
    }
    return out;
}

/** Several papers: one says so and none says the contrary. */
export function wvAkAll(says: readonly WvAkSay[]): WvAkSay {
    const me = says.includes("me"), other = says.includes("other");
    return me === other ? "" : me ? "me" : "other";
}
