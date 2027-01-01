/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */
// A researcher's page left with a form half filled in: Back, an entry of the left pane or another researcher dropped it
// without a word (found by hand 2026-12-27). It is kept now, and there again when the page is opened again.
describe("Weavero — Researchers: a half-filled form is kept when its page is left", function () {
    this.timeout(60000);
    let wv, win, a, b;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const page = () => { const m = q(".wv-pp-main[data-wv-pp-record]"); return m ? m.getAttribute("data-wv-pp-record") : null; };
    const mode = () => { const m = q(".wv-pp-main[data-wv-pp-record]"); return m ? m.getAttribute("data-wv-pp-mode") : null; };
    const field = (key) => q("[data-wv-pp-evfield='" + key + "']");
    const there = async (id) => assert.isOk(await wvT.waitFor(() => page() === id, 8000, 40), "fixture: the page of " + id);
    const listed = async () => assert.isOk(await wvT.waitFor(() => !page(), 8000, 40), "fixture: the page is left");
    const open = async (id) => { wv._wvPeopleTableOpen(win, id, false); await there(id); };
    const type = (el, text) => { el.value = text; el.dispatchEvent(new win.Event("input", { bubbles: true })); };
    /** An event begun on `id`'s page, not saved. */
    const begin = async (id) => {
        wv._wvPeopleTableOpen(win, id, true);
        await there(id);
        q("[data-wv-pp-act='event-add']").click();
        assert.isOk(await wvT.waitFor(() => field("what"), 5000, 40), "fixture: the form");
        type(field("what"), "wvkept talk");
        type(field("note"), "wvkept note");
    };
    const said = () => ({ mode: mode(), what: field("what") && field("what").value, note: field("note") && field("note").value });
    const KEPT = { mode: "edit", what: "wvkept talk", note: "wvkept note" }, NONE = { mode: "view", what: null, note: null };
    const drop = async () => { await wv._wvPeoplePageEdit(win, false, "cancel"); };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTableOpen", "_wvPeoplePageEdit", "_wvPeopleRootOf", "_wvPeopleCreate"]) wvT.method(m);
        win = Zotero.getMainWindow();
        await IOUtils.remove(storePath(), { ignoreAbsent: true });
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        a = await wv._wvPeopleCreate("Wvkepta", "Ana");
        b = await wv._wvPeopleCreate("Wvkeptb", "Bo");
        await wv._wvPeopleSave([a, b]);
        wv._wvPeopleTabOpen(win, { personID: a.id });
        await there(a.id);
    });
    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        await IOUtils.remove(storePath(), { ignoreAbsent: true });
        wv._wvPeopleDB = null;
    });

    /** @type {Array<[string, () => any]>} */
    const WAYS = [
        ["Back", async () => { q("[data-wv-pp-act='back']").click(); await listed(); }],
        ["an entry of the left pane", async () => { q("[data-wv-pp-nav='all']").click(); await listed(); }],
        ["another researcher, whose page has none of it", async () => { await open(b.id); assert.deepEqual(said(), NONE); }],
    ];
    for (const [name, leave] of WAYS) {
        it("left by " + name, async function () {
            await begin(a.id);
            await leave();
            await open(a.id);
            assert.deepEqual(said(), KEPT);
            await drop();
            assert.deepEqual(said(), NONE, "Cancel drops it");
            await leave();
            await open(a.id);
            assert.deepEqual(said(), NONE, "for good");
        });
    }
    it("opened again from elsewhere than the list", async function () {
        await begin(a.id);
        await WAYS[0][1]();
        wv._wvPeopleTabOpen(win, { personID: a.id });
        await there(a.id);
        assert.deepEqual(said(), KEPT);
        await drop();
    });
    it("an edit mode with nothing typed is not kept", async function () {
        wv._wvPeopleTableOpen(win, a.id, true);
        await there(a.id);
        await WAYS[0][1]();
        await open(a.id);
        assert.deepEqual(said(), NONE);
    });
});
