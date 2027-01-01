// What the strip at the foot of the reader's annotations pane shows while something is excluded (option A, MJT 2026-12-30):
// every value Zotero's strip would show without the exclusions, in Zotero's order, each marked. Zotero builds its strip
// from the annotations in the reader; the excluded ones are out of it, and so were their colors, tags and names: nothing
// said they were hidden, nothing there brought them back. Drawn by modules/annotation-strip.ts, beside Zotero's own.
// Guard: test/unit/annotation-strip.unit.ts.

export type WvStripKind = "colors" | "tags" | "authors";
export const WV_STRIP_KINDS: readonly WvStripKind[] = ["colors", "tags", "authors"];

/** An annotation, as the strip counts it. */
export interface WvStripAnn { key: string; color: string; tags: string[]; author: string }
export type WvStripPicks = Record<WvStripKind, readonly string[]>;
export interface WvStripIn {
    /** The annotations that everything but the strip's exclusions lets through. */
    anns: readonly WvStripAnn[];
    /** The keys of those the list shows now. */
    shown: ReadonlySet<string>;
    inc: WvStripPicks;
    exc: WvStripPicks;
    /** The library's colored tags. */
    tagColors: ReadonlyMap<string, { color: string; position: number }>;
    /** Zotero draws no strip at all: a kind's lone value is shown too, so that the document's strip is whole. */
    lone: boolean;
}
export interface WvStripValue {
    value: string;
    /** A colored tag's color, else "". */
    tagColor: string;
    out: boolean;
    sel: boolean;
    /** Nothing shown has it: faded, as Zotero does. Never an excluded or a chosen one. */
    dim: boolean;
}
export type WvStripRows = Record<WvStripKind, WvStripValue[]>;

/** Zotero's colors in its order (reader src/common/defines.js ANNOTATION_COLORS). */
export const WV_STRIP_COLORS: readonly (readonly [string, string])[] = [
    ["#ffd400", "yellow"], ["#ff6666", "red"], ["#5fb236", "green"], ["#2ea8e5", "blue"],
    ["#a28ae5", "purple"], ["#e56eee", "magenta"], ["#f19837", "orange"], ["#aaaaaa", "gray"], ["#000000", "black"],
];
/** The last one is Weavero's word for a color Zotero gives no name, nor a place. */
const PLACED = WV_STRIP_COLORS.length - 1;

/** The three rows (an empty one is not drawn), or null while nothing is excluded: the strip is Zotero's alone. */
export function wvStripRows(p: WvStripIn): WvStripRows | null {
    if (!WV_STRIP_KINDS.some((k) => p.exc[k].length)) return null;
    const have: Record<WvStripKind, Map<string, boolean>> = { colors: new Map(), tags: new Map(), authors: new Map() };
    const put = (kind: WvStripKind, value: string, on: boolean) => { if (value) have[kind].set(value, on || !!have[kind].get(value)); };
    for (const a of p.anns) {
        const on = p.shown.has(a.key);
        put("colors", a.color, on);
        for (const t of a.tags) put("tags", t, on);
        put("authors", a.author, on);
    }
    // A chosen or excluded value no annotation has any more is still there to be let go of (Zotero's rule for the chosen).
    for (const k of WV_STRIP_KINDS) for (const v of [...p.inc[k], ...p.exc[k]]) if (!have[k].has(v)) have[k].set(v, true);
    const row = (kind: WvStripKind): WvStripValue[] => {
        const list = [...have[kind]].map(([value, on]): WvStripValue => {
            const out = p.exc[kind].includes(value), sel = !out && p.inc[kind].includes(value);
            return { value, tagColor: (kind === "tags" && p.tagColors.get(value)?.color) || "", out, sel, dim: !out && !on };
        });
        const least = kind === "tags" || p.lone || list.some((v) => v.out) ? 1 : 2;
        return list.length < least ? [] : sorted(kind, list, p.tagColors);
    };
    return { colors: row("colors"), tags: row("tags"), authors: row("authors") };
}

function sorted(kind: WvStripKind, list: WvStripValue[], tagColors: WvStripIn["tagColors"]): WvStripValue[] {
    const by = new Intl.Collator();
    // Zotero means to put the user's own name first, but gives its strip "test" for that name (reader-ui.js, in 10.0.11 and in
    // 11.0): by the alphabet alone, or the names would change places when one is excluded.
    if (kind === "authors") return list.sort((a, b) => by.compare(a.value, b.value));
    if (kind === "tags") {
        const at = (v: WvStripValue) => tagColors.get(v.value)?.position ?? Infinity;
        return list.sort((a, b) => (at(a) === at(b) ? by.compare(a.value, b.value) : at(a) - at(b)));
    }
    const at = (v: WvStripValue) => { const i = WV_STRIP_COLORS.findIndex((c) => c[0] === v.value); return i < 0 || i >= PLACED ? PLACED : i; };
    return list.map((v, i) => ({ v, i })).sort((a, b) => at(a.v) - at(b.v) || a.i - b.i).map((x) => x.v);
}

/** Where each value of a row goes among the nodes there: for the values Zotero does not draw (`has` says which it does),
 *  the value whose node comes right after it, or null for the row's end. Zotero's nodes are never moved: React keeps
 *  them by their place. */
export function wvStripPlaces(row: readonly WvStripValue[], has: (value: string) => boolean): { v: WvStripValue; before: string | null }[] {
    const out: { v: WvStripValue; before: string | null }[] = [];
    for (let i = row.length - 1; i >= 0; i--) if (!has(row[i].value)) out.push({ v: row[i], before: i + 1 < row.length ? row[i + 1].value : null });
    return out;
}

/** Whether a drop's step may be undone (`back`) or redone on an annotation: a color only while it is the one the step left, or a
 *  color given since would be lost. A tag always: adding or taking away one touches nothing else. */
export function wvStripStepFits(kind: WvStripKind, value: string, was: string, now: string, back: boolean): boolean {
    return kind !== "colors" || now === (back ? value : was);
}

/** What a drop of annotations on a value changes in one of them (Zotero's rule, annotations-view.js handleSelectorChange):
 *  the color set; the tag added, or taken away with Shift or Cmd. Null: nothing to save. */
export function wvStripDrop(kind: WvStripKind, value: string, was: { color: string; tags: readonly string[] }, less: boolean): { color?: string; addTag?: string; removeTag?: string } | null {
    if (kind === "colors") return was.color === value ? null : { color: value };
    if (kind !== "tags" || was.tags.includes(value) !== less) return null;
    return less ? { removeTag: value } : { addTag: value };
}
