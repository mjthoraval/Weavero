// The authors' names under a paper's title (authorcard361): each creator of the item, found in a page's characters where the
// page prints the authors -- never the same name in the text, in a footnote, in "Cite this as" or in the running head. Two
// things must agree: a whole name that fits a creator's (author-fit.ts: a first name or initials beside the last name), on a
// line that holds little else than names. The first such place below the title wins. Pure: characters in, boxes out.

import { wvAuthorFit, wvAuthorLetters } from "./author-fit";
import type { WvAuthorName } from "./author-fit";
import { PARTICLES } from "./cite-zones";

/** A character as the reader gives it (cite-find.ts WvCfChar). */
export interface WvByChar { c: string; rect: ArrayLike<number>; fontSize?: number; sup?: boolean; spaceAfter?: boolean; lineBreakAfter?: boolean; ignorable?: boolean }
export interface WvByName {
    /** Its place in the creators given. */
    who: number;
    /** One box a line, PDF points. */
    rects: number[][];
    /** The characters, first and last. */
    from: number;
    to: number;
}

interface Word { t: string; a: number; b: number; line: number; /** A comma, a mark or a line of affiliation is between it and the next word. */ cut: boolean; comma: boolean }
interface Hit { who: number; i: number; j: number; line: number; size: number; /** Words before the comma inside, -1 without one. */ comma: number }

const JOINS = /^(?:and|und|et|y|e|by|with|von|par|og|och|en|i|de)$/i;
/** After a name: degrees, a role. */
const TITLES = /^(?:dr|prof|professor|phd|ph\.d|md|m\.d|msc|bsc|ms|mr|mrs|jr|sr|ii|iii|orcid|id|a|b|c|d|f|g|h|fellow|member|student|senior|ieee|aiaa|asme)\.?$/i;
/** Words of a page, of lines and of names tried: a page of a normal paper has some 1,000. */
const MAX_WORDS = 4000, FIRST_MAX = 4, LAST_MAX = 5;
/** Never within a name. */
const APART = /^(?:and|und|et|og|och|with|by)$/i;
const LAST_WORDS = /[\s\u2010\u2011-]+/u;
const NOBODY: readonly number[] = [];

/** The page's words, in its own order; a raised character ends a word and is in none. */
function wordsOf(chars: ArrayLike<WvByChar>): { words: Word[]; lines: number } {
    const words: Word[] = [];
    let t = "", a = -1, b = -1, line = 0, y: number | null = null;
    const end = (cut: boolean, comma = false) => {
        if (t) { words.push({ t, a, b, line, cut, comma }); t = ""; }
        else if (cut && words.length) { const w = words[words.length - 1]; w.comma = comma && !w.cut; w.cut = true; }
    };
    for (let i = 0; i < chars.length && words.length < MAX_WORDS; i++) {
        const ch = chars[i], c = String(ch.c || "");
        if (!c.trim()) { end(false); continue; }
        const mid = (Number(ch.rect[1]) + Number(ch.rect[3])) / 2, high = Math.abs(Number(ch.rect[3]) - Number(ch.rect[1]));
        if (y !== null && !ch.sup && Math.abs(mid - y) > 0.8 * high) { end(false); line++; y = mid; }
        if (y === null || !ch.sup) y = mid;
        if (ch.sup && !/^['’.]$/.test(c)) end(true);
        else if (/[\p{L}\p{M}.'’´`¨\u2010\u2011-]/u.test(c)) { if (!t) a = i; t += c; b = i; }
        else end(true, c === ",");
        if (ch.spaceAfter || ch.lineBreakAfter) end(false);
    }
    end(false);
    return { words: unspaced(words, chars), lines: line + 1 };
}

/** "D A N A   L O S T R E L", names set in spaced capitals (JFM until 2011): the letters of a line joined where the gap is
 *  the line's usual one. */
function unspaced(ws: Word[], chars: ArrayLike<WvByChar>): Word[] {
    const out: Word[] = [];
    for (let i = 0, j = 0; i < ws.length; i = j) {
        while (j < ws.length && ws[j].line === ws[i].line) j++;
        const row = ws.slice(i, j), ones = row.filter((w) => /^\p{Lu}\p{M}*$/u.test(w.t)).length;
        if (ones < 5 || 2 * ones < row.length) { out.push(...row); continue; }
        const gaps = row.slice(1).map((w, k) => Number(chars[w.a].rect[0]) - Number(chars[row[k].b].rect[2])), usual = gaps.slice().sort((p, q) => p - q)[Math.floor(gaps.length / 3)];
        let last: Word = { ...row[0] };
        row.slice(1).forEach((w, k) => {
            if (!last.cut && !/\p{Ll}/u.test(last.t + w.t) && gaps[k] <= 1.6 * usual) last = { ...w, t: last.t + w.t, a: last.a };
            else { out.push(last); last = { ...w }; }
        });
        out.push(last);
    }
    return out;
}

const joined = (ws: Word[], i: number, j: number) => ws.slice(i, j).map((w) => w.t).join(" ");
const bare = (s: string) => s.replace(/^[.'’-]+|[.'’-]+$/gu, "");

/** A word's first letters, by which a creator's last name is looked up: three, "ue" and "aa" read as "ü" and "å" are; a Han
 *  name's first character. */
function headOf(w: string): string {
    const f = wvAuthorLetters(w);
    return /^\p{Script=Han}/u.test(f) ? Array.from(f)[0] : f.replace(/([aou])e/g, "$1").replace(/aa/g, "a").slice(0, 3);
}

/** Does the page print the creator whole in the words i..i+k: first names then the last name, or the last name first. `m`: where
 *  the second part begins; `comma`: one ends the first part, so it is the last name. */
function printed(ws: Word[], p: WvAuthorName, i: number, m: number, k: number, comma: boolean): boolean {
    const one = joined(ws, i, i + m), two = joined(ws, i + m, i + k);
    return (!comma && wvAuthorFit(p, { last: bare(two), first: one }) === "fits") || wvAuthorFit(p, { last: bare(one), first: two }) === "fits";
}

/** One word: a Han name, or a creator who has one name only. */
function alone(w: Word, p: WvAuthorName): boolean {
    if (/\p{Script=Han}/u.test(w.t)) return wvAuthorFit(p, { last: w.t, first: "" }) === "fits";
    return !p.first.trim() && !/\s/.test(p.last.trim()) && wvAuthorFit(p, { last: bare(w.t), first: "" }) === "maybe";
}

/** Do the `k` words from `i` print the creator whole? `comma`: how many of them stand before the comma inside, -1 without one. */
function whole(ws: Word[], p: WvAuthorName, i: number, k: number, comma: number): boolean {
    if (k === 1 && alone(ws[i], p)) return true;
    for (let m = 1; m < k; m++) if ((comma < 0 || comma === m) && printed(ws, p, i, m, k, comma >= 0)) return true;
    return false;
}

/** The creators' names as the page prints them whole, wherever they are. */
function hitsOf(ws: Word[], people: readonly WvAuthorName[], chars: ArrayLike<WvByChar>): Hit[] {
    // Only a creator whose last name begins like a word at hand is compared: every one with every word took seconds.
    const byHead = new Map<string, number[]>(), firsts: Array<Set<string>> = [];
    people.forEach((p, who) => {
        const last = p.last.trim().split(LAST_WORDS).filter(Boolean), given = p.first.trim().split(LAST_WORDS).filter(Boolean);
        // A name may be printed in parts ("Mc Marlo"): its shorter beginnings too.
        for (const h of new Set(last.map(headOf).flatMap((x) => [x, x.slice(0, 2), x.slice(0, 1)]))) if (h) { const l = byHead.get(h); if (l) l.push(who); else byHead.set(h, [who]); }
        firsts.push(new Set(last.concat(given).map((w) => wvAuthorLetters(w)[0] || "")));
    });
    const ofOne = new Map<string, number[]>();
    people.forEach((p, who) => { const f = wvAuthorLetters(p.last); if (f.length === 1) ofOne.set(f, (ofOne.get(f) || []).concat(who)); });
    const at = ws.map((w) => (/^\p{L}\.?$/u.test(w.t) ? ofOne.get(wvAuthorLetters(w.t)) || NOBODY : byHead.get(headOf(w.t)) || NOBODY)), letter = ws.map((w) => wvAuthorLetters(w.t)[0] || "");
    const size = (w: Word) => Number(chars[w.a].fontSize) || Math.abs(Number(chars[w.a].rect[3]) - Number(chars[w.a].rect[1]));
    const out: Hit[] = [], sizes = ws.map(size);
    for (let i = 0; i < ws.length; i++) {
        let best: Hit | null = null, comma = -1;
        const near = new Set<number>();
        for (let k = 1; k <= FIRST_MAX + LAST_MAX && i + k <= ws.length; k++) {
            const before = k > 1 ? ws[i + k - 2] : null;
            // A word of the text, the title's larger print, the line below a name already whole: no more of this name.
            const w = ws[i + k - 1], big = sizes[i + k - 1] / sizes[i];
            if (APART.test(w.t) || (/^\p{Ll}/u.test(w.t) && !PARTICLES.has(w.t.toLowerCase())) || big > 1.35 || big < 0.7 || (best && w.line !== ws[best.j - 1].line)) break;
            if (before && before.cut) { if (!before.comma || comma >= 0) break; comma = k - 1; }
            for (const who of at[i + k - 1]) if (firsts[who].has(letter[i])) near.add(who);
            for (const who of near) {
                if (whole(ws, people[who], i, k, comma)) { best = { who, i, j: i + k, comma, line: ws[i].line, size: sizes[i + k - 1] }; break; }
            }
        }
        if (best) { out.push(best); i = best.j - 1; }
    }
    return out;
}

/** Lines below the title that are by it. */
const NEAR = 3;
/** Lines from the title to the first names, and from one line of names to the next (each author's address between): on 116 first
 *  pages 5 at most (second reader, 30 Dec 2026). Beyond it a line of names is the text's, a footnote's or a reference's ... */
const NEXT_NAMES = 10;
/** ... unless it stands right below the title all the same, late in the file's own order: so many times its height. */
const RIGHT_BELOW = 8;
function together(hits: Hit[], from: number, below: (h: Hit) => number): Hit[] {
    let at = from;
    return hits.filter((h) => { if (h.line - at <= NEXT_NAMES) { at = h.line; return true; } const d = below(h); return d > 0 && d <= RIGHT_BELOW; });
}
/** The names of one place: below the title, or right above it where the page prints more of them there (Acta Mechanica), or as
 *  many and those below are far (Experiments in Fluids: an address at the foot). */
function place(hits: Hit[], title: { from: number; to: number } | null, own: (line: number) => boolean, under: (h: Hit) => number, everyone: number): Hit[] {
    if (!title) return hits.length ? together(hits, hits[0].line, () => 0) : hits;
    const count = (l: Hit[]) => new Set(l.map((h) => h.who)).size, rest = hits.filter((h) => h.line > title.to), near = together(rest, title.to, under);
    // None near the title: the one far place that has them all (Nature's short papers: at the end, before the references).
    const last = !near.length && everyone > 1 && rest.length ? together(rest, rest[0].line, () => 0) : [], below = last.length && count(last) === everyone ? last : near;
    let top = title.from;
    while (top > 0 && own(top - 1)) top--;
    const above = hits.filter((h) => h.line >= top && h.line < title.from);
    const far = !below.length || below[0].line > title.to + NEAR;
    return count(above) > count(below) || (far && above.length && count(above) === count(below)) ? above : below;
}

/** The title's lines on the page, null when it is not there: lines whose words are the title's. */
function titleAt(ws: Word[], lines: number, title: string, chars: ArrayLike<WvByChar>): { from: number; to: number } | null {
    const words = (s: string) => s.split(/[\s\u2010-\u2015-]+/u).map(wvAuthorLetters).filter((w) => w.length > 1);
    const want = new Set(words(title));
    if (want.size < 2) return null;
    const got: Array<{ n: number; all: number; size: number }> = Array.from({ length: lines }, () => ({ n: 0, all: 0, size: 0 }));
    for (const w of ws) for (const p of words(w.t)) { const g = got[w.line]; g.all++; if (want.has(p)) g.n++; g.size = Math.max(g.size, Number(chars[w.a].fontSize) || 0); }
    // Runs of such lines: the one that holds most of the title, the larger print where two do.
    let best: { from: number; to: number } | null = null, score = 0;
    for (let i = 0; i < lines; i++) {
        let n = 0, k = i, size = 0;
        while (k < lines && got[k].all && got[k].n >= 0.7 * got[k].all) { n += got[k].n; size = Math.max(size, got[k].size); k++; }
        if (k === i) continue;
        const share = Math.min(1, n / want.size), s = share < 0.6 ? 0 : share + size / 10;
        if (s > score) { score = s; best = { from: i, to: k - 1 }; }
        i = k;
    }
    return best;
}

/** Each creator's name under the title of the page; none for a creator the page does not print so. `title`: the item's. `later`:
 *  a page after the first, where names without the title are a running head's. */
export function wvByline(chars: ArrayLike<WvByChar>, people: readonly WvAuthorName[], title: string, later = false): WvByName[] {
    if (!people.length || !chars.length) return [];
    const { words: ws, lines } = wordsOf(chars), all = hitsOf(ws, people, chars);
    if (!all.length) return [];
    // A line's letters that are no name's, and those that are.
    const names = Array.from({ length: lines }, () => 0), rest = names.slice(), inHit = new Uint8Array(ws.length);
    for (const h of all) for (let k = h.i; k < h.j; k++) inHit[k] = 1;
    ws.forEach((w, k) => { const n = wvAuthorLetters(w.t).length; if (inHit[k]) names[w.line] += n; else if (!JOINS.test(w.t) && !TITLES.test(w.t) && !/\p{Script=Han}/u.test(w.t)) rest[w.line] += n; });
    // The last line may go on with a group ("Dana Lostrel, and members of the drop team"): held by the line of names before it.
    const own = (l: number) => names[l] > 0 && rest[l] <= names[l];
    const at = titleAt(ws, lines, title, chars);
    // "D. Lostrel and K. Orvan, Trondheim, Norway" right below the title: the line begins with a name.
    const first = (l: number) => { const k = ws.findIndex((w) => w.line === l); return !!at && l > at.to && l <= at.to + 2 && k >= 0 && !!inHit[k]; };
    const holds = (h: Hit) => { for (let k = h.i; k < h.j; k++) if (!own(ws[k].line) && !first(ws[k].line) && !(own(ws[k].line - 1) && (!h.i || ws[h.i - 1].line < h.line))) return false; return true; };
    if (!at && later) return [];
    const mid = (k: number) => (Number(chars[k].rect[1]) + Number(chars[k].rect[3])) / 2, foot = at ? ws.find((w) => w.line === at.to) : undefined;
    // How far below the title's last line a name stands, in its own height.
    const under = (h: Hit) => (foot ? (mid(foot.a) - mid(ws[h.i].a)) / (Number(chars[ws[h.i].a].rect[3]) - Number(chars[ws[h.i].a].rect[1]) || 1) : 0);
    const good = place(all.filter(holds), at, own, under, later ? 0 : people.length);
    // Two creators of one last name and initial: in the page's order.
    const out: WvByName[] = [], done = new Set<number>();
    const top = Math.max(0, ...good.map((h) => h.size));
    for (const h of good) {
        let who = h.who;
        if (done.has(who)) { const twin = people.findIndex((p, k) => !done.has(k) && k > who && whole(ws, p, h.i, h.j - h.i, h.comma)); if (twin < 0) continue; who = twin; }
        if (h.size < 0.7 * top) continue;
        done.add(who);
        out.push({ who, rects: boxes(chars, ws[h.i].a, ws[h.j - 1].b), from: ws[h.i].a, to: ws[h.j - 1].b });
    }
    return out;
}

/** One box a line. */
function boxes(chars: ArrayLike<WvByChar>, a: number, b: number): number[][] {
    const out: number[][] = [];
    for (let i = a; i <= b; i++) {
        const ch = chars[i];
        if (!String(ch.c || "").trim() || ch.sup) continue;
        const r = [0, 1, 2, 3].map((k) => Number(ch.rect[k])), u = out[out.length - 1];
        if (u && Math.min(u[3], r[3]) - Math.max(u[1], r[1]) > 0.4 * (r[3] - r[1]) && r[0] > u[0] - 1) { u[0] = Math.min(u[0], r[0]); u[1] = Math.min(u[1], r[1]); u[2] = Math.max(u[2], r[2]); u[3] = Math.max(u[3], r[3]); }
        else out.push(r);
    }
    return out;
}
