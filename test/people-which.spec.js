/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// A link whose name two researchers have (peoplefix357, the review of 2026-12-27, P4): the page says so, asks which one, and keeps
// the answer on the link; until then it is nobody's. The rule itself: test/unit/people-list.unit.ts. Every person is invented.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/which/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: a link two researchers can be", function () {
    this.timeout(120000);
    let wv, win, one, two, student, made = null, winSize = null;
    const DARK = "ui.systemUsesDarkTheme", MENU = "wv-pp-which-menu", NAME = "Dorvin Lostrel";
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/\s+/g, " ").trim();
    const line = (fact, value, source, status, extra) => Object.assign({ fact, value, source, status, date: "2026-12-01" }, extra || {});
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, what));
    const main = (r) => { const root = wv._wvPeopleRootOf(win); return root ? root.querySelector(".wv-pp-main[data-wv-pp-record='" + r.id + "']") : null; };
    const marks = () => Array.from(main(student).querySelectorAll(".wv-pp-vwhich"));
    const menu = () => win.document.getElementById(MENU);
    const open = async (el) => { el.click(); await until(() => menu() && menu().state === "open", "the menu"); return Array.from(menu().querySelectorAll("menuitem")); };
    const shut = async () => { menu().hidePopup(); await until(() => !menu(), "the menu closed"); };
    const page = async (edit) => {
        wv._wvPeopleTabOpen(win, { personID: student.id });
        await until(() => main(student), "their page");
        const v = wv._wvPeopleViewOf(win);
        v.pageEdit = edit; v.pageEditFor = edit ? student.id : null;
        wv._wvPeopleTabRender(win);
        await until(() => main(student), "their page again");
    };
    const shot = async (state) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "which");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            marks()[0].scrollIntoView({ block: "center" });
            await wvT.sleep(150);   // fixed-wait: the scroll painted.
            const r = main(student).getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1100), Math.min(r.height, 900)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleNamed", "_wvPeopleWhich", "_wvPeopleWhichMark", "_wvPeopleOpenOrAdd", "_wvPeopleTabOpen"]) wvT.method(m);
        win = Zotero.getMainWindow();
        winSize = { w: win.outerWidth, h: win.outerHeight };
        try { win.resizeTo(Math.max(win.outerWidth, 1500), Math.max(win.outerHeight, 1000)); } catch (e) {}
        await wv._wvPeopleLoad();
        one = await wv._wvPeopleCreate("Lostrel", "Dorvin");
        two = await wv._wvPeopleCreate("Lostrel", "Dorvin");
        student = await wv._wvPeopleCreate("Quenoe", "Davin");
        one.lines = [line("orcid", "0000-0002-1825-0097", "me", "chosen"), line("institution", "Fjord University", "me", "chosen")];
        two.lines = [line("institution", "Silt Institute", "me", "chosen")];
        student.lines = [line("link.advisor", NAME, "wikidata", "confirmed", { years: "2001-2005" })];
        for (const r of [one, two, student]) r.check = false;
        await wv._wvPeopleSave([one, two, student]);
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (menu()) menu().hidePopup(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [one, two, student, made]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { if (winSize) win.resizeTo(winSize.w, winSize.h); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the link is neither one's: said beside the name on the page and in its edit mode, in both researchers' students, too", async function () {
        for (const edit of [false, true]) {
            await page(edit);
            // Beside each place that writes the name: the Facts' chip; in the edit mode the Links card's row, too.
            const at = marks().map((m) => (m.closest(".wv-pp-lt-chip") ? "chip" : m.closest("[data-wv-pp-fact='link.advisor']") ? "row" : "elsewhere"));
            assert.deepEqual(at.sort(), edit ? ["chip", "row"] : ["chip"], "edit mode " + edit);
            for (const m of marks()) {
                assert.include(plain(m.title), "2 researchers have this name: " + NAME);
                const box = m.getBoundingClientRect(), around = m.parentElement.getBoundingClientRect();
                assert.isAtLeast(box.width, 20);
                assert.isAtMost(box.right, around.right + 1, "inside its row");
            }
            await shot(edit ? "edit" : "page");
        }
        for (const r of [one, two]) assert.deepEqual(wv._wvPeopleStudentsOf(r), []);
        assert.isNull(wv._wvPeopleFindByRef(NAME));
    });

    it("a name typed by hand takes the ids of neither", async function () {
        await page(true);
        await wv._wvPeopleFactEdit(win, student.id, "link.coadvisor", NAME, null);
        const l = student.lines.find((x) => x.fact === "link.coadvisor");
        assert.isUndefined(l.ref);
        student.lines = student.lines.filter((x) => x !== l);
        await wv._wvPeopleSave([student]);
    });

    it("another, for a link without an id: one record, however often it is asked; the link asks still, and names them too", async function () {
        const all = () => wv._wvPeopleAllSync().filter((r) => r.last === "Lostrel" && r.first === "Dorvin"), was = JSON.stringify(student.lines);
        assert.lengthOf(all(), 2);
        for (const press of ["first", "second", "third"]) {
            await page(false);
            const items = await open(marks()[0]);
            assert.lengthOf(items, press === "first" ? 3 : 4, press);
            items[items.length - 1].doCommand();
            await until(() => !main(student) && all().some((r) => r !== one && r !== two && main(r)), press + ": the new one's page");
            made = made || all().find((r) => r !== one && r !== two);
            assert.lengthOf(all(), 3, press);
            assert.isOk(main(made), press);
            if (menu()) await shut();
        }
        assert.equal(JSON.stringify(student.lines), was);
        await wv._wvPeopleRemove(made.id);
        made = null;
    });

    it("asked: both, told apart, and another; the one without an id opens and is not kept, the other is kept on the link", async function () {
        await page(false);
        let items = await open(marks()[0]);
        assert.deepEqual(items.map((m) => plain(m.getAttribute("label"))), [NAME + " (Fjord University)", NAME + " (Silt Institute)", "Add Another Researcher"]);
        const was = JSON.stringify(student.lines);
        items[1].doCommand();
        await until(() => main(two), "the second one's page");
        assert.equal(JSON.stringify(student.lines), was);
        if (menu()) await shut();
        await page(false);
        items = await open(marks()[0]);
        items[0].doCommand();
        await until(() => main(one), "the first one's page");
        assert.deepEqual(student.lines.filter((l) => l.fact === "link.advisor" && l.source === "me").map((l) => [l.value, l.years, l.ref.orcid]), [[NAME, "2001-2005", "0000-0002-1825-0097"]]);
        if (menu()) await shut();
        await page(false);
        assert.lengthOf(marks(), 0);
        assert.deepEqual([one, two].map((r) => wv._wvPeopleStudentsOf(r).map((s) => s.id)), [[student.id], []]);
    });
});
