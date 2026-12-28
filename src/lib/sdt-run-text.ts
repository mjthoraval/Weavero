// The text of one inline run of Zotero's structured document text, with two
// things its text extraction loses put back from the run's own text map
// (`anchor.textMap`, a JSON list of lines [flag, page, x1, y1, x2, y2, c, c, ...],
// each c a character's width or [gap before it, width], one per non-space
// character of the run's text; a line with no c is one character). Pure: no
// Zotero, no DOM (test/unit/sdt-run-text.unit.ts, test/refs-match.spec.js).
//
// 1. An ACCENT THE PDF NAMES U+FFFD. TeX-made PDFs (AIP's Physics of Fluids, MJT
//    2026-12-11: "Castrejo�nPita" in the References section for "Castrejón-Pita")
//    draw an accent as a glyph of its own, from a TeX font (TeX_CM_Roman, OT1
//    code 0x13 = acute), over the letter it marks, and that font's ToUnicode
//    CMap maps codes 0x01-0x20 -- accents, Greek capitals, ligatures -- to
//    U+FFFD. So pdf.js reads U+FFFD and Zotero keeps it: the reader draws the
//    page right, the text has a replacement character beside the letter. The
//    accent's kind is gone from the text layer; where it sits is not. A U+FFFD
//    whose box overlaps a neighbouring letter's box is an accent ON that letter:
//    a vowel takes the acute (OT1 0x13, the accent of every such name in the
//    paper that showed it: Quéré, Béguin, Álvarez, Gutiérrez, Lagrée, É.
//    Lorenceau, Castrejón), any other letter is shown bare -- its accent could
//    be a caron, a cedilla or a breve, and a wrong one is a name that does not
//    exist. A U+FFFD over no letter (a math symbol, a ligature) stays.
//    Without an exact map, a U+FFFD between letters goes on the vowel next to
//    it (the following one first: an accent no wider than its letter sorts
//    before it).
// 2. A LINE-END HYPHEN BEFORE A CAPITAL OR A DIGIT. Zotero's pdf.js marks every
//    '-' that ends a line ignorable (pdf.js src/core/module/structure.js,
//    lineBreakHyphenChars), so "Castrejón-" + "Pita" reads "CastrejónPita". The
//    map keeps the hyphen's width and flags its line (flag 1, one c more than
//    the text has: 57 of 57 such runs in the same paper). Zotero itself counts a
//    line-end hyphen as word-splitting only before a lowercase letter
//    (document-worker block-cleanup.js, hyphenatedContinuation): before a
//    capital (a double-barrelled name, "Brochard-Wyart") or a digit it is the
//    text's own, and is put back.
//    At the END of a run the next character is another run's (a DOI or an address
//    printed over two lines is a run a line, each with its link). There, and before
//    a small letter, the hyphen comes back (refslearn147, 2026-12-26) when the run
//    ends inside a DOI ("10.1186/s12889-" | "019-7500-z": no DOI is hyphenated as a
//    word is), or when the run's own link has it after the same characters. A link
//    Zotero made from the text has lost it too, and says nothing.
//
// Composed letters are NFC (one character for two): an entry cut inside a run
// after one finds its box a character early (ref-list.ts boxesFrom, already
// approximate there).
//
// ONE reader of the text map for the runs' characters (merge review of refaccent
// with lspace, 2026-12-11): ref-spacing.ts reads its glyph gaps through
// wvSdtRunAligned, which pairs each character of the REPAIRED text with its map
// glyph. lspace read the raw text with a parser of its own, so an entry holding a
// repaired character no longer matched its glyphs and lost every position
// (Baumeister 1973 entry 9, "pp. 553-558."), and the two parsers read a flagged
// line differently.

/** A run as the structure data has it. */
export interface WvSdtRun {
    text?: unknown;
    anchor?: { textMap?: unknown } | null;
    target?: { url?: unknown } | null;
}

/** One glyph of a run's text map: its box [x1, x2], the gap before it on its
 *  line (null for a line's first glyph or a gap the map does not give), and the
 *  index of its line in the map. */
export interface WvSdtGlyph {
    x1: number;
    x2: number;
    gap: number | null;
    line: number;
}

/** A run's repaired text and, when the map counts the run's text exactly, the
 *  glyph of each of its non-space characters (UTF-16 units, in order): a
 *  composed vowel takes its letter's glyph, a restored hyphen the dropped
 *  hyphen's; a removed U+FFFD has none. */
export interface WvSdtAligned {
    text: string;
    glyphs: WvSdtGlyph[] | null;
}

interface MapRead {
    glyphs: WvSdtGlyph[];
    /** The dropped line-end hyphens, keyed by the index of the glyph they follow. */
    hyAfter: Map<number, WvSdtGlyph>;
}

const ACUTE = "́";
const VOWEL = /^[aeiouyAEIOUYı]$/;
const LETTER = /^\p{L}$/u;
/** A U+FFFD is an accent on a letter whose box covers this share of its own. */
const ON_LETTER = 0.25;

const memo: WeakMap<object, WvSdtAligned> = new WeakMap();

function mapOfRun(run: WvSdtRun): unknown {
    return run.anchor && typeof run.anchor === "object" ? run.anchor.textMap : null;
}

/** Does the map flag a line for a dropped hyphen? Cheap on the string Zotero stores. */
function flaggedMap(tm: unknown): boolean {
    if (typeof tm === "string") return tm.indexOf("[1,") >= 0;
    return Array.isArray(tm) && tm.some((L) => Array.isArray(L) && L[0] === 1);
}

/** The run's text with what the PDF's text layer lost put back (above). */
export function wvSdtRunText(run: WvSdtRun | null | undefined): string {
    if (!run || typeof run !== "object") return "";
    const t = typeof run.text === "string" ? run.text : "";
    if (t.indexOf("�") < 0 && !flaggedMap(mapOfRun(run))) return t;
    return wvSdtRunAligned(run).text;
}

/** The run's repaired text with each character's glyph (WvSdtAligned). */
export function wvSdtRunAligned(run: WvSdtRun | null | undefined): WvSdtAligned {
    if (!run || typeof run !== "object") return { text: "", glyphs: null };
    const got = memo.get(run);
    if (got !== undefined) return got;
    const t = typeof run.text === "string" ? run.text : "";
    const tm = mapOfRun(run);
    const url = run.target && typeof run.target === "object" ? run.target.url : null;
    const out = fix(t, tm != null ? mapOf(t, tm) : null, typeof url === "string" ? url : "");
    memo.set(run, out);
    return out;
}

/** The text map's glyphs, one per non-space character of the run's RAW text,
 *  and the hyphens a flagged line dropped; null when the map does not parse or
 *  does not count the text exactly. A flagged line's last glyph is its dropped
 *  hyphen when glyphs come before it (the hyphen ends a line, it never starts
 *  the run). */
function mapOf(t: string, tm: unknown): MapRead | null {
    let lines: unknown = tm;
    if (typeof tm === "string") {
        try { lines = JSON.parse(tm); }
        catch (e) { return null; }
    }
    if (!Array.isArray(lines)) return null;
    const glyphs: WvSdtGlyph[] = [];
    const hyAfter = new Map<number, WvSdtGlyph>();
    for (let li = 0; li < lines.length; li++) {
        const L = lines[li];
        if (!Array.isArray(L) || L.length < 6) return null;
        const x1 = Number(L[2]), x2 = Number(L[4]);
        if (!Number.isFinite(x1) || !Number.isFinite(x2)) return null;
        if (L.length === 6) glyphs.push({ x1, x2, gap: null, line: li });
        let x = x1;
        for (let j = 6; j < L.length; j++) {
            const c = L[j];
            const g = Array.isArray(c) ? Number(c[0]) : 0;
            const w = Array.isArray(c) ? Number(c[1]) : Number(c);
            if (!Number.isFinite(w)) return null;
            const gap = Number.isFinite(g) ? g : 0;
            x += gap;
            glyphs.push({ x1: x, x2: x + w, gap: j === 6 || !Number.isFinite(g) ? null : g, line: li });
            x += w;
        }
        if (L[0] === 1 && L.length > 6 && glyphs.length > 1) {
            const hy = glyphs.pop()!;
            hyAfter.set(glyphs.length - 1, hy);
        }
    }
    return glyphs.length === t.replace(/\s+/gu, "").length ? { glyphs, hyAfter } : null;
}

function overlap(a: WvSdtGlyph, b: WvSdtGlyph): number {
    return Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1));
}

/** A DOI that goes on to the end of the text. */
const IN_DOI = /\b10\.\d{4,9}\/\S*$/;
/** As many characters before a hyphen, and after it, as find its place in a link. */
const LINK_TAIL = 8, LINK_TAIL_MIN = 4, LINK_NEXT = 4;

/** Does the run's link `url` have a hyphen where the line ended: after the run's characters up to `i`, before the next ones? */
function linkHasHyphen(t: string, i: number, url: string): boolean {
    if (url.indexOf("-") < 0) return false;
    let u = url;
    try { u = decodeURIComponent(url); }
    catch (e) { /* ignored: a stray "%", the link stays as it is */ }
    const word = /\S*$/.exec(t.slice(0, i + 1))![0].slice(-LINK_TAIL);
    if (word.length < LINK_TAIL_MIN) return false;
    const next = /^\S*/.exec(t.slice(i + 1).trimStart())![0].slice(0, LINK_NEXT);
    return u.toLowerCase().indexOf((word + "-" + next).toLowerCase()) >= 0;
}

/** Is this code unit a space, as \s has it? Asked of every character of a paper's list (174,302 times for 224 Russian
 *  references): the letters of most scripts are answered without the pattern. */
export function wvIsSpace(c: number): boolean {
    return c === 32 || ((c < 32 || c === 160 || c >= 0x1680) && !(c >= 0x3001 && c < 0xfeff) && /\s/.test(String.fromCharCode(c)));
}

function fix(t: string, map: MapRead | null, url: string): WvSdtAligned {
    // Non-space index of each code unit (-1 for a space): the map counts them.
    const at: number[] = [];
    let k = 0;
    for (let i = 0; i < t.length; i++) at.push(wvIsSpace(t.charCodeAt(i)) ? -1 : k++);
    const out = t.split("");
    const letter = (i: number) => i >= 0 && i < t.length && LETTER.test(t[i]);
    for (let i = 0; i < t.length; i++) {
        if (t[i] !== "�") continue;
        const p = letter(i - 1) ? i - 1 : -1;
        const n = letter(i + 1) ? i + 1 : -1;
        let base = -1;
        if (map) {
            const f = map.glyphs[at[i]];
            const op = p >= 0 ? overlap(f, map.glyphs[at[p]]) : 0;
            const on = n >= 0 ? overlap(f, map.glyphs[at[n]]) : 0;
            const best = Math.max(op, on);
            if (best > 0 && best >= ON_LETTER * (f.x2 - f.x1)) base = on >= op ? n : p;
        }
        else if (n >= 0 && VOWEL.test(t[n])) base = n;
        else if (p >= 0 && VOWEL.test(t[p])) base = p;
        if (base < 0) continue;
        out[i] = "";
        if (VOWEL.test(t[base])) out[base] = ((t[base] === "ı" ? "i" : t[base]) + ACUTE).normalize("NFC");
    }
    const hyph: boolean[] = [];
    if (map) {
        for (let i = 0; i < t.length; i++) {
            if (at[i] < 0 || !map.hyAfter.has(at[i])) continue;
            if (i + 1 < t.length && /[\p{Lu}\p{N}]/u.test(t[i + 1])) hyph[i] = true;
            else if (!t.slice(i + 1).trim() && IN_DOI.test(t.slice(0, i + 1))) hyph[i] = true;
            else if (url && linkHasHyphen(t, i, url)) hyph[i] = true;
        }
    }
    let glyphs: WvSdtGlyph[] | null = null;
    if (map) {
        glyphs = [];
        for (let i = 0; i < t.length; i++) {
            if (at[i] < 0) continue;
            const g = map.glyphs[at[i]];
            for (let c = 0; c < out[i].length; c++) glyphs.push(g);
            if (hyph[i]) glyphs.push(map.hyAfter.get(at[i])!);
        }
    }
    let text = "";
    for (let i = 0; i < t.length; i++) text += out[i] + (hyph[i] ? "-" : "");
    return { text, glyphs };
}
