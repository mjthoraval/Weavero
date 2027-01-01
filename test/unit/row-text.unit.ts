// Node-tier unit tests for src/lib/row-text.ts: the text of one column of an items-list row, against Zotero's own
// functions (row-text.fixture.txt: itemTree.js and collectionViewItemTree.js, the same in Zotero 10.0.8 to 11.0).
// @ts-ignore
import { readFileSync } from "node:fs";
import { expect } from "chai";
import { WV_ROW_TEXT_FIELDS, wvFnPrint, wvRowText, wvRowTextShape, type WvItemsView } from "../../src/lib/row-text";

const text = readFileSync(new URL("./row-text.fixture.txt", import.meta.url), "utf8");
type Fields = Record<string, string | undefined>;
type View = WvItemsView & { getCellText(i: number, f: string): unknown };

/** Zotero's two classes, as this Zotero (`from` replaced by `to`) would have them. */
function classes(from = "", to = ""): new () => object {
    if (from) expect(text, "fixture: " + from).to.include(from);
    return new Function(text.replace(from, () => to))();
}

describe("lib/row-text", () => {
    const g = globalThis as unknown as { Zotero?: unknown };
    const was = g.Zotero;
    class Item { constructor(public f: Fields, public isFeedItem = false, public isRead = true) {} getItemLastRead() { return ""; } }
    before(() => {
        g.Zotero = { Item, Feeds: { get: () => ({ name: "a feed" }) }, Date: { sqlToDate: () => new Date(0), isSQLDate: () => false } };
    });
    after(() => { g.Zotero = was; });

    /** A view over `items`, its class from `Tree`. */
    function view(items: object[], Tree = classes(), extra: Fields = {}): View {
        const v = new Tree() as View;
        const rows = items.map((ref, i) => {
            const f = (ref as Item).f || {};
            return {
                id: i, ref, getTypeLabel: () => "Book", numNotes: () => 0, getAddedBy: () => "", getLastModifiedBy: () => "",
                getDisplayTitle: () => f.title,
                getField: (k: string, raw?: boolean) => (k === "date" ? (raw ? f.raw || "" : f.date || "") : f[k] || ""),
            };
        });
        const columns = ["title", "firstCreator", "date", "year", "publicationTitle", "dateAdded"].map((dataKey) => ({ dataKey }));
        return Object.assign(v, {
            _rowCache: {}, getRow: (i: number) => rows[i], getColumns: () => columns, isFeedsOrFeed: () => false,
            props: { columns, getExtraField: (_ref: object, k: string) => extra[k] },
        });
    }

    const papers = [
        new Item({ title: "Éclair", firstCreator: "Ångström", date: "12 May 1987", raw: "1987-05-12 12 May 1987", publicationTitle: "Zeitschrift" }),
        new Item({ title: "<i>Escherichia</i> coli", date: "987", raw: "0987-00-00 987" }),
        new Item({ title: "", date: "in press", raw: "0000-00-00 in press" }),
        new Item({ title: "a note" }),
        new Item({ title: "news", date: "2026", raw: "2026-00-00 2026" }, true, false),
    ];

    it("each column as Zotero's own row has it, kind of value included", () => {
        for (const extra of [{}, { firstCreator: "given", date: "" }] as Fields[]) {
            const v = view(papers, classes(), extra);
            for (const f of WV_ROW_TEXT_FIELDS) {
                papers.forEach((p, i) => {
                    v._rowCache = {};
                    const mine = wvRowText(v, i, f);
                    expect(Object.keys(v._rowCache), "nothing written").to.deep.equal([]);
                    expect(mine, f + " of " + p.f.title).to.equal(v.getCellText(i, f)).and.not.equal(undefined);
                });
            }
        }
        expect(wvRowText(view(papers), 1, "year"), "a number before 1000, as Zotero's").to.equal(987);
    });

    it("left to Zotero: another column, a row built already, no item, no row, a column the list has not", () => {
        const v = view([...papers, { f: { title: "a collection" } }]);
        expect(wvRowText(v, 0, "dateAdded")).to.equal(undefined);
        expect(wvRowText(v, papers.length, "title"), "no item").to.equal(undefined);
        expect(wvRowText(v, 99, "title"), "no row").to.equal(undefined);
        v.getCellText(0, "title");
        expect(wvRowText(v, 0, "title"), "built already").to.equal(undefined);
        v.props.columns = [];
        expect(wvRowText(v, 1, "firstCreator"), "no such column").to.equal(undefined);
    });

    it("Zotero's functions are known by their text, whatever its comments, spaces and quotes", () => {
        expect(wvRowTextShape(view([]))).to.have.length(3);
        expect(wvRowTextShape(view([], classes("// Style unread items in feeds", "/* other\n words */")))).to.have.length(3);
        expect(wvRowTextShape(view([], classes("row.hasAttachment = \"\"", "row.hasAttachment  =  ''")))).to.have.length(3);
    });

    it("any other text, a function missing or one class more: not known", () => {
        const other: Array<[string, string]> = [
            ["row.title = treeRow.getDisplayTitle();", "row.title = treeRow.getDisplayTitle().trim();"],
            ["row.year < 1000", "row.year < 100"],
            ["return this._getRowData(index)[column];", "return this._getRowData(index)[column] || '';"],
            ["let row = super._getRowData(index);", "let row = super._getRowData(index); row.title += '!';"],
            ["getCellText(index, column)", "getText(index, column)"],
        ];
        for (const [from, to] of other) expect(wvRowTextShape(view([], classes(from, to))), to).to.equal(null);
        class More extends classes() { getCellText() { return "x"; } }
        expect(wvRowTextShape(new More())).to.equal(null);
        expect(wvRowTextShape(null)).to.equal(null);
        expect(wvFnPrint(undefined)).to.equal("");
    });
});
