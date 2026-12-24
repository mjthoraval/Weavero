/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// people.json's forward guard, step B0 of the trees plan (MJT's Q6, 2026-12-11 06:35: "B0 on devline before any
// producer ships: v:2 only when needed, newer file = visible read-only"). A file a newer Weavero wrote is read and
// shown, never written over, and the Researchers tab says so; both writers go through one serializer, so the quiet
// save (the notes being typed) keeps the coloured tags it used to drop. Written before the code: every test but the
// last fails on 1.4.0-dev.20. The rules themselves: test/unit/people-store.unit.ts. Since the trees plan's Phase A
// this build reads and writes format 2 (the genealogy model), since ids140 format 3 (the user's word on a profile
// elsewhere) and since gsfacts140 format 4 (their word on a research topic), so "newer" here is a number
// no build has reached: a new format does not make this spec false (format 5 did)
// (test/unit/people-genealogy.unit.ts holds the format rules).

describe("Weavero — Researchers: people.json from a newer Weavero (trees plan B0)", function () {
    this.timeout(60000);
    let wv, win;
    let original = null;
    let rec = null;
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns", "people.pane"];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const readRaw = async () => JSON.parse(await IOUtils.readUTF8(storePath()));
    const writeRaw = async (doc) => { const text = JSON.stringify(doc, null, 1); await IOUtils.writeUTF8(storePath(), text); return text; };
    const reload = async () => { wv._wvPeopleDB = null; await wv._wvPeopleLoad(); };
    const notice = () => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector("[data-wv-pp-readonly]") : null; };
    const render = () => { wv._wvPeopleTabOpen(win, {}); const v = wv._wvPeopleViewOf(win); v.sel = null; v.view = "table"; v.q = ""; wv._wvPeopleTabRender(win); };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleLoad", "_wvPeopleSave", "_wvPeopleSaveQuiet", "_wvPeopleCreate", "_wvPeopleTagColors", "_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleTabOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { original = await IOUtils.readUTF8(storePath()); } catch (e) { original = null; }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        await reload();
        rec = await wv._wvPeopleCreate("Guard", "Bee");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const raw = await readRaw();
        raw.tagColors = [{ name: "convection", color: "#ff6666" }];
        await writeRaw(raw);
        await reload();
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try {
            if (original == null) await IOUtils.remove(storePath(), { ignoreAbsent: true });
            else await IOUtils.writeUTF8(storePath(), original);
        } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the quiet save keeps the coloured tags", async function () {
        assert.deepEqual(wv._wvPeopleTagColors().map((c) => c.name), ["convection"], "read back");
        await wv._wvPeopleSaveQuiet([rec]);
        const raw = await readRaw();
        assert.isArray(raw.tagColors, "tagColors written by the quiet save: " + JSON.stringify(Object.keys(raw)));
        assert.deepEqual(raw.tagColors.map((c) => c.name), ["convection"]);
        assert.equal(raw.v, 1, "this build's format");
    });

    it("a researcher with a genealogy field is written as format 2, read back, and format 1 again without it (trees plan Phase A)", async function () {
        const r = wv._wvPeopleGetRec(rec.id);
        r.hiddenWorks = [{ id: "W123", title: "A homonym's paper", at: "2026-12-19" }];
        await wv._wvPeopleSave([r]);
        let raw = await readRaw();
        assert.equal(raw.v, 2, "format 2 while a record holds a genealogy field");
        assert.deepEqual(raw.tagColors.map((c) => c.name), ["convection"], "the coloured tags kept");
        await reload();
        assert.deepEqual((wv._wvPeopleGetRec(rec.id).hiddenWorks || []).map((h) => h.id), ["W123"], "read back by this build");
        assert.isNotOk(wv._wvPeopleDB.readOnly, "this build writes format 2: " + wv._wvPeopleDB.roWhy);
        const r2 = wv._wvPeopleGetRec(rec.id);
        delete r2.hiddenWorks;
        await wv._wvPeopleSaveQuiet([r2]);
        raw = await readRaw();
        assert.equal(raw.v, 1, "back to format 1, which 1.4.0 writes too");
        assert.notProperty(raw.people[0], "hiddenWorks");
    });

    it("a file a newer Weavero wrote is read, shown, and never written over", async function () {
        const raw = await readRaw();
        raw.v = 99;
        raw.people[0].fromTheFuture = { kept: true };
        const text = await writeRaw(raw);
        await reload();
        assert.isOk(wv._wvPeopleGetRec(rec.id), "its researchers are read");
        await wv._wvPeopleSave([wv._wvPeopleGetRec(rec.id)]);
        await wv._wvPeopleSaveQuiet([wv._wvPeopleGetRec(rec.id)]);
        assert.equal(await IOUtils.readUTF8(storePath()), text, "the file is byte for byte the newer Weavero's");
    });

    it("the Researchers tab says it is read-only, visibly", async function () {
        render();
        const n = await wvT.waitFor(() => notice(), 6000, 40);
        assert.isOk(n, "a notice in the tab");
        assert.equal(n.getAttribute("data-wv-pp-readonly"), "newer");
        assert.notEqual(win.getComputedStyle(n).display, "none", "drawn");
        // The tab is selected after it is added (_wvPeopleTabOpen) and the selection renders it again: the
        // first notice is replaced, so wait for the tab, then read the LIVE notice (si3/si3b, 2026-12-16: the
        // element held from the first render was detached, 0 px).
        const ZT = win.Zotero_Tabs, tab = () => wv._wvPeopleTabOf(win);
        assert.isOk(await wvT.waitFor(() => !!(tab() && ZT.selectedID === tab().id), 5000, 40), "the Researchers tab, selected");
        const live = await wvT.waitFor(() => { const m = notice(); return m && m.getBoundingClientRect().height > 0 ? m : null; }, 5000, 40);
        const now = notice();
        assert.isOk(live, "takes room: " + (now ? "height " + now.getBoundingClientRect().height : "no notice in the tab now"));
        assert.include(live.textContent, "newer Weavero", "says why (the runner is pinned to en-US)");
    });

    it("a file of this build's format shows no notice", async function () {
        const raw = await readRaw();
        raw.v = 1;
        await writeRaw(raw);
        await reload();
        render();
        assert.isOk(await wvT.waitFor(() => (wv._wvPeopleRootOf(win) ? true : null), 6000, 40), "the tab");
        assert.isNull(notice(), "no notice");
    });
});
