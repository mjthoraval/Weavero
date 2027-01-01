// Search In (chpdf140, cut 2): the Chinese sites on which a Chinese work or person can be searched,
// and the address of each one's own search. Pure: no Zotero, no DOM (test/unit/search-in.unit.ts).
//
// Links only: a click opens the address in the user's browser (lib/search-in-menu.ts). Weavero never
// opens, reads or queries any of these sites. Where each address was read (2026-12-22):
//   - CNKI: a user's article; the site's robots.txt bars programs, so its own page was not opened;
//   - Wanfang: the site's own page script, its search box and its links on an author's name;
//   - VIP: the site's own page script, its search box;
//   - Baidu Scholar: the known form of its address; robots.txt bars programs.
// None was tried with a query. A person gets only a site whose own page searches by author.

import { wvCjUnspace } from "./ref-spacing";
import { wvRefWebBare } from "./ref-web";
import { wvTrimTrailing } from "./text";

export type WvSearchInKey = "cnki" | "wanfang" | "vip" | "baidu";
/** One entry of the menu: the site, and the address a click opens. */
export interface WvSearchInSite { key: WvSearchInKey; url: string }

const WORK: ReadonlyArray<readonly [WvSearchInKey, (q: string) => string]> = [
    ["cnki", (q) => "https://kns.cnki.net/kns8s/defaultresult/index?kw=" + q + "&korder=TI"],
    ["wanfang", (q) => "https://s.wanfangdata.com.cn/paper?q=" + q],
    ["vip", (q) => "https://www.cqvip.com/search?k=" + q],
    ["baidu", (q) => "https://xueshu.baidu.com/s?wd=" + q],
];
const PERSON: ReadonlyArray<readonly [WvSearchInKey, (name: string) => string]> = [
    ["wanfang", (name) => "https://s.wanfangdata.com.cn/paper?q=" + escaped("作者:" + name)],
];

/** Half a surrogate pair (a PDF's text may hold one) makes encodeURIComponent throw: dropped. */
function escaped(s: string): string {
    return encodeURIComponent(s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, ""));
}

const HAN = /\p{Script=Han}/gu;
/** Japanese and Korean write with other letters too. */
const NOT_CHINESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
/** A title of fewer Chinese characters is no title: a stray one in an English text. */
const TITLE_MIN = 3;
const TITLE_MAX = 100;
/** A full stop, Chinese or Latin, not the point of a number. */
const STOP = /[.．。](?!\d)|(?<!\d)[.．。]/u;
/** A reference's type, as Chinese journals print it after the title: "[J]", "[M]", "[EB/OL]". */
const TYPE_MARK = /[[［]\s*(?:[JMCDNRPSGAZ]|DB|CP|EB|DS)(?:\s*\/\s*[A-Z]{2})?\s*[\]］]/u;

/** `s` when it is a Chinese title, its spaces between two Chinese characters (a line's end in a
 *  PDF) out; "" otherwise. */
function chineseTitle(s: string): string {
    const t = wvTrimTrailing(wvCjUnspace(s.replace(/\s+/g, " ")).trim(), " .．。,，;；:：");
    if (NOT_CHINESE.test(t) || (t.match(HAN) || []).length < TITLE_MIN) return "";
    return Array.from(t).slice(0, TITLE_MAX).join("");
}

/** Is this list of references a Japanese one: kana in a third or more of its entries that have Chinese
 *  characters, two of them at least (or half)? One Japanese work in a Chinese list says nothing of the others. */
function japaneseList(list: ReadonlyArray<{ text?: string }>): boolean {
    let han = 0, kana = 0;
    for (const e of list) {
        const t = String((e && e.text) || ""), k = /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(t);
        if (k) kana++;
        if (k || /\p{Script=Han}/u.test(t)) han++;
    }
    return kana > 0 && kana * (kana > 1 ? 3 : 2) >= han;
}

/** The title of a reference printed in Chinese; "" for any other reference, and for one in a Japanese
 *  list (`list`: the entries it stands among), where a title may have no kana. It stands between the
 *  authors' full stop and the type mark ("[J]"), or the next full stop, or the year. */
export function wvSearchInTitle(entry: string, list?: ReadonlyArray<{ text?: string }> | null): string {
    // "infor鄄 mation": a hyphen at a line's end, as some journals' fonts give it.
    // "要要要": the same fonts' long dash.
    const t = wvRefWebBare(entry).replace(/(?<=\p{Script=Latin})鄄/gu, "").replace(/要(?:\s*要)+/gu, "——");
    if (!t || NOT_CHINESE.test(t) || (/\p{Script=Han}/u.test(t) && list && japaneseList(list))) return "";
    const mark = TYPE_MARK.exec(t);
    const head = mark ? t.slice(0, mark.index) : t;
    const stop = STOP.exec(head);
    let title = stop && head.slice(stop.index + 1).trim() ? head.slice(stop.index + 1) : head;
    if (!mark) {
        const next = STOP.exec(title);
        if (next) title = title.slice(0, next.index);
        title = title.replace(/[,，(（]\s*(?:19|20)\d\d(?!\d).*$/u, "");
    }
    return chineseTitle(title);
}

/** The sites for a work of this `title`; none when it is not Chinese. */
export function wvSearchInWork(title: string): WvSearchInSite[] {
    const t = chineseTitle(String(title || ""));
    return t ? WORK.map(([key, url]) => ({ key, url: url(escaped(t)) })) : [];
}

/** The sites for a person of this `name` (wvSearchInPersonName). */
export function wvSearchInPerson(name: string): WvSearchInSite[] {
    return name ? PERSON.map(([key, url]) => ({ key, url: url(name) })) : [];
}

/** A name in Chinese characters as Chinese writes it, the last name first; "" for another one.
 *  "小乙 甲": a source that wrote the first name first. */
function chineseName(s: string): string {
    const p = s.trim().split(/[\s·]+/u);
    const n = p.length === 2 && Array.from(p[1]).length === 1 && Array.from(p[0]).length === 2 ? p[1] + p[0] : p.join("");
    return /^\p{Script=Han}{2,5}$/u.test(n) ? n : "";
}

/** The name to search a researcher by: the one written in Chinese, theirs or another form of it; in
 *  Latin letters for somebody in China; "" for everybody else (`country`: a two-letter code). */
export function wvSearchInPersonName(rec: { last: string; first: string }, forms: readonly string[], country: string): string {
    if (country === "JP" || country === "KR") return "";
    for (const s of [(rec.last + rec.first).replace(/\s+/g, ""), ...forms]) { const n = chineseName(s); if (n) return n; }
    return country === "CN" ? [rec.first, rec.last].filter((x) => x).join(" ").trim() : "";
}
