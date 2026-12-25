/* global describe, it, before, after, beforeEach, assert, Zotero, wvT, PathUtils, IOUtils */

// The keyboard in the Researchers tab (study r3-keyboard, findings 2 and 5, 2026-12-23), with real keys: the table's
// toolbar is reached with Tab, as Zotero's own toolbars, and a control used from the keyboard keeps the focus when the
// tab is drawn again.

describe("Weavero — Researchers: the keyboard", function () {
    this.timeout(90000);
    let wv, win, doc;
    const R = {};
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns", "people.pane"];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const at = () => doc.activeElement;
    const say = () => { const a = at(); return a ? a.localName + "#" + a.id + "." + a.className + " " + (a.textContent || "").slice(0, 40) : "none"; };
    const key = (k, mods) => wvT.realKey(win, k, mods);
    /** What is waited for must come: `what` says it when it does not. */
    const until = async (cb, ms, what) => { const r = await wvT.waitFor(cb, ms); assert.isOk(r, what); return r; };
    const ready = (sel, what) => until(() => q(sel), 5000, what);

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleCreate"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        for (const [last, first, tags] of [["Rowan", "Ada", ["alpha", "beta"]], ["Birch", "Bo", ["alpha"]], ["Alder", "Cy", null]]) {
            const r = await wv._wvPeopleCreate(last, first);
            r.check = false;
            if (tags) r.tags = tags;
            r.lines.push({ fact: "institution", value: last + " Institute", source: "user", status: "chosen" });
            R[last] = r;
        }
        await wv._wvPeopleSave(Object.values(R));
        win.focus();
        wv._wvPeopleTabOpen(win, {});
    });

    beforeEach(async function () {
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.ff = {}; v.browseOpen = []; v.tagSel = [];
        wv._wvPeopleTabRender(win);
        await ready(".wv-pp-table .row[data-wv-pp-person='" + R.Rowan.id + "']", "the table");
    });

    after(function () { wvT.pointerAway(win); });   // left where the last press was
    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("Tab goes from Add through the search to the funnel, and Shift+Tab back", async function () {
        const add = q("[data-wv-pp-act='add-researcher']"), fun = q("[data-wv-pp-act='rfunnel']");
        const field = q("[data-wv-pp-focus='search']");
        (field.inputField || field).focus();
        assert.isTrue(field.contains(at()) || field === at(), "fixture: the search has the focus: " + say());
        key("Tab");
        assert.strictEqual(at(), fun, "Tab: " + say());
        key("Tab", { shift: true });
        assert.isTrue(field.contains(at()) || field === at(), "Shift+Tab back in the search: " + say());
        for (let i = 0; i < 3 && at() !== add; i++) key("Tab", { shift: true });
        assert.strictEqual(at(), add, "Shift+Tab, past the search's mode: " + say());
    });

    it("the funnel opens from the keyboard and Escape gives it the focus back; Add opens its menu", async function () {
        const fun = q("[data-wv-pp-act='rfunnel']");
        fun.focus();
        key("Enter");
        const p = await until(() => doc.getElementById("wv-pp-rfilter-popup"), 3000, "the filter's popup");
        assert.isTrue(p.contains(at()), "the focus is in it: " + say());
        key("Escape");
        await until(() => !doc.getElementById("wv-pp-rfilter-popup"), 3000, "closed");
        assert.strictEqual(at(), q("[data-wv-pp-act='rfunnel']"), "back on the funnel: " + say());
        q("[data-wv-pp-act='add-researcher']").focus();
        key("Enter");
        const m = await until(() => Array.from(doc.querySelectorAll("menupopup")).find((x) => x.state === "open" && /wv-pp/.test(x.id)), 3000, "Add's menu");
        m.hidePopup();
        // Gone before the next key: an open menu takes the keys first, and macOS closes its own a moment later.
        await until(() => m.state === "closed" || !m.isConnected, 5000, "Add's menu closed");
    });

    it("a Browse group opened keeps the focus, and Tab goes to its first value; the value keeps it too", async function () {
        const g = () => q("[data-wv-pp-browse='tag']") || q("[data-wv-pp-browse]");
        const name = g().getAttribute("data-wv-pp-browse");
        g().focus();
        key("Enter");
        await ready("[data-wv-pp-bvals='" + name + "'] button", "its values");
        assert.strictEqual(at(), g(), "the group: " + say());
        assert.strictEqual(g().getAttribute("aria-expanded"), "true");
        key("Tab");
        const val = at();
        assert.strictEqual(val, q("[data-wv-pp-bvals='" + name + "'] button"), "its first value: " + say());
        const v = val.getAttribute("data-wv-pp-fval");
        key(" ");
        await ready("[data-wv-pp-bvals='" + name + "'] button[aria-pressed='true']", "filtered");
        assert.strictEqual(at().getAttribute("data-wv-pp-fval"), v, "the value: " + say());
        assert.isTrue(at().classList.contains("wv-pp-bval"));
    });

    it("Alt+Enter excludes, as Alt+click: a value of Browse, and a tile of the filter's popup", async function () {
        q("[data-wv-pp-browse='institution']").focus();
        key("Enter");
        const val = () => q("[data-wv-pp-bvals='institution'] button[data-wv-pp-fval]");
        const el = await until(val, 5000, "its values");
        el.focus();
        const v = el.getAttribute("data-wv-pp-fval");
        key("Enter", { alt: true });
        await ready("[data-wv-pp-bvals='institution'] button[data-state='out']", "excluded");
        assert.strictEqual(at().getAttribute("data-wv-pp-fval"), v, "the value keeps the focus: " + say());
        key("Enter", { alt: true });
        await until(() => !q("[data-wv-pp-bvals='institution'] button[data-state]"), 5000, "and back");
        q("[data-wv-pp-act='rfunnel']").focus();
        key("Enter");
        const p = await until(() => doc.getElementById("wv-pp-rfilter-popup"), 3000, "the popup");
        const tile = p.querySelector("[data-wv-pp-rfkey='institution'][data-wv-pp-rfval='" + v + "']");
        assert.isOk(tile, "fixture: the value's tile");
        tile.focus();
        key("Enter", { alt: true });
        await until(() => p.querySelector("[data-wv-pp-rfval='" + v + "'][data-excluded='true']"), 3000, "excluded");
        assert.strictEqual(at().getAttribute("data-wv-pp-rfval"), v, say());
        key("Escape");
    });

    it("a view of the left pane, and a tag, keep the focus", async function () {
        q("[data-wv-pp-nav='notes']").focus();
        key("Enter");
        await ready("[data-wv-pp-nav='notes'][aria-current='true']", "the view shown");
        assert.strictEqual(at(), q("[data-wv-pp-nav='notes']"), say());
        q("[data-wv-pp-nav='all']").focus();
        key("Enter");
        await ready(".wv-pp-tag[data-wv-pp-tag='alpha']", "the tags");
        q(".wv-pp-tag[data-wv-pp-tag='alpha']").focus();
        key(" ");
        await ready(".wv-pp-tag[data-wv-pp-tag='alpha'][aria-checked='true']", "chosen");
        assert.strictEqual(at(), q(".wv-pp-tag[data-wv-pp-tag='alpha']"), say());
    });

    it("a filter taken off with its ×: the focus goes to the next one's, then to the funnel; each × names its filter", async function () {
        const v = wv._wvPeopleViewOf(win);
        v.ff = { institution: ["Rowan Institute", "Birch Institute"] };
        wv._wvPeopleTabRender(win);
        const xs = () => Array.from(root().querySelectorAll(".wv-pp-fpill-x"));
        assert.lengthOf(xs(), 2, "fixture: two filters");
        const names = xs().map((x) => x.getAttribute("aria-label"));
        assert.match(names[0], /Rowan Institute/); assert.match(names[1], /Birch Institute/);
        xs()[0].focus();
        key("Enter");
        await until(() => xs().length === 1, 3000, "one left");
        assert.strictEqual(at(), xs()[0], say());
        key("Enter");
        await until(() => xs().length === 0, 3000, "none left");
        assert.strictEqual(at(), q("[data-wv-pp-act='rfunnel']"), say());
    });

    it("Semantic Scholar's and Google Scholar's figures, links, open with Enter", function () {
        const box = doc.createElement("div"), went = [], real = wv._launchURL;
        root().appendChild(box);
        wv._launchURL = (u) => { went.push(u); };
        try {
            wv._wvPeopleRenderS2(win, box, R.Rowan, { s2: { h: 3, cites: 9, url: "https://example.org/a" } }, []);
            box.querySelector("[data-wv-pp-s2]").focus();
            key("Enter");
            assert.deepEqual(went, ["https://example.org/a"]);
            went.length = 0;
            const rec = Object.assign({}, R.Rowan, { lines: [{ fact: "scholar", value: "WVTESTAAAAAJ", source: "user", status: "chosen" }] });
            wv._wvPeopleRenderScholar(win, box, rec, { scholar: { user: "WVTESTAAAAAJ", h: 3, i10: 1, cites: 9, date: "2026-12-01" } });
            const gs = box.querySelector("[data-wv-pp-gs]");
            assert.isOk(gs, "fixture: Google Scholar's figures");
            gs.focus();
            key("Enter");
            assert.lengthOf(went, 1);
            assert.include(went[0], "WVTESTAAAAAJ");
        }
        finally {
            delete wv._launchURL;
            if (wv._launchURL !== real) wv._launchURL = real;
            box.remove();
        }
    });

    it("a click with the mouse leaves no focus ring", async function () {
        wvT.realClick(win, q("[data-wv-pp-nav='notes']"));
        await ready("[data-wv-pp-nav='notes'][aria-current='true']", "the view shown");
        assert.isFalse(q("[data-wv-pp-nav='notes']").matches(":focus-visible"), say());
    });
});
