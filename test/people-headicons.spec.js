// An icon before each of the three headings of a researcher's works (headicons140, MJT 2026-12-22 16:39: "Some icons in
// front of each category would make it easier to navigate"): "Co-authors in your libraries", "Published in" and "In
// collections", on the page and in the pane beside the list. (people-pane.ts _wvPeoplePaneWkFill, .wv-pp-wkic.)
// Made-up names; all goes with the file.
/* global wvT */

describe("Weavero — Researchers: an icon before each heading of the works' lists (headicons140)", function () {
    this.timeout(120000);
    const DARK = "ui.systemUsesDarkTheme", PRE = "extensions.zotero.weavero.people.";
    const KINDS = ["coauthors", "venues", "collections"];
    const FILE = { coauthors: "16/universal/group.svg", venues: "16/universal/book.svg", collections: "collection-tree/16/THEME/collection.svg" };
    let wv, win, rec, size, colls = [];
    const made = [];
    const root = () => wv._wvPeopleRootOf(win);
    const page = () => { const r = root(); return r ? r.querySelector(".wv-pp-main[data-wv-pp-record]") : null; };
    const head = (host, k) => host.querySelector(".wv-pp-wkblock[data-wv-pp-wk='" + k + "'] > .wv-pp-wksub");
    const mid = (e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
    const theme = async (dark) => {
        Services.prefs.setIntPref(DARK, dark ? 1 : 0);
        assert.isOk(await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50));
    };
    const loads = (url) => new Promise((ok) => {
        const i = win.document.createElementNS("http://www.w3.org/1999/xhtml", "img");
        i.onload = () => ok([i.naturalWidth, i.naturalHeight].join());
        i.onerror = () => ok("not loaded");
        i.src = url;
    });
    /** The pane's block of the researcher, beside the list, in a box of its own. */
    const withPane = async (fn) => {
        const host = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        host.className = "wv-pp-pane";
        host.style.width = "320px";
        root().appendChild(host);
        try { wv._wvPeoplePaneWorksSec(win, host, rec, {}); await fn(host); }
        finally { host.remove(); }
    };

    before(async function () {
        colls.length = made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleLibIndexBuild", "_wvPeoplePaneWkFill", "_wvPeoplePaneWorksSec"]) wvT.method(m);
        win = Zotero.getMainWindow();
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1700, 1200);
        await wvT.waitFor(() => (win.innerWidth >= 1400 ? true : null), 3000, 50);
        const lib = Zotero.Libraries.userLibraryID;
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < 12; i++) {
                const c = /** @type {any} */ (new Zotero.Collection());
                c.libraryID = lib;
                c.name = "WV-TEST hi " + String.fromCharCode(65 + i);
                await c.save();
                colls.push(c);
            }
            for (let i = 0; i < 30; i++) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = lib;
                it.setField("title", "WV-TEST hi " + i);
                it.setField("date", String(2006 + i % 15));
                it.setField("publicationTitle", (i % 3 ? "Invented Journal " : "Proceedings of the Imaginary Society ") + (i % 12));
                it.setCreators([{ creatorType: "author", lastName: "Headicon", firstName: "Una" }, { creatorType: "author", lastName: "Cobuilder" + String.fromCharCode(97 + i % 14), firstName: "Ze" }]);
                it.addToCollection(colls[i % 12].id);
                await it.save();
                made.push(it);
            }
        });
        rec = await wv._wvPeopleCreate("Headicon", "Una");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (page() && head(page(), "collections") ? true : null), 20000, 50), "the page and its lists");
    });

    after(async function () {
        for (const k of [DARK, PRE + "split", PRE + "split.state", PRE + "psplit", PRE + "psplit.state"]) { try { Services.prefs.clearUserPref(k); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made, ...colls);
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    /** The three headings of `host`: their icon, its file, its place. */
    const holds = (host, where, dark) => {
        for (const k of KINDS) {
            const h = head(host, k), what = where + " " + k;
            const ic = h.querySelector(".wv-pp-wkic"), text = ic && ic.nextElementSibling, twisty = h.querySelector(":scope > .wv-pp-ptwisty");
            assert.isOk(ic, what + ": an icon");
            // On the page the chevron of its fold is first (rhead142).
            assert.strictEqual(ic.previousElementSibling, twisty, what + ": before the text");
            assert.strictEqual(!!twisty, where === "page", what + ": it folds on the page alone");
            assert.strictEqual(ic.getAttribute("aria-hidden"), "true", what + ": decoration");
            const cs = win.getComputedStyle(ic), r = ic.getBoundingClientRect(), t = text.getBoundingClientRect();
            assert.strictEqual(cs.backgroundImage, 'url("chrome://zotero/skin/' + FILE[k].replace("THEME", dark ? "dark" : "light") + '")', what);
            assert.deepEqual([r.width, r.height, cs.backgroundSize], [16, 16, "16px 16px"], what + ": as drawn");
            assert.isAtMost(Math.abs(mid(ic) - mid(text)), 0.5, what + ": on the text's centre line");
            assert.approximately(t.left - r.right, 4, 0.1, what + ": Zotero's gap");
            // The same heading without it.
            const old = /** @type {HTMLElement} */ (h.cloneNode(true));
            old.querySelector(".wv-pp-wkic").remove();
            h.parentElement.appendChild(old);
            const grown = h.getBoundingClientRect().height - old.getBoundingClientRect().height;
            old.remove();
            assert.isAtMost(grown, 2, what + ": hardly higher");
        }
    };

    it("the page's three headings, light and dark: Zotero's own drawings, on the text's line, hidden from a screen reader", async function () {
        for (const dark of [false, true]) { await theme(dark); holds(page(), "page", dark); }
    });

    it("the pane beside the list: the same icons", async function () {
        for (const dark of [false, true]) { await theme(dark); await withPane((host) => holds(host, "pane", dark)); }
    });

    it("every file is there, 16 px", async function () {
        for (const k of KINDS) for (const t of ["light", "dark"]) assert.strictEqual(await loads("chrome://zotero/skin/" + FILE[k].replace("THEME", t)), "16,16", k + " " + t);
        assert.strictEqual(await loads("chrome://zotero/skin/16/universal/wv-no-such-file.svg"), "not loaded", "the check sees a missing file");
        assert.lengthOf(page().querySelectorAll(".wv-pp-wkic"), 3, "one each");
    });
});
