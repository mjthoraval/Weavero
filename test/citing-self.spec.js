/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils, ChromeUtils */

// Citing my work, the You record and my papers (src/modules/citing.ts; plan
// work/my-citations-mvp-plan-2026-12-06.md M-a..M-d, approved by MJT 2026-12-06):
//  - "This Is Me" on a Researchers record: one record only carries it (`self`),
//    kept by the normalizer at a reload and by a merge;
//  - the You row first in the table under every sort, its name "You · <name>",
//    bold (Zotero's unread weight) with the count of new citing works in its tooltip;
//  - "Count as My Paper": OpenAlex's type decides by default (`oaType`), the right-click menu
//    of one or several Publications rows of You writes `own`, "44 counted of 87" on the probe's
//    mix; no box on the rows (MJT 2026-12-31); a paper taken out by hand gray, "not counted";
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
            "_wvPeopleWorkMenu", "_wvPeopleWtContext", "_wvPeopleWtProbe", "_wvCitingSelf", "_wvCitingOwnToggle", "_wvCitingItemMenuCommand", "_wvCitingRegisterMenu", "_wvCitingNewCount", "_wvCitingStoreWrite"]) wvT.method(m);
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

    // File > Citing My Work said how to choose one; it is gone since 1.4.0 (MJT 2026-12-31), and these two menus are the way.
    it("nobody chosen: This Is Me is in the row menu and in the page's own menu, and choosing it there shows the citing papers' section", async function () {
        const root = () => wv._wvPeopleRootOf(win), sec = () => root() && root().querySelector("[data-wv-pp-sec='citing']");
        await wv._wvPeopleSetFlag(A.id, "self", false);
        try {
            assert.isNull(wv._wvCitingSelf(), "fixture: nobody");
            wv._wvPeopleTabOpen(win, {});
            await wvT.waitFor(() => wv._wvPeopleTableIds(win).length >= 2, 10000);
            const pop = wv._wvPeopleRowMenu(win, A.id, null, 10, 10);
            try { assert.isOk(pop && pop.querySelector("[data-wv-pp-rmenu='self']"), "the row menu"); }
            finally { try { pop.hidePopup(); } catch (e) {} }
            wv._wvPeopleTabOpen(win, { personID: A.id });
            const more = await wvT.waitFor(() => root() && root().querySelector("[data-wv-pp-act='more']"), 10000);
            assert.isOk(more, "fixture: the page's menu button");
            assert.isNotOk(sec(), "no section yet");
            more.click();
            const it = await wvT.waitFor(() => win.document.querySelector("#wv-pp-pagemenu [data-wv-pp-rmenu='self']"), 5000, 30);
            assert.isOk(it, "the page's own menu");
            it.doCommand();   // the menu closes by itself, and what it does comes after
            assert.isOk(await wvT.waitFor(() => wv._wvCitingSelf() && wv._wvCitingSelf().id === A.id && sec(), 10000, 50), "chosen, and the section is on the page");
        }
        finally {
            if (!wv._wvCitingSelf()) await wv._wvPeopleSetFlag(A.id, "self", true);
            // The next cases start on the table: opened again, the tab would keep the page.
            wv._wvPeopleTabClose(win);
            wv._wvPeopleTabOpen(win, {});
        }
        assert.strictEqual(wv._wvCitingSelf() && wv._wvCitingSelf().id, A.id, "You for the next cases");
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
        assert.isOk(await wvT.waitFor(() => { const r = q("[data-wv-pp-person='" + A.id + "']"); return r && !r.classList.contains("wv-pp-unread"); }, 10000), "nothing new: no longer bold");
    });

    const txt = (el) => String((el && el.textContent) || "").replace(/[\u2068\u2069]/g, "").trim();
    const drawn = () => { const r = root(); return r ? Array.from(r.querySelectorAll("[data-wv-pp-works='openalex'] .row[data-wv-pp-work]")) : []; };
    const idOf = (row) => row.getAttribute("data-wv-pp-work");
    const nOf = (row) => Number(idOf(row).slice(-4));
    /** The drawn row of probe work `id`, now. */
    const rowOf = (id) => drawn().find((r) => idOf(r) === id) || null;
    /** `count` drawn rows of the probe's works `from` to `to` (probeWorks: 1-33 articles, 56-82 datasets). */
    const some = (from, to, count) => wvT.waitFor(() => { const l = drawn().filter((r) => nOf(r) >= from && nOf(r) <= to); return l.length >= count ? l.slice(0, count) : null; }, 15000, 50);
    const counted = (n) => wvT.waitFor(() => { const c = q("[data-wv-pp-counted]"); return c && c.getAttribute("data-wv-pp-counted") === String(n) ? c : null; }, 10000, 50);
    const own = () => wv._wvPeopleGetRec(A.id).own || { add: [], drop: [] };
    const entries = () => Array.from(win.document.querySelectorAll("menupopup [data-wv-citing-own]"));
    const labels = () => entries().map((e) => String(e.getAttribute("label") || "").replace(/[\u2068\u2069]/g, ""));
    const closeMenus = async () => {
        for (const p of new Set(entries().map((e) => e.closest("menupopup")))) p.hidePopup();
        assert.isOk(await wvT.waitFor(() => (entries().length ? null : true), 5000, 30), "the menu closed");
    };
    /** Opens a menu, gives its entries' words, chooses `act` when given, closes it. */
    const menu = async (open, act) => {
        open();
        await wvT.waitFor(() => (entries().length ? true : null), 5000, 30);
        const said = labels();
        const mi = act ? entries().find((e) => e.getAttribute("data-wv-citing-own") === act) : null;
        if (act) { assert.isOk(mi, act + " among: " + said.join(" | ")); mi.doCommand(); }
        await closeMenus();
        return said;
    };
    const press = (row, o) => { for (const t of ["mousedown", "mouseup"]) row.dispatchEvent(new win.MouseEvent(t, Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o || {}))); };
    const picked = () => (wv._wvPeopleWtProbe(win) || { picked: [] }).picked.length;

    it("Count as My Paper: the type defaults give 44 counted of 87; no box; the right-click menu of a row writes `own`", async function () {
        await wv._wvPeopleCacheWrite(A.id, { v: 1, date: "2026-12-06T10:00:00.000Z", works: probeWorks(), worksCount: 87 });
        wv._wvPeopleTabOpen(win, { personID: A.id });
        const cnt = await wvT.waitFor(() => q("[data-wv-pp-counted]"), 15000);
        assert.isOk(cnt, "the count in the Publications title");
        assert.strictEqual(cnt.getAttribute("data-wv-pp-counted"), "44");
        assert.match(cnt.textContent, /44/);
        assert.match(cnt.textContent, /87/);
        assert.isNotOk(q("[data-wv-pp-ownhint]"), "every work has its OpenAlex type: no Refresh asked");
        // MJT 2026-12-30 23:40, "What are these blue marks?": the rows are those of any researcher's page.
        const got = await some(56, 82, 1);
        assert.isOk(got, "a dataset in view");
        assert.isNull(q("[data-wv-pp-works='openalex'] input"), "no box on the rows");
        assert.isNull(q("[data-wv-pp-out]"), "not counted by its type: no word about it");
        // A dataset, not counted by its type: counted from its menu.
        const wid = idOf(got[0]);
        assert.deepEqual(await menu(() => wv._wvPeopleWorkMenu(win, rowOf(wid), [10, 10]), "count"), ["Count as My Paper"]);
        assert.isOk(await counted(45), "the count shown: 45");
        assert.deepEqual(own(), { add: [wid], drop: [] });
        // And off again: back to the default, nothing kept, no word.
        assert.deepEqual(await menu(() => wv._wvPeopleWorkMenu(win, rowOf(wid), [10, 10]), "uncount"), ["Not My Paper"]);
        assert.isOk(await counted(44), "44 again");
        assert.isUndefined(wv._wvPeopleGetRec(A.id).own, "nothing kept");
        assert.isNull(q("[data-wv-pp-out]"));
    });

    it("a paper taken out by hand: gray, \"not counted\" after its title, until it is counted again; a paper without a menu of its own has one", async function () {
        const [a, b] = (await some(1, 33, 2)).map(idOf);
        const ink = (id) => win.getComputedStyle(rowOf(id).querySelector(".wv-pp-wtitle")).color;
        assert.strictEqual(ink(a), ink(b), "fixture: the same ink before");
        // No DOI, no address: add-missing.ts _wvAmWorkMenu opens nothing.
        wv._wvAmWorkMenu = () => false;
        try { assert.deepEqual(await menu(() => wv._wvPeopleWorkMenu(win, rowOf(a), [10, 10]), "uncount"), ["Not My Paper"]); }
        finally { delete wv._wvAmWorkMenu; }
        assert.isOk(await counted(43), "43 counted");
        assert.deepEqual(own(), { add: [], drop: [a] });
        const tag = await wvT.waitFor(() => (rowOf(a) ? rowOf(a).querySelector("[data-wv-pp-out]") : null), 8000, 40);
        assert.strictEqual(txt(tag), "not counted");
        assert.match(tag.getAttribute("title"), /Count as My Paper/, "how to take it back, in its tooltip");
        assert.lengthOf(root().querySelectorAll("[data-wv-pp-works='openalex'] [data-wv-pp-out]"), 1, "this row alone");
        assert.notStrictEqual(ink(a), ink(b), "gray");
        press(rowOf(a)); press(rowOf(b), { ctrlKey: true, metaKey: true });
        assert.isOk(await wvT.waitFor(() => (picked() === 2 ? true : null), 5000, 30), "both selected");
        assert.strictEqual(ink(a), ink(b), "selected, the selection's ink");
        await menu(() => wv._wvPeopleWorkMenu(win, rowOf(a), [10, 10]), "count");
        assert.isOk(await counted(44), "44 again");
        assert.isOk(await wvT.waitFor(() => (rowOf(a) && !q("[data-wv-pp-out]") ? true : null), 8000, 40), "no word any more");
        assert.isUndefined(wv._wvPeopleGetRec(A.id).own, "nothing kept");
    });

    it("several rows: the menu says how many it changes, both ways when they differ, and saves once", async function () {
        // The list alone on the page: in its lower part a small screen has one dataset in view.
        wv._wvPeoplePsplitSet(win, "max");
        const arts = await some(1, 33, 1), sets = await some(56, 82, 2);
        assert.isOk(arts && sets, "fixture: an article and two datasets in view, of " + drawn().map(idOf).join(", "));
        const [a] = arts.map(idOf), [d, e] = sets.map(idOf);
        const pick = async (...l) => {
            l.forEach((id, i) => press(rowOf(id), i ? { ctrlKey: true, metaKey: true } : {}));
            assert.isOk(await wvT.waitFor(() => (picked() === l.length ? true : null), 5000, 30), l.length + " rows selected: " + picked());
        };
        const context = () => wv._wvPeopleWtContext(win, 10, 10);
        await pick(a, d, e);
        let saves = 0;
        const save = wv._wvPeopleSave;
        wv._wvPeopleSave = function (...x) { saves++; return save.apply(this, x); };
        try {
            assert.deepEqual(await menu(context, "count"), ["Count as My Papers (2)", "Not My Paper (1)"]);
            assert.isOk(await counted(46), "46 counted");
            assert.strictEqual(saves, 1, "one save for the two");
        }
        finally { delete wv._wvPeopleSave; }
        assert.sameMembers(own().add, [d, e]);
        await pick(a, d, e);
        assert.deepEqual(await menu(context, "uncount"), ["Not My Papers (3)"], "all counted: one way");
        assert.isOk(await counted(43), "43 counted");
        assert.deepEqual(own(), { add: [], drop: [a] }, "the type's default kept for the datasets");
        await wv._wvCitingOwnToggle(A.id, { id: a, oaType: "article" }, true);
        assert.isOk(await counted(44), "44 again");
        wv._wvPeoplePsplitSet(win, "");
    });

    it("another researcher's page: no entry, no word", async function () {
        await wv._wvPeopleCacheWrite(B.id, { v: 1, date: "2026-12-06T10:00:00.000Z", works: probeWorks(), worksCount: 87 });
        wv._wvPeopleTabOpen(win, { personID: B.id });
        try {
            const got = await wvT.waitFor(() => (!q("[data-wv-pp-counted]") && drawn().length ? drawn() : null), 15000, 50);
            assert.isOk(got, "their page");
            wv._wvPeopleWorkMenu(win, got[0], [10, 10]);
            const pop = await wvT.waitFor(() => win.document.getElementById("wv-am-work-menu"), 5000, 30);
            assert.isOk(pop, "its menu");
            assert.isEmpty(entries());
            pop.hidePopup();
        }
        finally { wv._wvPeopleTabOpen(win, { personID: A.id }); }
        assert.isOk(await counted(44));
    });

    // Pictures for the design review: only when WV_TEST_OUT names a folder, as <WV_TEST_OUT>/citing-self-shots/<what>-<light|dark>.png.
    // The menus, in no picture of the window: the whole screen by the computer's own tool, where a run has a screen.
    async function screen(dir, name) {
        if (Services.appinfo.OS !== "Linux") return;
        const { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs");
        let tool = null;
        try { tool = await Subprocess.pathSearch("import"); } catch (e) { return; }
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const p = await Subprocess.call({ command: tool, arguments: ["-window", "root", PathUtils.join(dir, name + "-" + (dark ? "dark" : "light") + ".png")], environmentAppend: true, stderr: "stdout" });
            while (await p.stdout.readString());
            await p.wait();
        }
    }

    it("pictures of the You record's Publications, light and dark, normal and narrow (only with WV_TEST_OUT)", async function () {
        let dir = "";
        try { if (Services.env.exists("WV_TEST_OUT")) dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "citing-self-shots"); } catch (e) {}
        if (!dir) return;
        const DARK = "ui.systemUsesDarkTheme", size = [win.outerWidth, win.outerHeight];
        const [a, b] = (await some(1, 33, 2)).map(idOf);
        for (const id of [a, b]) await wv._wvCitingOwnToggle(A.id, { id, oaType: "article" }, false);
        assert.isOk(await counted(42));
        try {
            for (const [what, width] of [["normal", 1300], ["narrow", 760]]) {
                win.resizeTo(width, 760);
                await wvT.sleep(500);   // fixed-wait: the layout and the table's own resize.
                press(rowOf(b));
                for (const dark of [0, 1]) {
                    Services.prefs.setIntPref(DARK, dark);
                    assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50));
                    await wvT.sleep(300);   // fixed-wait: the theme's repaint.
                    const r = root().getBoundingClientRect();
                    const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(Math.max(0, r.left), Math.max(0, r.top), r.width, r.height), 2, "white");
                    const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                    c.width = bmp.width; c.height = bmp.height;
                    c.getContext("2d").drawImage(bmp, 0, 0);
                    const bin = atob(c.toDataURL("image/png").split(",")[1]), bytes = new Uint8Array(bin.length);
                    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                    await IOUtils.makeDirectory(dir, { ignoreExisting: true });
                    await IOUtils.write(PathUtils.join(dir, what + "-" + (dark ? "dark" : "light") + ".png"), bytes);
                }
                if (what !== "normal") continue;
                const at = [win.screenX + 300, win.screenY + 300], [d] = (await some(56, 82, 1)).map(idOf);
                const c = (await some(1, 33, 3)).map(idOf)[2];
                for (const rows of [[a], [a, d, c]]) {
                    const name = rows.length > 1 ? "menu-several" : "menu-one";
                    rows.forEach((id, i) => press(rowOf(id), i ? { ctrlKey: true, metaKey: true } : {}));
                    assert.isOk(await wvT.waitFor(() => (picked() === rows.length ? true : null), 5000, 30), name);
                    wv._wvPeopleWtContext(win, at[0], at[1]);
                    assert.isOk(await wvT.waitFor(() => (entries().length ? true : null), 5000, 30), name + ": its menu");
                    await screen(dir, name);
                    await closeMenus();
                }
            }
        }
        finally {
            try { Services.prefs.clearUserPref(DARK); } catch (e) {}
            win.resizeTo(size[0], size[1]);
            await wvT.sleep(300);   // fixed-wait: the window's size back.
            for (const id of [a, b]) await wv._wvCitingOwnToggle(A.id, { id, oaType: "article" }, true);
        }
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
