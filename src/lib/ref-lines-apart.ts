// The further lines of an old scan's references, items of their own: the text layer runs down the list's edge first and down its indent
// after, so Zotero's list holds a run of first lines and then their second lines ("... Phys. Rev., 51," ... ten references ... "669-676.").
// The page tells whose each is: it stands right under it, further in. For lib/ref-list.ts, before it reads the list.
// Pure: no Zotero, no DOM (test/unit/ref-lines-apart.unit.ts).

import { wvRefLooksCited } from "./ref-after-list";

interface LaNode {
    type?: string; text?: unknown; content?: Array<LaNode | null>; flowClass?: unknown; anchor?: { pageRects?: number[][]; textMap?: unknown } | null;
    reference?: unknown; nextPart?: number[]; previousPart?: number[]; backRefs?: number[][];
}
/** An item on one page, its box [page, left, foot, right, top], and the item whose further line it is. */
interface LaItem { n: LaNode; i: number; path: number[]; box: number[]; host?: LaItem }

/** So many lines out of their place make a list one of these. */
const LINES_MIN = 3;
/** A further line stands in by so much (points), and another line at the indent stands at the same place as near as this. */
const IN_MIN = 6, IN_MAX = 60, SAME = 4;
/** The free height between a line and the one under it, and how far the two may overlap, in heights of the line. */
const GAP = 0.8, OVER = 0.4;
/** The share of the lines standing in that may read as a reference of their own, and stay so: in a list that sets the first lines in, all do. */
const CITED_MAX = 0.2;

const textOf = (n: LaNode): string => (typeof n.text === "string" ? n.text : (n.content || []).map((c) => (c ? textOf(c) : "")).join(""));

/** The items of `list` that are a further line of another one, each with that one; none when they stand in their order. */
function furtherLines(list: LaNode, path: number[]): LaItem[] {
    const pages = new Map<number, LaItem[]>();
    (list.content || []).forEach((n, i) => {
        const box = n && n.anchor && n.anchor.pageRects;
        if (!n || !box || box.length !== 1 || !(n.content || []).some((c) => c && typeof c.text === "string")) return;
        const of = pages.get(box[0][0]) || [];
        pages.set(box[0][0], of);
        of.push({ n, i, path: [...path, i], box: box[0] });
    });
    const out: LaItem[] = [];
    let apart = 0, cited = 0;
    for (const items of pages.values()) {
        items.sort((a, b) => b.box[4] - a.box[4]);
        items.forEach((c, k) => {
            const high = c.box[4] - c.box[2];
            // The nearest line above it in its column.
            let h: LaItem | null = null;
            for (let j = k - 1; j >= 0 && items[j].box[2] < c.box[4] + 4 * high; j--) {
                const a = items[j], d = a.box[2] - c.box[4];
                if (a.box[1] <= c.box[1] + SAME && a.box[3] > c.box[1] && d <= GAP * high && d >= -OVER * high && (!h || a.box[2] < h.box[2])) h = a;
            }
            if (!h) return;
            const inBy = c.box[1] - h.box[1];
            if (h.host ? Math.abs(inBy) > SAME : inBy < IN_MIN || inBy > IN_MAX) return;
            // A reference of its own, set in a little.
            if (wvRefLooksCited(textOf(c.n))) { cited++; return; }
            c.host = h.host || h;
            if (h.i !== c.i - 1) apart++;
            out.push(c);
        });
    }
    return apart >= LINES_MIN && cited <= CITED_MAX * (out.length + cited) ? out : [];
}

/** `s` with such lines put back at the end of their references, or `s` itself. Each keeps its place in the list, empty, so that what points
 *  at an item still finds it. */
export function wvLinesTogether<S>(s: S): S {
    const root = s as unknown as LaNode | null;
    if (!root || typeof root !== "object" || !Array.isArray(root.content)) return s;
    const change = new Map<LaNode, Partial<LaNode>>();
    const walk = (n: LaNode | null, path: number[]): void => {
        if (!n || !Array.isArray(n.content)) return;
        if (n.type !== "list") { n.content.forEach((c, i) => walk(c, [...path, i])); return; }
        const lines = furtherLines(n, path), gone = new Set(lines.map((c) => c.path.join()));
        for (const c of lines) {
            const h = c.host!, was: Partial<LaNode> = change.get(h.n) || {}, content = was.content || h.n.content!, rects = (was.anchor || h.n.anchor)!.pageRects!;
            // A word cut at the line's end keeps its hyphen: whether it is the word's own is not told.
            const space = /\p{L}\p{M}*-\s*$/u.test(textOf({ content })) && /^\s*\p{Ll}/u.test(textOf(c.n)) ? [] : [{ text: " " }];
            change.set(h.n, {
                ...was, content: [...content, ...space, ...c.n.content!], anchor: { ...h.n.anchor, pageRects: [...rects, c.box] },
                ...(c.n.backRefs ? { backRefs: [...(was.backRefs || h.n.backRefs || []), ...c.n.backRefs] } : {}),
                ...(c.n.nextPart && !gone.has(c.n.nextPart.join()) ? { nextPart: c.n.nextPart } : {}),
            });
            change.set(c.n, { content: c.n.content!.map((r) => r && { ...r, text: "", anchor: null }), reference: undefined, backRefs: undefined, nextPart: undefined, previousPart: undefined });
        }
        // What Zotero joined to one of them, by their order.
        for (const x of n.content) {
            if (!x || !gone.size || gone.has(path.concat(n.content.indexOf(x)).join())) continue;
            if (x.nextPart && gone.has(x.nextPart.join()) && !(change.get(x) || {}).nextPart) change.set(x, { ...change.get(x), nextPart: undefined });
            if (x.previousPart && gone.has(x.previousPart.join())) {
                // The part a line went on with is its reference's now.
                const own = lines.find((c) => (change.get(c.host!.n) || {}).nextPart?.join() === path.concat(n.content!.indexOf(x)).join());
                change.set(x, { ...change.get(x), previousPart: own && own.host!.path });
            }
        }
    };
    walk(root, []);
    if (!change.size) return s;
    const copy = (n: LaNode | null): LaNode | null => {
        if (!n || !Array.isArray(n.content)) return n;
        const c = change.get(n);
        if (c) return { ...n, ...c };
        const content = n.content.map(copy);
        return content.some((x, i) => x !== n.content![i]) ? { ...n, content } : n;
    };
    return copy(root) as unknown as S;
}
