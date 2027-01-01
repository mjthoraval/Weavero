// The line numbers a manuscript prints in its margin (5, 10, 15 ... through the whole text), which Zotero's structure keeps as runs of
// the paragraphs they stand beside: "35" opens a paragraph that goes on from the one before, "rain" "40" "drop" cuts a word. For
// lib/ref-list.ts, which reads the paper without them. Told by the chain they make, never by one number alone.

interface LnRun { text?: unknown; anchor?: { textMap?: unknown } | null }
interface LnNode extends LnRun {
    type?: string; content?: Array<LnNode | null>; anchor?: { textMap?: unknown; pageRects?: number[][] } | null;
    flowClass?: string; reference?: unknown; nextPart?: number[]; previousPart?: number[]; backRefs?: number[][];
}
/** A number alone in its run: where its line ends, its height, its page, the runs beside it; `n` of them in the chain it ends, the one
 *  before it in `prev`. */
interface LnMark { run: LnNode; v: number; x2: number; h: number; beside: Array<LnNode | null | undefined>; page: number; n: number; prev: LnMark | null }

/** Every fifth line is numbered. */
const STEP = 5;
/** A chain goes on over one or two numbers that were lost. */
const LOST = 3;
/** The numbering starts in the first lines, and is this long, on this many pages: a table's column or an axis is not. */
const FIRST_MAX = 25, MARKS_MIN = 15, PAGES_MIN = 3;
/** Nearly all of them end at one place across the page; the others (beside a paragraph's last line) are as small. */
const SAME_PLACE = 0.7, NEAR = 2, HEIGHT_NEAR = 0.5;
/** They are printed smaller than the text. A reference list's own numbers are not, and have 1, 2, 3, 4 at the same place. */
const SMALL = 0.8, OTHERS_MAX = 0.2;
/** As many labels in a row are a numbered list. */
const LABELS_MIN = 5;

function linesOf(run: LnRun): number[][] {
    const tm = run.anchor && run.anchor.textMap;
    try {
        const L: unknown = typeof tm === "string" ? JSON.parse(tm) : [];
        return Array.isArray(L) ? L.filter((l) => Array.isArray(l) && l.length >= 6) : [];
    }
    catch (e) { return []; }
}

const middle = (vs: number[]) => vs.sort((a, b) => a - b)[vs.length >> 1] || 0;
/** The height of a run's first line. */
const heightOf = (run: LnNode | null | undefined): number => { const L = run && typeof run.text === "string" && run.text.trim() ? linesOf(run)[0] : null; return L ? L[5] - L[3] : 0; };

/** The runs of `s` that are its margin's line numbers. */
function marksOf(s: LnNode): Set<LnNode> {
    const all: LnMark[] = [], others: LnMark[] = [];
    const walk = (n: LnNode | null): void => {
        if (!n || typeof n !== "object" || !Array.isArray(n.content)) return;
        n.content.forEach((c, i, a) => {
            if (!c || typeof c.text !== "string") { walk(c); return; }
            if (c.text.length > 6 || !/^\s*\d{1,4}\s*$/.test(c.text) || !Number(c.text)) return;
            const L = linesOf(c), v = Number(c.text);
            if (L.length !== 1) return;
            (v % STEP ? others : all).push({ run: c, v, x2: L[0][4], h: L[0][5] - L[0][3], beside: [a[i + 1], a[i + 2], a[i - 1], a[i - 2]], page: L[0][1], n: 1, prev: null });
        });
    };
    walk(s);
    if (all.length < MARKS_MIN) return new Set();
    const most = (vs: number[]) => { const c = new Map<number, number>(); for (const v of vs) c.set(Math.round(v), (c.get(Math.round(v)) || 0) + 1); return [...c].sort((a, b) => b[1] - a[1])[0][0]; };
    const place = most(all.map((m) => m.x2)), there = (m: LnMark) => Math.abs(m.x2 - place) <= NEAR;
    const h = middle(all.filter(there).map((m) => m.h));
    // The longest chain that ends at each value so far.
    const at = new Map<number, LnMark>();
    let best: LnMark | null = null;
    for (const m of all) {
        if (Math.abs(m.h - h) > HEIGHT_NEAR) continue;
        for (let k = 1; k <= LOST; k++) {
            const p = at.get(m.v - k * STEP);
            if (p && p.n >= m.n) { m.n = p.n + 1; m.prev = p; }
        }
        if (!m.prev && m.v > FIRST_MAX) continue;
        const had = at.get(m.v);
        if (!had || m.n > had.n || (m.n === had.n && there(m) && !there(had))) at.set(m.v, m);
        if (!best || m.n > best.n) best = m;
    }
    const chain: LnMark[] = [];
    for (let m = best; m; m = m.prev) chain.push(m);
    if (chain.length < MARKS_MIN || new Set(chain.map((m) => m.page)).size < PAGES_MIN || chain.filter(there).length < SAME_PLACE * chain.length) return new Set();
    const text = middle(chain.map((m) => m.beside.map(heightOf).find((x) => x > 0) || 0).filter((x) => x > 0));
    if (h > SMALL * text || others.filter((m) => there(m) && Math.abs(m.h - h) <= HEIGHT_NEAR).length > OTHERS_MAX * chain.length) return new Set();
    return new Set(chain.map((m) => m.run));
}

/** A block of text without its line numbers, its place, the "[12]" it begins with (0: none), and whether a line number stands before that. */
interface LnBlock { n: LnNode; path: number[]; text: string; label: number; opened: boolean }

/** What to change in the blocks of a list numbered "[1]", "[2]" ... that the line numbers misled Zotero on: a line number opened a new
 *  item in the middle of an entry, and that item was joined to the entry after it. Inside such a list an item a line number opens,
 *  without a label, goes on from the item before; and no item with a label goes on from another. What is no item (a running head, a
 *  caption, the thanks) is passed over; after the last label an item goes on only where the entry has not ended. */
function listParts(root: LnNode, marks: Set<LnNode>): Map<LnNode, Partial<LnNode>> {
    const blocks: LnBlock[] = [], out = new Map<LnNode, Partial<LnNode>>();
    const walk = (n: LnNode | null, path: number[]) => {
        if (!n || !Array.isArray(n.content) || n.flowClass === "excluded" || n.flowClass === "auxiliary") return;
        if (!n.content.some((c) => c && typeof c.text === "string")) { n.content.forEach((c, i) => walk(c, [...path, i])); return; }
        const text = n.content.map((c) => (c && !marks.has(c) && typeof c.text === "string" ? c.text : "")).join("").trim(), m = /^\[(\d{1,4})\]/.exec(text);
        blocks.push({ n, path, text, label: m && n.type !== "heading" ? Number(m[1]) : 0, opened: !!n.content[0] && marks.has(n.content[0]) });
    };
    (root.content || []).forEach((n, i) => walk(n, [i]));
    // The longest run of labels, one after the other.
    let from = -1, to = -1, start = -1, last = 0, count = 0, most = 0;
    blocks.forEach((b, i) => {
        if (!b.label) return;
        if (start < 0 || b.label <= last || b.label > last + LOST) { start = i; count = 0; }
        last = b.label;
        if (++count > most) { most = count; from = start; to = i; }
    });
    if (most < LABELS_MIN) return out;
    const change = (n: LnNode, c: Partial<LnNode>) => { out.set(n, { ...out.get(n), ...c }); };
    const runAt = (path: number[]) => { let n: LnNode | null | undefined = root; for (const k of path) n = n && n.content && n.content[k]; return n && typeof n.text === "string" ? n.text.trim() : ""; };
    let before = blocks[from];
    for (let i = from + 1; i < blocks.length && blocks[i].n.type !== "heading"; i++) {
        const b = blocks[i], last = before;
        if (!b.label && !b.n.reference && b.n.type !== "listitem") continue;
        if (i > to && (!b.opened || (/[.!?]$/.test(last.text) && /^\p{Lu}/u.test(b.text)))) break;
        before = b;
        if (!b.label) {
            if (b.opened) { change(last.n, { nextPart: b.path }); change(b.n, { previousPart: last.path }); }
            continue;
        }
        if (!b.n.previousPart) continue;
        const h = blocks.find((x) => x.path.join() === b.n.previousPart!.join());
        change(b.n, { previousPart: undefined });
        if (!h) continue;
        // Not the part just joined to it.
        const next = out.get(h.n)?.nextPart || h.n.nextPart;
        if (!next || next.join() === b.path.join()) change(h.n, { nextPart: undefined });
        // Where the text cites the two: each its own number.
        const refs = h.n.backRefs || [], its = refs.filter((r) => runAt(r) === String(b.label));
        if (its.length) { change(h.n, { backRefs: refs.filter((r) => !its.includes(r)) }); change(b.n, { backRefs: [...(b.n.backRefs || []), ...its] }); }
    }
    return out;
}

/** `s` without its margin's line numbers, or `s` itself when it has none. Each such run stays in its place, empty, so that what points at
 *  a block or a run still finds it; the space after it goes too (the text before it has its own, or was cut inside a word); and the
 *  paragraph's box starts where its text does. The parts of a numbered list's entries are put together again (listParts). */
export function wvWithoutLineNumbers<S>(s: S): S {
    const root = s as unknown as LnNode | null;
    if (!root || typeof root !== "object" || !Array.isArray(root.content)) return s;
    const marks = marksOf(root);
    if (!marks.size) return s;
    const parts = listParts(root, marks);
    const copy = (n: LnNode | null): LnNode | null => {
        if (!n || typeof n !== "object" || !Array.isArray(n.content)) return n;
        let changed = false, own = false;
        const content = n.content.map((c, i, a) => {
            const gone = !!c && marks.has(c), space = !!c && typeof c.text === "string" && !c.text.trim() && i > 0 && !!a[i - 1] && marks.has(a[i - 1]!);
            const to = gone || space ? { ...c, text: "", anchor: null } : copy(c);
            if (to !== c) changed = true;
            if (gone) own = true;
            return to;
        });
        const part = parts.get(n);
        if (!changed && !part) return n;
        const o: LnNode = { ...n, content, ...part };
        const rects = own && n.anchor ? n.anchor.pageRects : null;
        if (Array.isArray(rects)) {
            const lines = content.flatMap((c) => (c && c.text ? linesOf(c) : []));
            o.anchor = { ...n.anchor, pageRects: rects.map((r) => {
                const left = Math.min(...lines.filter((L) => L[1] === r[0] && L[2] >= r[1] - NEAR).map((L) => L[2]));
                return Number.isFinite(left) && left > r[1] && left < r[3] ? [r[0], left, ...r.slice(2)] : r;
            }) };
        }
        return o;
    };
    return copy(root) as unknown as S;
}
