// What Zotero flags among a list's references and is none: a line of a program, a table's row, a formula; and a page's running
// head in the middle of an entry (a thesis, MJT 2026-12-27). For lib/ref-list.ts.
import type { WvSteps } from "./steps";

/** An address. */
const ADDRESS = /(?:https?:|www\.|doi[:.])\S*/gi;
/** What few references print: a value given to a name, a brace that is no word's own ("{USENIX}"), a comment, a comparison. */
const CODE_SIGN = /(?<![\p{L}\p{N}_])[\p{L}_][\p{L}\p{N}_.[\]]{0,40}\s?[-+*/]?=\s?(?=[^\s=])|[{}]|\/\*|\*\/|(?<!C)\+\+|#\s?include\b|(?<=\s)[<>≤≥]=?(?=\s)/gu;
/** Of its signs and its words of three letters or more, a line of a program has at least this share of signs. */
const CODE_SHARE = 0.4;
/** Is `text` a line of a program, a table's row or a formula? Many such signs beside few words, or a row of eight numbers, half
 *  of them with decimals; and nothing that tells a work: no year (but "n = 2000"), no address, no author's initials. */
export function wvStrayNoWork(text: string): boolean {
    if (text.length > 3000) return false;
    const t = text.replace(/\{\p{L}[\p{L}\p{N}.-]*\}/gu, " ").replace(/=\s?\d+/g, "= 0");
    if (/(?<!\d)(?<!\d\.)(?:1[5-9]|20)\d\d(?!\d|\.\d)/.test(t) || /https?:|www\.|\bdoi\b|\barxiv\b|\b(?:hep|cond|astro|quant|math|gr|nucl|physics)(?:-[a-z]{2,3})?\/\d{4,7}|\bin press\b|\bn\.\s?d\./i.test(text)) return false;
    const u = t.replace(ADDRESS, " ");
    if (/\p{Lu}\p{Ll}+,?\s\p{Lu}\.|(?<!\p{L})\p{Lu}\.\s?\p{Lu}\p{Ll}+|\p{Lu}\p{Ll}+\s\p{Lu}{1,3}[,.]/u.test(u)) return false;
    const signs = (u.match(CODE_SIGN) || []).length, long = (u.match(/\p{L}{3,}/gu) || []).length;
    if (/#\s?include\s?[<"]/.test(u)) return true;
    if (signs >= 3 && signs >= CODE_SHARE * (signs + long)) return true;
    const words = u.trim().split(/\s+/), numbers = words.filter((w) => /^[-−+]?\d+(?:[.,]\d+)*%?$/.test(w)), decimals = numbers.filter((w) => /[.,]/.test(w)).length;
    return numbers.length >= 8 && decimals * 2 >= numbers.length && words.length - numbers.length <= 2;
}

/** A running head that is no journal, book or title: an appendix's or a chapter's, with its letter or number. */
const PART_HEAD = /^(?:appendi(?:x|ce)|annexe?|anhang|ap[éeê]ndice|anexo|allegato|chapter|chapitre|kapitel|cap[íi]tulo|capitolo)\s+(?:[A-Z]|[IVX]{1,5}|\d{1,2})(?![\p{L}\d])/iu;
/** The entries looked at between two steps. */
const STEP_HEADS = 25;
/** A page's number in the middle of an entry is at most so far from those the same head is printed with. */
const PAGES_AWAY = 12;
/** `texts` with the running head of a page, its number beside it, taken out of the middle of one ("Toroidal 158 Appendix B.
 *  Publications bubble entrapment"). `said`: what Zotero left out of the text. Only a head printed with its page's number on
 *  another page, the two numbers near, and that names an appendix or a chapter: a journal's name before its volume is no head
 *  ("Cell Calcium 44 2008"). */
export function* wvStrayHeadsOut(texts: string[], said: string[]): WvSteps<string[]> {
    const pages = new Map<string, number[]>(), all = texts.join("\n");
    let n = 0;
    for (const s of said) {
        const m = /^(\d{1,4})\s+(\D.*)$|^(.*\D)\s+(\d{1,4})$/.exec(s), t = m ? m[2] || m[3] : "";
        if (!m || t.length < 12 || t.length > 120 || !PART_HEAD.test(t)) continue;
        const at = pages.get(t);
        if (at) { at.push(Number(m[1] || m[4])); continue; }
        if (++n % STEP_HEADS === 0) yield;
        if (all.includes(t)) pages.set(t, [Number(m[1] || m[4])]);
    }
    if (!pages.size) return texts;
    const heads = [...pages.keys()].sort((a, b) => b.length - a.length), out: string[] = [];
    const near = (h: string, m: RegExpExecArray | null) => !!m && pages.get(h)!.some((p) => Math.abs(p - Number(m[0])) <= PAGES_AWAY);
    for (const text of texts) {
        let t = text;
        for (const h of heads) {
            for (let k = t.indexOf(h); k > 0; k = t.indexOf(h, k + 1)) {
                const before = /\s\d{1,4}\s$/.exec(t.slice(0, k)), after = /^\s\d{1,4}(?=\s)/.exec(t.slice(k + h.length)), first = near(h, before);
                if (!first && !(near(h, after) && t[k - 1] === " ")) continue;
                t = t.slice(0, first ? before!.index : k - 1) + t.slice(k + h.length + (first ? 0 : after![0].length));
                break;
            }
        }
        out.push(t);
        if (out.length % STEP_HEADS === 0) yield;
    }
    return out;
}
