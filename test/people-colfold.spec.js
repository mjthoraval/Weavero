/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils, KeyboardEvent */

// A researcher's page folds its left column, or its whole top half, in one gesture (colfold140):
//   - MJT 2026-12-22 13:20, on the left column (Sources disagree, Identifiers, Facts): "Are you still working on making a
//     quick way to collapse this pane?"; 08:06: "I need a way to quickly collapse and expand these panes. Make a design
//     that feels similar to Zotero and/or Weavero".
//   - The columns' handle acts as Zotero's item-pane splitter and the Researchers' details pane's: a double-click folds
//     the left column, a drag let go under half its floor too; the main track takes the page's width. A toggle in
//     Zotero's pane-toggle drawing on the affiliation's line does it in one click and does not move. The handle above the
//     Publications does the same for the top half. The name's row and the affiliation always stay.
// The pointer events are synthetic (people-split.spec.js says what that proves).
// With WV_TEST_OUT, pictures go to <WV_TEST_OUT>/colfold, light and dark.

describe("Weavero — Researchers: the page's left column and its top half fold in one gesture", function () {
    this.timeout(150000);
    let wv, win, rec, bare, item, unroom, side0 = null;
    const DARK = "ui.systemUsesDarkTheme";
    const PRE = "extensions.zotero.weavero.people.";
    const PREFS = ["split", "split.state", "psplit", "psplit.state", "cards.folded"];
    const L = (fact, value, source, status) => ({ fact, value, source, status });
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    const prof = () => q("[data-wv-pp-track='profile']");
    const mainT = () => q("[data-wv-pp-track='main']");
    const tracks = () => q(".wv-pp-tracks");
    const colH = () => q(".wv-pp-tracks > .wv-split");
    const rowH = () => q(".wv-pp-main > .wv-split");
    const top = () => q(".wv-pp-main > .wv-pp-ptop");
    const pubs = () => q(".wv-pp-main > .wv-pp-bpane");
    const tg = () => q("[data-wv-pp-act='profile-toggle']");
    const sub = () => q(".wv-pp-main .wv-pp-hsub");
    const box = (el) => el.getBoundingClientRect();
    const shown = (el) => !!el && el.getClientRects().length > 0;
    const tick = () => wvT.sleep(80);   // fixed-wait: the grid's relayout.
    /** The left column's width: its box holds the page's margin too (people-colscroll.ts). */
    const colW = () => box(prof()).width - parseFloat(win.getComputedStyle(prof()).paddingInlineStart);
    const cardsShown = () => Array.from(prof().querySelectorAll(".wv-pp-sec")).filter(shown).length;
    const folded = () => tracks().hasAttribute("data-wv-pp-colfold");
    const dbl = async (h) => { h.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2 })); await tick(); };
    const drag = async (h, x, y) => {
        const r = box(h), x0 = r.left + r.width / 2, y0 = r.top + Math.min(20, r.height / 2);
        const ev = (type, cx, cy, buttons) => h.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, button: 0, buttons, clientX: cx, clientY: cy, isPrimary: true }));
        ev("pointerdown", x0, y0, 1);
        ev("pointermove", ((x === null ? x0 : x) + x0) / 2, ((y === null ? y0 : y) + y0) / 2, 1);
        // As a hand's: a frame between two moves, more than one move at the end. The page is laid out again on the way
        // (measured on Zotero 11: 4 px of the width), the next move follows it.
        for (let k = 0; k < 2; k++) {
            await tick();   // fixed-wait: the grid's relayout.
            ev("pointermove", x === null ? x0 : x, y === null ? y0 : y, 1);
        }
        ev("pointerup", x === null ? x0 : x, y === null ? y0 : y, 0);
        await tick();
    };
    const open = async (id) => {
        wv._wvPeopleTabOpen(win, { personID: id });
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-record") === id && tracks() && colH() && tg() ? true : null), 15000, 50), "the page");
        await tick();
    };
    const redraw = async () => {
        const was = page();
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (page() && page() !== was && tg() ? true : null), 8000, 50), "drawn again");
        await tick();
    };
    const widthTo = async (w) => {
        const m = page();
        m.style.flex = w ? "0 0 " + w + "px" : "";
        m.style.minWidth = m.style.maxWidth = w ? w + "px" : "";
        await wvT.sleep(250);   // fixed-wait: the container queries' relayout.
    };
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "colfold") : ""; } catch (e) { return ""; } };
    async function png(name, rect, scale) {
        const dir = outDir();
        if (!dir) return;
        const r = rect || box(page());
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 1100)), scale || 1, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleTabRender", "_wvPeoplePsplitSet",
            "_wvPeopleSplitFoldSet", "_wvPeopleSplitFolded", "_wvPeoplePaneState", "_wvPeopleSideToggle"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const k of PREFS) Services.prefs.clearUserPref(PRE + k);
        unroom = await wvT.room(win, 1700, 1000);
        await wvT.waitFor(() => (win.innerWidth >= 1500 ? true : null), 3000, 50);
        item = new Zotero.Item("journalArticle");
        item.libraryID = Zotero.Libraries.userLibraryID;
        item.setField("title", "WV-TEST colfold work");
        item.setField("date", "2020");
        item.setField("publicationTitle", "Journal of Fluid Mechanics");
        item.setCreators([{ creatorType: "author", lastName: "Colfold", firstName: "Runa" }]);
        await item.saveTx();
        rec = await wv._wvPeopleCreate("Colfold", "Runa");
        rec.check = false;
        rec.lines.push(L("orcid", "0000-0002-1825-0097", "me", "chosen"), L("position", "Professor", "orcid", "confirmed"),
            L("institution", "Institut des Gouttes", "orcid", "confirmed"), L("institution", "IDG", "scholar", "suggested"));
        bare = await wv._wvPeopleCreate("Barefold", "Odd");
        bare.check = false;
        bare.lines.push(L("orcid", "0000-0000-0007-1037", "me", "chosen"));
        await wv._wvPeopleSave([rec, bare]);
        await open(rec.id);
        side0 = !!wv._wvPeoplePaneState(win).s;
        if (side0) { wv._wvPeopleSideToggle(win, false); await open(rec.id); }
        await wvT.waitFor(() => (q("[data-wv-pp-track='main'] [data-wv-pp-libitems]") ? true : null), 10000, 100);
        wv._wvPeopleSplitFoldSet(win, false);
        wv._wvPeoplePsplitSet(win, "");
        await wvT.sleep(300);   // fixed-wait: a last redraw (the library index).
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeopleSplitFoldSet(win, false); wv._wvPeoplePsplitSet(win, ""); } catch (e) {}
        for (const k of PREFS) { try { Services.prefs.clearUserPref(PRE + k); } catch (e) {} }
        try { if (side0) wv._wvPeopleSideToggle(win, true); } catch (e) {}
        try { await widthTo(null); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, bare]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { if (item) await item.eraseTx(); } catch (e) {}
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    if (outDir()) it("pictures, light and dark: open, the column folded, the top half folded, both; the narrow page; no affiliation", async function () {
        for (const dark of [false, true]) {
            Services.prefs.setIntPref(DARK, dark ? 1 : 0);
            await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50);
            await wvT.sleep(300);   // fixed-wait: the theme's repaint.
            const tone = dark ? "dark" : "light";
            for (const w of [null, 860]) {
                await widthTo(w);
                for (const [name, col, state] of [["open", false, ""], ["col", true, ""], ["top", false, "max"], ["both", true, "max"]]) {
                    wv._wvPeopleSplitFoldSet(win, col);
                    wv._wvPeoplePsplitSet(win, state);
                    await wvT.sleep(300);   // fixed-wait: the chart's redraw at its new width.
                    await png((w ? "narrow-" : "") + name + "-" + tone);
                }
                wv._wvPeopleSplitFoldSet(win, false);
                wv._wvPeoplePsplitSet(win, "");
            }
            await widthTo(null);
            await open(bare.id);
            await png("bare-open-" + tone);
            wv._wvPeopleSplitFoldSet(win, true);
            await tick();
            await png("bare-col-" + tone);
            wv._wvPeopleSplitFoldSet(win, false);
            await open(rec.id);
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(300);   // fixed-wait: the theme's repaint.
    });

    it("the toggle folds the left column in one click and brings it back, without moving; the name and the affiliation stay", async function () {
        const b = tg();
        assert.strictEqual(b.getAttribute("aria-expanded"), "true");
        assert.strictEqual(b.getAttribute("tooltiptext"), "Hide the details pane");
        assert.include(win.getComputedStyle(b).listStyleImage, "20/universal/sidebar.svg", "Zotero's pane-toggle drawing");
        const at = box(b), w0 = colW(), line = box(sub()).height;
        assert.isAtMost(line, 24, "the toggle adds no height of its own: " + line);
        const ic = box(b.querySelector(".toolbarbutton-icon") || b), sr = box(sub());
        assert.isAtMost(Math.abs((ic.top + ic.bottom) / 2 - (sr.top + sr.bottom) / 2), 0.5, "centred on the line");
        b.doCommand();
        await tick();
        assert.isTrue(folded());
        assert.strictEqual(cardsShown(), 0, "no card of the column left");
        assert.isTrue(shown(sub()) && shown(q(".wv-pp-head .wv-pp-name")), "the name and the affiliation");
        const pg = box(top());
        assert.isAtLeast(box(mainT()).width, pg.width - 60, "the main track takes the page's width");
        assert.isAtLeast(box(mainT()).top, box(sub()).bottom - 0.5, "under the affiliation");
        assert.strictEqual(tg(), b, "the same button");
        assert.approximately(box(b).left, at.left, 0.5, "it did not move");
        assert.approximately(box(b).top, at.top, 0.5, "it did not move");
        assert.strictEqual(b.getAttribute("aria-expanded"), "false");
        assert.strictEqual(b.getAttribute("tooltiptext"), "Show the details pane");
        b.doCommand();
        await tick();
        assert.isFalse(folded());
        assert.approximately(colW(), w0, 1, "its width before");
    });

    it("Enter and Space on the focused toggle do the same, the focus kept", async function () {
        for (const { k, want } of [{ k: "Enter", want: true }, { k: " ", want: false }]) {
            tg().focus();
            tg().dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
            await tick();
            assert.strictEqual(folded(), want, JSON.stringify(k));
            assert.strictEqual(win.document.activeElement, tg(), "the focus");
        }
    });

    it("the columns' handle: a double-click folds, a second one brings the kept width back; its tooltip says which", async function () {
        const tr = box(tracks());
        await drag(colH(), tr.left + 0.4 * (tr.width - 16) + 8, null);
        const kept = Zotero.Prefs.get("weavero.people.split"), w = colW();
        assert.approximately(Number(kept), 400, 5, "dragged to 40 %");
        assert.strictEqual(colH().getAttribute("title"), "Drag to resize · double-click to collapse");
        await dbl(colH());
        assert.isTrue(folded(), "folded");
        assert.isTrue(shown(colH()), "the handle still there");
        assert.strictEqual(colH().getAttribute("title"), "Drag to resize · double-click to expand");
        assert.isAtLeast(box(colH()).left, box(top()).left, "inside the page");
        await dbl(colH());
        assert.isFalse(folded(), "back");
        assert.approximately(colW(), w, 1, "at its width");
        assert.strictEqual(Zotero.Prefs.get("weavero.people.split"), kept, "the split kept");
    });

    it("a drag under half the column's floor folds it at the release, a drag out brings it back; between the two it stops at the floor", async function () {
        const x = box(tracks()).left;
        await drag(colH(), x + 200, null);
        assert.isFalse(folded(), "200 px: the floor");
        assert.approximately(colW(), 280, 2);   // the split is kept in thousandths of the width
        await drag(colH(), x + 40, null);
        assert.isTrue(folded(), "40 px: folded");
        await drag(colH(), x + 500, null);
        assert.isFalse(folded(), "dragged out");
        assert.approximately(colW(), 492, 2, "where it was let go");
        Services.prefs.clearUserPref(PRE + "split");
        await redraw();
    });

    it("the two halves stay reachable: a drag let go within 8 px of the middle stops on it, the pref at its default", async function () {
        const t = box(tracks()), mid = t.left + t.width / 2;
        await drag(colH(), t.left + 500, null);
        assert.isTrue(Services.prefs.prefHasUserValue(PRE + "split"), "moved away");
        await drag(colH(), mid + 6, null);
        assert.approximately(colW(), box(mainT()).width, 1, "two halves");
        assert.isFalse(Services.prefs.prefHasUserValue(PRE + "split"), "the pref at its default");
        const whole = () => box(top()).height + box(pubs()).height, y = box(top()).top;
        await drag(rowH(), null, y + 0.7 * whole());
        assert.isTrue(Services.prefs.prefHasUserValue(PRE + "psplit"), "moved away");
        await drag(rowH(), null, y + whole() / 2 - 5);
        assert.approximately(box(top()).height, box(pubs()).height, 2, "two halves");
        assert.isFalse(Services.prefs.prefHasUserValue(PRE + "psplit"), "the pref at its default");
    });

    it("the state is kept across a redraw, per window, the last one chosen as the next window's", async function () {
        tg().doCommand();
        await tick();
        await redraw();
        assert.isTrue(folded(), "still folded");
        assert.strictEqual(tg().getAttribute("aria-expanded"), "false");
        assert.strictEqual(Services.prefs.getStringPref(PRE + "split.state", ""), "fold", "kept");
        // Another window's choice does not move this one's.
        Services.prefs.clearUserPref(PRE + "split.state");
        assert.isTrue(wv._wvPeopleSplitFolded(win), "this window's own");
        wv._wvPeopleSplitFoldSet(win, false);
        await tick();
        assert.isFalse(folded());
    });

    it("the handle above the Publications: a double-click folds the top half down to the name and the affiliation, a second one brings its height back", async function () {
        const h0 = box(top()).height, p0 = box(pubs()).height, y0 = box(sub()).top;
        assert.strictEqual(rowH().getAttribute("title"), "Drag to resize · double-click to collapse");
        await dbl(rowH());
        assert.strictEqual(page().getAttribute("data-wv-pp-pstate"), "max");
        assert.isTrue(shown(q(".wv-pp-head .wv-pp-name")) && shown(sub()), "the name and the affiliation");
        assert.strictEqual(cardsShown(), 0, "no card");
        assert.isFalse(shown(mainT()), "no main track");
        assert.isAtMost(box(top()).height, 40, "one line: " + box(top()).height);
        assert.isAtMost(Math.abs(box(sub()).top - y0), 6.5, "the affiliation in its place (less the part's padding)");
        assert.isAbove(box(pubs()).height, p0 + h0 - 60, "the Publications take the rest");
        assert.isTrue(shown(rowH()), "the handle still there");
        assert.strictEqual(rowH().getAttribute("title"), "Drag to resize · double-click to expand");
        await dbl(rowH());
        assert.isFalse(page().hasAttribute("data-wv-pp-pstate"));
        assert.approximately(box(top()).height, h0, 1, "the height before");
        // Dragged up past half its floor: the same; dragged down: back.
        await drag(rowH(), null, box(top()).top + 10);
        assert.strictEqual(page().getAttribute("data-wv-pp-pstate"), "max", "a drag up");
        await drag(rowH(), null, box(top()).top + 300);
        assert.isFalse(page().hasAttribute("data-wv-pp-pstate"), "a drag down");
        assert.approximately(box(top()).height, 300, 4);
        Services.prefs.clearUserPref(PRE + "psplit");
        await redraw();
    });

    // The control on the line (pillarrow140, MJT 2026-12-22 15:11; its three small buttons, MJT 2026-12-23 21:46: "keep the
    // arrows, each arrow collapsing to the top or bottom, and a click on the middle button puts it in the middle").
    const ctl = () => q(".wv-pp-main > .wv-pp-pctl");
    const pill = () => ctl().querySelector(".wv-pp-phandle");
    const view = (of) => ctl().querySelector("[data-wv-pp-pview='" + of + "']");
    const VIEWS = [["max", "max"], ["both", ""], ["fold", "fold"]];   // the button, left to right; the page's state
    const arrows = () => [view("max"), view("fold")];
    const pstate = () => page().getAttribute("data-wv-pp-pstate") || "";
    const op = (e) => win.getComputedStyle(e).opacity;

    it("up arrow, bar, down arrow side by side: each shows its state in one click from the two others; the bar puts the line in the middle, whatever the height before", async function () {
        await redraw();
        const mid = box(top()).height, l0 = box(rowH()).height;
        const at = () => VIEWS.map(([k]) => { const c = box(ctl()), b = box(view(k)); return [b.left - c.left, b.top - c.top, b.width, b.height].join(); }).join(" ");
        const a0 = at();
        const [u, m, d] = VIEWS.map(([k]) => box(view(k)));
        assert.isAtMost(u.right, m.left + 0.5, "the up arrow before the bar");
        assert.isAtMost(m.right, d.left + 0.5, "the down arrow after it");
        assert.isAtMost(d.right - u.left, 82, "no wider than before");
        for (const [from, s0] of VIEWS) {
            for (const [to, s1] of VIEWS) {
                // A height of the user's own first.
                wv._wvPeoplePsplitSet(win, "");
                await tick();
                await drag(rowH(), null, box(top()).top + 280);
                assert.isAbove(Math.abs(box(top()).height - mid), 20, "fixture: not the middle");
                view(from).click();
                await tick();
                assert.strictEqual(pstate(), s0, from);
                view(to).click();
                await tick();
                const what = from + " to " + to;
                assert.strictEqual(pstate(), s1, what);
                assert.deepEqual(VIEWS.map(([k]) => view(k).getAttribute("aria-pressed")), VIEWS.map(([k]) => String(k === to)), what + ": the one on");
                assert.deepEqual(arrows().map((b) => b.getAttribute("aria-disabled")), ["max", "fold"].map((k) => String(k === to)), what + ": nothing left to do there");
                assert.strictEqual(at(), a0, what + ": the three in their places");
                assert.strictEqual(box(rowH()).height, l0, what + ": the line as thick");
                if (to === "both") assert.approximately(box(top()).height, mid, 1, what + ": in the middle");
            }
        }
        // An arrow already at its end: nothing, and the height before kept for the double-click.
        view("fold").click();
        view("fold").click();
        await tick();
        assert.strictEqual(pstate(), "fold");
        assert.isBelow(Number(win.getComputedStyle(view("fold"), "::before").opacity), 0.6, "dimmed");
        assert.strictEqual(win.getComputedStyle(view("max"), "::before").opacity, "1");
        assert.isAbove(box(view("fold")).width, 0, "not gone");
        view("both").click();
        await redraw();
        assert.approximately(box(top()).height, mid, 1, "the middle, after a redraw");
    });

    it("each says what its click shows, the lower part by its tab's name", async function () {
        const says = () => VIEWS.map(([k]) => view(k).getAttribute("title").replace(/[\u2068\u2069]/g, ""));
        const names = () => VIEWS.map(([k]) => view(k).getAttribute("aria-label").replace(/[\u2068\u2069]/g, ""));
        assert.deepEqual(says(), ["Publications only", "Details and Publications · drag to resize", "Details only"]);
        assert.deepEqual(names(), ["Publications only", "Details and Publications", "Details only"]);
        wv._wvPeoplePtabSet(win, "tree");
        await tick();
        assert.deepEqual(says(), ["Academic Family Tree only", "Details and Academic Family Tree · drag to resize", "Details only"]);
        wv._wvPeoplePtabSet(win, "works");
        await tick();
        assert.strictEqual(says()[0], "Publications only");
    });

    it("quiet at rest: the bar alone; the arrows with the keyboard's focus; always while a part is folded", async function () {
        const all = (what, o, pe) => { for (const b of arrows()) { assert.strictEqual(op(b), o, what); if (pe) assert.strictEqual(win.getComputedStyle(b).pointerEvents, pe, what); } assert.strictEqual(op(pill()), "1", what + ": the bar"); };
        win.document.activeElement.blur();
        all("at rest, not seen, not pressed", "0", "none");
        // :focus-within matches in the active window only.
        await wvT.waitFor(() => (Services.focus.activeWindow === win ? true : (win.focus(), null)), 3000, 100);
        assert.strictEqual(Services.focus.activeWindow, win, "the main window active");
        view("both").focus();
        all("focused", "1", "auto");
        view("both").blur();
        for (const [what, el] of [["the bar", ctl()], ["the line", rowH()]]) {
            win.InspectorUtils.addPseudoClassLock(el, ":hover");
            all(what + " under the pointer", "1");
            win.InspectorUtils.removePseudoClassLock(el, ":hover");
            all(what + " left", "0");
        }
        for (const state of ["max", "fold"]) {
            wv._wvPeoplePsplitSet(win, state);
            await tick();
            all(state + ": stays", "1", "auto");
        }
        wv._wvPeoplePsplitSet(win, "");
        await tick();
    });

    it("the keyboard: Tab reaches the three; Up and Down on the bar move the line, to an end and back; the focus kept across a redraw", async function () {
        const key = async (k) => { win.document.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })); await tick(); };
        assert.strictEqual(ctl().getAttribute("role"), "group");
        assert.isOk(ctl().getAttribute("aria-label"));
        for (const [k] of VIEWS) { assert.strictEqual(view(k).localName, "button"); assert.strictEqual(view(k).tabIndex, 0, k); }
        await wvT.waitFor(() => (Services.focus.activeWindow === win ? true : (win.focus(), null)), 3000, 100);
        view("max").focus();
        for (const k of ["both", "fold"]) { wvT.realKey(win, "Tab"); assert.strictEqual(win.document.activeElement, view(k), "Tab: " + k); }
        view("both").focus();
        const h0 = box(top()).height;
        await key("ArrowUp");
        const h1 = box(top()).height;
        assert.isBelow(h1, h0 - 10, "up");
        await key("ArrowDown");
        await key("ArrowDown");
        assert.isAbove(box(top()).height, h0 + 10, "down");
        await key("ArrowLeft");
        assert.strictEqual(pstate(), "", "no other key");
        const to = async (k, end) => { for (let i = 0; i < 80 && pstate() !== end; i++) await key(k); assert.strictEqual(pstate(), end, k); };
        await to("ArrowUp", "max");
        await key("ArrowUp");
        assert.strictEqual(pstate(), "max", "no further");
        await key("ArrowDown");
        assert.strictEqual(pstate(), "", "back from the end");
        await to("ArrowDown", "fold");
        await key("ArrowUp");
        assert.strictEqual(pstate(), "");
        assert.strictEqual(win.document.activeElement, view("both"), "focused all along");
        await redraw();
        assert.strictEqual(win.document.activeElement, view("both"), "the page drawn again");
        win.document.activeElement.blur();
        Services.prefs.clearUserPref(PRE + "psplit");
        await redraw();
    });

    it("the bar: a click puts the line in the middle, a drag resizes and is no click", async function () {
        const y = box(ctl()).top + box(ctl()).height / 2, h0 = box(top()).height;
        await drag(ctl(), null, y + 2);
        assert.approximately(box(top()).height, h0, 0.5, "2 px: not a drag");
        pill().click();   // The click of a press that did not move: the line is there already.
        await tick();
        assert.approximately(box(top()).height, h0, 1);
        await drag(ctl(), null, y - 90);
        assert.approximately(box(top()).height, h0 - 90, 3, "90 px up");
        pill().click();   // The click that ends a drag.
        await tick();
        assert.approximately(box(top()).height, h0 - 90, 3, "the drag's own click moves nothing");
        pill().click();
        await tick();
        assert.approximately(box(top()).height, h0, 1, "a click after a drag: the middle");
        // Under half a part's floor: that part folds; back out: the split.
        await drag(ctl(), null, box(top()).top + 10);
        assert.strictEqual(pstate(), "max", "up to the end");
        await drag(ctl(), null, box(top()).top + 300);
        assert.strictEqual(pstate(), "", "back down");
        await drag(ctl(), null, box(pubs()).bottom - 10);
        assert.strictEqual(pstate(), "fold", "down to the end");
        await drag(ctl(), null, box(pubs()).bottom - 400);
        assert.strictEqual(pstate(), "", "back up");
        assert.approximately(box(pubs()).height, 400, 4);
        pill().click();   // The last drag's click.
        await drag(rowH(), null, box(pubs()).bottom - 10);
        assert.strictEqual(pstate(), "fold", "the line itself, down to the end");
        assert.isTrue(shown(rowH()), "the line stays");
        await dbl(rowH());
        assert.strictEqual(pstate(), "", "a double-click: the split");
        Services.prefs.clearUserPref(PRE + "psplit");
        await redraw();
    });

    it("the targets: 16 px high, centred on the line, over no tab and not over the last line above; wide and narrow", async function () {
        for (const w of [null, 860, 560]) {
            await widthTo(w);
            for (const state of ["", "max", "fold"]) {
                wv._wvPeoplePsplitSet(win, state);
                await tick();
                const what = (w || "wide") + " " + JSON.stringify(state), c = box(ctl());
                for (const b of VIEWS.map(([k]) => view(k))) {
                    assert.isAtLeast(box(b).height, 16, what);
                    assert.isAtLeast(box(b).width, 16, what);
                    assert.isAtMost(box(b).right, box(page()).right, what + ": inside the page");
                    assert.isAtMost(box(b).bottom, box(q(".wv-pp-bpane .wv-pp-ptab")).top + 0.01, what + ": over no tab");
                }
                assert.isAtMost(Math.abs((c.top + c.bottom) / 2 - (box(rowH()).top + 0.5)), 0.5, what + ": on the line");
                assert.isAtMost(Math.abs((c.left + c.right) / 2 - (box(page()).left + box(page()).right) / 2), 1, what + ": in the middle");
                assert.approximately(box(rowH()).left, box(page()).left, 1, what + ": the line from the page's one side");
                assert.approximately(box(rowH()).right, box(page()).right, 1, what + ": to the other");
                // What scrolls: each column where they are side by side, else the part. A column's own box ends at the line.
                const cols = Array.from(top().querySelectorAll(".wv-pp-track-profile, .wv-pp-overview")).filter((e) => shown(e) && win.getComputedStyle(e).overflowY === "auto"), parts = cols.length ? cols : [top()];
                for (const e of parts) e.scrollTop = e.scrollHeight;
                const last = Math.max(...parts.flatMap((p) => Array.from(p.children)).filter(shown).map((e) => box(e).bottom));
                assert.isAtLeast(c.top, last - 0.5, what + ": under the last line above");
                for (const e of parts) e.scrollTop = 0;
                assert.isAtMost(page().scrollWidth, page().clientWidth + 1, what + ": no sideways overflow");
            }
        }
        wv._wvPeoplePsplitSet(win, "");
        await widthTo(null);
    });

    if (outDir()) it("pictures: the control at rest, under the pointer, each part folded", async function () {
        const lock = (e, on) => win.InspectorUtils[on ? "addPseudoClassLock" : "removePseudoClassLock"](e, ":hover");
        for (const dark of [false, true]) {
            Services.prefs.setIntPref(DARK, dark ? 1 : 0);
            await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50);
            const tone = dark ? "dark" : "light";
            for (const w of [null, 1000, 700]) {
                await widthTo(w);
                const n = (w ? w + "-" : "") + "ctl-";
                for (const [name, state, hover] of [["rest", "", false], ["hover", "", true], ["max", "max", false], ["fold", "fold", false]]) {
                    wv._wvPeoplePsplitSet(win, state);
                    if (hover) lock(ctl(), true);
                    await wvT.sleep(300);   // fixed-wait: the repaint.
                    await png(n + name + "-" + tone);
                    const c = box(ctl());
                    await png(n + name + "-close-" + tone, new win.DOMRect(Math.round(c.left) - 60, Math.round(c.top) - 22, 220, 60), 4);
                    if (hover) lock(ctl(), false);
                }
                wv._wvPeoplePsplitSet(win, "");
            }
            await widthTo(null);
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(300);   // fixed-wait: the theme's repaint.
    });

    it("Zotero's Expand All Sections brings the column back too", async function () {
        wv._wvPeopleSplitFoldSet(win, true);
        const pop = wv._wvPeoplePsplitMenu(win, 100, 100);
        const it0 = pop.querySelector("[data-wv-pp-pmenu='split']");
        assert.notStrictEqual(it0.getAttribute("disabled"), "true", "something to expand");
        it0.doCommand();
        try { pop.hidePopup(); } catch (e) {}
        await tick();
        assert.isFalse(folded());
    });

    it("narrow, one track: the toggle folds the cards, the main track comes up under the affiliation; no handle", async function () {
        await widthTo(860);
        assert.isFalse(shown(colH()), "no handle");
        const y = box(mainT()).top;
        tg().doCommand();
        await tick();
        assert.isBelow(box(mainT()).top, y - 50, "up");
        assert.isAtMost(box(mainT()).top - box(sub()).bottom, 14, "right under the affiliation");
        assert.isAtMost(top().scrollWidth, top().clientWidth + 1, "no sideways overflow");
        tg().doCommand();
        await tick();
        assert.approximately(box(mainT()).top, y, 1);
        await widthTo(null);
    });

    it("no affiliation known: the toggle after the name, no row for it", async function () {
        await open(bare.id);
        assert.isNull(sub());
        assert.isOk(tg().closest(".wv-pp-head"), "in the name's row");
        const at = box(tg());
        tg().doCommand();
        await tick();
        assert.isTrue(folded());
        assert.approximately(box(tg()).left, at.left, 0.5, "it did not move");
        tg().doCommand();
        await open(rec.id);
    });
});
