/* global describe, it, before, after, assert, Zotero */

// Manual annotation ordering + PER-DOCUMENT sort (forum request 132987 +
// user calls 2026-08-28). The sort mode is a document property stored with
// the order in weavero/ann-order.json ({mode, dir, keys} per "lib:key");
// the old global pref is retired. Display-only: rank map over the render
// wrapper, sortIndex untouched. A drop captures the CURRENT VISIBLE order
// and flags only that document manual.

describe("Weavero — per-document annotation sort + manual order", () => {
    let wv;
    const stubReaderFor = (key) => ({ itemID: -1, __specKey: key });

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._wvAnnManualMove !== "function") wvT.absent('!wv || typeof wv._wvAnnManualMove !== "function"');
    });

    const withAtt = async (key, fn) => {
        const orig = wv._wvReaderAtt;
        wv._wvReaderAtt = (r) => ({ libraryID: 1, itemKey: (r && r.__specKey) || key, att: null });
        try { return await fn(); }
        finally { wv._wvReaderAtt = orig; }
    };

    it("sort mode is per document: one doc manual, another untouched", async () => {
        await withAtt("SPECDOCA", async () => {
            await wv._wvAnnOrderWrite(1, "SPECDOCA", { mode: "manual", dir: "asc", keys: ["K1", "K2"] });
            assert.equal(wv._wvAnnSort(stubReaderFor("SPECDOCA")).field, "manual");
            assert.equal(wv._wvAnnSort(stubReaderFor("SPECDOCB")).field, "position",
                "other documents stay at the default");
            assert.equal(wv._wvAnnSort().field, "position", "no reader = default");
        });
    });

    it("setting a date mode writes THIS document's entry only", async () => {
        await withAtt("SPECDOCC", async () => {
            const rd = stubReaderFor("SPECDOCC");
            wv._wvAnnSetSort("dateAdded", undefined, rd);
            await new Promise((r) => Zotero.getMainWindow().setTimeout(r, 200));
            assert.deepEqual(wv._wvAnnSort(rd), { field: "dateAdded", dir: "desc" });
            assert.equal(wv._wvAnnSort(stubReaderFor("SPECDOCD")).field, "position");
        });
    });

    it("legacy bare-array entries read as manual", () => {
        if (!wv._wvAnnOrderDoc) wv._wvAnnOrderDoc = { version: 1, orders: {} };
        wv._wvAnnOrderDoc.orders["1:SPECLEGACY"] = ["A", "B"];
        const e = wv._wvAnnOrderEntry(1, "SPECLEGACY");
        assert.equal(e.mode, "manual");
        assert.deepEqual(e.keys, ["A", "B"]);
        delete wv._wvAnnOrderDoc.orders["1:SPECLEGACY"];
    });

    it("a move captures the visible order and flags only that document", async () => {
        const doc = Zotero.getMainWindow().document.implementation
            .createHTMLDocument("wv-ann-move");
        const list = doc.createElement("div");
        list.id = "annotationsView";
        for (const k of ["A", "B", "C", "D"]) {
            const card = doc.createElement("div");
            card.className = "annotation";
            card.setAttribute("data-sidebar-annotation-id", k);
            list.appendChild(card);
        }
        doc.body.appendChild(list);
        await withAtt("SPECMOVE", async () => {
            const rd = stubReaderFor("SPECMOVE");
            await wv._wvAnnManualMove(rd, doc, "D", "B", true);
            assert.deepEqual(wv._wvAnnOrderGet(1, "SPECMOVE"), ["A", "D", "B", "C"]);
            assert.equal(wv._wvAnnSort(rd).field, "manual", "this doc flipped");
            assert.equal(wv._wvAnnSort(stubReaderFor("SPECMOVE2")).field, "position",
                "other docs untouched");
        });
    });

    it("no-ops on self-drops and unknown keys", async () => {
        const doc = Zotero.getMainWindow().document.implementation
            .createHTMLDocument("wv-ann-noop");
        await withAtt("SPECNOOP", async () => {
            await wv._wvAnnManualMove(stubReaderFor("SPECNOOP"), doc, "X", "X", true);
            await wv._wvAnnManualMove(stubReaderFor("SPECNOOP"), doc, "X", "Y", true);
            assert.deepEqual(wv._wvAnnOrderGet(1, "SPECNOOP"), []);
        });
    });

    // A filter or a search takes the hidden cards out of the sidebar
    // (reader annotations-view.js renders `!_hidden` only; the reader funnel
    // takes the annotations out of the reader). Their manual places were lost
    // at the next move, all of them ending after the visible ones (study of
    // 2026-12-23, finding 1; same code in 1.3.10; red on 1.4.0-dev.172).
    describe("with some annotations hidden by a filter", () => {
        const sidebar = (keys) => {
            const doc = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-ann-hidden");
            const list = doc.createElement("div");
            list.id = "annotationsView";
            for (const k of keys) {
                const card = doc.createElement("div");
                card.className = "annotation";
                card.setAttribute("data-sidebar-annotation-id", k);
                list.appendChild(card);
            }
            doc.body.appendChild(list);
            return doc;
        };
        // Document order A..E; date added runs the other way.
        const ANNS = ["A", "B", "C", "D", "E"].map((key, i) => ({
            key, annotationSortIndex: "0000" + i + "|000000|00000",
            dateAdded: "2026-01-0" + (9 - i) + " 10:00:00", dateModified: "2026-01-0" + (i + 1) + " 10:00:00",
        }));
        const withAnns = async (key, fn) => {
            const orig = wv._wvReaderAtt;
            wv._wvReaderAtt = () => ({ libraryID: 1, itemKey: key, att: { getAnnotations: () => ANNS.slice() } });
            try { return await fn(stubReaderFor(key)); }
            finally { wv._wvReaderAtt = orig; }
        };

        it("a move keeps the hidden ones where they were put", async () => {
            await withAnns("SPECHID1", async (rd) => {
                await wv._wvAnnOrderWrite(1, "SPECHID1", { mode: "manual", dir: "asc", keys: ["D", "B", "A", "E", "C"] });
                await wv._wvAnnManualMove(rd, sidebar(["D", "A", "C"]), "C", "A", true);
                assert.deepEqual(wv._wvAnnOrderGet(1, "SPECHID1"), ["D", "B", "C", "A", "E"]);
            });
        });

        it("the first move, from document order: the hidden ones keep their document place", async () => {
            await withAnns("SPECHID2", async (rd) => {
                await wv._wvAnnManualMove(rd, sidebar(["A", "C", "E"]), "E", "A", true);
                assert.deepEqual(wv._wvAnnOrderGet(1, "SPECHID2"), ["E", "A", "B", "C", "D"]);
            });
        });

        it("the first move, from a date order: they keep their place in that order", async () => {
            await withAnns("SPECHID3", async (rd) => {
                await wv._wvAnnOrderWrite(1, "SPECHID3", { mode: "dateAdded", dir: "asc", keys: [] });
                await wv._wvAnnManualMove(rd, sidebar(["E", "C", "A"]), "A", "E", true);
                assert.deepEqual(wv._wvAnnOrderGet(1, "SPECHID3"), ["A", "E", "D", "C", "B"]);
            });
        });

        it("picking Manual with a filter on captures every annotation, not the visible ones only", async () => {
            await withAnns("SPECHID4", async (rd) => {
                await wv._wvAnnOrderWrite(1, "SPECHID4", { mode: "dateAdded", dir: "asc", keys: [] });
                rd._iframeWindow = { document: sidebar(["E", "C"]) };
                wv._wvAnnSetSort("manual", undefined, rd);
                assert.deepEqual(wv._wvAnnOrderGet(1, "SPECHID4"), ["E", "D", "C", "B", "A"]);
            });
        });

        it("a visible card that is no Zotero annotation (the PDF's own) keeps its place too", async () => {
            await withAnns("SPECHID5", async (rd) => {
                await wv._wvAnnManualMove(rd, sidebar(["A", "PDF1", "C"]), "C", "A", true);
                assert.deepEqual(wv._wvAnnOrderGet(1, "SPECHID5"), ["C", "A", "PDF1", "B", "D", "E"]);
            });
        });
    });
});
