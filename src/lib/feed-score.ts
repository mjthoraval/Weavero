// Feeds: the pure parts of the relevance score (modules/feeds.ts; branch
// feeds, MJT 2026-11-22 "Ok for the feeds plan"). Nothing here touches Zotero:
// the module reads the library, these turn what it read into a score and its
// reasons. Published on `Zotero.Weavero.lib` for test/feeds.spec.js.
//
// The text closeness takes the rules of the tool behind a scored feed (a feed
// whose entries carry their own score lines, wvFdParseRadar): folded words with
// a light stemming plus adjacent-word bigrams, stopwords out, TF-IDF fitted on
// the library, cosine through an inverted index that skips the commonest terms.
// The same rules on both sides, so the two scores read alike.

import { wvRefCleanDOI, wvRefCompact } from "./ref-match";
import { CB_PARTICLES } from "./ref-citedby";
import { WV_ANY_TAG } from "./tag-re";

/** The weights, ONE table (MJT 2026-11-22: "Consolidate later based on the
 *  new features being developed"). A raw score is their sum; `half` is the
 *  raw score that reads Relevance 50 (the scored feed's own half point). */
export const WV_FD_WEIGHTS = {
    /** x the cosine to the user's closest own paper. */
    textOwn: 60,
    /** x the mean cosine of the TEXT_K closest papers of the library. */
    textLib: 80,
    /** per feed author who has papers in the library (at most AUTHOR_MAX),
     *  x min(1, log2(1 + n) / 3) for their n papers, / k when the feed's name
     *  fits k different people of the library (score fix 2). */
    author: 10,
    followed: 40,
    followedExtra: 10,
    /** A person whose citations the user watches (a citation alert) counts as a
     *  followed one: who watches someone finds them important (MJT 2026-12-19
     *  22:10, "ca compte de partout"). One person once, and the people of the two
     *  lists as one group: the first of either kind `followed` (or `cited`),
     *  each other one `followedExtra`. */
    cited: 40,
    /** The feed paper IS a paper the user watches (its DOI, or its title when
     *  one side has no DOI: wvFdWatchedIs). Once, however many lines name it. */
    watched: 40,
    /** x the cosine to the closest watched paper the libraries hold (as textOwn:
     *  a watched paper is one the user finds important, as their own). */
    textWatched: 60,
    alert: 25,
    alertExtra: 5,
    /** x log(1 + n) / log(1 + the most read journal's n). */
    journal: 12,
    half: 40,
};
export const WV_FD_TEXT_K = 5;
export const WV_FD_AUTHOR_MAX = 3;
/** Cosines below this say nothing (a shared common word). */
export const WV_FD_MIN_COSINE = 0.05;
/** A contribution below this many raw points is not given as a reason. */
export const WV_FD_MIN_REASON = 2;
/** A journal counts from this many papers in the library. */
export const WV_FD_MIN_JOURNAL = 2;

const STOPWORDS = new Set(("a about above across after again against all almost along also although am among an and another any "
    + "are around as at be because been before being below between both but by can could did do does doing "
    + "done down due during each either else etc even ever every few for from further had has have having he "
    + "her here hers him his how however i if in into is it its itself just less many may might more most "
    + "much must my near neither no nor not now of off often on once one only onto or other others otherwise "
    + "our ours out over own per perhaps rather same several shall she should since so some such than that "
    + "the their theirs them themselves then there thereby therefore these they this those though through "
    + "thus to too toward towards under unless until up upon us very via was we well were what whatever when "
    + "where whereas whether which while who whom whose why will with within without would yet you your "
    + "paper article study studies studied present presents presented report reports reported show shows "
    + "shown showed demonstrate demonstrates demonstrated investigate investigates investigated investigation "
    + "result results find finds found obtain obtained use used uses using based new novel propose proposed "
    + "approach method methods work works first second third two three four five also significant "
    + "significantly respectively various different furthermore moreover addition additionally finally "
    + "compared comparison effect effects analysis analyzed analysed observed observe provide provides "
    + "provided important considered consider including include includes key main case cases large small "
    + "high low higher lower increase increases increased decrease decreases decreased").split(" "));

/** Lower case, accents dropped, ligatures split (the scored feed's folding).
 *  Only the combining accents of Latin, Greek and Cyrillic go (U+0300-036F);
 *  the rest is composed again (NFC), so a kana keeps its voicing mark and a
 *  Hangul syllable stays one character (feeds-6). */
export function wvFdFold(s: any): string {
    return String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\u0131/g, "i").toLowerCase().normalize("NFC");
}

/** A journal's key: its folded words, of any script ("物理学报" kept: feeds-6). */
export function wvFdJournalKey(pub: unknown): string {
    return wvFdFold(pub).replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

/** A light stemming, the scored feed's own. */
export function wvFdStem(w: string): string {
    if (w.length <= 3) return w;
    if (w.endsWith("ies") && w.length > 4) w = w.slice(0, -3) + "y";
    else if (w.endsWith("sses")) w = w.slice(0, -2);
    else if (w.endsWith("s") && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
    for (const suf of ["ing", "ed"]) {
        if (w.endsWith(suf) && w.length - suf.length >= 4) {
            w = w.slice(0, -suf.length);
            if (/([bcdfghjkmnpqrtvwxy])\1$/.test(w)) w = w.slice(0, -1);
            break;
        }
    }
    if (w.endsWith("e") && w.length > 4) w = w.slice(0, -1);
    return w;
}

/** `s` without markup, entities and links. A journal feed's abstract is XHTML
 *  with image links (Journal of Fluid Mechanics: a graphical abstract, 156 of
 *  MJT's feed items), and some library abstracts are nothing but such a link
 *  (5 in MJT's My Library): their words -- "static", "cambridge", "content",
 *  "xmlns" -- made every such feed item "close" to those 5 papers (MJT
 *  2026-11-22, score fix 1). */
export function wvFdPlainText(s: any): string {
    const t = String(s || ""), end = t.lastIndexOf(">") + 1;
    // Tags up to the last ">" only: after it, each "<" would be read to the text's end for nothing.
    return (t.slice(0, end).replace(/<[!?][^>]*>/g, " ").replace(WV_ANY_TAG, " ") + t.slice(end))
        .replace(/&(?:[a-z][a-z0-9]*|#[0-9]+|#x[0-9a-f]+);/gi, " ")
        .replace(/(?:\b[a-z][a-z0-9+.-]{0,30}:)?\/\/[^\s"'<>]+/gi, " ")
        .replace(/\bwww\.[^\s"'<>]+/gi, " ")
        .replace(/\b(?:doi|urn):[^\s"'<>]+/gi, " ");
}

/** A character of a script written without spaces between words: Chinese,
 *  Japanese (kanji, kana, the prolonged-sound mark), Korean. */
const CJK_CHAR = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー]/u;
const isCjk = (t: string) => CJK_CHAR.test(t);
/** A word of the Latin script (digits allowed): the only ones stemmed. */
const LATIN_WORD = /^[\p{Script=Latin}\p{N}]+$/u;

/** The units of `text` as plain text, folded (feeds-6, review 2026-12-02: the
 *  words were [a-z][a-z0-9]*, so Chinese, Russian, Japanese and Greek gave no
 *  word at all and "5G" became "g", which "6G" matched too):
 *  - a run of letters, marks and digits of any script is a word, digits kept
 *    inside it ("5g", "h2o", "турбулентность");
 *  - a run of CJK characters is cut into its overlapping character BIGRAMS
 *    ("气泡动力" -> 气泡, 泡动, 动力; one character alone stays itself). These
 *    scripts put no space between words, so the run itself (a whole clause)
 *    would never meet another text, and a dictionary segmenter is out of reach
 *    here; bigrams are what search engines index CJK text by (Lucene's
 *    CJKAnalyzer): a two-character word -- most Chinese words -- is one bigram,
 *    and a longer word is found as its bigrams in a row. Korean, which spaces
 *    its phrases but glues particles to them, is cut the same way. */
function units(text: unknown): Array<{ cjk: boolean; t: string[] }> {
    const out: Array<{ cjk: boolean; t: string[] }> = [];
    const runs = wvFdFold(wvFdPlainText(text)).replace(/-/g, " ").match(/[\p{L}\p{M}\p{N}]+/gu) || [];
    for (const run of runs) {
        // The run's pieces: CJK characters (a mark stays with the one before it) or not.
        let piece = "", pieceCjk = false;
        const flush = () => {
            if (!piece) return;
            if (pieceCjk) {
                const ch = Array.from(piece);
                const bi: string[] = [];
                for (let i = 0; i + 1 < ch.length; i++) bi.push(ch[i] + ch[i + 1]);
                out.push({ cjk: true, t: bi.length ? bi : ch });
            }
            else out.push({ cjk: false, t: [piece] });
            piece = "";
        };
        for (const c of Array.from(run)) {
            const k = /\p{M}/u.test(c) && piece ? pieceCjk : isCjk(c);
            if (piece && k !== pieceCjk) flush();
            pieceCjk = k;
            piece += c;
        }
        flush();
    }
    return out;
}

/** A word stemmed when it is Latin; every other script as it is. */
const stemOf = (w: string) => (LATIN_WORD.test(w) ? wvFdStem(w) : w);

/** The words of `text`, folded, CJK runs as their bigrams (in text order). */
function words(text: any): string[] {
    const out: string[] = [];
    for (const u of units(text)) out.push(...u.t);
    return out;
}

/** A correction notice, not a paper: "<title> – CORRIGENDUM" (Cambridge),
 *  "Erratum: <title>" (APS), "Corrigendum to ..." (Elsevier), "Retraction Note:
 *  ..." / "Correction to: ..." (Springer), "Author Correction: ..." (Nature), "RETRACTED: ..." (Elsevier), "... (Erratum)". Its text is the paper's title and
 *  little else, so it is left out of the closeness (score fix 3). A title that
 *  merely begins with "Correction to “Stokes” drag" or "Retraction of ..." is physics (a film's retraction) and
 *  stays. */
export function wvFdIsNotice(title: any): boolean {
    const t = String(title || "").trim();
    if (!t) return false;
    // (No dash: a hyphen in a word, "self-correction"; an en dash between small letters, "prediction–correction".)
    const m = /(\s-\s*|-\s+|\s–\s*|–\s+|—\s*|–)(?:corrigendum|corrigenda|erratum|errata|retraction|addendum|correction|expression of concern)\s*$/i.exec(t);
    if (m && (m[1] !== "–" || /^\p{Lu}/u.test(m[0].slice(1)))) return true;
    if (/[([](?:corrigendum|corrigenda|erratum|errata)[)\]]$/i.test(t) || /^(?:corrigendum|corrigenda|erratum|errata|addendum|expression of concern)\b/i.test(t)) return true;
    return /^(?:retraction(?: note| notice)?|retracted(?: article)?|(?:(?:author|publisher)(?:['’]s)? )?correction|notice of retraction)\s*(?:(?:to\s*)?:|to\s*["“«‘'].*["”»’']\s*(?:[[(].*|,?\s*by\s.*)?\.?$)/i.test(t);
}

/** The text's terms: stemmed words without stopwords, then the adjacent-word
 *  bigrams (the scored feed's tokens). */
export function wvFdTokenize(text: any, bigrams = true): string[] {
    // A word: out when a stopword, a number, or under 3 characters -- unless it
    // mixes letters and digits ("2d", "5g": feeds-6). A CJK bigram is a term of
    // its own (a lone CJK character is too common to say anything); no word
    // bigram is made with one: the character bigrams already hold the order.
    const seq: Array<{ t: string; cjk: boolean } | null> = [];
    for (const u of units(text)) {
        if (u.cjk) { for (const t of u.t) seq.push(Array.from(t).length >= 2 ? { t, cjk: true } : null); continue; }
        const w = u.t[0];
        const short = Array.from(w).length < 3 && !(/\p{N}/u.test(w) && /\p{L}/u.test(w));
        seq.push(short || STOPWORDS.has(w) || /^\p{N}+$/u.test(w) ? null : { t: stemOf(w), cjk: false });
    }
    const terms = seq.flatMap((x) => (x ? [x.t] : []));
    if (bigrams) {
        for (let i = 0; i + 1 < seq.length; i++) {
            const a = seq[i], b = seq[i + 1];
            if (a && b && !a.cjk && !b.cjk && a.t !== b.t) terms.push(a.t + " " + b.t);
        }
    }
    return terms;
}

// ---- TF-IDF --------------------------------------------------------------------

/** A library's text index: document frequencies and an inverted index of the
 *  L2-normalised document vectors (terms in more than `limit` documents are
 *  left out of the postings, as the scored feed's tool does: their weight is
 *  small and they would dominate the cost). */
export interface WvFdCorpus {
    n: number;
    minDf: number;
    df: Map<string, number>;
    defIdf: number;
    limit: number;
    ids: number[];
    post: Map<string, { d: Int32Array; w: Float32Array }>;
}

export type WvFdVec = Map<string, number>;

function idfOf(c: { n: number; minDf: number; df: Map<string, number> }, term: string): number | null {
    const d = c.df.get(term);
    return d && d >= c.minDf ? Math.log((c.n + 1) / (d + 1)) + 1 : null;
}

/** The vector of `tokens` under the corpus' IDF; unknown terms count in the
 *  norm only (textsim.py `vector`). */
export function wvFdVector(c: { n: number; minDf: number; df: Map<string, number>; defIdf: number }, tokens: string[]): WvFdVec {
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    const vec: WvFdVec = new Map();
    let norm2 = 0;
    for (const [t, n] of tf) {
        const w = 1 + Math.log(n);
        const idf = idfOf(c, t);
        if (idf === null) { norm2 += (w * c.defIdf) ** 2; continue; }
        const v = w * idf;
        vec.set(t, v);
        norm2 += v * v;
    }
    if (norm2 <= 0) return new Map();
    const nm = Math.sqrt(norm2);
    for (const [t, v] of vec) vec.set(t, v / nm);
    return vec;
}

export function wvFdCosine(a: WvFdVec, b: WvFdVec): number {
    if (a.size > b.size) [a, b] = [b, a];
    let s = 0;
    for (const [t, v] of a) { const o = b.get(t); if (o) s += v * o; }
    return s;
}

/** Build the corpus of `docs` ([id, text]) in steps: the generator yields
 *  between pieces of work so the caller paces it (modules/feeds.ts
 *  `_wvFdSteps`), and returns the corpus. */
export function* wvFdCorpusSteps(docs: Array<[number, string]>): Generator<void, WvFdCorpus, void> {
    const toks: string[][] = [];
    const df = new Map<string, number>();
    for (let i = 0; i < docs.length; i++) {
        const t = wvFdTokenize(docs[i][1]);
        toks.push(t);
        for (const term of new Set(t)) df.set(term, (df.get(term) || 0) + 1);
        if (i % 64 === 63) yield;
    }
    const n = docs.length;
    // A small library keeps every term: with min 2, a library of a few dozen
    // papers keeps almost none.
    const minDf = n >= 200 ? 2 : 1;
    const c: WvFdCorpus = { n, minDf, df, defIdf: Math.log(n + 1) + 1, limit: Math.max(10, Math.floor(0.05 * n)), ids: docs.map((d) => d[0]), post: new Map() };
    const tmp = new Map<string, { d: number[]; w: number[] }>();
    for (let i = 0; i < n; i++) {
        for (const [term, w] of wvFdVector(c, toks[i])) {
            if ((df.get(term) || 0) > c.limit) continue;
            let p = tmp.get(term);
            if (!p) { p = { d: [], w: [] }; tmp.set(term, p); }
            p.d.push(i);
            p.w.push(w);
        }
        toks[i] = [];
        if (i % 64 === 63) yield;
    }
    let k = 0;
    for (const [term, p] of tmp) {
        c.post.set(term, { d: Int32Array.from(p.d), w: Float32Array.from(p.w) });
        if (++k % 2048 === 0) yield;
    }
    return c;
}

/** The corpus' documents closest to `vec`: [{ id, s }] best first (cosines
 *  over the indexed terms; `skip` ids left out). */
export function wvFdNeighbours(c: WvFdCorpus, vec: WvFdVec, k: number, skip?: Set<number>): Array<{ id: number; s: number }> {
    const acc = new Map<number, number>();
    for (const [term, w] of vec) {
        const p = c.post.get(term);
        if (!p) continue;
        for (let j = 0; j < p.d.length; j++) acc.set(p.d[j], (acc.get(p.d[j]) || 0) + w * p.w[j]);
    }
    const out: Array<{ id: number; s: number }> = [];
    for (const [d, s] of acc) { const id = c.ids[d]; if (!skip || !skip.has(id)) out.push({ id, s }); }
    out.sort((a, b) => b.s - a.s);
    return out.slice(0, k);
}

// ---- names ----------------------------------------------------------------------

/** A person's name as it is compared: the surname's letters (particles and
 *  hyphens kept together, "belmandezsarchez", "vanderwaals"), the initials of
 *  the given names ("mj") and the given names' parts ("mette", "jane"; an
 *  initial is a one-letter part). `written`: the parts as they stand, where capitals were read as initials (`named`). */
export interface WvFdName { last: string; inits: string; given?: string[]; written?: string[] }

// Letters of every script (feeds-6: "Иванов, Пётр" and 孙鹏宁 parsed to null).
const letters = (s: string) => wvFdFold(s).replace(/[^\p{L}\p{M}]+/gu, "");
/** The given names' parts: "Peng-Ning (孙鹏宁)" -> peng, ning; "T.-C." -> t, c. */
const givenParts = (given: string) => {
    const t = String(given || ""), end = t.lastIndexOf(")") + 1;
    return wvFdFold(t.slice(0, end).replace(/\([^)]*\)/g, " ") + t.slice(end)).match(/[\p{L}\p{M}]+/gu) || [];
};
const initialsOf = (given: string) => givenParts(given).map((w) => (/^./u.exec(w) || [""])[0]).join("");
/** A name written in CJK characters only: family name first, no initials to
 *  compare ("孙鹏宁", "孙 鹏宁", "孙, 鹏宁", or a creator { 孙, 鹏宁 }): the whole
 *  name is the key. */
const cjkName = (s: string): WvFdName | null => {
    const l = letters(s);
    return l && Array.from(l).every(isCjk) ? { last: l, inits: "", given: [] } : null;
};
/** The name of these two parts. Two or three capitals together beside a surname in small letters are initials ("Thoranel,
 *  MJ"), or a short name ("Quill, ADA"): `written` keeps it; in "THORANEL, BO" there is no telling. */
const named = (sur: string, given: string): WvFdName | null => {
    const last = letters(sur), g = /\p{Ll}/u.test(sur) ? given.replace(/(?<![\p{L}\p{M}.'’-])\p{Lu}{2,3}(?![\p{L}\p{M}.'’-])/gu, (m) => Array.from(m).join(" ")) : given;
    return last ? { last, inits: initialsOf(g), given: givenParts(g), ...(g === given ? {} : { written: givenParts(given) }) } : null;
};
const hasFull = (n: WvFdName) => !!(n.given && n.given.some((p) => p.length > 1));

/** Two written-out given names of one person: the same letters ("Tianying",
 *  "Tian-Ying"), or the same parts where both are written out, an initial
 *  agreeing with a part, and nothing more on the longer side than initials
 *  ("Dorvin" and "Dorvin J."; never "Tian" and "Tian-Ying", "Kai" and
 *  "Kai-Jian": score fix 2). */
function sameGiven(a: string[], b: string[]): boolean {
    if (a.join("") === b.join("")) return true;
    const [s, l] = a.length <= b.length ? [a, b] : [b, a];
    for (let i = 0; i < s.length; i++) {
        const x = s[i], y = l[i];
        if (x.length > 1 && y.length > 1 ? x !== y : x[0] !== y[0]) return false;
    }
    return l.slice(s.length).every((p) => p.length === 1);
}

/** "Last, First", "Last, F. M.", "First Middle Last", "F. Last" (a lower-case
 *  particle before the surname belongs to it: "Johannes van der Waals"). */
export function wvFdNameParse(s: any): WvFdName | null {
    const t = String(s || "").replace(/\s+/g, " ").trim();
    if (!t) return null;
    const cn = cjkName(t);
    if (cn) return cn;
    const comma = t.indexOf(",");
    if (comma >= 0) {
        const [g, sur] = particlesToSurname(t.slice(comma + 1), t.slice(0, comma));
        return named(sur, g);
    }
    const ws = t.split(" ");
    let i = ws.length - 1;
    while (i > 0 && /^\p{Ll}/u.test(ws[i - 1]) && !/\.$/.test(ws[i - 1])) i--;
    return named(ws.slice(i).join(""), ws.slice(0, i).join(" "));
}

/** A Zotero creator ({ lastName, firstName } or a one-field name). */
export function wvFdCreatorName(c: { lastName?: string; firstName?: string; name?: string } | null): WvFdName | null {
    if (!c) return null;
    if (c.firstName) {
        const cn = cjkName((c.lastName || "") + c.firstName);
        if (cn) return cn;
        const [g, sur] = particlesToSurname(c.firstName, c.lastName || "");
        return named(sur, g);
    }
    return wvFdNameParse(c.lastName || c.name || "");
}

/** A given name's trailing lower-case particles moved to the surname:
 *  ("Devrin van der", "Meld") -> ("Devrin", "van der Meld"). Zotero's feed
 *  reader splits a name without a comma at its LAST space (feedReader.js
 *  cleanAuthor), so a feed's "Devrin van der Meld" arrives as first name
 *  "Devrin van der", last name "Meld" (feeds-7, review 2026-12-02). The
 *  particles are References' list (ref-citedby.ts CB_PARTICLES), of two
 *  letters or more: a lower-case one-letter word is more likely an initial. */
function particlesToSurname(given: string, last: string): [string, string] {
    const ws = String(given || "").trim().split(/\s+/).filter((w) => w);
    let i = ws.length;
    while (i > 0 && /^\p{Ll}{2,}$/u.test(ws[i - 1]) && CB_PARTICLES.has(wvFdFold(ws[i - 1]))) i--;
    if (i === ws.length) return [given, last];
    return [ws.slice(0, i).join(" "), ws.slice(i).join(" ") + " " + last];
}

/** `n` with its last one or two written-out given names taken into the
 *  surname: the compound surnames a feed split at their last space ("Gabriel
 *  García" / "Márquez" -> "garciamarquez", given "gabriel"; feeds-7). Without
 *  `n` itself; none for initials or a CJK name. */
function surnameVariants(n: WvFdName): WvFdName[] {
    const g = n.written || n.given || [];
    const out: WvFdName[] = [];
    for (let k = 1; k <= 2 && k <= g.length; k++) {
        const moved = g.slice(g.length - k);
        if (moved.some((p) => p.length < 2)) break;
        const rest = g.slice(0, g.length - k);
        out.push({ last: moved.join("") + n.last, inits: rest.map((p) => (/^./u.exec(p) || [""])[0]).join(""), given: rest });
    }
    return out;
}

/** `n` and the compound surnames it may hide (surnameVariants): the author
 *  table keys a feed author is looked up under (modules/feeds.ts). */
export function wvFdNameVariants(n: WvFdName | null): WvFdName[] {
    return n ? [n, ...surnameVariants(n)] : [];
}

/** The same person: the same surname -- or the same once one side's last
 *  written-out given names join its surname, either way round (a compound
 *  surname a feed split, feeds-7); given names that are the same where both
 *  are written out (`sameGiven`), else initials that agree as far as both go
 *  ("M." and "M.-J."; none on either side is no objection). Matching on
 *  surname and initials alone took "Gao, Tian" and "Gao, Tong" for "Gao,
 *  Tian-Ying" (MJT 2026-11-22). */
export function wvFdNameMatches(a: WvFdName | null, b: WvFdName | null): boolean {
    if (!a || !b) return false;
    if (a.last === b.last) return sameHolder(a, b);
    for (const v of surnameVariants(a)) if (v.last === b.last && sameHolder(v, b)) return true;
    for (const v of surnameVariants(b)) if (v.last === a.last && sameHolder(a, v)) return true;
    return false;
}

/** The readings of `n` beside `other`: as written, and capitals as initials -- not where they begin the one given name of
 *  `other` ("AB", "Abel"). */
function readings(n: WvFdName, other: WvFdName): WvFdName[] {
    if (!n.written) return [n];
    const as: WvFdName = { last: n.last, inits: n.written.map((p) => (/^./u.exec(p) || [""])[0]).join(""), given: n.written };
    const one = (other.written || other.given || []), w = n.written.join("");
    return one.length === 1 && one[0].length > w.length && one[0].startsWith(w) ? [as] : [as, n];
}

/** Two names of one surname: their given names agree (wvFdNameMatches). */
const sameHolder = (a: WvFdName, b: WvFdName): boolean => readings(a, b).some((x) => readings(b, a).some((y) => agree(x, y)));
function agree(a: WvFdName, b: WvFdName): boolean {
    if (!a.inits || !b.inits) return true;
    if (hasFull(a) && hasFull(b)) return sameGiven(a.given as string[], b.given as string[]);
    const n = Math.min(a.inits.length, b.inits.length);
    return a.inits.slice(0, n) === b.inits.slice(0, n);
}

/** The written-out given name of `n` ("" when only initials): the key one
 *  person's variants share in the library's author table. */
export function wvFdGivenKey(n: WvFdName | null): string {
    return n && hasFull(n) ? (n.given as string[]).join("") : "";
}

/** The key the library's author table uses: surname and first initial. */
export function wvFdNameKey(n: WvFdName | null): string {
    return n ? n.last + "|" + (n.inits[0] || "") : "";
}

// ---- keyword alerts --------------------------------------------------------------

/** An alert: every word present, every "quoted phrase" present as it is
 *  written, no -excluded word and no -"excluded phrase" (`notPhrases`: a
 *  quoted phrase, a hyphenated word or a CJK run, excluded only where its
 *  words stand in a row). Words are compared folded and stemmed, so
 *  "bubble" finds "bubbles". */
export interface WvFdAlert { q: string; words: string[]; phrases: string[][]; not: string[]; notPhrases: string[][] }

const stemWords = (s: string) => words(s).map(stemOf);

/** An alert's words: a CJK run is a PHRASE of its bigrams ("机器学习" -> 机器,
 *  器学, 学习 in a row: the word itself, wherever a text has it); every other
 *  word stemmed when Latin (feeds-6). */
export function wvFdAlertParse(q: any): WvFdAlert {
    const a: WvFdAlert = { q: String(q || "").trim(), words: [], phrases: [], not: [], notPhrases: [] };
    // An exclusion is ONE thing, whatever its words: -"large eddy" excludes the
    // phrase, -non-newtonian the hyphenated word. Each word went into `not` on its
    // own, so "Turbulence in a large pipe" and "Drop impact on a Newtonian liquid"
    // were rejected (review 2026-12-02, feeds-10).
    const exclude = (p: string[]) => {
        if (p.length === 1) a.not.push(p[0]);
        else if (p.length) a.notPhrases.push(p);
    };
    const rx = /(-?)"([^"]*)"|(-?)(\S+)/g;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(a.q))) {
        if (m[2] !== undefined) {
            const p = stemWords(m[2]);
            if (!p.length) continue;
            if (m[1]) exclude(p);
            else if (p.length === 1) a.words.push(p[0]);
            else a.phrases.push(p);
        }
        else if (m[3]) exclude(stemWords(m[4]));
        else {
            for (const u of units(m[4])) {
                const p = u.t.map(stemOf);
                if (p.length === 1) a.words.push(p[0]);
                else a.phrases.push(p);
            }
        }
    }
    return a;
}

/** Does the word sequence `seq` hold `p`'s words in a row? */
function seqHas(seq: string[], p: string[]): boolean {
    for (let i = 0; i + p.length <= seq.length; i++) {
        let ok = true;
        for (let j = 0; j < p.length && ok; j++) ok = seq[i + j] === p[j];
        if (ok) return true;
    }
    return false;
}

/** A text split for the alerts, once for all of them: splitting is nearly all the work of a match
 *  (10 alerts on 2,331 abstracts: 8.9 s, rev-feeds 3, 2026-12-23). */
export interface WvFdAlertText { seq: string[]; set: Set<string> }
export function wvFdAlertText(text: string): WvFdAlertText {
    const seq = stemWords(text);
    return { seq, set: new Set(seq) };
}

/** Does `text` (or a text already split) satisfy the alert? An alert with nothing to find matches nothing. */
export function wvFdAlertMatches(a: WvFdAlert, text: string | WvFdAlertText): boolean {
    if (!a || (!a.words.length && !a.phrases.length)) return false;
    const { seq, set } = typeof text === "object" ? text : wvFdAlertText(text);
    // A one-character CJK word is inside a text's bigrams, not one of them.
    const cjk1 = (w: string) => isCjk(w) && Array.from(w).length === 1;
    const has = (w: string) => set.has(w) || (cjk1(w) && seq.some((t) => t.includes(w)));
    if (a.not.some(has)) return false;
    if ((a.notPhrases || []).some((p) => seqHas(seq, p))) return false;
    if (!a.words.every(has)) return false;
    return a.phrases.every((p) => seqHas(seq, p));
}

/** An alert as the user types it (the live line under the alert box, DEC-48 Q8): `quote` when a
 *  quotation mark is not closed, `nothing` when only exclusions are left (it would match
 *  nothing), `empty` for an empty box; else the parsed alert. */
export interface WvFdAlertCheck { ok: boolean; alert: WvFdAlert | null; why: "" | "empty" | "quote" | "nothing" }

export function wvFdAlertCheck(q: string): WvFdAlertCheck {
    const t = String(q || "").trim();
    if (!t) return { ok: false, alert: null, why: "empty" };
    if ((t.match(/"/g) || []).length % 2) return { ok: false, alert: null, why: "quote" };
    const alert = wvFdAlertParse(t);
    if (!alert.words.length && !alert.phrases.length) return { ok: false, alert: null, why: "nothing" };
    return { ok: true, alert, why: "" };
}

// ---- Watch for Citations on an item (DEC-48 Q12) ----------------------------------

const wsNorm = (s: string) => String(s || "").replace(/\s+/g, " ").trim();
/** A DOI as written in a watched line: a doi.org address or a "doi:" prefix taken off, lower case. */
const doiTok = (s: string) => s.toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "").replace(/^doi:/, "");

/** The watched-papers line an item adds: its DOI then its title, as the list's own lines are written. */
export function wvFdWatchedLine(doi: string, title: string): string {
    return [wsNorm(doi), wsNorm(title)].filter(Boolean).join(" ");
}

/** Where the item is in the watched papers: the first line holding its DOI as a whole word (any case), or
 *  reading as its title (alone, or after a DOI, when the item has none: a line of another DOI is another paper,
 *  a preprint and its article); -1 when none. */
export function wvFdWatchedAt(lines: string[], doi: string, title: string): number {
    const d = doiTok(wsNorm(doi));
    const t = wsNorm(title).toLowerCase();
    for (let i = 0; i < lines.length; i++) {
        const l = wsNorm(lines[i]).toLowerCase();
        if (!l) continue;
        const toks = l.split(" ");
        if (d && toks.some((x) => doiTok(x) === d)) return i;
        if (t && (l === t || (!d && doiTok(toks[0]).startsWith("10.") && toks.slice(1).join(" ") === t))) return i;
    }
    return -1;
}

/** The watched lines without any that names the paper, by either rule (wvFdWatchedAt, wvFdWatchedIs): it can stand
 *  in two, its DOI line and a title line an imported alerts file brought (review 2026-12-27). */
export function wvFdWatchedWithout(lines: string[], doi: string, title: string): string[] {
    return lines.filter((l) => wvFdWatchedAt([l], doi, title) < 0 && wvFdWatchedIs([l], doi, title) === null);
}

/** A watched line's DOI (cleaned) and its title compacted as the libraries' titles are
 *  (ref-match.ts wvRefCompact: the key of FdIndex.byTitle), "" for none. */
export function wvFdWatchedKeys(line: string): { doi: string; title: string } {
    const w = watchedParts(line);
    return { doi: w.doi, title: wvRefCompact(w.label) };
}

/** A title this long (compacted) at least is one paper's (feeds.ts TITLE_MIN): a short one
 *  ("Editorial", "Reply") names many. */
export const WV_FD_TITLE_MIN = 20;

/** The watched line a paper IS, or null: the same DOI; else, when one side has no DOI, the same
 *  title (compacted, WV_FD_TITLE_MIN long at least). Two DOIs that differ are two papers, as for
 *  the library's own copies (wvFdOwnCopies, feeds-11): a watched preprint with a DOI of its own is
 *  not its journal version. The first line that is it: two lines of one paper count once. */
export function wvFdWatchedIs(lines: string[], doi: string, title: string): string | null {
    const d = wvRefCleanDOI(doi || "");
    const t = wvRefCompact(title || "");
    for (const line of lines) {
        const k = wvFdWatchedKeys(line);
        if (d && k.doi) { if (d === k.doi) return line; continue; }
        if (t.length >= WV_FD_TITLE_MIN && k.title === t) return line;
    }
    return null;
}

/** The watched lines, a line that is the same paper as an earlier one left out (wvFdWatchedIs;
 *  the first line kept, with the title a later one adds to a DOI alone, or the DOI it adds to a title; the joined line again). */
export function wvFdWatchedUnique(lines: string[]): string[] {
    const out: string[] = [];
    for (let line of lines) {
        let at = out.length;
        for (;;) {
            const k = watchedParts(line), same = wvFdWatchedIs(out, k.doi, k.label);
            if (same === null) { out.splice(at, 0, line); break; }
            const s = watchedParts(same), i = out.indexOf(same);
            line = (!s.doi && k.doi) || (!s.label && k.label) ? wvFdWatchedLine(s.doi || k.doi, s.label || k.label) : same;
            out.splice(i, 1);
            at = Math.min(at, i);
        }
    }
    return out;
}

// ---- the library's own copies of a feed paper ------------------------------------

/** The library items that are this feed paper ("Already in your library"):
 *  those of its DOI, else those of its title -- but never by title a library
 *  item with a DOI when the feed paper has another one: two DOIs that differ
 *  are two papers. A recurring title ("Acknowledgment of Reviewers") in the
 *  library marked every later issue's as owned, and the Not In Your Library
 *  chip hid them (review 2026-12-02, feeds-11). A preprint without a DOI, on
 *  either side, keeps the title fallback. `doi` and `title` are the keys the
 *  maps use (cleaned DOI, compacted title; "" for none); `doiOf` gives a
 *  library item's DOI key. */
export function wvFdOwnCopies(doi: string, title: string, byDOI: Map<string, number[]>, byTitle: Map<string, number[]>, doiOf: Map<number, string>): number[] {
    const d = doi ? byDOI.get(doi) || [] : [];
    if (d.length || !title) return d;
    const t = byTitle.get(title) || [];
    return doi ? t.filter((id) => !doiOf.get(id)) : t;
}

// ---- a scored feed's two lines ----------------------------------------------------

/** What a scored feed entry's abstract starts with (grammar v1): line 1
 *  "Relevance <score> · <reason> · ...", for people; line 2 "radar: v1
 *  key=value,value ...", for machines; then the abstract. */
export interface WvFdRadar { score: number; reasons: string[]; fields: Record<string, string[]>; abstract: string }

const RADAR_ITEM = /^(?:[A-Za-z0-9\-._~]|%[0-9A-Fa-f]{2})+$/;

/** The ONE parser of the format, to its documented grammar ("The feed (for
 *  Weavero)"):
 *    content = line1 LF line2 LF [ LF abstract ]
 *    line1   = "Relevance " score *( " · " segment )   ; score 1*2DIGIT, 0..99
 *    line2   = "radar: v1" *( SP key "=" item *( "," item ) )
 *    item    = 1*( ALPHA / DIGIT / "-" / "." / "_" / "~" / pct-encoded )
 *  Unknown keys are kept (and ignored by the score); a field whose value is not
 *  of the grammar is dropped. The text is taken as Zotero stores it (the
 *  content through XMLSerializer: & < > as entities) or raw. One tolerance of
 *  Weavero's own, outside the grammar: lines run together (a feed reader that
 *  dropped the line breaks) -- the machine line then ends at its last
 *  key=value. Null for any other abstract. */
export function wvFdParseRadar(text: any): WvFdRadar | null {
    if (!text) return null;
    const t = String(text).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/^\s+/, "");
    const m = /^Relevance (\d{1,2})(?= · |\s|$)/.exec(t);
    if (!m) return null;
    const at = t.indexOf("radar: v1");
    if (at < 0) return null;
    const line1 = t.slice(0, at).trim();
    if (/\n/.test(line1)) return null;
    const parts = line1.split(" · ");
    if (parts[0].trim() !== "Relevance " + m[1]) return null;
    const rest = t.slice(at + "radar: v1".length);
    let line2 = "", after = "";
    const nl = rest.indexOf("\n");
    if (nl >= 0) { line2 = rest.slice(0, nl); after = rest.slice(nl + 1); }
    else {
        const toks = rest.split(" ");
        let i = 0;
        const kept: string[] = [];
        for (; i < toks.length; i++) {
            if (toks[i] === "") continue;
            if (/^[a-z_]+=\S+$/.test(toks[i])) kept.push(toks[i]);
            else break;
        }
        line2 = kept.join(" ");
        after = toks.slice(i).join(" ");
    }
    const fields: Record<string, string[]> = {};
    for (const tok of line2.trim().split(/\s+/)) {
        const f = /^([a-z_]+)=(.+)$/.exec(tok);
        if (!f) continue;
        const items = f[2].split(",");
        if (!items.every((x) => RADAR_ITEM.test(x))) continue;
        fields[f[1]] = items.map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    }
    return {
        score: Math.max(0, Math.min(99, Number(m[1]))),
        reasons: parts.slice(1).map((s) => s.trim()).filter((s) => s),
        fields,
        abstract: after.trim(),
    };
}

// ---- what a score reads, and when to read it again ------------------------------------

/** What the scores read of one item (modules/feeds.ts FdDoc). */
export interface WvFdDocData { lib: number; key: string; title: string; abs: string; doi: string; pub: string; cr: Array<{ lastName: string; firstName: string }> }

/** A print of exactly what the score reads of an item -- its library, key,
 *  title, abstract, DOI, journal and creators; not its tags, date, notes,
 *  attachments or annotations: a change elsewhere moves no score (feeds-2,
 *  review 2026-12-02: a highlight in a PDF rebuilt the whole index). */
export function wvFdDocPrint(d: WvFdDocData): string {
    const s = [d.lib, d.key, d.title, d.abs, d.doi, d.pub].concat(d.cr.map((c) => c.lastName + "\u0002" + c.firstName)).join("\u0001");
    let h = 2166136261, h2 = 5381;
    for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        h = Math.imul(h ^ c, 16777619) >>> 0;
        h2 = (Math.imul(h2, 33) + c) >>> 0;
    }
    return s.length.toString(36) + "." + h.toString(36) + "." + h2.toString(36);
}

/** When a check of library changes is due: `delay` after the LAST change
 *  (`now`), but never more than `max` after the first one (`first`) of the
 *  run, so a sync that goes on for an hour still gets its scores (feeds-2:
 *  the first change's time was kept, against "a minute after the last"). */
export function wvFdDueAt(now: number, first: number, delay: number, max: number): number {
    return Math.max(now, Math.min(now + delay, (first || now) + max));
}

// ---- the score -------------------------------------------------------------------

/** The relevance, as the scored feed's tool computes it: 0..99, monotone in the raw score. */
export function wvFdRelevance(raw: number, half: number): number {
    if (!(raw > 0)) return 0;
    return Math.min(99, Math.round(100 * raw / (raw + half)));
}

export interface WvFdSignals {
    own?: { s: number; id: number } | null;
    /** s: the mean closeness of the TEXT_K closest; n: how many of the 10
     *  closest pass MIN_COSINE; id, best: the closest one and its closeness. */
    lib?: { s: number; n: number; id?: number; best?: number } | null;
    /** n: their papers in the library; k: the different people the name fits. */
    authors?: Array<{ name: string; n: number; k?: number }>;
    followed?: string[];
    /** The citation-alert persons among the authors who are not followed (wvFdCitedIn). */
    cited?: string[];
    /** The watched line this feed paper is (wvFdWatchedIs), or none. */
    watched?: string | null;
    /** The closest watched paper of the libraries (id) and its closeness; never one of
     *  the feed paper's own copies, nor the watched paper it is. */
    watchedNear?: { s: number; id: number } | null;
    alerts?: string[];
    journal?: { name: string; n: number; share: number } | null;
    radar?: WvFdRadar | null;
    /** What the paper's words gave when its abstract was at hand (wvFdScore's `text`), instead of `own`, `lib`,
     *  `watchedNear` and `alerts`. */
    text?: number;
}

/** The reasons read in a paper's words, title and abstract; the others are of its authors, its journal and what it is. */
const TEXT_REASONS = new Set(["own", "lib", "watchedNear", "alert"]);

/** A reason, kept as data (the section words it in the UI's language):
 *  k = "radar" (t: the feed's own words), "own" (id: the paper), "lib" (n),
 *  "author" (names), "followed" (names), "cited" (names: citation alerts), "watched" (q: the
 *  watched line the paper is), "watchedNear" (id: the watched paper, s), "alert" (q),
 *  "journal" (name, n). */
export interface WvFdReason { k: string; w: number; t?: string; id?: number; n?: number; s?: number; names?: string[]; q?: string[]; name?: string }

/** How close the closest library paper is, in words (score fix 4): the cosine
 *  of the two texts. Bounds from MJT's 2,331 feed items against his 17,933-item
 *  library (2026-11-22, citations.16): median 0.107, 75th percentile 0.138, 90th
 *  0.174, 97th 0.229 -- "very close" about the top 3 %, "close" the next 22 %.
 *  The first guess (0.35 / 0.2) said "loosely" for 94 %. */
export const WV_FD_NEAR_LEVELS = { strong: 0.22, moderate: 0.14 };
export function wvFdNearLevel(s: number): "strong" | "moderate" | "weak" {
    return s >= WV_FD_NEAR_LEVELS.strong ? "strong" : s >= WV_FD_NEAR_LEVELS.moderate ? "moderate" : "weak";
}

/** The score and its reasons, strongest first. A scored feed's entry keeps its
 *  own score and its reasons come first; the local ones follow, without
 *  repeating what the radar already says (a followed author, an alert). `text`: the part of `raw` that the paper's
 *  words gave, kept for a paper whose abstract is not (Citing Papers, relsort141). */
export function wvFdScore(sig: WvFdSignals, W = WV_FD_WEIGHTS): { score: number; raw: number; text: number; reasons: WvFdReason[] } {
    const rs: WvFdReason[] = [];
    if (sig.own && sig.own.s >= WV_FD_MIN_COSINE) rs.push({ k: "own", w: W.textOwn * sig.own.s, id: sig.own.id });
    if (sig.lib && sig.lib.s > 0) rs.push({ k: "lib", w: W.textLib * sig.lib.s, n: sig.lib.n, id: sig.lib.id, s: sig.lib.best });
    const au = (sig.authors || []).slice(0, WV_FD_AUTHOR_MAX);
    if (au.length) rs.push({ k: "author", w: au.reduce((a, x) => a + W.author * Math.min(1, Math.log2(1 + x.n) / 3) / Math.max(1, x.k || 1), 0), names: au.map((x) => x.name) });
    const fo = sig.followed || [];
    if (fo.length) rs.push({ k: "followed", w: W.followed + W.followedExtra * (fo.length - 1), names: fo.slice() });
    // The citation-alert people join the followed ones as one group: never a second
    // full weight for a second list (the caller has taken out who is followed).
    const ci = sig.cited || [];
    if (ci.length) rs.push({ k: "cited", w: fo.length ? W.followedExtra * ci.length : W.cited + W.followedExtra * (ci.length - 1), names: ci.slice() });
    if (sig.watched) rs.push({ k: "watched", w: W.watched, q: [sig.watched] });
    // One library paper gives one closeness: the user's own paper that is also watched
    // counts as their own, never twice.
    const wn = sig.watchedNear;
    const ownOn = !!(sig.own && sig.own.s >= WV_FD_MIN_COSINE);
    if (wn && wn.s >= WV_FD_MIN_COSINE && !(ownOn && sig.own && sig.own.id === wn.id)) rs.push({ k: "watchedNear", w: W.textWatched * wn.s, id: wn.id, s: wn.s });
    const al = sig.alerts || [];
    if (al.length) rs.push({ k: "alert", w: W.alert + W.alertExtra * (al.length - 1), q: al.slice() });
    if (sig.journal && sig.journal.share > 0) rs.push({ k: "journal", w: W.journal * sig.journal.share, name: sig.journal.name, n: sig.journal.n });
    const text = sig.text ?? rs.reduce((a, r) => a + (TEXT_REASONS.has(r.k) ? r.w : 0), 0);
    const raw = rs.reduce((a, r) => a + r.w, 0) + (sig.text ?? 0);
    rs.sort((a, b) => b.w - a.w);
    let local = rs.filter((r) => r.w >= WV_FD_MIN_REASON);
    if (!local.length && rs.length) local = [rs[0]];
    const rd = sig.radar;
    if (!rd) return { score: wvFdRelevance(raw, W.half), raw, text, reasons: local };
    const said = rd.reasons.join(" · ").toLowerCase();
    const has = (k: string) => !!(rd.fields[k] && rd.fields[k].length);
    local = local.filter((r) => !(r.k === "followed" && (has("followed") || said.includes("followed")))
        && !(r.k === "alert" && (has("alert") || said.includes("alert"))));
    return { score: rd.score, raw, text, reasons: rd.reasons.map((t) => ({ k: "radar", w: 1e6, t } as WvFdReason)).concat(local) };
}

// ---- the lists: Scholar alert lists and alerts files in, an alerts file out ----------

/** The alerts file's stamp (its "format"): "alerts/1", alone or after one
 *  prefix segment ("<tool>/alerts/1"); any other stamp is not an alerts file.
 *  The stamp of the file written over is kept, so the tool that owns the file
 *  still reads it; a new file gets WV_FD_ALERTS_FORMAT. */
export const WV_FD_ALERTS_FORMAT = "alerts/1";
export const WV_FD_ALERTS_FORMAT_RX = /^(?:[a-z0-9._-]+\/)?alerts\/1$/i;

/** `doc` is an alerts file: an object whose stamp WV_FD_ALERTS_FORMAT_RX accepts. */
export function wvFdIsAlertsDoc(doc: any): boolean {
    return !!doc && typeof doc === "object" && typeof doc.format === "string" && WV_FD_ALERTS_FORMAT_RX.test(doc.format);
}

/** MJT's Google Scholar alert lists ({ source, alerts: [{ target: "author" |
 *  "paper", name, type, ... }] }): an author's new articles -> followed
 *  authors; an author's new citations -> the citation alerts for a person; a
 *  paper's new citations -> the watched papers. Only `target`, `type` and `name` are read: nothing else of the file
 *  (its accounts) goes anywhere. */
export function wvFdImportAlerts(doc: any): { followed: string[]; citedPersons: string[]; watched: string[]; alerts: string[] } {
    const out = { followed: [] as string[], citedPersons: [] as string[], watched: [] as string[], alerts: [] as string[] };
    // An alerts file: its enabled entries.
    if (wvFdIsAlertsDoc(doc)) {
        const on = (key: string) => (Array.isArray(doc[key]) ? doc[key] : []).filter((e: any) => e && typeof e === "object" && e.enabled !== false);
        const txt = (v: any) => String(v || "").replace(/\s+/g, " ").trim();
        for (const e of on("followed_authors")) if (txt(e.name)) out.followed.push(txt(e.name));
        for (const e of on("cited_people")) if (txt(e.name)) out.citedPersons.push(txt(e.name));
        for (const e of on("watched_works")) { const l = [txt(e.doi), txt(e.label)].filter((x) => x).join(" "); if (l) out.watched.push(l); }
        for (const e of on("keyword_alerts")) if (txt(e.query)) out.alerts.push(txt(e.query));
        return out;
    }
    const list = doc && Array.isArray(doc.alerts) ? doc.alerts : Array.isArray(doc) ? doc : [];
    for (const a of list) {
        if (!a || typeof a !== "object") continue;
        const name = String(a.name || "").replace(/\s+/g, " ").trim();
        if (!name) continue;
        const target = String(a.target || "").toLowerCase();
        const type = String(a.type || "").toLowerCase();
        if (target === "paper") out.watched.push(name);
        else if (target === "author") (type.includes("citation") ? out.citedPersons : out.followed).push(name);
    }
    return out;
}

/** Two names of a list that are one person: a bare surname is nobody in particular; a name in CJK characters has no
 *  initials, and is whole ("奎艾达", "奎, 艾达"). */
function samePerson(a: WvFdName | null, b: WvFdName | null): boolean {
    const whole = (n: WvFdName) => !!n.inits || Array.from(n.last).every(isCjk);
    return !!(a && b && whole(a) && whole(b) && wvFdNameMatches(a, b));
}

/** `add` merged into `base`: no repeats (the same person for names, the same
 *  folded text otherwise), `base`'s order first. */
export function wvFdMergeList(base: string[], add: string[], names: boolean): string[] {
    const out = base.slice();
    for (const s of add) {
        const same = (o: string) => {
            if (wvFdFold(o).trim() === wvFdFold(s).trim()) return true;
            if (!names) return false;
            return samePerson(wvFdNameParse(o), wvFdNameParse(s));
        };
        if (!out.some(same)) out.push(s);
    }
    return out;
}

export interface WvFdLists { myNames: string[]; followed: string[]; alerts: string[]; watched: string[]; citedPersons: string[] }

/** A watched paper's line: a DOI, a title, or both ("10.1103/... Drop
 *  splashing on a dry smooth surface"). */
function watchedParts(line: string): { doi: string; label: string } {
    const doi = wvRefCleanDOI(line);
    let label = String(line);
    if (doi) {
        const at = label.toLowerCase().indexOf(doi);
        // "https://doi.org/10.1234/abc", "doi:10.1234/abc": what stands before the DOI is its address, no title.
        if (at >= 0) label = label.slice(0, at).replace(/(?:(?:https?:\/\/)?(?:dx\.)?doi\.org\/|\bdoi:\s*)$/i, "") + label.slice(at + doi.length);
    }
    label = label.replace(/^[\s:;,.\-–—]+|[\s:;,\-–—]+$/g, "").replace(/\s+/g, " ");
    return { doi, label };
}

/** The alerts file of these lists (followed_authors, cited_people,
 *  watched_works, keyword_alerts), plus Weavero's `identity` (the names as
 *  author, and their surnames). Written over an alerts file (`prev`,
 *  wvFdIsAlertsDoc), its stamp and its other fields stay, and an entry Weavero
 *  still lists keeps what the file's tool added to it (OpenAlex ids,
 *  confidence, institutions, notes); an entry no longer listed goes, unless
 *  the tool had it disabled (`enabled: false`), which stays. Anything else as
 *  `prev` is not merged: the file is written as a new one. */
export function wvFdExportDoc(s: WvFdLists, now: Date, prev?: any): any {
    const old = wvFdIsAlertsDoc(prev) ? prev : null;
    const prevList = (key: string): any[] => (old && Array.isArray(old[key]) ? old[key] : []).filter((e: any) => e && typeof e === "object");
    const same = (a: any, b: any) => wvFdFold(a).trim() === wvFdFold(b).trim() && !!String(a || "").trim();
    const merge = (key: string, items: string[], find: (e: any, item: string) => boolean, make: (item: string) => any, keepName = false): any[] => {
        const pl = prevList(key);
        const used = new Set<any>();
        const out = items.map((item) => {
            const e = pl.find((x) => !used.has(x) && find(x, item));
            if (e) used.add(e);
            const out1 = Object.assign({}, e || {}, make(item), { enabled: true });
            if (keepName && e && e.name) out1.name = e.name;
            return out1;
        });
        for (const x of pl) if (!used.has(x) && x.enabled === false) out.push(x);
        return out;
    };
    const personIs = (e: any, n: string) => {
        if (same(e.name, n) || same(e.scholar_name, n)) return true;
        return samePerson(wvFdNameParse(n), wvFdNameParse(e.name));
    };
    // One person once in a list, one paper once (counts140): two spellings of one person, or a
    // DOI line and a DOI + title line of one paper, are one entry -- the first, as the ranking
    // counts them (wvFdCitedIn, wvFdWatchedUnique).
    const onePerson = (names: string[]) => {
        const out: string[] = [];
        for (const n of names) {
            const a = wvFdNameParse(n);
            if (!out.some((o) => same(o, n) || samePerson(a, wvFdNameParse(o)))) out.push(n);
        }
        return out;
    };
    // A person keeps the alerts file's name for them ("Q. Zed" stays when Weavero lists "Zed, Q."): the ids
    // it resolved belong to that spelling. One old entry, one person (rev-feeds 9, 2026-12-23).
    const person = (key: string, names: string[]) => merge(key, onePerson(names), personIs, (n) => ({ name: n }), true);
    const surnames: string[] = [];
    for (const n of s.myNames) {
        const t = String(n).trim();
        const sur = t.includes(",") ? t.slice(0, t.indexOf(",")).trim() : particlesToSurname(t.split(/\s+/).slice(0, -1).join(" "), t.split(/\s+/).slice(-1)[0])[1];
        if (sur && surnames.indexOf(sur) < 0) surnames.push(sur);
    }
    const followed = person("followed_authors", s.followed);
    const cited = person("cited_people", s.citedPersons);
    return Object.assign({}, old || {}, {
        format: old ? old.format : WV_FD_ALERTS_FORMAT,
        updated: now.toISOString().slice(0, 10),
        followed_authors: followed,
        cited_people: cited,
        watched_works: merge("watched_works", wvFdWatchedUnique(s.watched), (e, line) => {
            const w = watchedParts(line);
            return w.doi ? wvRefCleanDOI(e.doi) === w.doi : same(e.label, w.label);
        }, (line) => {
            const w = watchedParts(line);
            const o: any = {};
            if (w.doi) o.doi = w.doi;
            if (w.label) o.label = w.label;
            return o;
        }),
        keyword_alerts: merge("keyword_alerts", s.alerts, (e, q) => same(e.query, q), (q) => ({ query: q })),
        identity: { names: s.myNames.slice(), surnames },
    });
}
