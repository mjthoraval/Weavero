// The nodes of Zotero's structure data as the figure views read them (lib/doc-objects.ts, and its
// mentions and sources, lib/doc-mentions.ts and lib/doc-source.ts): a node's text, its boxes, the
// lines its letters stand on, the node a path names. Pure.
import { wvRefListIsTitle } from "./ref-list";
import { wvStepsNow } from "./steps";
import type { WvSteps } from "./steps";

/** x1, y1, x2, y2 in the page's points, y up (as pageRects). */
export type WvDoRect = [number, number, number, number];
export interface WvDoPlace { page: number; rect: WvDoRect }

export interface SdtNode { type?: unknown; flowClass?: unknown; text?: unknown; content?: unknown; anchor?: { pageRects?: unknown; textMap?: unknown }; backRefs?: unknown; refs?: unknown; reference?: unknown; previousPart?: unknown; target?: { url?: unknown } | null }
type Node = SdtNode;

export const isObj = (x: unknown): x is Node => !!x && typeof x === "object";
export const kids = (n: Node): unknown[] => (Array.isArray(n.content) ? n.content : []);
export const one = (s: string) => s.replace(/\s+/g, " ").trim();

export function textOf(n: unknown): string {
    if (!isObj(n)) return "";
    if (typeof n.text === "string") return n.text;
    const k = kids(n);
    return k.map(textOf).join(k.some((c) => isObj(c) && typeof c.text === "string") ? "" : " ");
}

export const hull = (a: WvDoRect, b: WvDoRect): WvDoRect => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];

/** A node's boxes, one per page. */
export function boxesOf(n: Node): Array<{ page: number; r: WvDoRect }> {
    const pr = n.anchor && Array.isArray(n.anchor.pageRects) ? (n.anchor.pageRects as unknown[]) : [];
    const out: Array<{ page: number; r: WvDoRect }> = [];
    for (const p of pr) {
        if (!Array.isArray(p) || p.length < 5) continue;
        const v = p.slice(0, 5).map(Number);
        if (!v.every(Number.isFinite)) continue;
        const r: WvDoRect = [Math.min(v[1], v[3]), Math.min(v[2], v[4]), Math.max(v[1], v[3]), Math.max(v[2], v[4])];
        const had = out.find((x) => x.page === v[0]);
        if (had) had.r = hull(had.r, r);
        else out.push({ page: v[0], r });
    }
    return out;
}

/** The text lines of a node, from its textMap runs ([flags, page, x1, y1, x2, y2, ...]). */
export function linesOf(n: unknown): Array<{ page: number; r: WvDoRect }> {
    if (!isObj(n)) return [];
    const map = n.anchor && n.anchor.textMap;
    if (typeof map === "string") {
        try {
            const runs: unknown = JSON.parse(map);
            return (Array.isArray(runs) ? runs : []).filter((x): x is number[] => Array.isArray(x) && x.length >= 6 && x.slice(1, 6).every((v) => Number.isFinite(v)))
                .map((x) => ({ page: x[1], r: [x[2], x[3], x[4], x[5]] as WvDoRect }));
        }
        catch (e) { return []; }   // ignored: a run list that does not parse gives no line
    }
    return kids(n).flatMap(linesOf);
}

/** The text lines of a node with the letters each holds, `n`, and their widths, `w`: a run has one entry per
 *  letter after its first six, none for a letter alone; one more, flagged, for the hyphen at its end that
 *  the text has lost (lib/sdt-run-text.ts). */
function runsAt(n: unknown): Array<{ l: { page: number; r: WvDoRect }; n: number; w: unknown[] }> {
    const runs: ReturnType<typeof runsAt> = [];
    const walk = (x: unknown): void => {
        if (!isObj(x)) return;
        const map = x.anchor && x.anchor.textMap;
        if (typeof map !== "string") { kids(x).forEach(walk); return; }
        const ls = linesOf(x);
        let raw: unknown[] = [];
        try { raw = JSON.parse(map) as unknown[]; }
        catch (e) {}   // ignored: linesOf gave no line either
        ls.forEach((l, i) => {
            const v = raw[i];
            runs.push({ l, n: Array.isArray(v) ? Math.max(1, v.length - 6) - (Number(v[0]) & 1) : 0, w: Array.isArray(v) ? v.slice(6) : [] });
        });
    };
    walk(n);
    return runs;
}

/** The lines that hold the letters `from`..`to` (spaces not counted) of a node's text. */
export function linesAt(n: unknown, from: number, to: number): Array<{ page: number; r: WvDoRect }> {
    let at = 0;
    return runsAt(n).filter((x) => { const a = at; at += x.n; return a < to && at > from; }).map((x) => x.l);
}

/** The boxes of these letters alone, one per line, from the widths Zotero stores (a width, or the gap
 *  before it and the width); the line's own where they do not say. */
export function lettersAt(n: unknown, from: number, to: number): Array<{ page: number; r: WvDoRect }> {
    const out: Array<{ page: number; r: WvDoRect }> = [];
    let at = 0;
    for (const { l, n: many, w } of runsAt(n)) {
        const a = Math.max(0, from - at), b = Math.min(many, to - at);
        at += many;
        if (a >= b) continue;
        const [x1, y1, x2, y2] = l.r;
        let x = x1, left = NaN, right = NaN;
        w.slice(0, b).forEach((c, i) => {
            const pair: unknown[] = Array.isArray(c) ? c : [0, c];
            x += Number(pair[0]);
            if (i === a) left = x;
            x += Number(pair[1]);
            right = x;
        });
        const fits = left >= x1 - 0.5 && right <= x2 + 0.5 && right > left;
        out.push({ page: l.page, r: fits ? [left, y1, right, y2] : l.r });
    }
    return out;
}

/** The nodes on the way to the one a path names, that one last; [] when the path leads nowhere. */
export function nodesAt(root: unknown[], path: unknown): Node[] {
    const chain: Node[] = [];
    let list: unknown[] = root;
    for (const k of Array.isArray(path) ? path : []) {
        const n = list[Number(k)];
        if (!isObj(n)) return [];
        chain.push(n);
        list = kids(n);
    }
    return chain;
}

/** A list whose items start with "[12]". */
const numbered = (b: Node): boolean => {
    const items = b.type === "list" ? kids(b) : [];
    return items.length > 4 && items.filter((k) => /^\s*\[\d{1,4}\]/.test(textOf(k))).length * 4 >= items.length * 3;
};

/** Is the block at an index of `root` in the reference list: flagged by Zotero, it or one of its
 *  items, or left out by it between two that are ("– 2000. The birth of the gods" among them).
 *  Where Zotero flagged none: a list numbered "[1]", or what stands under the list's title. */
export function inRefList(root: unknown[]): (i: number) => boolean { return wvStepsNow(inRefListSteps(root)); }
/** The same, a block at a time. */
export function* inRefListSteps(root: unknown[]): WvSteps<(i: number) => boolean> {
    const own: boolean[] = [];
    for (const b of root) { yield; own.push(isObj(b) && (!!b.reference || (b.type === "list" && kids(b).some((k) => isObj(k) && !!k.reference)))); }
    if (!own.includes(true)) {
        let under = false;
        for (let i = 0; i < root.length; i++) {
            yield;
            const b = root[i];
            if (!isObj(b)) continue;
            if (b.type === "heading") under = wvRefListIsTitle(textOf(b));
            else own[i] = numbered(b) || (under && (b.type === "paragraph" || b.type === "list"));
        }
    }
    /** The next block of text that way is flagged, others of the list's kind passed over. */
    const near = (i: number, by: number): boolean => {
        for (let k = i + by, n = 0; k >= 0 && k < root.length && n < 5; k += by) {
            const b = root[k];
            if (own[k]) return true;
            if (!isObj(b) || b.type === "heading") return false;
            if (b.flowClass !== "excluded" && (b.type === "paragraph" || b.type === "list")) n++;
        }
        return false;
    };
    return (i) => {
        const b = root[i];
        return own[i] || (isObj(b) && (b.type === "paragraph" || b.type === "list") && b.flowClass !== "excluded" && near(i, -1) && near(i, 1));
    };
}
