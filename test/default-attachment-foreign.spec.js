/* global describe, it, before, afterEach, expect, Zotero, wvT */

// Another plugin's patch over the methods the default attachment wraps (review
// 2026-12-23, r3-itempane findings 4 and 5). Weavero goes back on top of what it
// finds there and keeps it below, as it always did for getBestAttachment
// (default-attachment.spec.js, "re-asserts over a competing wrapper"): for
// getAttachments, getNotes and the items list's _renderCell it rebuilt from the
// function it had saved first, and the other plugin's patch was gone. And a disable
// with a foreign patch over getBestAttachment left the two others wrapped.

describe("Weavero — default attachment: another plugin's patch over the same methods is kept", () => {
    let wv, proto, itp, view, native;

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        proto = /** @type {any} */ (Zotero.Item.prototype);
        if (!wv || !wv._wvWireDefaultAttachment || !wv._wvWireDefattMarker) wvT.absent("_wvWireDefaultAttachment");
        view = /** @type {any} */ (Zotero.getMainWindow()).ZoteroPane.itemsView;
        itp = Object.getPrototypeOf(view);
        while (itp && !Object.prototype.hasOwnProperty.call(itp, "_renderCell")) itp = Object.getPrototypeOf(itp);
        wv._wvWireDefaultAttachment();
        wv._wvWireDefattMarker();
        native = {
            getBestAttachment: proto._wvOrigGetBestAttachment, getBestAttachments: proto._wvOrigGetBestAttachments,
            getAttachments: proto._wvDefattOrigGetAtts, getNotes: proto._wvDefattOrigGetNotes, render: itp._wvDefattOrigRenderCell,
        };
        for (const k of Object.keys(native)) expect(native[k], k + ": the function below Weavero's").to.be.a("function");
    });

    /** Zotero's own functions back, then Weavero's one layer on them. */
    afterEach(() => {
        wv._wvUnwireDefaultAttachment();
        wv._wvUnwireDefattMarker();
        for (const k of ["getBestAttachment", "getBestAttachments", "getAttachments", "getNotes"]) proto[k] = native[k];
        for (const k of ["_wvDefaultAttWired", "_wvDefaultAttFn", "_wvDefaultAttPluralFn", "_wvOrigGetBestAttachment", "_wvOrigGetBestAttachments"]) delete proto[k];
        itp._renderCell = native.render;
        wv._wvWireDefaultAttachment();
        wv._wvWireDefattMarker();
        expect(proto._wvDefattOrigGetAtts).to.equal(native.getAttachments);
        expect(itp._wvDefattOrigRenderCell).to.equal(native.render);
    });

    /** Another plugin's patch of `obj[name]`: counts its calls, calls what it found. */
    function foreign(obj, name, answer) {
        const found = obj[name];
        const f = /** @type {any} */ (/** @this {any} */ function (...a) { f.calls++; return answer ? answer() : found.apply(this, a); });
        f.calls = 0;
        f.found = found;
        obj[name] = f;
        return f;
    }

    it("getAttachments and getNotes: Weavero back on top, the other patch still called", async () => {
        foreign(proto, "getBestAttachment");   // what makes Weavero wire again
        const atts = foreign(proto, "getAttachments"), notes = foreign(proto, "getNotes");
        wv._wvWireDefaultAttachment();
        expect(proto.getAttachments).to.equal(proto._wvDefattGetAttsFn);
        expect(proto.getNotes).to.equal(proto._wvDefattGetNotesFn);
        const p = new Zotero.Item("journalArticle");
        p.libraryID = Zotero.Libraries.userLibraryID;
        p.setField("title", "WV-TEST foreign patch");
        await p.saveTx();
        try {
            atts.calls = notes.calls = 0;
            p.getAttachments();
            p.getNotes();
            expect(atts.calls, "their getAttachments").to.equal(1);
            expect(notes.calls, "their getNotes").to.equal(1);
        }
        finally { await p.eraseTx(); }
    });

    it("_renderCell: the same", () => {
        const doc = Zotero.getMainWindow().document;
        const f = foreign(itp, "_renderCell", () => doc.createElement("span"));
        wv._wvWireDefattMarker();
        expect(itp._renderCell).to.equal(itp._wvDefattRenderFn);
        f.calls = 0;
        itp._renderCell.call(view, 0, "", {}, false);
        expect(f.calls).to.equal(1);
    });

    it("the other plugin stopping, which puts back the function it found, adds no layer of Weavero's", () => {
        for (let n = 0; n < 3; n++) {
            foreign(proto, "getBestAttachment");
            const a = foreign(proto, "getAttachments"), r = foreign(itp, "_renderCell");
            wv._wvWireDefaultAttachment();
            wv._wvWireDefattMarker();
            proto.getAttachments = a.found;
            itp._renderCell = r.found;
            foreign(proto, "getBestAttachment");
            wv._wvWireDefaultAttachment();
            wv._wvWireDefattMarker();
        }
        expect(proto._wvDefattOrigGetAtts, "straight on Zotero's getAttachments").to.equal(native.getAttachments);
        expect(itp._wvDefattOrigRenderCell, "straight on Zotero's _renderCell").to.equal(native.render);
    });

    it("a disable with another patch over getBestAttachment takes the rest off", () => {
        const Z = /** @type {any} */ (Zotero);
        expect(Z._wvDefattDerivedObsID, "the observer is there").to.be.ok;
        const f = foreign(proto, "getBestAttachment");
        wv._wvUnwireDefaultAttachment();
        expect(proto.getBestAttachment, "their patch is untouched").to.equal(f);
        expect(proto.getAttachments).to.equal(native.getAttachments);
        expect(proto.getNotes).to.equal(native.getNotes);
        expect(Z._wvDefattDerivedObsID, "no observer left").to.not.be.ok;
    });

    it("a disable with another patch over getNotes leaves that patch, and Weavero's function below it stands aside", async () => {
        const p = new Zotero.Item("journalArticle");
        p.libraryID = Zotero.Libraries.userLibraryID;
        p.setField("title", "WV-TEST foreign patch, notes");
        await p.saveTx();
        for (const t of ["one", "two"]) {
            const n = new Zotero.Item("note");
            n.libraryID = p.libraryID;
            n.parentID = p.id;
            n.setNote("<p>WV-TEST " + t + "</p>");
            await n.saveTx();
        }
        let asked = 0;
        const real = wv._wvDefattDerived;
        wv._wvDefattDerived = function (...a) { asked++; return real.apply(this, a); };
        try {
            p.getNotes();
            expect(asked, "Weavero's function acts while it is on").to.be.above(0);
            const f = foreign(proto, "getNotes");
            wv._wvUnwireDefaultAttachment();
            expect(proto.getNotes, "their patch is untouched").to.equal(f);
            asked = f.calls = 0;
            expect(p.getNotes()).to.have.length(2);
            expect(f.calls).to.equal(1);
            expect(asked, "Weavero's function below asks nothing").to.equal(0);
        }
        finally { delete wv._wvDefattDerived; await p.eraseTx(); }
    });
});
