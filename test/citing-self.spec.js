/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Citing my work, the You record and my papers (src/modules/citing.ts; plan
// work/my-citations-mvp-plan-2026-12-06.md M-a..M-d, approved by MJT 2026-12-06):
//  - "This Is Me" on a Researchers record: one record only carries it (`self`),
//    kept by the normalizer at a reload and by a merge;
//  - the You row first in the table under every sort, its name "You · <name>",
//    bold (Zotero's unread weight) with the count of new citing works in its tooltip;
//  - "Count as My Paper": OpenAlex's type decides by default (`oaType`), a toggle on
//    each Publications row of You writes `own`, "44 counted of 87" on the probe's mix;
//    a cache from before `oaType` asks for one Refresh;
//  - the item menu's command (called directly: selecting My Library meets the Feeds
//    tab's default, plan §8.3); without MenuManager no entry and no error;
//  - nothing written to any library.

describe("Weavero — Citing my work: the You record and my papers", function () {
    this.timeout(90000);
    let wv, lib, win, A, B, item;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const libCounts = async () => ({
        items: await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM items"),
        notes: await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM itemNotes"),
        colls: await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM collections"),
    });
    let before0 = null;

    /** The probe's 87 works (2026-12-06): article 33, conference-abstract 16,
     *  conference-paper 6, dataset 27, preprint 3, review 1, dissertation 1. */
    function probeWorks() {
        /** @type {Array<[string, number, string]>} */
        const mix = [["article", 33, "journalArticle"], ["conference-abstract", 16, "conferencePaper"], ["conference-paper", 6, "conferencePaper"],
            ["dataset", 27, "dataset"], ["preprint", 3, "preprint"], ["review", 1, "journalArticle"], ["dissertation", 1, "thesis"]];
        const out = [];
        let n = 0;
        for (const [t, k, z] of mix) for (let i = 0; i < k; i++) {
            n++;
            out.push({ id: "W99" + String(n).padStart(4, "0"), doi: "10.9999/wv-ct-" + n, title: "WV-CT probe work " + n + " " + t, year: 2000 + (n % 26), venue: "J. Test",
                authors: ["Wv Selftest"], nAuthors: 1, type: z, oaType: t });
        }
        return out;
    }

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPeopleCreate", "_wvPeopleSetFlag", "_wvPeopleCacheWrite", "_wvPeopleTabOpen", "_wvPeopleTableIds", "_wvPeopleTableNames",
            "_wvCitingSelf", "_wvCitingOwnToggle", "_wvCitingItemMenuCommand", "_wvCitingRegisterMenu", "_wvCitingNewCount", "_wvCitingStoreWrite"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        item = new Zotero.Item("journalArticle");
        item.setField("title", "WV-CT a paper of mine that OpenAlex does not list");
        item.setCreators([{ firstName: "Wv", lastName: "Selftest", creatorType: "author" }]);
        await item.saveTx();
        before0 = await libCounts();
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-cache"), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "citing"), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { if (item) await item.eraseTx(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("This Is Me on A then on B: B alone carries it, through a reload of people.json and a merge", async function () {
        A = await wv._wvPeopleCreate("Selftest", "Wv");
        B = await wv._wvPeopleCreate("Othertest", "Wv");
        await wv._wvPeopleSetFlag(A.id, "self", true);
        assert.strictEqual(wv._wvCitingSelf() && wv._wvCitingSelf().id, A.id);
        await wv._wvPeopleSetFlag(B.id, "self", true);
        assert.isNotOk(wv._wvPeopleGetRec(A.id).self, "A no longer");
        assert.strictEqual(wv._wvPeopleGetRec(B.id).self, true);
        // A reload: the normalizer keeps the field.
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        assert.strictEqual(wv._wvCitingSelf() && wv._wvCitingSelf().id, B.id, "kept by wvPpNormalizeRecord");
        const n = lib.wvPpNormalizeRecord({ id: "p1", last: "X", first: "Y", self: true, own: { add: ["W1", 3], drop: ["item:1/ABCD2345"] } });
        assert.strictEqual(n.self, true);
        assert.deepEqual(n.own, { add: ["W1"], drop: ["item:1/ABCD2345"] });
        assert.isUndefined(lib.wvPpNormalizeRecord({ id: "p2", last: "X", first: "Y", self: "yes" }).self);
        // A merge: the kept record takes the dropped one's `self` and `own`.
        const keep = lib.wvPpNormalizeRecord({ id: "p3", last: "X", first: "Y" });
        const drop = lib.wvPpNormalizeRecord({ id: "p4", last: "X", first: "Y", self: true, own: { add: ["W7"], drop: ["W8"] } });
        lib.wvPpMergeInto(keep, drop);
        assert.strictEqual(keep.self, true, "merge carries self");
        assert.deepEqual(keep.own, { add: ["W7"], drop: ["W8"] }, "merge carries own");
        // Not Me: nobody.
        await wv._wvPeopleSetFlag(B.id, "self", false);
        assert.isNull(wv._wvCitingSelf());
        await wv._wvPeopleSetFlag(A.id, "self", true);
    });

    it("the menus: This Is Me / Not Me in the row menu and the page menu", async function () {
        wv._wvPeopleTabOpen(win, {});
        await wvT.waitFor(() => wv._wvPeopleTableIds(win).length >= 2, 10000);
        const pop = wv._wvPeopleRowMenu(win, B.id, null, 10, 10);
        try {
            assert.isOk(pop && pop.querySelector("[data-wv-pp-rmenu='self']"), "This Is Me on another record");
        }
        finally { try { pop.hidePopup(); } catch (e) {} }
        const pop2 = wv._wvPeopleRowMenu(win, A.id, null, 10, 10);
        try {
            assert.isOk(pop2 && pop2.querySelector("[data-wv-pp-rmenu='notself']"), "Not Me on the You record");
        }
        finally { try { pop2.hidePopup(); } catch (e) {} }
    });

    it("the You row: first under every sort, \"You ·\" before the name, bold with the count of new in its tooltip", async function () {
        const prev = Zotero.Prefs.get("weavero.people.columns");
        try {
            for (const sort of [{ name: { ordinal: 0, sortDirection: 1 } }, { name: { ordinal: 0, sortDirection: -1 } }]) {
                Zotero.Prefs.set("weavero.people.columns", JSON.stringify(sort));
                const ids = wv._wvPeopleTableIds(win);
                assert.strictEqual(ids[0], A.id, "You first: " + JSON.stringify(sort) + " -> " + ids.join(","));
            }
        }
        finally { if (prev == null) Zotero.Prefs.clear("weavero.people.columns"); else Zotero.Prefs.set("weavero.people.columns", prev); }
        // A search that leaves You out hides it.
        const v = wv._wvPeopleViewOf(win);
        v.q = "Othertest";
        try { assert.notInclude(wv._wvPeopleTableIds(win), A.id, "a search that excludes You hides it"); }
        finally { v.q = ""; }
        wv._wvPeopleTabRender(win);
        const row = await wvT.waitFor(() => q("[data-wv-pp-person='" + A.id + "']"), 10000);
        assert.isOk(row, "the You row drawn");
        assert.match(row.querySelector(".wv-pp-tnametext").textContent, /^You · /, "You · <name>");
        // Two new citing works in its store: bold, the count in the tooltip.
        const t = new Date().toISOString();
        await wv._wvCitingStoreWrite(A.id, { v: 1, base: t, cited: [], diffs: [],
            citers: { "L1/AAAA1111": { first: t, seen: false }, "L1/AAAA2222": { first: t, seen: false }, "L1/AAAA3333": { first: t, seen: true } } });
        assert.strictEqual(wv._wvCitingNewCount(A.id), 2);
        wv._wvPeopleTabRender(win);
        const row2 = await wvT.waitFor(() => { const r = q("[data-wv-pp-person='" + A.id + "']"); return r && r.classList.contains("wv-pp-unread") ? r : null; }, 10000);
        assert.isOk(row2, "bold while new");
        assert.equal(win.getComputedStyle(row2.querySelector(".wv-pp-tnametext")).fontWeight, "600", "Zotero's unread weight");
        assert.match(row2.querySelector(".wv-pp-tnametext").getAttribute("title") || row2.getAttribute("title") || "", /2/, "the count in the tooltip");
        await wv._wvCitingStoreWrite(A.id, { v: 1, base: t, cited: [], diffs: [], citers: {} });
        wv._wvPeopleTabRender(win);
        await wvT.waitFor(() => { const r = q("[data-wv-pp-person='" + A.id + "']"); return r && !r.classList.contains("wv-pp-unread"); }, 10000);
    });

    it("Count as My Paper: the type defaults give 44 counted of 87; a toggle writes `own`", async function () {
        await wv._wvPeopleCacheWrite(A.id, { v: 1, date: "2026-12-06T10:00:00.000Z", works: probeWorks(), worksCount: 87 });
        wv._wvPeopleTabOpen(win, { personID: A.id });
        const cnt = await wvT.waitFor(() => q("[data-wv-pp-counted]"), 15000);
        assert.isOk(cnt, "the count in the Publications title");
        assert.strictEqual(cnt.getAttribute("data-wv-pp-counted"), "44");
        assert.match(cnt.textContent, /44/);
        assert.match(cnt.textContent, /87/);
        assert.isNotOk(q("[data-wv-pp-ownhint]"), "every work has its OpenAlex type: no Refresh asked");
        // A dataset switched on from its row.
        const ds = await wvT.waitFor(() => q("[data-wv-pp-work] [data-wv-pp-own='false']"), 10000);
        assert.isOk(ds, "a row not counted has its toggle off");
        const wid = ds.closest("[data-wv-pp-work]").getAttribute("data-wv-pp-work");
        ds.click();
        await wvT.waitFor(() => (wv._wvPeopleGetRec(A.id).own || { add: [] }).add.includes(wid), 10000);
        assert.include(wv._wvPeopleGetRec(A.id).own.add, wid, "own.add");
        await wvT.waitFor(() => { const c = q("[data-wv-pp-counted]"); return c && c.getAttribute("data-wv-pp-counted") === "45"; }, 10000);
        // And off again: back to the default, nothing kept.
        await wv._wvCitingOwnToggle(A.id, { id: wid, oaType: "dataset" }, false);
        assert.notInclude((wv._wvPeopleGetRec(A.id).own || { add: [] }).add, wid);
    });

    it("a cache from before the OpenAlex type: the title asks for one Refresh", async function () {
        const works = probeWorks().slice(0, 5).map((w) => { const c = Object.assign({}, w); delete c.oaType; return c; });
        await wv._wvPeopleCacheWrite(A.id, { v: 1, date: "2026-12-01T10:00:00.000Z", works, worksCount: 5 });
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => q("[data-wv-pp-ownhint]"), 10000), "Refresh to apply the type defaults");
    });

    it("the item menu's command: a library item OpenAlex does not list counts by its library key; Not My Paper takes it back", async function () {
        await wv._wvCitingItemMenuCommand(item, true);
        const id = "item:" + item.libraryID + "/" + item.key;
        assert.include((wv._wvPeopleGetRec(A.id).own || { add: [] }).add, id);
        await wv._wvCitingItemMenuCommand(item, false);
        const own = wv._wvPeopleGetRec(A.id).own || { add: [], drop: [] };
        assert.notInclude(own.add, id);
    });

    it("without MenuManager: no entry, no error", function () {
        const Z = /** @type {any} */ (Zotero);
        const MM = Z.MenuManager;
        const had = wv._wvCitingMenuID;
        try {
            wv._wvCitingUnregisterMenu();
            Z.MenuManager = undefined;
            wv._wvCitingRegisterMenu();
            assert.isNotOk(wv._wvCitingMenuID, "nothing registered");
        }
        finally {
            Z.MenuManager = MM;
            if (had) wv._wvCitingRegisterMenu();
        }
    });

    it("nothing was written to any library", async function () {
        assert.deepEqual(await libCounts(), before0);
    });
});
