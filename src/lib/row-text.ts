// WV-TEMP-LETTER: a letter typed in the items list, answered in a moment.
//
// Zotero looks for the next row whose text starts with the letter
// (components/virtualized-table _handleTyping) and asks each row for the text of the
// sorted column. For that one text it builds the WHOLE row, every column registered,
// hidden ones included, dates put in the language of the computer (itemTree.js
// getRowString -> getCellText -> _getRowData). In a library of 18,000 papers the first
// letter held Zotero for 5.7 s on 11.0 and 12.7 s on 10.0.11, against 50 and 71 ms with
// this (2026-12-29, 12,349 rows asked, the same paper found).
//
// A repair of speed, no feature: five columns get their one value by the very calls
// Zotero makes for it, in Zotero's order. Everything else -- another column, a row Zotero
// has built already, a row that is not an item, a value that is undefined, an error --
// goes to Zotero's own function. Nothing is written to Zotero's row cache.
//
// It holds only while Zotero's three functions are, word for word, those read here
// (`KNOWN`, the same in 10.0.8 to 11.0): another text, or another plugin's function in
// their place, and the letter is Zotero's alone. After such a change: read the new
// functions, bring wvRowText in line, replace the numbers. Tripwire:
// test/typed-letter.spec.js; the functions themselves run in test/unit/row-text.unit.ts.

import { wvLivePlugin } from "./live";
import { wvLibraryViews } from "./windows";
import { wvWrap, wvWrapLayers } from "./wrap";

/** The columns compared with Zotero's own answer on every row (18,006 of 18,006 alike). */
export const WV_ROW_TEXT_FIELDS = ["title", "firstCreator", "date", "year", "publicationTitle"];

const LAYER = "typedLetter";

type Fn = (...args: unknown[]) => unknown;

interface TreeRow {
    id: string | number;
    ref: object;
    getField(field: string, unformatted?: boolean): unknown;
    getDisplayTitle(): unknown;
}

export interface WvItemsView {
    getRow(index: number): TreeRow | undefined;
    props: { columns: Array<{ dataKey: string }>; getExtraField(ref: object, key: string): unknown };
    _rowCache: Record<string, unknown>;
}

/** Zotero's functions as read: the length and the sum of their text, without comments,
 *  spaces and the kind of quotes. Outermost class first. */
const KNOWN: Record<string, string[]> = {
    getCellText: ["65:966aec2c"],
    _getRowData: ["487:a8ca3a3e", "1601:fc1478dd"],
};

/** The text of a function, in one short string. */
export function wvFnPrint(fn: unknown): string {
    if (typeof fn !== "function") return "";
    const s = Function.prototype.toString.call(fn)
        .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "").replace(/\s+/g, "").replace(/"/g, "'");
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    return s.length + ":" + (h >>> 0).toString(16);
}

interface Held { on: object; member: string; fn: unknown }

/** Where `view`'s functions come from when they are the known ones, else null. */
export function wvRowTextShape(view: object | null | undefined): Held[] | null {
    if (!view) return null;
    const out: Held[] = [];
    for (const member of Object.keys(KNOWN)) {
        const found: Held[] = [];
        for (let o = Object.getPrototypeOf(view); o; o = Object.getPrototypeOf(o)) {
            if (Object.prototype.hasOwnProperty.call(o, member)) found.push({ on: o, member, fn: o[member] });
        }
        if (found.map((f) => wvFnPrint(f.fn)).join() !== KNOWN[member].join()) return null;
        out.push(...found);
    }
    return out;
}

/** Still the functions that were checked: none replaced on its class, none put over
 *  `_getRowData` on the view itself, none put later on a class nearer to the view. */
function unchanged(view: object, held: Held[]): boolean {
    const proto = Object.getPrototypeOf(view);
    return !Object.prototype.hasOwnProperty.call(view, "_getRowData")
        && held.every((h) => (h.on as Record<string, unknown>)[h.member] === h.fn)
        && Object.keys(KNOWN).every((m) => proto[m] === held.find((h) => h.member === m)?.fn);
}

/** What Zotero's `_getRowData(index)[field]` would hold; undefined: ask Zotero. */
export function wvRowText(view: WvItemsView, index: number, field: string): unknown {
    if (!WV_ROW_TEXT_FIELDS.includes(field)) return undefined;
    const row = view.getRow(index);
    if (!row || !(row.ref instanceof Zotero.Item) || view._rowCache[row.id]) return undefined;
    if (field === "title") return row.getDisplayTitle();
    if (field === "year") {
        // The date's first four signs: nothing for an unknown year, a number before 1000.
        const year = (row.getField("date", true) as string).substr(0, 4);
        if (!year) return year;
        return year === "0000" ? "" : Number(year) < 1000 ? parseInt(year) : year;
    }
    if (!view.props.columns.some((c) => c.dataKey === field)) return undefined;
    const extra = view.props.getExtraField(row.ref, field);
    return extra !== undefined ? extra : row.getField(field);
}

/** The wiring entry "typed-letter": every items view of main window `win`. Its undo is the
 *  table's ("auto": the layer comes off). */
export function wvTypedLetterWire(win: { ZoteroPane?: { itemsView?: object } }, tag: string): void {
    const views: Array<object | null | undefined> = wvLibraryViews(win).map((v) => v && v.itemsView);
    if (!views.length) views.push(win.ZoteroPane && win.ZoteroPane.itemsView);
    for (const view of views) {
        const held = wvRowTextShape(view);
        if (!view || !held) continue;
        // Another plugin's function on the view, under nothing of ours: its answer counts.
        if (Object.prototype.hasOwnProperty.call(view, "getCellText") && !wvWrapLayers(view, "getCellText").length) continue;
        wvWrap(view, "getCellText", LAYER, tag, (orig: Fn) => function (this: WvItemsView, index: number, field: string, ...rest: unknown[]) {
            if (this === view && wvLivePlugin() && unchanged(view, held)) {
                try {
                    const text = wvRowText(this, index, field);
                    if (text !== undefined) return text;
                }
                catch (e) {}   // ignored: Zotero's own function answers below, or throws its own error
            }
            return orig.call(this, index, field, ...rest);
        });
    }
}
