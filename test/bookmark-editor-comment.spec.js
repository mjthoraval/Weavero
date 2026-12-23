/* global describe, it, before, afterEach, assert, Zotero */

// The bookmark editor compared its comment field with the comment as it is at
// Save, not as it was shown: an untouched field put an old comment back over a
// newer one (a sync, an edit in the reader). Review of 2026-12-23, r3-bookmarks 4.

describe("Weavero — the bookmark editor writes only what was edited", () => {
    let wv;
    const ownStubs = [];
    const stubPlugin = (name, fn) => {
        const own = Object.prototype.hasOwnProperty.call(wv, name);
        ownStubs.push({ name, own, orig: wv[name] });
        wv[name] = fn;
    };

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        wvT.method("_bmShowBookmarkEditor");
    });

    afterEach(() => {
        for (const s of ownStubs.splice(0).reverse()) { if (s.own) wv[s.name] = s.orig; else delete wv[s.name]; }
    });

    /** Open the editor with its dialog replaced: gives what it showed and its Save. */
    const open = async (entry, calls) => {
        /** @type {any} */
        let opts = null;
        stubPlugin("_bmShowEditDialog", (_doc, _win, o) => { opts = o; });
        await wv._bmShowBookmarkEditor(Zotero.getMainWindow(), entry, {
            rename: (t) => { calls.push("rename " + t); }, resetName: () => {}, setUrl: () => {},
            setComment: (c) => { calls.push("comment " + c); }, reRender: () => {},
        });
        assert.ok(opts, "the editor opened");
        return opts;
    };
    const fakeAnnotation = (comment) => {
        const ann = { annotationComment: comment, saves: 0, saveTx: async () => { ann.saves++; } };
        stubPlugin("_bmAnnotationItem", async () => ann);
        return ann;
    };
    const entry = () => ({ id: "wv-trA", type: "item", libraryID: 1, itemKey: "WVTRANNO", label: "old name" });

    it("an untouched comment field never puts an old annotation comment back", async () => {
        const calls = [], ann = fakeAnnotation("old");
        const o = await open(entry(), calls);
        ann.annotationComment = "newer, from a sync";
        await o.onSave("new name", o.commentValue, null);
        assert.deepEqual(calls, ["rename new name"], "the title is saved");
        assert.deepEqual([ann.annotationComment, ann.saves], ["newer, from a sync", 0], "the comment is not written");
    });

    it("an edited comment is saved", async () => {
        const ann = fakeAnnotation("old");
        const o = await open(entry(), []);
        await o.onSave("old name", "mine", null);
        assert.deepEqual([ann.annotationComment, ann.saves], ["mine", 1]);
    });

    it("the same for a bookmark's own comment", async () => {
        const calls = [], e = { id: "wv-trB", type: "url", url: "https://example.org/", label: "L", comment: "old" };
        const o = await open(e, calls);
        e.comment = "newer";
        await o.onSave("L", o.commentValue, null);
        assert.deepEqual(calls, []);
        await o.onSave("L", "mine", null);
        assert.deepEqual(calls, ["comment mine"]);
    });
});
