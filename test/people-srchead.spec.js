/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT, PathUtils, IOUtils */

// The researcher's top line on what opens under it (srchead140, MJT 2026-12-22 16:35: "When I go to the info page of the
// researcher, it is still below the researcher, so the top line should not be changed. The top left arrow should be reserved
// for going back to the list of researchers, not go out of the infos section").
//   - The Data Sources page has the researcher's own top line, every piece at the same place, wide and narrow;
//   - the arrow goes to the list they were opened from (the researchers, the Suggested links, the Duplicates), from the Data
//     Sources page too, and says which one: it never means "leave this part of the page";
//   - the info button, pressed while that page is open, the page's x and Escape close it: the same tab, scroll place and focus;
//   - the star, the name and a lookup work from there; the pencil goes to the edit form.
// The people are made up; nothing goes online.

describe("Weavero — Researchers: one top line, and an arrow that goes back to the list they were opened from", function () {
    this.timeout(120000);
    let wv, win, doc, size;
    const R = {}, saved = {};
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns", "people.pane"];
    const DARK = "ui.systemUsesDarkTheme";
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const until = async (f, what, ms) => { const r = await wvT.waitFor(f, ms || 8000, 30); assert.isOk(r, what); return r; };
    const L = (fact, value, source, status) => ({ fact, value, source: source || "me", status: status || "chosen" });
    const work = (n) => ({ id: "W20" + n, doi: "10.5555/sh." + n, title: "Pebbles on a made-up slope, part " + n, year: 1990 + n, venue: "Journal of Examples",
        authors: ["Orla Penhallow"], nAuthors: 1, type: "journalArticle", oaType: "article", cited: n, abstract: "" });
    const page = (id) => q(".wv-pp-main[data-wv-pp-record='" + id + "']");
    const ds = (id) => q(".wv-pp-main[data-wv-pp-ds='" + id + "']");
    const act = (k) => q(".wv-pp-main > .wv-pp-head .wv-pp-actions [data-wv-pp-act='" + k + "']");
    const inTable = () => (q(".wv-pp-table .row[data-wv-pp-person='" + R.Penhallow.id + "']") && !wv._wvPeopleViewOf(win).sel ? true : null);
    const openPage = async (id) => { wv._wvPeopleTableOpen(win, id, false); return until(() => page(id), "the researcher's page"); };
    const readyDs = (id) => until(() => (ds(id) && ds(id).querySelector("[data-wv-pp-ds-ready]") ? ds(id) : null), "the Data Sources page");
    const openDs = async (id) => { await openPage(id); act("sources").click(); return readyDs(id); };
    const table = async () => { const v = wv._wvPeopleViewOf(win); v.sel = null; v.src = null; v.view = "table"; wv._wvPeopleTabRender(win); await until(inTable, "the table"); };
    const esc = () => doc.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    /** Every piece of the top line, its place and its size, in px. */
    const line = () => {
        const h = q(".wv-pp-main > .wv-pp-head");
        const out = {};
        for (const el of [h, ...h.querySelectorAll(":scope > *, .wv-pp-actions > *, img, svg")]) {
            if (el.hidden || !el.getClientRects().length || win.getComputedStyle(el).visibility === "hidden") continue;
            const r = el.getBoundingClientRect();
            const k = el.getAttribute("data-wv-pp-act") || (el.closest("[data-wv-pp-act]") ? el.closest("[data-wv-pp-act]").getAttribute("data-wv-pp-act") + " drawing" : String(el.className).split(" ").slice(0, 2).join("."));
            if (k === "profile-toggle") continue;   // the left column's own, that page has no such column
            out[k] = [r.left, el === h ? 0 : r.top, r.width, el === h ? 0 : r.height, el === h ? "" : el.textContent, el.getAttribute("title") || ""].map((x) => (typeof x === "number" ? Math.round(x * 100) / 100 : x));
        }
        return out;
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleSourcesOpen", "_wvPeopleSourcesClose", "_wvPeopleTabOpen", "_wvPeopleCreate", "_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet", "_wvPeopleCacheRead"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1500, 900);
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        R.Penhallow = await wv._wvPeopleCreate("Penhallow", "Orla");
        R.Penhallow.check = false;
        R.Penhallow.lines.push(L("orcid", "0000-0002-1825-0097", "orcid", "confirmed"), L("position", "Professor", "orcid", "confirmed"), L("institution", "Northfield University", "orcid", "confirmed"),
            L("phd.institution", "Old Harbor Institute", "orcid", "confirmed"), L("phd.year", "2001", "orcid", "confirmed"), Object.assign(L("link.advisor", "Wystan Harcombe", "openalex", "suggested"), { date: "2026-12-01" }));
        // Neither a position nor an institution: the left column's toggle is then in the top line itself.
        R.Trevose = await wv._wvPeopleCreate("Trevose", "Ives");
        R.Twin = await wv._wvPeopleCreate("Penhallow", "O.");
        await wv._wvPeopleSave(Object.values(R));
        for (const m of ["_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet", "_wvPeopleCacheRead"]) saved[m] = wv[m];
        for (const m of ["_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet"]) wv[m] = async () => { throw new Error("refused by the test"); };
        const works = [1, 2, 3, 4].map(work);
        wv._wvPeopleCacheRead = async (id) => (id === R.Penhallow.id ? { date: "2026-12-01T09:00:00Z", works, worksCount: works.length, raw: {} } : null);
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, {});
        await table();
    });

    after(async function () {
        for (const m of Object.keys(saved)) wv[m] = saved[m];
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    afterEach(function () {
        const low = doc.getElementById("wv-test-srchead-low");
        if (low) low.remove();
        const v = wv && wv._wvPeopleViewOf(win);
        win.resizeTo(1500, 900);
        if (v) { v.src = null; v.pageEdit = false; v.editing = null; v.nameEdit = null; }
    });

    it("the Data Sources page: the researcher's top line, not a pixel moved, wide and narrow, with and without an affiliation, in the edit mode", async function () {
        try {
            for (const w of [1500, 1000, 700]) {
                win.resizeTo(w, 900);
                for (const [id, edit] of [[R.Penhallow.id, false], [R.Trevose.id, false], [R.Penhallow.id, true]]) {
                    await openPage(id);
                    if (edit) { await wv._wvPeoplePageEdit(win, true); await until(() => act("page-done"), "the edit mode"); }
                    await until(() => (act("lookup").getAttribute("title") || "").includes("\n"), "the lookup's tooltip");
                    await wvT.sleep(300);   // fixed-wait: the layout after the window's new size.
                    // The edit form scrolls as a whole, the line's box within its padding: what the line shows is compared.
                    const shown = () => { const l = line(); if (edit) delete l["wv-pp-head"]; return l; };
                    const a = shown();
                    for (const k of ["back", "wv-pp-avatar.wv-pp-havatar", "wv-pp-name", "follow", edit ? "page-done" : "page-edit", "lookup", "sources", "more"]) assert.property(a, k, "the page's line");
                    act("sources").click();
                    await readyDs(id);
                    await until(() => (act("lookup").getAttribute("title") || "").includes("\n"), "the lookup's tooltip there");
                    assert.deepEqual(shown(), a, w + " px" + (edit ? ", edit mode" : "") + ": the same line");
                    const h = q(".wv-pp-main > .wv-pp-head");
                    // "Sources for <name>", the page's title, and no other.
                    const t = q(".wv-pp-dshead [role='heading']").textContent, name = id === R.Trevose.id ? "Trevose" : "Orla Penhallow";
                    assert.include(t, name);
                    assert.notInclude(ds(id).textContent.replace(h.textContent, "").replace(t, ""), name, "the name once more, in the title");
                    act("sources").click();
                    await until(() => page(id), "their page");
                    if (edit) await wv._wvPeoplePageEdit(win, false, "cancel");
                }
            }
        }
        finally { win.resizeTo(1500, 900); }
    });

    it("the arrow goes to the list from the Data Sources page", async function () {
        await openDs(R.Penhallow.id);
        q(".wv-pp-main > .wv-pp-head .wv-pp-back").click();
        await until(inTable, "the list");
        assert.isNotOk(wv._wvPeopleViewOf(win).src);
        await openPage(R.Penhallow.id);
        assert.isNull(ds(R.Penhallow.id), "their page next time, not its Data Sources");
    });

    it("a page opened in the Suggested links or the Duplicates: the arrow says it goes back there and does, from Data Sources too", async function () {
        const TIP = { queue: "Back to the suggested links", dupes: "Back to the duplicates" };
        for (const view of ["queue", "dupes"]) {
            for (const src of [false, true]) {
                const what = view + (src ? ", Data Sources" : "");
                await table();
                q("[data-wv-pp-act='" + view + "']").click();
                await until(() => (wv._wvPeopleViewOf(win).view === view ? true : null), what);
                const v = wv._wvPeopleViewOf(win);
                v.sel = R.Penhallow.id;
                wv._wvPeopleTabRender(win);
                await until(() => page(R.Penhallow.id), what + ": the page");
                if (src) { act("sources").click(); await readyDs(R.Penhallow.id); }
                const b = q(".wv-pp-main > .wv-pp-head .wv-pp-back");
                assert.strictEqual(b.getAttribute("title"), TIP[view], what);
                assert.strictEqual(b.getAttribute("aria-label"), TIP[view], what);
                b.click();
                await until(() => (!page(R.Penhallow.id) && !ds(R.Penhallow.id) ? true : null), what + ": left at once");
                const w = wv._wvPeopleViewOf(win);
                assert.deepEqual([w.view, w.sel, !!w.src], [view, null, false], what + ": the list it was opened from");
            }
        }
        await table();
        await openPage(R.Penhallow.id);
        assert.strictEqual(q(".wv-pp-main > .wv-pp-head .wv-pp-back").getAttribute("title"), "Back to the researchers");
    });

    it("the info button is pressed there and closes it, as the x and Escape: the same scroll place, the keyboard on the button", async function () {
        const id = R.Penhallow.id;
        // The page's upper part low, so that it scrolls whatever it holds.
        const low = doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
        low.id = "wv-test-srchead-low";
        low.textContent = ".wv-pp-ptop { max-height: 120px !important; }";
        doc.documentElement.appendChild(low);
        await openPage(id);
        assert.strictEqual(act("sources").getAttribute("aria-pressed"), "false");
        const plain = win.getComputedStyle(act("sources")).backgroundColor;
        for (const how of ["button", "x", "Escape"]) {
            const sc = await until(() => { const e = q(".wv-pp-track-profile"); return e && e.scrollHeight > e.clientHeight + 60 ? e : null; }, "a page that scrolls");
            sc.scrollTop = 40;
            act("sources").click();
            const d = await readyDs(id);
            assert.strictEqual(act("sources").getAttribute("aria-pressed"), "true", how);
            assert.notStrictEqual(win.getComputedStyle(act("sources")).backgroundColor, plain, "filled");
            assert.strictEqual(doc.activeElement, act("sources"), "the keyboard stays on the button");
            const x = d.querySelector("[data-wv-pp-act='sources-close']");
            const t = d.querySelector(".wv-pp-dshead [role='heading']");
            assert.match(t.textContent.replace(/[⁨⁩]/g, ""), /^Sources for .*Penhallow$/);
            assert.approximately(x.getBoundingClientRect().right, act("more").getBoundingClientRect().right, 0.5, "at the line's right end, under the menu button");
            assert.isAtLeast(t.getBoundingClientRect().top, q(".wv-pp-main > .wv-pp-head").getBoundingClientRect().bottom - 0.5, "under the top line");
            assert.strictEqual(x.getAttribute("aria-label"), "Close");
            if (how === "button") act("sources").click();
            else if (how === "x") x.click();
            else esc();
            await until(() => page(id), how + ": their page");
            assert.isNull(ds(id));
            assert.approximately(q(".wv-pp-track-profile").scrollTop, 40, 2, how + ": the same place");
            assert.strictEqual(doc.activeElement, act("sources"), how + ": the keyboard");
            assert.strictEqual(act("sources").getAttribute("aria-pressed"), "false");
        }
    });

    it("from there: the star; the name's own Escape first; a lookup, in place; the pencil to the edit form", async function () {
        const id = R.Penhallow.id;
        await openDs(id);
        const body = q(".wv-pp-dsbody");
        // The page's upper part low, so that it scrolls whatever it holds.
        const low = doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
        low.id = "wv-test-srchead-low";
        low.textContent = ".wv-pp-dsbody { max-height: 100px !important; }";
        doc.documentElement.appendChild(low);
        assert.isAbove(body.scrollHeight, body.clientHeight + 60, "fixture: it scrolls");
        body.scrollTop = 50;
        act("follow").focus();
        act("follow").click();
        await until(() => (act("follow").getAttribute("aria-pressed") === "true" && ds(id) ? true : null), "the star");
        assert.approximately(q(".wv-pp-dsbody").scrollTop, 50, 2, "the same place");
        assert.strictEqual(doc.activeElement, act("follow"), "the keyboard still in the page");
        q(".wv-pp-head .wv-pp-name").click();
        const inp = await until(() => (doc.activeElement && doc.activeElement.closest(".wv-pp-nameedit") ? doc.activeElement : null), "the name's fields");
        assert.isOk(ds(id));
        inp.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        await until(() => q(".wv-pp-head .wv-pp-name"), "the name again");
        assert.isOk(ds(id), "Escape was the name's");
        // The lookup's own code, its requests refused: under way and done, the page is still there.
        const was = wv._wvPeopleRefresh;
        let go;
        // As the lookup itself: marked under way, and the tab drawn again, when it starts.
        if (!wv._wvPeopleBusy) wv._wvPeopleBusy = new Set();
        const busy = wv._wvPeopleBusy;
        wv._wvPeopleRefresh = () => { busy.add(id); wv._wvPeopleTabRender(win); return new Promise((r) => { go = (x) => { busy.delete(id); r(x); }; }); };
        try {
            const p = wv._wvPeopleRefreshFromTab(win, id);
            await until(() => (ds(id) && act("lookup").hasAttribute("data-wv-pp-busy") ? true : null), "under way, on this page");
            await until(() => go, "asked");
            go({ added: 0, suggested: 0, errors: [], candidates: null, date: "2026-12-22" });
            await p;
        }
        finally { wv._wvPeopleRefresh = was; busy.delete(id); }
        await until(() => (ds(id) && !act("lookup").hasAttribute("data-wv-pp-busy") ? true : null), "done, on this page");
        const said = q(".wv-pp-main > .wv-pp-head .wv-pp-hstatus");
        assert.strictEqual(said.getAttribute("role"), "status", "a screen reader hears the lookup's result");
        assert.include(said.textContent, "2026-12-22");
        assert.approximately(q(".wv-pp-dsbody").scrollTop, 50, 2, "the same place after a lookup");
        act("page-edit").click();
        await until(() => (page(id) && page(id).getAttribute("data-wv-pp-mode") === "edit" ? true : null), "the edit form");
        assert.isNull(ds(id));
        // Data Sources from the edit mode: Done there saves and leaves both.
        act("sources").click();
        await readyDs(id);
        act("page-done").click();
        await until(() => (page(id) && page(id).getAttribute("data-wv-pp-mode") === "view" ? true : null), "Done: their page");
    });

    it("from the side pane: closing it leaves their page, under the same line; the arrow goes to the list", async function () {
        const id = R.Penhallow.id;
        const v = wv._wvPeopleViewOf(win);
        for (const how of ["x", "arrow"]) {
            v.checked = new Set(); v.paneSel = id;
            await table();
            const pane = await until(() => q(".wv-pp-pane[data-wv-pp-person='" + id + "']"), "the pane");
            pane.querySelector("[data-wv-pp-act='sources']").click();
            const d = await readyDs(id);
            if (how === "x") {
                const a = line();
                d.querySelector("[data-wv-pp-act='sources-close']").click();
                await until(() => page(id), "their page");
                assert.deepEqual(line(), a);
            }
            else {
                q(".wv-pp-main > .wv-pp-head .wv-pp-back").click();
                await until(inTable, "the list");
            }
        }
    });

    it("pictures: both pages one above the other, light and dark, wide and narrow (only with WV_TEST_OUT)", async function () {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "srchead");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        const K = 2, id = R.Penhallow.id;
        const snap = async () => {
            await wvT.sleep(400);   // fixed-wait: the theme and the layout settle before the picture.
            const r = root().getBoundingClientRect();
            return win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 420)), K, "white");
        };
        try {
            for (const w of [1500, 800]) for (const dark of [0, 1]) {
                win.resizeTo(w, 900);
                Services.prefs.setIntPref(DARK, dark);
                await openPage(id);
                const a = await snap();
                act("sources").click();
                await readyDs(id);
                const b = await snap();
                const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = a.width; c.height = a.height + b.height + 12;
                const g = c.getContext("2d");
                g.fillStyle = "#d33"; g.fillRect(0, 0, c.width, c.height);
                g.drawImage(a, 0, 0); g.drawImage(b, 0, a.height + 12);
                const blob = await new Promise((r2) => c.toBlob(r2));
                await IOUtils.write(PathUtils.join(dir, w + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        }
        finally { Services.prefs.clearUserPref(DARK); win.resizeTo(1500, 900); }
    });
});
