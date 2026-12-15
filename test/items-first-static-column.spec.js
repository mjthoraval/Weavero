/* global describe, it, before, after, assert, Zotero, wvT */

// A STATIC-WIDTH column moved first follows the resizer (issue #81).
//
// Zotero sizes a `staticWidth` column (Year) -- and a fixed-width one -- by
// writing `flex: 0 0; min-width = max-width = <width>` into its own column
// rule, `.year-<key>` (virtualized-table.jsx Columns#onResize). Weavero's
// first-column floor (constants.ts, `min-width: 66px !important`) used to
// out-rank that rule (an id plus classes against one class), so a first
// Year column kept 66 px whatever the drag asked: the divider stayed, Title
// gave up the width, and the drag's end stored 66 (Weavero 1.3.3, reported
// on Zotero 10.0.10). The floor now yields to a width Zotero sets itself;
// the drag minimum stays 66 through the column model (50 + COLUMN_PADDING
// 16), the floor's twin. Driven through the table's own resize path, as a
// pointer drag runs it (_handleResizerDragStart / Drag / DragStop).

describe("Weavero — a static-width first column follows the resizer (issue #81)", () => {
    let win, item, saved;
    const HDR_SEL = "#item-tree-main-default .virtualized-table-header, #item-tree-main .virtualized-table-header";
    const header = () => win.document.querySelector(HDR_SEL);
    const tree = () => win.ZoteroPane.itemsView.tree;
    const cols = () => tree()._columns.getAsArray();
    const col = key => cols().find(c => c.dataKey === key);
    const visible = () => cols().filter(c => !c.hidden).sort((a, b) => a.ordinal - b.ordinal);
    const headCell = key => header().querySelector(":scope > .cell." + key);
    const rowCell = key => win.document.querySelector(
        "#item-tree-main-default .row > .cell." + key + ", #item-tree-main .row > .cell." + key);
    const w = el => el ? Math.round(el.getBoundingClientRect().width * 10) / 10 : null;
    const tick = ms => wvT.sleep(ms);

    // One drag of the divider between the first two visible columns so that
    // the first one asks for `target` px: the same three calls a pointer drag
    // makes (the Draggable on the header's resizer).
    async function dragFirstTo(target) {
        const t = tree();
        const hdr = header();
        t._handleResizerDragStart(1, { button: 0, stopPropagation() {}, target: { parentNode: { parentNode: hdr } } });
        await tick(30);
        const a = headCell(visible()[0].dataKey).getBoundingClientRect();
        // aDragWidth = clientX - RESIZER_WIDTH / 2 - aRect.left
        t._handleResizerDrag({ stopPropagation() {}, clientX: a.left + target + 2.5 });
        await tick(30);
        t._handleResizerDragStop({ stopPropagation() {} });
        await tick(80);
    }

    before(async function () {
        if (!(Zotero.Weavero && Zotero.Weavero.plugin)) wvT.absent("!(Zotero.Weavero && Zotero.Weavero.plugin)");
        win = Zotero.getMainWindow();
        const libID = Zotero.Libraries.userLibraryID;
        item = new Zotero.Item("journalArticle");
        item.libraryID = libID;
        item.setField("title", "WV-TEST static first column fixture");
        item.setField("date", "2024");
        await item.saveTx();
        try {
            await /** @type {any} */ (win.ZoteroPane.collectionsView).selectLibrary(libID);
            await win.ZoteroPane.itemsView.waitForLoad();
        }
        catch (e) {}
        await tick(150); // fixed-wait: the populated view paints after waitForLoad
        assert.isOk(header(), "the items list shows its header");
        const t = tree();
        for (const m of ["_handleResizerDragStart", "_handleResizerDrag", "_handleResizerDragStop"]) {
            assert.isFunction(t[m], "Zotero's resize path: " + m);
        }
        // Put back through Zotero's own column paths only (setOrder, toggleHidden,
        // onResize as a drag's end stores it): a hand-made restore of the column
        // objects and prefs left the first column without Weavero's model
        // minimum for the specs after this one.
        const first = visible()[0];
        saved = { firstKey: first.dataKey, firstW: headCell(first.dataKey).getBoundingClientRect().width,
            yearHidden: !!(col("year") && col("year").hidden) };
        const year = col("year");
        assert.isOk(year, "Zotero's Year column");
        assert.isTrue(!!year.staticWidth, "Year is a staticWidth column (itemTreeColumns.jsx)");
        if (year.hidden) t._columns.toggleHidden(cols().indexOf(year));
        await tick(60);
        t._columns.setOrder(cols().indexOf(col("year")), visible()[0].ordinal);
        await tick(60);
        if (visible()[1].dataKey !== "title") {
            t._columns.setOrder(cols().indexOf(col("title")), visible()[1].ordinal);
            await tick(60);
        }
        assert.deepEqual(visible().slice(0, 2).map(c => c.dataKey), ["year", "title"], "fixture: Year first, Title second");
    });

    after(async () => {
        try {
            if (saved) {
                const t = tree();
                const f = col(saved.firstKey);
                if (f && visible()[0] !== f) {
                    t._columns.setOrder(cols().indexOf(f), visible()[0].ordinal);
                    await tick(60);
                }
                if (saved.yearHidden && !col("year").hidden) {
                    t._columns.toggleHidden(cols().indexOf(col("year")));
                    await tick(60);
                }
                t._columns.onResize({ [saved.firstKey]: saved.firstW }, true);
                await tick(80);
            }
        }
        catch (e) {}
        try { if (item) await item.eraseTx(); } catch (e) {}
    });

    it("Year as the first column takes the width a drag gives it, header and rows", async () => {
        await dragFirstTo(120);
        assert.approximately(w(headCell("year")), 120, 2, "after a drag to 120: Year's header width");
        await dragFirstTo(170);
        const y = w(headCell("year"));
        assert.approximately(y, 170, 2, "after a drag to 170 (+50): Year's header width (66 = the old CSS floor held it)");
        const r = rowCell("year");
        if (r) assert.approximately(w(r), y, 1, "rows agree with the header");
        assert.approximately(Number(col("year").width), 170, 2, "the width stored at the drag's end is the one shown");
    });

    it("a drag below the floor still stops at 66 px: the model minimum 50 + 16", async () => {
        assert.equal(col("year").minWidth, 50, "the first column carries the model minimum");
        await dragFirstTo(20);
        assert.approximately(w(headCell("year")), 66, 1, "Year stops at the floor");
        await dragFirstTo(120);
        assert.approximately(w(headCell("year")), 120, 2, "and grows again");
    });
});
