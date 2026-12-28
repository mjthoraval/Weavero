/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils, KeyboardEvent, MouseEvent */

// A researcher's page folds as Zotero's item pane does, and the Researchers' left pane narrows to what it holds
// (ipcolor140 cut 2, the master 08:07):
//   - MJT 2026-12-22 08:06, a box around the left column's cards and around the Publications: "I need a way to quickly
//     collapse and expand these panes. Make a design that feels similar to Zotero and/or Weavero". Every card of the page
//     is a Zotero item-pane section (collapsibleSection.js): a twisty before its title, a click on the head folds or
//     unfolds, Enter / Space too, aria-expanded; the right-click menu Zotero's "Collapse Other Sections" and "Expand All
//     Sections"; the state kept per card across a redraw. Between the top and the Publications, the Tag Selector's pill:
//     a click folds the Publications and brings them back.
//   - MJT 08:07, "The min width is still too wide": the left pane dragged to its minimum left about 60 px empty after
//     its longest entry (Zotero's fixed 200 px, $min-width-collections-pane). Its minimum is now what its entries need.
// With WV_TEST_OUT, the measures go to <WV_TEST_OUT>/pagefold/fold-z<major>.json and the pictures beside them, taken
// before the asserts (a red run still shows the page).

describe("Weavero — Researchers: the page's cards fold as Zotero's sections; the left pane's minimum", function () {
    this.timeout(150000);
    let wv, win, rec, item, winSize = null;
    const more = [], cols = [];
    const DARK = "ui.systemUsesDarkTheme";
    const PREF_FOLD = "extensions.zotero.weavero.people.cards.folded";
    const PREF_PSTATE = "extensions.zotero.weavero.people.psplit.state";
    const LAST = "Ipfold", FIRST = "Sigrun";
    const L = (fact, value, source, status) => ({ fact, value, source, status });
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    const major = () => String(Services.appinfo.version).split(".")[0];
    const report = {};
    const outDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "pagefold") : ""; }
        catch (e) { return ""; }
    };
    const theme = async (dark) => {
        Services.prefs.setIntPref(DARK, dark ? 1 : 0);
        await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50);
        await wvT.sleep(300); // fixed-wait: the theme's repaint (variables re-resolved)
    };
    const widthTo = async (width) => {
        const m = page();
        const px = width ? width + "px" : "";
        m.style.flex = width ? "0 0 " + px : "";
        m.style.minWidth = px;
        m.style.maxWidth = px;
        await wvT.sleep(250); // fixed-wait: the container queries' relayout
    };
    async function png(el, name) {
        const dir = outDir();
        if (!dir || !el) return;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return;
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 900)), 1, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + major() + ".png"), bytes);
    }
    const save = async () => {
        if (!outDir()) return;
        await IOUtils.makeDirectory(outDir(), { ignoreExisting: true });
        await IOUtils.writeJSON(PathUtils.join(outDir(), "fold-z" + major() + ".json"), report);
    };
    /** The page's cards: each top-level section above the Publications with its head. */
    const cards = () => qa(".wv-pp-main[data-wv-pp-record] > .wv-pp-ptop .wv-pp-sec[data-wv-pp-sec]")
        .filter((s) => !(s.parentElement && s.parentElement.closest(".wv-pp-sec")))
        .map((sec) => ({ key: sec.getAttribute("data-wv-pp-sec"), sec, head: sec.querySelector("[data-wv-pp-cardhead]") }));
    const card = (key) => cards().find((c) => c.key === key) || null;
    const bodyShown = (c) => Array.from(c.sec.children).filter((k) => !k.hasAttribute("data-wv-pp-foldhead") && k.getClientRects().length).length;
    const pstate = () => (page() ? page().getAttribute("data-wv-pp-pstate") || "" : "?");
    /** The left pane's minimum, what its widest entry needs, and the room left after that entry at the minimum. */
    async function sideAtMin() {
        const side = q(".wv-pp-side");
        const basis = side.style.flexBasis;
        side.style.flexBasis = "10px";
        await wvT.sleep(200); // fixed-wait: the relayout
        const sr = side.getBoundingClientRect();
        const nav = side.querySelector(".wv-pp-nav");
        let widest = 0, room = Infinity, label = "";
        for (const it of Array.from(side.querySelectorAll(".wv-pp-navitem:not(.wv-pp-bval)"))) {
            if (!it.getClientRects().length) continue;
            const lab = it.querySelector(".wv-pp-navlab");
            const rg = win.document.createRange();
            if (lab) rg.selectNodeContents(lab);
            const text = lab ? rg.getBoundingClientRect().width : 0;
            const shown = lab ? lab.getBoundingClientRect().width : 0;
            const last = it.lastElementChild ? it.lastElementChild.getBoundingClientRect().right : it.getBoundingClientRect().right;
            // The entry's room after its last part (count or star), to the pane's inner edge, when its label is whole.
            if (text <= shown + 0.5) room = Math.min(room, Math.round(sr.right - last));
            if (text > widest) { widest = text; label = lab ? lab.textContent : ""; }
        }
        const out = { width: Math.round(sr.width), cssMin: win.getComputedStyle(side).minWidth, widestLabel: label, widestText: Math.round(widest),
            clipped: Array.from(side.querySelectorAll(".wv-pp-navitem:not(.wv-pp-bval) .wv-pp-navlab")).filter((l) => l.getClientRects().length && l.scrollWidth > l.clientWidth + 1).map((l) => l.textContent),
            roomAfterEntries: room === Infinity ? null : room, navScroll: nav ? nav.offsetWidth - nav.clientWidth : null };
        return { out, side, restore: () => { side.style.flexBasis = basis; } };
    }

    before(async function () {
        cols.length = more.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleTabRender"]) wvT.method(m);
        win = Zotero.getMainWindow();
        Services.prefs.clearUserPref(PREF_FOLD);
        Services.prefs.clearUserPref(PREF_PSTATE);
        winSize = { w: win.outerWidth, h: win.outerHeight };
        try { win.resizeTo(Math.max(win.outerWidth, 2000), Math.max(win.outerHeight, 1000)); } catch (e) {}
        await wvT.waitFor(() => (win.innerWidth >= 1500 ? true : null), 3000, 50);
        item = new Zotero.Item("journalArticle");
        item.libraryID = Zotero.Libraries.userLibraryID;
        item.setField("title", "WV-TEST pagefold work");
        item.setCreators([{ creatorType: "author", lastName: LAST, firstName: FIRST }]);
        await item.saveTx();
        // The right column's parts filled as on a real page (the master 08:07, (c)): 24 works over 2005-2022 in 7
        // journals, 9 co-authors, 5 collections -- in My Library of the runner's fresh profile.
        const VEN = ["Journal of Fluid Mechanics", "Physical Review Fluids", "Physics of Fluids", "Experiments in Fluids",
            "Journal of Colloid and Interface Science", "Soft Matter", "Physical Review Letters"];
        const CO = [["Thorvelsen", "Sigmar"], ["Etorin", "Takemi"], ["Takemoru", "Kohren"], ["Li", "Erlian"], ["Mandrol", "Shrevan"],
            ["Josserel", "Cristan"], ["Zalevorn", "Stevane"], ["Popinel", "Stevane"], ["Marvelton", "Jerrin"]];
        for (let c = 0; c < 5; c++) {
            const col = /** @type {any} */ (new Zotero.Collection());
            col.libraryID = Zotero.Libraries.userLibraryID;
            col.name = "WV-TEST pagefold collection " + (c + 1);
            await col.saveTx();
            cols.push(col);
        }
        for (let i = 0; i < 24; i++) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", "WV-TEST pagefold work " + (i + 2));
            it.setField("date", String(2005 + (i * 7) % 18));
            it.setField("publicationTitle", VEN[i % VEN.length]);
            it.setCreators([{ creatorType: "author", lastName: LAST, firstName: FIRST },
                { creatorType: "author", lastName: CO[i % CO.length][0], firstName: CO[i % CO.length][1] },
                { creatorType: "author", lastName: CO[(i + 4) % CO.length][0], firstName: CO[(i + 4) % CO.length][1] }]);
            it.setCollections([cols[i % cols.length].id]);
            await it.saveTx();
            more.push(it);
        }
        rec = await wv._wvPeopleCreate(LAST, FIRST);
        rec.check = false;
        rec.lines.push(
            L("orcid", "0000-0002-1825-0097", "me", "chosen"),
            L("position", "Professor", "orcid", "confirmed"),
            L("institution", "King Abdullah University of Science and Technology", "orcid", "confirmed"),
            L("institution", "KAUST", "scholar", "suggested"));
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        // The left pane open, whatever a spec before this one left (run ipw1: collapsed, its first picture empty).
        try { if (wv._wvPeoplePaneState(win).s) wv._wvPeopleSideToggle(win, false); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-mode") === "view" && q("[data-wv-pp-track='main']") ? true : null), 15000, 50), "the page, in the view mode");
        await wvT.waitFor(() => (q("[data-wv-pp-track='main'] [data-wv-pp-libitems]") ? true : null), 10000, 100);
        await wvT.sleep(300); // fixed-wait: a last redraw (the tracks' sizes)
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { Services.prefs.clearUserPref(PREF_FOLD); } catch (e) {}
        try { Services.prefs.clearUserPref(PREF_PSTATE); } catch (e) {}
        try { if (typeof wv._wvPeoplePsplitSet === "function") wv._wvPeoplePsplitSet(win, ""); } catch (e) {}
        try { const m = page(); if (m) { m.style.flex = ""; m.style.minWidth = ""; m.style.maxWidth = ""; } } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { if (item) await item.eraseTx(); } catch (e) {}
        for (const it of more) { try { await it.eraseTx(); } catch (e) {} }
        for (const c of cols) { try { await c.eraseTx(); } catch (e) {} }
        try { if (winSize) win.resizeTo(winSize.w, winSize.h); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("pictures, light and dark: the page at the tab's width and at 910 px, two cards folded, the left pane at its minimum", async function () {
        report.cards = cards().map((c) => ({ key: c.key, head: !!c.head }));
        for (const dark of [false, true]) {
            const tone = dark ? "dark" : "light";
            await theme(dark);
            for (const w of [null, 910]) {
                await widthTo(w);
                await png(page(), "page-" + tone + "-" + (w || "tab"));
            }
            await widthTo(null);
            // Two cards folded, where the page can fold them.
            if (typeof wv._wvPeopleCardsFoldSet === "function") {
                wv._wvPeopleCardsFoldSet(win, new Set(["facts", "ids"]));
                await wvT.sleep(200); // fixed-wait: the relayout
                await png(page(), "page-" + tone + "-folded");
                wv._wvPeopleCardsFoldSet(win, new Set());
                await wvT.sleep(150); // fixed-wait: the relayout
            }
            const s = await sideAtMin();
            report["side-" + tone] = s.out;
            await png(s.side, "side-" + tone + "-min");
            s.restore();
        }
        await theme(false);
        await save();
    });

    it("every card has a Zotero section head: the twisty first, role button, focusable, aria-expanded; a click folds and unfolds it, Enter and Space too", async function () {
        const all = cards();
        report.heads = all.map((c) => ({ key: c.key, role: c.head && c.head.getAttribute("role"), exp: c.head && c.head.getAttribute("aria-expanded") }));
        await save();
        for (const k of ["ids", "facts"]) assert.isOk(card(k), "the " + k + " card -- " + JSON.stringify(report.heads));
        for (const c of all) {
            assert.isOk(c.head, c.key + ": a head");
            assert.strictEqual(c.head.getAttribute("role"), "button", c.key);
            assert.strictEqual(c.head.getAttribute("tabindex"), "0", c.key);
            assert.strictEqual(c.head.getAttribute("aria-expanded"), "true", c.key);
            assert.isOk(c.head.firstElementChild && c.head.firstElementChild.classList.contains("wv-pp-ptwisty"), c.key + ": the twisty first");
        }
        const d = card("ids");
        const h0 = d.sec.getBoundingClientRect().height;
        assert.isAbove(bodyShown(d), 0, "open: its body shown");
        d.head.click();
        await wvT.sleep(100); // fixed-wait: the relayout
        assert.strictEqual(card("ids").head.getAttribute("aria-expanded"), "false", "a click folds it");
        assert.strictEqual(bodyShown(card("ids")), 0, "folded: its head only");
        assert.isBelow(card("ids").sec.getBoundingClientRect().height, h0, "shorter");
        assert.include(Services.prefs.getStringPref(PREF_FOLD, ""), "ids", "kept");
        card("ids").head.click();
        await wvT.sleep(100); // fixed-wait: the relayout
        assert.strictEqual(card("ids").head.getAttribute("aria-expanded"), "true", "a second click unfolds it");
        // The keys, on the focused head.
        const f = card("facts").head;
        f.focus();
        f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await wvT.sleep(50); // fixed-wait: the redraw
        assert.strictEqual(card("facts").head.getAttribute("aria-expanded"), "false", "Enter folds");
        card("facts").head.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
        await wvT.sleep(50); // fixed-wait: the redraw
        assert.strictEqual(card("facts").head.getAttribute("aria-expanded"), "true", "Space unfolds");
    });

    it("the state is kept per card across the page's redraw", async function () {
        card("facts").head.click();
        await wvT.sleep(100); // fixed-wait: the relayout
        assert.strictEqual(card("facts").head.getAttribute("aria-expanded"), "false");
        const before = page();
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (page() && page() !== before && card("facts") && card("facts").head ? true : null), 8000, 50), "redrawn");
        assert.strictEqual(card("facts").head.getAttribute("aria-expanded"), "false", "still folded after the redraw");
        assert.strictEqual(bodyShown(card("facts")), 0);
        assert.strictEqual(card("ids").head.getAttribute("aria-expanded"), "true", "the others as they were");
        card("facts").head.click();
        await wvT.sleep(100); // fixed-wait: the relayout
    });

    it("the head's right-click menu: Zotero's Collapse Other Sections and Expand All Sections, the Publications counted", async function () {
        const openMenu = async (key) => {
            const h = card(key).head, r = h.getBoundingClientRect();
            h.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: r.left + 5, clientY: r.top + 5, screenX: win.screenX + r.left + 5, screenY: win.screenY + r.top + 5 }));
            const pop = await wvT.waitFor(() => { const p = win.document.getElementById("wv-pp-card-menu"); return p && p.state === "open" ? p : null; }, 4000, 30);
            assert.isOk(pop, "the menu opens");
            return pop;
        };
        let pop = await openMenu("facts");
        const items = Array.from(pop.querySelectorAll("menuitem"));
        report.menu = items.map((m) => ({ id: m.getAttribute("data-l10n-id"), label: m.getAttribute("label"), disabled: m.disabled }));
        await save();
        assert.deepEqual(items.map((m) => m.getAttribute("data-l10n-id")), ["collapse-other-sections", "expand-all-sections"], "Zotero's own entries");
        assert.isFalse(items[0].disabled, "something to collapse");
        assert.isTrue(items[1].disabled, "nothing to expand yet");
        items[0].doCommand();
        pop.hidePopup();
        await wvT.sleep(150); // fixed-wait: the relayout
        const others = cards().filter((c) => c.key !== "facts");
        assert.isTrue(others.every((c) => c.head.getAttribute("aria-expanded") === "false"), "every other card folded");
        assert.strictEqual(card("facts").head.getAttribute("aria-expanded"), "true", "this one open");
        assert.strictEqual(pstate(), "fold", "the Publications folded too");
        pop = await openMenu("facts");
        const all = pop.querySelector("[data-l10n-id='expand-all-sections']");
        assert.isFalse(all.disabled);
        all.doCommand();
        pop.hidePopup();
        await wvT.sleep(150); // fixed-wait: the relayout
        assert.isTrue(cards().every((c) => c.head.getAttribute("aria-expanded") === "true"), "every card open");
        assert.strictEqual(pstate(), "", "the Publications open");
    });

    it("the pill on the line between the top and the Publications: a click puts the line back in the middle from either end", async function () {
        const pill = () => q(".wv-pp-main[data-wv-pp-record] > .wv-pp-pctl > .wv-pp-phandle");
        assert.isOk(pill(), "the pill");
        const top = q(".wv-pp-main[data-wv-pp-record] > .wv-pp-ptop");
        const pr = pill().getBoundingClientRect(), tr = top.getBoundingClientRect(), mr = page().getBoundingClientRect();
        report.pill = { pill: { top: pr.top, bottom: pr.bottom, left: pr.left, right: pr.right }, topBottom: tr.bottom, pageCentre: (mr.left + mr.right) / 2, title: pill().getAttribute("title") };
        await save();
        assert.isAtMost(Math.abs((pr.top + pr.bottom) / 2 - tr.bottom), 0.6, "on the line between the parts");
        assert.isAtMost(Math.abs((pr.left + pr.right) / 2 - (mr.left + mr.right) / 2), 2, "centred");
        assert.strictEqual(Math.round(pr.width), 48, "the Tag Selector pill's host width");
        for (const end of ["fold", "max"]) {
            q(".wv-pp-main[data-wv-pp-record] > .wv-pp-pctl [data-wv-pp-pview='" + end + "']").click();
            await wvT.sleep(150); // fixed-wait: the relayout
            assert.strictEqual(pstate(), end);
            assert.isAbove(pill().getBoundingClientRect().height, 0, "the pill still there");
            pill().click();
            await wvT.sleep(150); // fixed-wait: the relayout
            assert.strictEqual(pstate(), "", "back from " + end);
            assert.approximately(top.getBoundingClientRect().bottom, tr.bottom, 1, "where it was: the middle");
        }
    });

    it("the left pane narrows to what its entries need (no more than Zotero's 200 px), no entry clipped", async function () {
        const s = await sideAtMin();
        report.sideMin = s.out;
        s.restore();
        await save();
        const why = JSON.stringify(s.out);
        assert.isBelow(s.out.width, 200, "narrower than Zotero's 200 px -- " + why);
        assert.strictEqual(s.out.cssMin, s.out.width + "px", "its CSS minimum is the width it stops at -- " + why);
        assert.lengthOf(s.out.clipped, 0, "every entry whole -- " + why);
        assert.isAtMost(s.out.roomAfterEntries, 20, "at most the entry's and the list's padding after the widest entry -- " + why);
    });

    // The master 08:07, (c), MJT 08:07: "Use better the full width available" -- on a ~1900-px window with the left pane
    // hidden, the year chart stopped ~500 px before the right column's edge, and "Open Family Tree" was cut at the edge.
    // Every part of the right column now reaches its content edge (the chart within a slot's rounding), and the left
    // column keeps its width. The tree is a tab of the bottom pane since treetab140, its button that pane's Move to New
    // Window: whole and inside the page.
    it("the right column uses its full width at 1900 px, the tab's width and 910 px; Move to New Window never clipped", async function () {
        const MARGIN = 24;
        // The mentors' and trainees' lines at the end of the Facts: a stand-in (the tree's data is
        // people-lineage.spec.js's).
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvLtSummary");
        const orig = wv._wvLtSummary;
        wv._wvLtSummary = function (w) {
            const d = w.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
            d.className = "wv-pp-lt-sum";
            d.setAttribute("data-wv-pp-sec", "family");
            d.textContent = "Mentors and trainees";
            return d;
        };
        let sideWasCollapsed = false;
        try { sideWasCollapsed = !!wv._wvPeoplePaneState(win).s; } catch (e) {}
        const out = { winInner: win.innerWidth, runs: {} };
        try {
            if (typeof wv._wvPeopleSideToggle === "function") wv._wvPeopleSideToggle(win, true);
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-sec='family']") && q(".wv-pp-bpane .wv-pp-popbtn") && q("[data-wv-pp-track='main'] [data-wv-pp-libitems] .wv-pp-wkbars") ? true : null), 10000, 50), "the family card, the bottom pane's button and the chart");
            const rectOf = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) }; };
            const measure = (label) => {
                const mt = q("[data-wv-pp-track='main']"), pt = q("[data-wv-pp-track='profile']");
                const cs = win.getComputedStyle(mt);
                const edge = mt.getBoundingClientRect().right - parseFloat(cs.paddingRight || "0");
                const host = mt.querySelector(".wv-pp-wkchart"), svg = host && host.querySelector(".wv-pp-wkbars");
                const slots = host ? host.querySelectorAll(".wv-pp-wkslot").length : 0;
                const boxes = {};
                const gap = (el) => (el && el.getClientRects().length ? Math.round(edge - el.getBoundingClientRect().right) : null);
                boxes.chart = gap(svg);
                boxes.libitems = gap(mt.querySelector("[data-wv-pp-libitems]"));
                for (const k of ["coauthors", "venues", "collections"]) boxes[k] = gap(mt.querySelector(".wv-pp-wkblock[data-wv-pp-wk='" + k + "']"));
                // The text reaches: the rightmost row or chip of each block (its last column's or line's end).
                const reach = {};
                for (const k of ["coauthors", "venues", "collections"]) {
                    const kids = Array.from(mt.querySelectorAll(".wv-pp-wkblock[data-wv-pp-wk='" + k + "'] :is(.wv-pp-wkrow, .wv-pp-cochip)"));
                    reach[k] = kids.length ? Math.round(edge - Math.max(...kids.map((e) => e.getBoundingClientRect().right))) : null;
                }
                const colsOf = (k) => new Set(Array.from(mt.querySelectorAll(".wv-pp-wkblock[data-wv-pp-wk='" + k + "'] > .wv-pp-wkrow")).map((e) => Math.round(e.getBoundingClientRect().left))).size;
                const btn = q(".wv-pp-bpane .wv-pp-popbtn"), head = btn ? btn.closest(".wv-pp-sectitle") : null;
                const top = q(".wv-pp-main[data-wv-pp-record] > .wv-pp-ptop") || page();
                const tr = top.getBoundingClientRect();
                const vis = tr.left + top.clientLeft + top.clientWidth;
                const r = {
                    label, page: Math.round(page().getBoundingClientRect().width), profile: rectOf(pt), main: rectOf(mt), edge: Math.round(edge),
                    chart: { host: host ? Math.round(host.clientWidth) : null, svg: svg ? Math.round(svg.getBoundingClientRect().width) : null, slots },
                    boxes, reach, venueCols: colsOf("venues"), collCols: colsOf("collections"),
                    button: btn ? { rect: rectOf(btn), scroll: btn.scrollWidth, client: btn.clientWidth, text: btn.textContent } : null,
                    head: head ? { rect: rectOf(head), scroll: head.scrollWidth, client: head.clientWidth } : null,
                    top: { visRight: Math.round(vis), scroll: top.scrollWidth, client: top.clientWidth },
                };
                return r;
            };
            const widths = [["1900", 1900], ["tab", null], ["910", 910]];
            for (const dark of [false, true]) {
                const tone = dark ? "dark" : "light";
                await theme(dark);
                for (const [label, w] of widths) {
                    await widthTo(w);
                    await wvT.sleep(250); // fixed-wait: the chart's ResizeObserver redraw
                    const m = measure(label);
                    out.runs[tone + "-" + label] = m;
                    const mt = q("[data-wv-pp-track='main']");
                    await png(page(), "full-" + tone + "-" + label);
                    await png(mt, "col-" + tone + "-" + label);
                }
            }
            await theme(false);
            await widthTo(null);
            report.fullWidth = out;
            await save();
            for (const [k, m] of Object.entries(out.runs)) {
                const why = k + " " + JSON.stringify(m);
                assert.isAtMost(m.boxes.chart, Math.max(MARGIN, m.chart.slots), "the chart reaches the column's edge (within a slot's rounding) -- " + why);
                for (const b of ["libitems", "coauthors", "venues", "collections"]) if (m.boxes[b] !== null) assert.isAtMost(m.boxes[b], MARGIN, b + " reaches the column's edge -- " + why);
                assert.isOk(m.button, "Move to New Window -- " + why);
                assert.isAtMost(m.button.scroll, m.button.client + 1, "its icon whole -- " + why);
                assert.isAtMost(m.button.rect.right, m.top.visRight + 1, "inside the page's visible width -- " + why);
                assert.isAtMost(m.top.scroll, m.top.client + 1, "no sideways overflow of the page's top -- " + why);
            }
            const p19 = out.runs["light-1900"], pdk = out.runs["dark-1900"];
            assert.strictEqual(p19.profile.width, pdk.profile.width, "the left column the same in both tones");
        }
        finally {
            if (own) wv._wvLtSummary = orig; else delete wv._wvLtSummary;
            try { if (typeof wv._wvPeopleSideToggle === "function") wv._wvPeopleSideToggle(win, sideWasCollapsed); } catch (e) {}
            try { await widthTo(null); } catch (e) {}
            try { wv._wvPeopleTabRender(win); } catch (e) {}
        }
    });
});
