// What the mark beside an author's name stands for (markcard361, MJT 2026-12-30: "the popup that comes from the affiliation
// mark next to the author"): "1" after "Alice Lostrel" is the one line of the page that opens with a raised 1. THE MARK DECIDES,
// never the place its link lands on (APS files land some 70 points too high). None or several such lines, an end that is not
// sure, a mark that follows no author of the item: no answer, and Zotero's preview stays. Pure: a page's characters in, the
// words out. The marks without a link of the PDF's and the address in the name's card (step 3) read the same.

import { wvPpFold } from "./people-record";

/** A character as the reader gives it (cite-find.ts WvCfChar). `sup` is Zotero 11's alone. */
export interface WvAmChar { c: string; rect: ArrayLike<number>; sup?: boolean; spaceAfter?: boolean; lineBreakAfter?: boolean; paragraphBreakAfter?: boolean; ignorable?: boolean }
export interface WvAmPerson { last: string; first: string }
/** A web or mail link of the PDF's on the page. */
export interface WvAmLink { url: string; rects: number[][] }
export interface WvAmCard {
    mark: string;
    /** The line as printed, its own mark left out; a part with `url` is one the PDF links. */
    parts: Array<{ t: string; url?: string }>;
    /** The other authors with the same mark, as printed; null when one mark of the authors' line was not read. */
    shared: string[] | null;
}

interface Glyph { c: string; x0: number; y0: number; x1: number; y1: number; h: number; /** Raised, or a sign. */ up: boolean; sp: boolean; /** The last of its line. */ br: boolean; para: boolean; soft: boolean }
interface Run { marks: string[]; at: number[]; end: number; clean: boolean }
interface Line { mark: string; from: number; to: number; ok: boolean }
interface Author { who: number; name: string; run: Run }

const SIGNS = "*†‡§¶‖";
/** A raised sign of any other kind ("⇑" in Elsevier's files of 2011-2015, "#" too): a mark like the others. */
const OTHER_SIGN = /^(?:[^\p{L}\p{N}\p{P}\p{Z}\p{M}]|#)$/u;
/** "PhD", "MTR", "Jr." after a name and its comma. */
const DEGREE = /^(?:jr|sr|dr|prof|(?:[A-Z][a-z]?\.? ?){2,5})\.?$/;
/** One character for the forms of one sign, and for the raised digits a font has of its own. */
const SAME: Record<string, string> = { "∗": "*", "⁎": "*", "＊": "*", "٭": "*", "∥": "‖", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁰": "0" };
const MAX_CHARS = 12000, MAX_TEXT = 420, NAME_BACK = 60;
/** What stands under the addresses and is none. */
const AFTER = /^\(?\s*(?:received|revised|accepted|dated|published|available|communicated|submitted|presented|abstracts?|a\s?b\s?s\s?t\s?r\s?a\s?c\s?t|summary|r[ée]sum[ée]|zusammenfassung|key\s?words|keywords|index terms|pacs|msc|subject|introduction|article\s+(?:info|history)|contents|doi|https?:|www\.|©|copyright|citation|cite this|editor|edited|open access|significance|highlights|background|objectives?|\d+\.?\s+introduction)(?![\p{Ll}])/iu;
/** A note of the front matter, under the last address or behind it; never a line that begins small: a sentence goes on there. */
const NOTE = /^\(?\s*(?:correspond(?:ing|ence)|contact|orcid|these authors|(?:the\s|both\s|all\s)?authors?\s(?:contributed|declare)|equal(?:ly)?\s|on behalf|for the\s|handling editor|running title|classification|funding|financial|supported|dedicated|in memor|this\s(?:paper|work|article|research)|licen[cs]e|present address|\u2709|e-?mail|[ivx]+\.\s+introduction|(?:\d{1,2}\s)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s(?:\d{1,2},?\s)?\d{4}(?!\d))/iu;
/** Of those words, the ones that also begin a name: "Financial Mathematics, University of ...", "Contact Mechanics". */
const NAME_TOO = /^(?:financial(?!\s+(?:support|assistance))|funding|contact(?!\s+(?:author|information|address|e-?mail))|classification|background|open access|subject|contents|citation|equal(?!\s+contrib))\s+\p{L}/iu;
const isNote = (s: string) => !/^\(?\s*\p{Ll}/u.test(s) && NOTE.test(s);
/** The line goes on in the next one. */
const GOES_ON = /(?:[,;&/–-]|\s(?:and|und|et|of|the|for|de|des|du|la|le|di|der|für|e|y|in|at|to|by))$/iu;
/** Words of an address or of a note on an author: a line with none is not taken for one. */
const ADDRESS = /univ|instit|istitut|depart|dipart|d[ée]part|labor|school|cent(?:er|re|ro)|zentrum|college|facult|fakult|facolt|academ|akadem|polytech|politec|[ée]cole|hochschule|hospital|h[ôo]pital|clinic|council|agency|ministry|observator|museum|foundation|research|division|corporation|company|compan|\binc\b|\bltd|gmbh|national|cnrs|inserm|inria|\bcea\b|nasa|\besa\b|mit\b|sciences?|engineering|technolog|physics|physik|mathemat|\busa\b|\buk\b|france|china|japan|germany|italy|india|korea|netherlands|address|adresse|correspond|e-?mail|electronic|author to whom|@|contribut|equal|deceased|on leave|now at|permanent|current|joint|group|street|avenue|\broad\b|\brue\b|\p{Script=Han}/iu;

/** TeX's fonts give an accent as a sign of its own, before its letter: "Universit´e", "F´ısica". */
const ACCENTS: Record<string, string> = { "´": "\u0301", "`": "\u0300", "¨": "\u0308", "ˆ": "\u0302", "˜": "\u0303", "ˇ": "\u030c", "¸": "\u0327", "˚": "\u030a" };
const composed = (s: string) => s.replace(/ ?([´`¨ˆ˜ˇ¸˚]) ?(\p{L})/gu, (all, a: string, l: string, at: number) => {
    const one = (({ "ı": "i", "ȷ": "j" } as Record<string, string>)[l] || l) + ACCENTS[a], whole = one.normalize("NFC");
    return whole.length > 1 ? all : (all[0] === " " && (at === 0 || !/\p{Ll}/u.test(l) ) ? " " : "") + whole;
});

const letters = (s: string) => wvPpFold(s).replace(/[^\p{L}]/gu, "");
const isSign = (c: string) => SIGNS.includes(c);

/** The page's glyphs, with what is raised and where a line ends, from the size and the place where Zotero 10 says neither. */
function glyphs(chars: ArrayLike<WvAmChar>): Glyph[] {
    const out: Glyph[] = [];
    for (let i = 0; i < chars.length && i < MAX_CHARS; i++) {
        const ch = chars[i], raw = String(ch.c || ""), last = out[out.length - 1];
        if (!raw.trim()) { if (last) { last.sp = true; if (ch.lineBreakAfter) last.br = true; } continue; }
        const r = [0, 1, 2, 3].map((k) => Number(ch.rect[k])), c = SAME[raw] || raw;
        out.push({ c, x0: Math.min(r[0], r[2]), y0: Math.min(r[1], r[3]), x1: Math.max(r[0], r[2]), y1: Math.max(r[1], r[3]), h: Math.abs(r[3] - r[1]), up: !!ch.sup || (c !== raw && /\d/.test(c)), sp: !!ch.spaceAfter, br: !!ch.lineBreakAfter, para: !!ch.paragraphBreakAfter, soft: !!ch.ignorable });
    }
    const n = out.length;
    for (let i = 0; i < n; i++) {
        const g = out[i];
        if (g.up || isSign(g.c)) { if (isSign(g.c)) g.up = true; continue; }
        // The tallest of its neighbours on the line: smaller than it and standing higher.
        let ref: Glyph | null = null;
        for (let k = Math.max(0, i - 10); k < n && k <= i + 10; k++) {
            const o = out[k];
            if (k === i || !/[\p{L}\d]/u.test(o.c) || o.y0 > g.y1 || o.y1 < g.y0 || Math.min(o.y1, g.y1) - Math.max(o.y0, g.y0) < 0.3 * g.h) continue;
            if (!ref || o.h > ref.h) ref = o;
        }
        if (ref && g.h < 0.87 * ref.h && g.y0 > ref.y0 + 0.12 * ref.h) g.up = true;
    }
    for (let i = 0; i + 1 < n; i++) {
        const g = out[i], o = out[i + 1];
        if (g.br) continue;
        const h = Math.max(g.h, o.h), mid = Math.abs((g.y0 + g.y1 - o.y0 - o.y1) / 2);
        if (o.x0 < g.x0 - 1.5 * h || mid > 1.05 * h || (mid > 0.75 * h && !g.up && !o.up)) g.br = true;
    }
    return out;
}

/** The marks that begin at glyph `i`: "1", "a,*", "2,3,†". Not `clean` with anything else in it. */
function runAt(g: Glyph[], i: number): Run {
    const marks: string[] = [], at: number[] = [];
    let clean = true, open = false, j = i;
    for (; j < g.length; j++) {
        const { c, up } = g[j];
        // The first address begins right under the last author's marks.
        if (j > i && g[j - 1].br) break;
        if (!up) {
            if (!/[,;]/.test(c)) break;
            let k = j + 1;
            while (k < g.length && /[,;]/.test(g[k].c) && !g[k].up && !g[k - 1].br) k++;
            if (k >= g.length || !g[k].up || g[k - 1].br) break;
            open = false;
            continue;
        }
        if (/[,;.:()[\]'’`´]/u.test(c)) { open = false; continue; }
        const last = marks[marks.length - 1];
        if (!/^[a-zA-Z\d]$/.test(c) && !isSign(c) && !OTHER_SIGN.test(c)) { clean = false; open = false; continue; }
        if (open && last && !g[j - 1].sp && ((/\d/.test(c) && /\d$/.test(last)) || last[last.length - 1] === c)) marks[marks.length - 1] = last + c;
        else if (open && last && !g[j - 1].sp && /[a-zA-Z]/.test(c) && /[a-zA-Z]$/.test(last)) { clean = false; marks.push(c); at.push(j); }
        else { marks.push(c); at.push(j); }
        open = true;
    }
    return { marks, at, end: j, clean: clean && marks.length > 0 && marks.every((m) => m.length < 4) };
}

/** The author whose name ends right before glyph `i`, with the name as printed; null for none. */
function authorBefore(g: Glyph[], i: number, people: ReadonlyArray<{ whole: string[]; first: string; full: string }>, done: ReadonlySet<number>): { who: number; name: string } | null {
    let k = i - 1, s = "";
    const chars: string[] = [];
    let body = 0;
    for (; k >= 0 && i - k < NAME_BACK; k--) {
        // The title stands above the first name, in another size.
        if (body && g[k].br && Math.abs(g[k].h - body) > 0.12 * body) break;
        // "Alice Lostrel, PhD" is one name.
        if (g[k].c === "," && DEGREE.test(chars.join("").trim()) && !people.some((p) => p.whole.includes(letters(chars.join(""))))) { chars.length = 0; continue; }
        if (g[k].up || (chars.length && /[,;:()[\]\d|•·、，；]/u.test(g[k].c))) break;
        if (g[k].para && chars.length) break;
        if (/[,;|•·、，；]/u.test(g[k].c)) continue;
        if (!body && /\p{L}/u.test(g[k].c)) body = g[k].h;
        chars.unshift(g[k].c + (g[k].soft && g[k].br ? "" : g[k].sp || (g[k].br && g[k].c !== "-") ? " " : ""));
    }
    const name = composed(chars.join("")).replace(/^.*(?:\s|^)(?:and|und|et|by|y|&|And|By|AND|UND|ET|BY)\s+/u, "").replace(/\s+/g, " ").trim();
    s = letters(name.replace(/[,\s]+(?:jr|sr|ii|iii|iv|ph\.?\s?d|m\.?\s?d)\.?$/iu, ""));
    if (!s) return null;
    const fits = people.map((_, n) => n).filter((n) => people[n].whole.some((w) => w && s.endsWith(w)));
    if (!fits.length) return null;
    const free = fits.filter((n) => !done.has(n)), own = free.find((n) => people[n].first && s.startsWith(people[n].first[0])) ?? free[0] ?? fits[0];
    // More words than the creator has: the end of a title in the same size, a "By". The library's own form then.
    const p = people[own];
    const whole = letters(p.full), glued = whole.length > 3 && letters(name).length > whole.length && letters(name).endsWith(whole);
    return { who: own, name: glued || name.split(" ").length > p.full.split(/\s+/).length + 1 || /[´`¨ˆ˜ˇ¸˚]/.test(name) ? p.full : name };
}

/** Does the text of `cur` end at glyph `p`, the last of its line? `sure`: the end says so itself. */
function endsAt(g: Glyph[], cur: { from: number; h: number; lead: number }, p: number): boolean | null {
    const q = g[p + 1];
    if (!q) return true;
    let a = p, b = p + 1;
    while (a > 0 && !g[a - 1].br) a--;
    while (b + 1 < g.length && !g[b].br) b++;
    const text = (i: number, j: number) => { let s = ""; for (let k = i; k <= j && s.length < 80; k++) s += g[k].c + (g[k].sp ? " " : ""); return s; };
    const here = text(Math.max(a, cur.from, p - 12), p), on = GOES_ON.test(here), body = (i: number, j: number) => { for (let k = i; k <= j; k++) if (!g[k].up) return g[k]; return g[i]; };
    const A = body(a, p), B = body(p + 1, b), down = A.y0 - B.y0;
    const next = text(p + 1, b), near = Math.abs(B.h - cur.h) <= 0.12 * cur.h && down > 0.3 * cur.h && down <= (cur.lead ? 1.25 * cur.lead : 2.5 * cur.h);
    // Right under it, in its size and without a mark of its own: words of an address there may be the rest of this one.
    const more = near && !q.up && ADDRESS.test(next) && !/^\S+@/.test(next);
    if (AFTER.test(next) || (!/^e-?mail/i.test(next) && isNote(next))) return on || (more && NAME_TOO.test(next)) ? null : true;
    // The first word of the next line had room on this one: a line of its own.
    let w = p + 1;
    while (w < b && !g[w].sp) w++;
    const room = Math.abs(g[a].x0 - q.x0) < 1.5 * cur.h && g[b].x1 - g[p].x1 > g[w].x1 - q.x0 + cur.h;
    // The e-mail under an address is no address; under "Corresponding author." it is the note's.
    if (/^e-?mail/i.test(next) && Math.abs(B.h - cur.h) <= 0.12 * cur.h) return !/^corresp/i.test(text(cur.from, Math.min(p, cur.from + 12)));
    // Not a line under it: the rest of its own, cut at an accent ("Universit" + "ät"), or the next column's.
    if (Math.abs(down) < 0.3 * cur.h) return q.x0 > g[p].x1 + 3 * cur.h ? !on || null : Math.abs(q.x0 - g[p].x1) < 2 * cur.h ? false : null;
    // Lines set wide apart, no second one to measure by: the note may go on.
    if (!cur.lead && down > 1.8 * cur.h && down < 2.5 * cur.h && Math.abs(B.h - cur.h) <= 0.12 * cur.h && Math.abs(g[a].x0 - q.x0) < 3 * cur.h) return room && !more ? true : null;
    const apart = Math.abs(B.h - cur.h) > 0.12 * cur.h || down <= 0.3 * cur.h || down > (cur.lead ? 1.25 * cur.lead : 1.8 * cur.h) || q.x0 > g[p].x1 + 3 * cur.h || g[b].x1 < g[a].x0;
    // The end of a block after "University of" is no end that can be trusted.
    if (apart) return on ? null : true;
    if (on) return false;
    // A line broken by hand: "Department of Tides" / "University of Aldmere".
    if ((g[p].para || room) && more) return null;
    return g[p].para || room;
}

/** The page's lines that open with a mark, and the marks of its authors. */
function read(g: Glyph[], people: readonly WvAmPerson[]): { lines: Line[]; authors: Author[]; stray: number[] } {
    const keys = people.map((p) => { const l = letters(p.last), f = letters(p.first); return { whole: /\p{Script=Han}/u.test(l) || l.length < 2 ? [l + f, f + l].filter((x) => x.length > 1) : [l, l + f, l + p.first.split(/[\s.-]+/).map((w) => letters(w)[0] || "").join("")], first: f, full: (p.first + " " + p.last).trim() }; });
    const lines: Line[] = [], authors: Author[] = [], stray: number[] = [], done = new Set<number>();
    let cur: (Line & { h: number; lead: number; doubt?: boolean }) | null = null;
    const shut = (to: number, ok: boolean) => { if (cur) { cur.to = to; cur.ok = ok && !cur.doubt; lines.push(cur); cur = null; } };
    for (let i = 0; i < g.length; i++) {
        const start = !i || g[i - 1].br;
        // "2nd", "5e", "10⁶" are words of the text.
        if (g[i].up && !(!start && /[a-zA-Z]/.test(g[i].c) && /\d/.test(g[i - 1].c))) {
            const run = runAt(g, i), next = g[run.end], who = authorBefore(g, i, keys, done);
            const opens = !who && run.clean && run.marks.length === 1 && !!next && /[\p{L}(“"«´`ˆ˜¨]/u.test(next.c) && (start || (!!cur && (g[i - 1].sp || /[,;.)]/.test(g[i - 1].c)) && /[\p{Lu}\p{Lo}(“"´`ˆ¨]/u.test(next.c)));
            if (opens) {
                shut(i - 1, true);
                cur = { mark: run.marks[0], from: run.end, to: run.end, ok: false, h: next.h, lead: 0 };
            }
            else if (who) { shut(i - 1, false); authors.push({ who: who.who, name: who.name, run }); done.add(who.who); }
            else if (!cur) stray.push(i);
            // A mark nobody could place, inside an address: another may begin there.
            else if (g[i - 1].sp) { cur.doubt = true; }
            i = Math.max(i, run.end - 1);
        }
        if (cur && i >= cur.from) {
            const c: Line & { h: number; lead: number; doubt?: boolean } = cur;
            if (g[i].br || i === g.length - 1) {
                const end = endsAt(g, c, i);
                if (end !== false) shut(i, end === true);
                else if (!c.lead) { let a = i; while (a > c.from && !g[a - 1].br) a--; let k = i + 1; while (k < g.length - 1 && g[k].up) k++; while (a < i && g[a].up) a++; c.lead = g[a].y0 - g[k].y0; }
            }
            else if (i - c.from > MAX_TEXT) shut(i, false);
        }
    }
    return { lines, authors, stray };
}

/** Glyphs `a` to `b` as text, the PDF's own links apart. */
function partsOf(g: Glyph[], a: number, b: number, links: readonly WvAmLink[]): Array<{ t: string; url?: string }> {
    const out: Array<{ t: string; url?: string }> = [];
    const urlOf = (q: Glyph) => { const x = (q.x0 + q.x1) / 2, y = (q.y0 + q.y1) / 2; return links.find((l) => l.rects.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]))?.url; };
    for (let k = a; k <= b; k++) {
        const q = g[k], url = links.length ? urlOf(q) : undefined, last = out[out.length - 1];
        // "Engi-" + "neering"; "Castrejón-" + "Pita" keeps its hyphen.
        const cut = q.br && k < b && /[-\u2010\u00ad]/.test(q.c) && (q.soft ? !/\d/.test(g[k + 1].c) : /\p{Ll}/u.test(g[k + 1].c));
        const t = cut ? "" : q.c + (k < b && (q.sp || (q.br && !/[-\u2010/]/.test(q.c) && !/\p{Script=Han}/u.test(q.c))) ? " " : "");
        if (last && last.url === url) last.t += t;
        else out.push(url ? { t, url } : { t });
    }
    // The space after a linked address is not of the link.
    for (let k = 0; k + 1 < out.length; k++) if (/\s$/.test(out[k].t) && out[k].url) { out[k].t = out[k].t.trimEnd(); out[k + 1].t = " " + out[k + 1].t; }
    for (const p of out) if (!p.url) p.t = composed(p.t);
    // "... Norland. Correspondence and requests ...": a note behind the address, in its paragraph.
    const note = isNote(out.map((p) => p.t).join("")) || /^(?:e-?mail|electronic mail|author to whom|current address|now at|on leave)/iu.test(out.map((p) => p.t).join(""));
    let said = 0;
    for (let k = 0; k < out.length; k++) {
        const m = !note && said + out[k].t.length > 12 ? /[.;]\s+(?=(?:Correspondence|Corresponding author|These authors|\u2709|[Ee]-?mails?\s?:))/u.exec(out[k].t) : null;
        if (m && said + m.index > 12 && !out[k].url) { out[k].t = out[k].t.slice(0, m.index + 1); out.length = k + 1; break; }
        said += out[k].t.length;
    }
    const tail = out[out.length - 1];
    if (tail) tail.t = tail.t.replace(/[\s,;]+(?:(?:and|und|et)\s*)?$/u, "");
    return out.filter((p) => p.t);
}

/** The card of the mark under a link (`link`: its boxes, PDF points) on the page of `chars`; null when it is not sure. */
export function wvAuthorMark(chars: ArrayLike<WvAmChar>, link: readonly number[][], people: readonly WvAmPerson[], links: readonly WvAmLink[] = []): WvAmCard | null {
    if (!people.length || !link.length) return null;
    const g = glyphs(chars), under = (q: Glyph) => { const x = (q.x0 + q.x1) / 2, y = (q.y0 + q.y1) / 2; return link.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]); };
    const mine: number[] = [];
    g.forEach((q, i) => { if (under(q) && !/[,;()\s]/.test(q.c)) mine.push(i); });
    if (!mine.length || mine.length > 3 || !mine.every((i) => g[i].up)) return null;
    const { lines, authors, stray } = read(g, people), own = authors.find((a) => a.run.at.includes(mine[0]));
    if (!own || !own.run.clean) return null;
    const n = own.run.at.indexOf(mine[0]), mark = own.run.marks[n];
    // The whole mark and nothing else is under the link.
    if (mark.length !== mine.length) return null;
    const of = (m: string) => lines.filter((l) => l.mark === m), hits = of(mark);
    if (hits.length !== 1 || !hits[0].ok) return null;
    // "1 Department of ..." with its number level: the raised 1 that opens a line is another's (a citation at a line's start, a note).
    for (let i = 0; i < g.length; i++) {
        if ((i && !g[i - 1].br) || g[i].up || !Array.from(mark).every((c, k) => g[i + k] && g[i + k].c === c && !g[i + k].up)) continue;
        let t = "";
        for (let k = i + mark.length; k < g.length && t.length < 120; k++) { t += g[k].c + (g[k].sp ? " " : ""); if (g[k].br) break; }
        if (/^\.?\s?\p{Lu}/u.test(t) && ADDRESS.test(t)) return null;
    }
    const parts = partsOf(g, hits[0].from, hits[0].to, links), text = parts.map((p) => p.t).join("");
    if (letters(text).length < 4 || !ADDRESS.test(text)) return null;
    const first = authors[0].run.at[0] ?? 0, last = authors[authors.length - 1].run.end;
    // Every printed mark was read. One that opens two lines was too: its own card is not sure, who has this one is.
    const all = authors.length === people.length && new Set(authors.map((a) => a.who)).size === people.length
        && authors.every((a) => a.run.clean && a.run.marks.every((m) => of(m).length > 0)) && !stray.some((i) => i > first && i < last);
    return { mark, parts, shared: all ? authors.filter((a) => a !== own && a.run.marks.includes(mark)).map((a) => a.name) : null };
}
