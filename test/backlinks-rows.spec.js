/* global describe, it, before, after, assert, Zotero, Services, InspectorUtils, IOUtils, PathUtils, wvT */

// Four faults of the Backlinks and Item Links rows found by the GUI campaign of
// 2026-12-22 (G-20261222-4 to -7), in 1.3.9 as well:
//   - locked at the top or the bottom of the item pane, a group's heading stuck
//     a header's height too low, over its first row;
//   - after a click opened the row's note in a tab, coming back to the library
//     showed the row's hover card with the pointer elsewhere, and it stayed;
//   - a right-click before the card's delay let the card come up under the menu;
//   - the card's arrow, level across the gap, was cut to pieces by its own mark.

describe("Weavero — the Backlinks rows: locked headings, the card's moments, its arrow", function () {
    this.timeout(90000);
    let wv, win, doc, ZP, P, S, hostEl;
    const made = [];
    const sleep = (ms) => new Promise((r) => win.setTimeout(r, ms));
    const card = () => { const c = doc.getElementById("wv-bl-card"); return c && !c.hidden ? c : null; };
    const section = () => doc.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-backlinks"]');
    const rows = () => { const s = section(); return s ? [...s.querySelectorAll(".wv-bl-row")] : []; };
    /** With WV_TEST_OUT: a picture of `el` in <WV_TEST_OUT>/blrows/. */
    const png = async (el, name) => {
        if (!Services.env.exists("WV_TEST_OUT")) return;
        const dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "blrows"), r = el.getBoundingClientRect();
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left - 4, r.top - 4, r.width + 8, r.height + 8), 3, "white");
        const cv = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        cv.width = bmp.width; cv.height = bmp.height;
        cv.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(cv.toDataURL("image/png").split(",")[1]);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
    };
    const activate = () => wvT.waitFor(() => { if (Services.focus.activeWindow === win) return true; win.focus(); return null; }, 6000, 100);
    const show = async () => {
        await ZP.selectItem(P.id);
        await wvT.waitFor(() => rows().length === 2 || null, 15000);
        assert.strictEqual(rows().length, 2, "fixture: the section lists the two notes");
    };

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBlMakeRow", "_wvBlEnsure", "_wvBlDirect", "_wvBlCardShow", "_wvPaneLockSet"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane;
        const lib = Zotero.Libraries.userLibraryID;
        P = await wvT.createItem("journalArticle", { title: "WVBR a paper whose title is long enough to fill the whole width of its column in the card" });
        const note = async (t) => {
            const n = new Zotero.Item("note"); n.libraryID = lib;
            n.setNote("<p>" + t + ' <a href="zotero://select/library/items/' + P.key + '">the paper</a></p>');
            await n.saveTx();
            return n;
        };
        S = await note("WVBR first note, see");
        const S2 = await note("WVBR second note, see");
        made.push(P, S, S2);
        await ZP.collectionsView.selectLibrary(lib);
        await ZP.itemsView.waitForLoad();
        await wv._wvBlEnsure();
    });

    after(async function () {
        try { if (hostEl) hostEl.remove(); } catch (e) {}
        try { const c = doc.getElementById("wv-bl-card"); if (c) c.remove(); } catch (e) {}
        await wvT.erase(...made);
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    for (const at of ["bottom", "top"]) {
        it("locked at the " + at + ", a group's heading is right above its first row, as unlocked", async function () {
            await show();
            const det = doc.querySelector("#zotero-item-pane item-details"), id = section().dataset.pane;
            const gap = () => {
                const row = rows()[0], head = section().querySelector(".wv-count-group-head");
                assert.isOk(head, "fixture: a group heading");
                return row.getBoundingClientRect().top - head.getBoundingClientRect().bottom;
            };
            const free = gap();
            assert.isAtLeast(free, -0.5, "unlocked: the heading above its row");
            wv._wvPaneLockSet(det, id, at);
            try {
                assert.isOk(await wvT.waitFor(() => section().classList.contains("wv-panelock-locked") || null, 5000), "locked at the " + at);
                await wvT.waitFor(() => (section().getBoundingClientRect().height > 60 ? true : null), 5000);
                await png(section(), "locked-" + at);
                assert.closeTo(gap(), free, 1, "locked: the same place, no row under the heading");
            }
            finally { wv._wvPaneLockSet(det, id, ""); }
        });
    }

    it("coming back to the library after a click opened the note's tab shows no card", async function () {
        await show();
        await activate();
        const row = rows().find((r) => r._wvBlSrcID === S.id);
        // A press as Gecko makes it: the event, then the focus it gives.
        row.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, view: win, button: 0 }));
        Services.focus.setFocus(row, Services.focus.FLAG_BYMOUSE);
        await wvT.waitFor(() => doc.activeElement === row || null, 3000);
        assert.strictEqual(doc.activeElement, row, "fixture: the press focused the row");
        row.dispatchEvent(new win.MouseEvent("mouseup", { bubbles: true, cancelable: true, view: win, button: 0 }));
        row.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, view: win, button: 0 }));
        const T = win.Zotero_Tabs;
        const tab = await wvT.waitFor(() => T._tabs.find((t) => t.data && t.data.itemID === S.id && T.selectedID === t.id) || null, 15000);
        assert.isOk(tab, "fixture: the note's tab, in front");
        try {
            T.select("zotero-pane");
            assert.isOk(await wvT.waitFor(() => T.selectedID === "zotero-pane" || null, 5000), "fixture: back in the library");
            const seen = await wvT.waitFor(() => card(), 2000, 50);
            Zotero.debug("[Weavero] backlinks-rows: back in the library, focus on "
                + (doc.activeElement && (doc.activeElement.className || doc.activeElement.id || doc.activeElement.localName)));
            assert.isNotOk(seen, "no card: nothing is hovered");
        }
        finally { T.close(tab.id); }
    });

    it("the keyboard's focus still opens the card at once", async function () {
        await show();
        await activate();
        const row = rows()[0];
        row.blur();
        Services.focus.setFocus(row, Services.focus.FLAG_BYKEY);
        try { assert.isOk(await wvT.waitFor(() => card(), 3000, 50), "the card, on the keyboard's focus"); }
        finally { row.blur(); }
    });

    it("a right-click before the card's delay: the menu alone, no card after it", async function () {
        hostEl = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(hostEl);
        const icon = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
        let cards = 0, menus = 0;
        const row = wv._wvBlMakeRow(doc, hostEl, { cls: "", icon, label: "x", segs: [], compact: true,
            open: () => {}, menu: () => { menus++; }, card: () => { cards++; }, onKey: () => {} });
        const move = () => row.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true, view: win }));
        InspectorUtils.addPseudoClassLock(row, ":hover");
        try {
            move();
            await wvT.waitFor(() => cards || null, 3000, 50);
            assert.strictEqual(cards, 1, "fixture: a rest on the row opens the card");
            row.dispatchEvent(new win.MouseEvent("mouseleave", { view: win }));
            move();
            row.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, view: win, button: 2 }));
            assert.strictEqual(menus, 1, "the menu");
            await sleep(900); // fixed-wait: twice the card's 450 ms delay, for a card that must not come
            assert.strictEqual(cards, 1, "no card under the menu");
        }
        finally { InspectorUtils.removePseudoClassLock(row, ":hover"); hostEl.remove(); }
    });

    it("the card's arrow, level across the gap: head, line, mark and line, none over the other", async function () {
        await show();
        const row = rows().find((r) => r._wvBlSrcID === S.id);
        wv._wvBlCardShow(row);
        try {
            const c = card();
            assert.isOk(c, "the card");
            await png(c, "arrow");
            assert.isFalse(c.classList.contains("wv-bl-card-stack"), "fixture: two columns");
            const svg = c.querySelector("svg.wv-bl-card-arrow");
            const [line, head] = [...svg.querySelectorAll(":scope > path")].map((p) => p.getBoundingClientRect());
            const disc = svg.querySelector(".wv-bl-card-icon-bg").getBoundingClientRect();
            assert.isAtMost(line.height, 16, "fixture: the arrow runs about level (" + line.height + " px)");
            // A backlink's arrow runs right to left: its head is at the left.
            assert.isAtLeast(disc.left - head.right, 4, "a piece of line between the head and the mark");
            assert.isAtLeast(line.right - disc.right, 4, "and one between the mark and the source");
        }
        finally { const c = doc.getElementById("wv-bl-card"); if (c) c.hidden = true; }
    });
});
