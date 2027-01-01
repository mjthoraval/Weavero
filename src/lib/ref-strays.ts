// What Zotero flags among a list's references and is none: a line of a program, a table's row, a formula, an e-mail address, a
// download's time, a page's running head; and such a head in the middle of an entry (a thesis, MJT 2026-12-27). For lib/ref-list.ts.
import type { WvSteps } from "./steps";

/** An address. */
const ADDRESS = /(?:https?:|www\.|doi[:.])\S*/gi;
/** What few references print: a value given to a name, a brace that is no word's own ("{USENIX}"), a comment, a comparison. */
const CODE_SIGN = /(?<![\p{L}\p{N}_])[\p{L}_][\p{L}\p{N}_.[\]]{0,40}\s?[-+*/]?=\s?(?=[^\s=])|[{}]|\/\*|\*\/|(?<!C)\+\+|#\s?include\b|(?<=\s)[<>≤≥]=?(?=\s)/gu;
/** Of its signs and its words of three letters or more, a line of a program has at least this share of signs. */
const CODE_SHARE = 0.4;
/** Nothing but e-mail addresses, their mark or "E-mail:" before them (an author's, at the foot of the page). */
const MAIL_ALONE = /^\P{L}{0,3}(?:e-?mails?\s?:\s?)?(?:[\w.+-]{1,64}@[\w.-]{3,120}(?:[,;]\s?|\s|$)){1,6}$/iu;
/** Nothing but the time of a download: "5 May 2031 10:11:12". */
const TIME_ALONE = /^(?:\d{1,2}\s\p{L}{3,9}\s\d{4}|\d{4}-\d\d-\d\d),?\s\d{1,2}:\d\d(?::\d\d)?$/u;
/** Is `text` such a line, or a line of a program, a table's row or a formula? Many such signs beside few words, or a row of eight numbers, half
 *  of them with decimals; and nothing that tells a work: no year (but "n = 2000"), no address, no author's initials. */
export function wvStrayNoWork(text: string): boolean {
    if (text.length > 3000) return false;
    if (text.length < 400 && (MAIL_ALONE.test(text.trim()) || TIME_ALONE.test(text.trim()))) return true;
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

/** Is `text` a volume and pages alone, the end of an entry read out of its place ("14, 87-130.")? No year alone. */
export const wvStrayPages = (text: string): boolean => text.length <= 40 && /^(?:pp?\.\s?)?[\d\s.,:;()‐-―-]+$/.test(text) && /\d\s?[‐-―-]\s?\d/.test(text);

/** `rows` without a page's running head, read as an entry on three pages or more: one text after a number that goes up as the pages
 *  do ("312 Rain Fluids, Vol. 9, No. 2, June 1987" on page 4, "314 ..." on page 6), and with the same digits (volume, year): notes that
 *  cite one book on each page have other ones. OCR may misread a letter or two in its middle. */
export function wvStrayPageHeads<R extends { text: string; rects: number[][] }>(rows: R[]): R[] {
    const heads = new Map<string, R[]>();
    for (const r of rows) {
        const m = /^(\d{1,5})\s(\D.{10,160})$/.exec(r.text), t = m ? m[2].toLowerCase().replace(/\P{L}/gu, "") : "";
        if (!m || t.length < 14 || !r.rects[0]) continue;
        const key = [Number(m[1]) - r.rects[0][0], t.slice(0, 10), t.slice(-4), m[2].replace(/\D/g, "")].join("|");
        heads.set(key, [...(heads.get(key) || []), r]);
    }
    const out = new Set([...heads.values()].filter((h) => new Set(h.map((r) => r.rects[0][0])).size >= 3).flat());
    return out.size ? rows.filter((r) => !out.has(r)) : rows;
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
