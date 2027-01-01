// The names of a citation in the text against an entry's authors (author-year papers; out of cite-find.ts, authorcard361):
// a name's key, and whether the names written before a year are those an entry prints. Pure.
import { wvCbNorm } from "./cite-box";
import { PARTICLES } from "./cite-zones";

/** An entry's authors, as cite-find.ts reads them (WvCfParsed). */
interface Entry { authors: string[]; given?: string; printed?: string; small?: boolean; etAl: boolean }
/** The names before a year, the last author written first (cite-find.ts Group). */
interface Names { segs: Array<{ words: Name[] }>; etAl: boolean }
/** A word and its place in the page's text. `apart`: the next one is of another line or font, as after a title (wvCnApart). */
interface Name { w: string; a?: number; b?: number; apart?: true }
/** The page's text by character (cite-find.ts Stream). */
interface Page { pos: number[]; chs: Array<{ r: number[]; fn: string; line: number }> }

/** A name folded for comparison: small caps of the PUA (wvCbNorm), accents, case, and every
 *  mark that is no letter (hyphens, apostrophes, the soft hyphen of a joined line) gone. */
export function wvCnKey(s: string): string {
    return wvCbNorm(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}]/gu, "");
}

/** A name's core: its words without the particles before it ("van der Veen" -> "veen"),
 *  unless it is particles only ("Le"). */
export function wvCnCore(words: string[]): string {
    const ws = words.slice();
    while (ws.length > 1 && PARTICLES.has(ws[0].toLowerCase())) ws.shift();
    return wvCnKey(ws.join(""));
}

/** Does the entry print a particle with its first author's name (`key`): "van der Veen, J.", "Dana de Boer", "Veen, J. van der"? */
export function wvCnParticle(head: string, key: string): boolean {
    const ws = head.split(/[\s,;&]+/u), part = (w: string) => PARTICLES.has((w || "").toLowerCase());
    const at = ws.findIndex((w, i) => !part(w) && !!key && wvCnKey(w) !== "" && key.startsWith(wvCnKey(w)) && wvCnKey(ws.slice(i, i + 4).join("")).startsWith(key));
    return at > 0 && part(ws[at - 1]) || /^[^,]+,\s*(?:\p{Lu}\.[\s-]?)+\s*(?:v[ao]n|de|den|der|di|da|del|du|dos)(?!\p{L})/u.test(head);
}

/** The years of the citation whose names end before `p`: "Name 2020, 2021a", "Name 1982/2010", "Name [1982] 2010". */
export function wvCnYears(text: string, p: number): string[] {
    const run = /^(?:[([]?\s?(?:1[5-9]|20)\d\d(?!\p{N})[a-z]?(?:\s?,\s?[a-z](?!\p{L}))*\s?[)\]]?\s?[,/]?\s?)+/u.exec(text.slice(p, p + 60));
    return run ? run[0].match(/\d{4}/g) || [] : [];
}

/** A capitalised word before a name that is none of its own. */
const SENTENCE = /^(?:See|In|As|And|But|By|For|From|Since|While|Whereas|Although|Though|However|Following|According|To|Also|After|Before|Both|With|Like|Unlike|When|Where|If|Then|Thus|Hence|Here|Cf|Eg|The|Professor|Prof|Dr|Mr|Mrs|Ms|Sir|Nach|Bei|Laut|Von|Wie|Auch|Siehe|Vgl|Voir|Selon|Chez|Dans|Pour|Comme|Avec|Recently|Previously|Originally|Subsequently|Similarly|Finally|Notably|Interestingly|Specifically|Additionally|Consequently|Conversely|Moreover|Furthermore|Indeed|Instead|Later|Earlier|Likewise|Nevertheless|Nonetheless|Therefore|Still|Yet|So|Because|Once|Through|Under|Among|Against|Until|Unless|Whether|Seg[uú]n|Ver|Para|Como|Using|Per|Even|Only|Does|Did|Do|Is|Are|Was|Were|Has|Have|Had|Can|Could|Would|Should|Might|Given|This|That|These|Those|There|What|Which|Who|Why|How|At|On|Of|Upon|Within|Without|Between|Beyond|Despite|Besides|Contrary|Including|Considering|Regarding|Assuming|Extending|Applying|Our|Their|His|Its|Again|Often|Perhaps|Rather|Meanwhile|Otherwise|Alternatively|Accordingly)\.?$/u;
/** Where the whole name of an entry printed first name first begins in the one name of `g`: "Statistics Norland (2010)"; -1.
 *  Never before "et al.": "Dana Lostrel et al." is not what Dana Lostrel wrote alone. */
export function wvCnWhole(p: Entry, g: Names, k: number): number {
    const ws = k === 1 && p.printed && !g.etAl ? g.segs[0].words.map((x) => x.w) : [];
    return ws.findIndex((_w, j) => wvCnCore(ws.slice(j)) === p.printed);
}

/** `g` with the words marked that end a title, or a line of their own, above the name: "Previous Work", then "Lostrel (2010) showed it".
 *  The two are in other fonts, or far apart, or the name would still have stood on the line above. A name over two full lines is one. */
export function wvCnApart<G extends Names>(g: G, st: Page): G {
    const at = (t: number) => st.chs[st.pos[t]];
    /** The one font of a word's letters, "" where they have several (an accent's, a ligature's). */
    const font = (w: Name): string => {
        const f = at(w.a!) ? at(w.a!).fn : "";
        for (let t = w.a!; t < w.b!; t++) if (at(t) && at(t).fn !== f) return "";
        return f;
    };
    for (const { words } of g.segs) for (let j = 1; j < words.length; j++) {
        const x = at(words[j - 1].b! - 1), y = at(words[j].a!), end = at(words[j].b! - 1);
        if (!x || !y || !end) continue;
        const f = font(words[j - 1]), h = font(words[j]), next = st.chs[st.pos[words[j].b! - 1] + 1];
        // A title's font, and the name in that of the text after it: not "Kelly LOSTREL (2010)" in small capitals.
        if (!(f && h && f !== h && next && next.fn === h)) {
            // Not from the foot of one column to the head of the next.
            if (x.line === y.line || x.r[1] <= y.r[1] || x.r[2] <= y.r[0]) continue;
            const high = y.r[3] - y.r[1], gap = x.r[1] - y.r[3];
            let right = 0, below = Infinity;
            for (let i = st.pos[words[j].a!]; i < st.chs.length && st.chs[i].line <= y.line + 1; i++) {
                const r = st.chs[i].r;
                if (st.chs[i].line === y.line) right = Math.max(right, r[2]);
                else if (r[3] <= y.r[1] + 0.5 * high) below = Math.min(below, y.r[1] - r[3]);
            }
            // Far: farther than the text's own next line ("double spacing").
            if (!(gap >= 1.2 * high && gap > 1.3 * below) && (end.line !== y.line || x.r[2] + 0.5 * high + end.r[2] - y.r[0] > right)) continue;
        }
        words[j - 1].apart = true;
    }
    return g;
}

/** Do the first `k` names of `g` (from the year) agree with entry `p`: the position in the
 *  first author's words where the name starts (a suffix of them: "In Larvie"), or -1. */
export function wvCnAgrees(p: Entry, g: Names, k: number): number {
    const segs = g.segs;
    if (g.etAl) {
        if (k !== 1 || !(p.authors.length >= 3 || (p.etAl && p.authors.length >= 1))) return -1;
    }
    else if (p.authors.length !== k && !(p.etAl && p.authors.length < k && p.authors.length > 0) && !(k === 2 && p.given && wvCnCore(segs[0].words.map((x) => x.w)) === p.given)) return -1;
    for (let m = 1; m < k; m++) {
        if (m >= p.authors.length) break;
        if (wvCnCore(segs[k - 1 - m].words.map((x) => x.w)) !== p.authors[m]) return -1;
    }
    const ws = segs[k - 1].words.map((x) => x.w);
    for (let j = ws.length - 1; j >= 0; j--) {
        if (wvCnCore(ws.slice(j)) !== p.authors[0]) continue;
        // "von Lostrel (1991)" for "Lostrel, M.": the sentence's own word.
        while (p.small && j > 0 && PARTICLES.has(ws[j - 1].toLowerCase())) j--;
        // "Statistics Norland" is not "Health Norland": another first word is another office.
        if (p.printed && k === 1 && j > 0 && !g.etAl && !segs[0].words[j - 1].apart && /^\p{Lu}\p{Ll}/u.test(ws[j - 1]) && !SENTENCE.test(ws[j - 1]) && !(p.given || "").includes(wvCnKey(ws[j - 1]))) return -1;
        return j;
    }
    return -1;
}
