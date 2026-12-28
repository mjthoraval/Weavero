// What is under each work of a researcher's Publications: the attachments and notes of its copies in your libraries, as
// under an item in Zotero's items list (attrows140, MJT 2026-12-22 16:34: "I should get the full functionalities to show
// the attachments for the items in my library"), and under a file its annotations (annrows140, MJT 13:34, layout W1).
// Pure: the table's flat list of lines (a work, its children while it is open, a file's annotations while that one is),
// their order, the search's match and the SQL that counts and reads (test/unit/people-annots.unit.ts). Read only:
// nothing here writes.

import { wvTagRe } from "./tag-re";
import { wvPpFold } from "./people-record";

/** An annotation as its row shows it, straight from the database (Zotero's itemAnnotations). */
export interface WvPaRow {
    id: number;
    /** Zotero's type name: highlight, underline, note, text, image, ink. */
    type: string;
    text: string;
    comment: string;
    color: string;
    page: string;
    /** Its file and the item (a copy of the work, one per library) that holds it. */
    att: number;
    item: number;
}

/** An attachment or a note of a copy of the work, as its row shows it. */
export interface WvPaKid {
    id: number;
    /** The item (a copy of the work, one per library) that holds it. */
    item: number;
    kind: "note" | "file" | "link";
    /** Zotero's icon name (Item.getItemTypeIconName) and its row's title. */
    icon: string;
    title: string;
    /** What a search looks in besides the title: a note's words, a file's other name. */
    text: string;
    anns: WvPaRow[];
}
/** A child as an open work shows it: with which of its annotations (null: closed, or it has none), and greyed when a
 *  search is on and it is not itself found (Zotero's context rows). */
export interface WvPaShownKid { c: WvPaKid; anns: readonly WvPaRow[] | null; dim: boolean; none?: boolean }

/** A line of the table: a work, a child of it (`c`), or an annotation (`a`) of its file `c`. */
export interface WvPaLine<R> { r: R; c?: WvPaKid; a?: WvPaRow; dim?: boolean; none?: boolean }

/** Zotero.Annotations.ANNOTATION_TYPE_* (xpcom/annotations.js) by number. */
const TYPES: Record<number, string> = { 1: "highlight", 2: "note", 3: "image", 4: "ink", 5: "underline", 6: "text" };
export const wvPaType = (n: unknown): string => TYPES[Number(n)] || "highlight";

const idList = (ids: readonly number[]): string => [...new Set(ids.map(Number))].filter((x) => Number.isInteger(x) && x > 0).join(",");
const FROM = "FROM itemAnnotations n JOIN itemAttachments a ON a.itemID = n.parentItemID "
    + "WHERE a.parentItemID IN (%) AND a.itemID NOT IN (SELECT itemID FROM deletedItems) AND n.itemID NOT IN (SELECT itemID FROM deletedItems)";

/** How many attachments and notes each of the items `ids` holds (`kids`) and how many annotations their files hold
 *  (`anns`), nothing in the trash counted, in one query ("" with no id). itemNotes names a parent for a child note only,
 *  not for the note inside an attachment (xpcom/data/item.js). */
export function wvPaCountSql(ids: readonly number[]): string {
    const l = idList(ids);
    return l ? "SELECT k.item AS item, COUNT(*) AS kids, SUM(k.anns) AS anns FROM ("
        + "SELECT a.itemID AS id, a.parentItemID AS item, (SELECT COUNT(*) FROM itemAnnotations n WHERE n.parentItemID = a.itemID "
        + "AND n.itemID NOT IN (SELECT itemID FROM deletedItems)) AS anns FROM itemAttachments a WHERE a.parentItemID IN (" + l + ") "
        + "UNION ALL SELECT t.itemID, t.parentItemID, 0 FROM itemNotes t WHERE t.parentItemID IN (" + l + ")"
        + ") k WHERE k.id NOT IN (SELECT itemID FROM deletedItems) GROUP BY k.item" : "";
}
/** The annotations of the items `ids`, each file's in reading order (sortIndex). */
export function wvPaRowsSql(ids: readonly number[]): string {
    const l = idList(ids);
    return l ? "SELECT n.itemID AS id, n.type AS type, n.text AS text, n.comment AS comment, n.color AS color, n.pageLabel AS page, "
        + "a.itemID AS att, a.parentItemID AS item " + FROM.replace("%", l) + " ORDER BY a.parentItemID, a.itemID, n.sortIndex, n.itemID" : "";
}

/** The children `kids` (each item's in Zotero's order) put under their works, each file with its annotations out of
 *  `rows` (wvPaRowsSql's): per work key, its copies' children, the copies in the work's own order (`ids`), so that a work
 *  held in two libraries lists both, one after the other. */
export function wvPaGroup(kids: readonly WvPaKid[], rows: readonly WvPaRow[], works: ReadonlyArray<{ key: string; ids: readonly number[] | null }>): Map<string, WvPaKid[]> {
    const file = new Map<number, WvPaRow[]>();
    for (const a of rows) { const l = file.get(a.att); if (l) l.push(a); else file.set(a.att, [a]); }
    const per = new Map<number, WvPaKid[]>();
    for (const c of kids) {
        const k = { ...c, anns: c.kind === "file" ? file.get(c.id) || [] : [] };
        const l = per.get(c.item);
        if (l) l.push(k); else per.set(c.item, [k]);
    }
    const out = new Map<string, WvPaKid[]>();
    for (const w of works) out.set(w.key, [...new Set((w.ids || []).map(Number))].flatMap((id) => per.get(id) || []));
    return out;
}

/** The words of a search, folded as the table's own (accents, case). */
export const wvPaWords = (q: string): string[] => wvPpFold(q).split(" ").filter(Boolean);

/** The annotations of `rows` holding every word of `words` in their text or comment (none without a word). */
export function wvPaMatch(rows: readonly WvPaRow[], words: readonly string[]): WvPaRow[] {
    if (!words.length) return [];
    return rows.filter((a) => { const hay = wvPpFold(wvPaPlain(a.text + " " + a.comment)); return words.every((w) => hay.includes(w)); });
}

/** What a search finds under a work: the children found themselves (`kids`: title, a note's words) and the annotations. */
export interface WvPaMatched { kids: Set<number>; anns: Set<number> }
const hays = new WeakMap<WvPaKid, string>();
const hayOf = (c: WvPaKid): string => { let h = hays.get(c); if (h === undefined) { h = wvPpFold(c.title + " " + c.text); hays.set(c, h); } return h; };
/** The matches of `words` under a work's children `kids`; null for none. `own`: the children's own words too (Zotero's
 *  quick search leaves the children out in "Title, Creator, Year": xpcom/data/search.js, noChildren). */
export function wvPaFind(kids: readonly WvPaKid[], words: readonly string[], own: boolean): WvPaMatched | null {
    if (!words.length) return null;
    const m: WvPaMatched = { kids: new Set(), anns: new Set() };
    for (const c of kids) {
        if (own && words.every((w) => hayOf(c).includes(w))) m.kids.add(c.id);
        for (const a of wvPaMatch(c.anns, words)) m.anns.add(a.id);
    }
    return m.kids.size || m.anns.size ? m : null;
}

/** The children an open work shows, each with the annotations it shows: a file comes open with its work (`shut`: those the
 *  user closed). While a search is on (`m`, null when it found nothing here), a child not found is greyed; in a work
 *  only the search holds open (`held`), a file shows its matches alone when `hide` (Zotero's hideContextAnnotationRows)
 *  and stays closed without any. Filtered by the funnel (`filtered`, attfunnel140), a work the user opened does so too, and
 *  a file with no match has nothing to open (`none`). */
export function wvPaOpenKids(kids: readonly WvPaKid[], o: { shut: ReadonlySet<number>; searching: boolean; m: WvPaMatched | null; held: boolean; hide: boolean; filtered?: boolean }): WvPaShownKid[] {
    return kids.map((c) => {
        const found = o.m ? c.anns.filter((a) => o.m!.anns.has(a.id)) : [];
        const none = !!o.filtered && o.hide && !found.length;
        const open = c.anns.length > 0 && !none && !o.shut.has(c.id) && (!o.held || found.length > 0);
        return { c, anns: open ? ((o.held || o.filtered) && o.hide ? found : c.anns) : null, dim: o.searching && !(o.m && o.m.kids.has(c.id)), none };
    });
}

/** The table's lines: each work, then its children while it is open, then a file's annotations while that one is.
 *  `shown` gives an open work's children (null: closed, or not read yet). */
export function wvPaLines<R>(works: readonly R[], shown: (r: R) => readonly WvPaShownKid[] | null): WvPaLine<R>[] {
    const out: WvPaLine<R>[] = [];
    for (const r of works) {
        out.push({ r });
        for (const k of shown(r) || []) {
            out.push(k.none ? { r, c: k.c, dim: k.dim, none: true } : { r, c: k.c, dim: k.dim });
            for (const a of k.anns || []) out.push({ r, c: k.c, a });
        }
    }
    return out;
}

/** Where the lines under a work start, in px from the row's start: a file's twisty one step (16) in from its work's, as in
 *  Zotero's items list; from there the gap to its icon, which stands one step in from its work's: past the mark's column
 *  (18, and the title's padding, 8) while that one is first, and past the Count as My Paper box (19); an annotation's icon
 *  under its file's title. */
export function wvPaStart(markFirst: boolean, own: boolean): { arrow: number; gap: number; ann: number } {
    const gap = (markFirst ? 18 + 8 : 0) + (own ? 19 : 0);
    return { arrow: 16, gap, ann: 16 + 16 + gap + 16 + 4 };
}

/** A line's level in the tree: 0 a work, 1 its child, 2 an annotation. */
export const wvPaLevel = (l: { c?: unknown; a?: unknown }): number => (l.a ? 2 : l.c ? 1 : 0);
/** A line's key: the work's own, "#" and the item's id for what is under it. */
export const wvPaKey = <R>(l: WvPaLine<R>, work: (r: R) => string): string => (l.a ? "#" + l.a.id : l.c ? "#" + l.c.id : work(l.r));

/** Whether line `i` is open: the next one is under it. */
export const wvPaOpenAt = <R>(lines: ReadonlyArray<WvPaLine<R>>, i: number): boolean => i + 1 < lines.length && wvPaLevel(lines[i + 1]) > wvPaLevel(lines[i]);

/** The line that holds line `i`, one level up (VirtualizedTable's getParentIndex: -1 for a work). */
export function wvPaParent<R>(lines: ReadonlyArray<WvPaLine<R>>, i: number): number {
    const at = lines[i] ? wvPaLevel(lines[i]) : 0;
    if (!at) return -1;
    let k = i - 1;
    while (k >= 0 && wvPaLevel(lines[k]) >= at) k--;
    return k;
}

/** The rich text's own tags out of an annotation's words (Zotero's reader writes b, i, sub, sup); a "<" of the text stays. */
const PA_TAG = wvTagRe("b|i|u|sub|sup|span|br");
export const wvPaPlain = (s: string): string => s.replace(PA_TAG, "");

/** An annotation's words on its row: the text in quotes and the comment after it for a highlight or an underline;
 *  else the comment; else its type's name (as Zotero's items list: itemTreeRow.js AnnotationItemTreeRow). */
export function wvPaShown(a: WvPaRow): { quote: string; note: string; named: boolean } {
    const one = (s: string) => wvPaPlain(s).replace(/\s+/g, " ").trim();
    const text = one(a.text), comment = one(a.comment);
    if (a.type === "highlight" || a.type === "underline") return { quote: text, note: comment, named: !text && !comment };
    return { quote: "", note: comment, named: !comment };
}
