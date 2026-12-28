/* global describe, it, before, after, assert, Zotero, wvT */

// Review of 26 Dec 2026, G15: a group left or deleted. Zotero erases its library with one "group" event and none for its
// items (library.js, group.js _finalizeErase): Item Links and Backlinks went on counting its notes until a restart.
// The groups here are local ones of the runner's throwaway profile, with random ids, never a real group's.

describe("Weavero \u2014 Item Links and Backlinks: a group left", function () {
    this.timeout(60000);
    let wv, paper;
    const made = [], groups = [];
    const makeGroup = async (id = 0) => {
        while (!id || Zotero.Groups.getLibraryIDFromGroupID(id)) id = Zotero.Utilities.rand(100000, 1000000);
        const g = /** @type {any} */ (new Zotero.Group());
        Object.assign(g, { id, name: "wv-blg", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        await g.saveTx();
        groups.push(g);
        return g;
    };
    const book = async (libraryID, title, key) => {
        const it = new Zotero.Item("book");
        it.libraryID = libraryID;
        if (key) { it.key = key; await it.loadPrimaryData(false); }
        it.setField("title", title);
        await it.saveTx();
        return it;
    };
    const note = async (libraryID, href) => {
        const n = new Zotero.Item("note");
        n.libraryID = libraryID;
        n.setNote('<p>WVBLG see <a href="' + href + '">it</a> and <a href="https://example.org/wvblg">a page</a></p>');
        await n.saveTx();
        return n;
    };
    const mine = () => Zotero.Libraries.userLibraryID;

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBlEnsure", "_wvBlCount", "_wvLkCount", "_wvLkOut", "_wvBl"]) wvT.method(m);
        paper = await book(mine(), "WVBLG my paper");
        made.push(paper);
        await wv._wvBlEnsure();
    });
    after(async function () {
        for (const g of groups) { try { if (Zotero.Groups.get(g.id)) await g.eraseTx(); } catch (e) {} }
        await wvT.erase(...made.reverse());
    });

    it("its notes no longer count as backlinks of your papers", async function () {
        const g = await makeGroup();
        const n = await note(g.libraryID, "zotero://select/library/items/" + paper.key);
        assert.isOk(await wvT.waitFor(() => (wv._wvBlCount(paper) === 1 ? true : null), 5000, 30), "fixture: one backlink");
        await g.eraseTx();
        assert.isOk(await wvT.waitFor(() => (wv._wvBlCount(paper) === 0 ? true : null), 3000, 30), "none once the group is left: " + wv._wvBlCount(paper));
        const ix = wv._wvBl();
        assert.isFalse(ix.bySource.has(n.id) || ix.outBySource.has(n.id) || ix.extBySource.has(n.id), "the note is out of the index");
    });

    it("your note's link to its paper no longer counts, and counts again when the group comes back", async function () {
        const g = await makeGroup(), gid = g.id;
        const far = await book(g.libraryID, "WVBLG a group's paper"), key = far.key;
        const n = await note(mine(), "zotero://select/groups/" + gid + "/items/" + key);
        made.push(n);
        assert.isOk(await wvT.waitFor(() => (wv._wvLkCount(n) === 1 ? true : null), 5000, 30), "fixture: one link");
        await g.eraseTx();
        assert.isOk(await wvT.waitFor(() => (wv._wvLkCount(n) === 0 ? true : null), 3000, 30), "broken once the group is left: " + wv._wvLkCount(n));
        assert.deepEqual(wv._wvLkOut(n).map((r) => [r.broken, r.group]), [["library", gid]], "its library is not here, as after a restart");
        const back = await makeGroup(gid);
        await book(back.libraryID, "WVBLG a group's paper", key);
        assert.isOk(await wvT.waitFor(() => (wv._wvLkCount(n) === 1 ? true : null), 5000, 30), "the group joined again: the link leads to its paper");
    });
});
