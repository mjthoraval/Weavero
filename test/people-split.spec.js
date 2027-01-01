/* global describe, it, before, after, assert, Zotero, wvT, Services */

// A researcher's page, ppcols140 (MJT 2026-12-20):
//   - 15:26, "The two parts should occupy around half of the width, with an option to resize": the profile track
//     and the main track split the page in two halves by default; the drag handle in the gap between them moves the
//     split, kept in weavero.people.split for every page (a redraw keeps it); a double-click folds the profile
//     (colfold140, people-colfold.spec.js);
//     each track keeps its floor; under 900 px of the tab, one track and no handle, as before;
//   - 15:30, "The item pane of the researcher card should also get the option to resize its width": the same
//     handle between the Publications list and their item pane, kept in weavero.people.ipaneW; a double-click
//     puts its 340 px back; the list keeps its 320-px floor; one column under 760 px, no handle.
// The drags are synthetic pointer events on the handle (its listeners are its own; a synthetic pointer cannot be
// captured, the handle catches that): what they prove is the arithmetic and the keeping, not the pointer itself
// (REPORT.md: the HAND-TEST line).
// Written before the code: every test failed on 1.4.0-dev.28 (no handle, the profile 340 px).

describe("Weavero — Researchers: the page's two halves and the item pane, each with a drag handle", function () {
    this.timeout(120000);
    let wv, win, rec, size;
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source: source || "me", status: status || "chosen" }, more || {});
    const f1 = (n) => Number(n).toFixed(1);
    const W = (el) => el.getBoundingClientRect().width;
    const resize = async (w, h) => {
        win.resizeTo(w, h);
        await wvT.waitFor(() => (Math.abs(win.outerWidth - w) < 30 || win.outerWidth > w ? true : null), 4000, 50);
        await wvT.sleep(150);   // fixed-wait: the page's container queries settle after the window's resize.
    };
    const openPage = async () => {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (qa("[data-wv-pp-works='openalex'] [data-wv-pp-work]").length === 4 ? true : null), 15000, 50),
            "the page with its 4 publications");
    };
    const redraw = async () => {
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (qa("[data-wv-pp-works='openalex'] [data-wv-pp-work]").length === 4 ? true : null), 15000, 50), "drawn again");
    };
    /** The left column's width: its box holds the page's margin too (people-colscroll.ts). */
    const colW = () => { const e = q("[data-wv-pp-track='profile']"); return W(e) - parseFloat(win.getComputedStyle(e).paddingInlineStart); };
    const pref = (k) => { try { return Zotero.Prefs.get("weavero." + k); } catch (e) { return undefined; } };
    const userSet = (k) => { try { return Services.prefs.prefHasUserValue("extensions.zotero.weavero." + k); } catch (e) { return null; } };
    /** A drag of `h` from its centre to clientX `x`, as synthetic pointer events on the handle. */
    const drag = async (h, x) => {
        const r = h.getBoundingClientRect();
        const y = r.top + Math.min(20, r.height / 2);
        const ev = (type, cx, buttons) => h.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, button: 0, buttons, clientX: cx, clientY: y, isPrimary: true }));
        ev("pointerdown", r.left + r.width / 2, 1);
        ev("pointermove", (r.left + r.width / 2 + x) / 2, 1);
        ev("pointermove", x, 1);
        ev("pointerup", x, 0);
        await wvT.sleep(50);   // fixed-wait: the grid lays out the new fractions.
    };
    const dbl = async (h) => { h.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2 })); await wvT.sleep(50); };   // fixed-wait: layout.

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleSplitPlace", "_wvPeopleIpaneSplitPlace"]) wvT.method(m);
        win = Zotero.getMainWindow();
        size = [win.outerWidth, win.outerHeight];
        for (const k of ["people.split", "people.ipaneW"]) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        rec = await wv._wvPeopleCreate("Halves", "Ines");
        rec.check = false;
        rec.lines.push(L("orcid", "0000-0002-1825-0097"), L("institution", "Institut des Gouttes", "orcid", "confirmed"), L("phd.year", "2012"));
        await wv._wvPeopleSave([rec]);
        const Wk = (i, title, year) => ({ id: "W88100" + String(100 + i), doi: "10.5555/wv-split-" + i, title, year, venue: "Journal of Fluid Mechanics",
            authors: ["Ines Halves", "Chidi Okafor"], nAuthors: 2, type: "journalArticle", volume: String(900 + i), issue: "", pages: "A" + i, cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T15:00:00.000Z", raw: {},
            works: [Wk(1, "Singular jets and entrapments from compound drop impact", 2026), Wk(2, "Rings and swinging jets", 2025),
                Wk(3, "Impact force of an air-in-liquid compound drop", 2024), Wk(4, "Air layers in drop impact", 2012)], worksCount: 4 });
        await resize(1600, 1000);
        await openPage();
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        for (const k of ["people.split", "people.ipaneW"]) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the two tracks are two halves by default, the handle in the 16-px gap between them", async function () {
        const prof = q("[data-wv-pp-track='profile']"), main = q("[data-wv-pp-track='main']");
        const h = q(".wv-pp-tracks > .wv-split[data-wv-split='tracks']");
        assert.isOk(prof && main && h, "the two tracks and the handle");
        assert.strictEqual(h.getAttribute("role"), "separator", "a separator");
        const pw = colW(), mw = W(main), hr = h.getBoundingClientRect();
        assert.isAtMost(Math.abs(pw - mw), 2, "two halves: profile " + f1(pw) + " px, main " + f1(mw) + " px");
        assert.isAtMost(Math.abs(hr.width - 16), 0.5, "the handle is the gap, 16 px (" + f1(hr.width) + ")");
        assert.isAtMost(Math.abs(hr.left - prof.getBoundingClientRect().right), 0.5, "the handle starts where the profile ends");
        assert.isAtMost(Math.abs(hr.right - main.getBoundingClientRect().left), 0.5, "the main track starts where the handle ends");
        assert.strictEqual(win.getComputedStyle(h).cursor, "ew-resize", "the resize cursor: ew-resize, as Zotero's splitters and the tab's other splitters (psplit140 cut 4)");
    });

    it("a drag moves the split, kept for the next draw", async function () {
        const tracks = q(".wv-pp-tracks");
        const h = q(".wv-pp-tracks > .wv-split");
        const tr = tracks.getBoundingClientRect();
        // The handle's centre to 35 % of the tracks' room.
        const avail = tr.width - 16;
        await drag(h, tr.left + 0.35 * avail + 8);
        const share = colW() / avail;
        assert.isAtMost(Math.abs(share - 0.35), 0.01, "the profile at 35 % (" + f1(share * 100) + " %)");
        assert.isAtMost(Math.abs(Number(pref("people.split")) - 350), 5, "kept: weavero.people.split = " + pref("people.split"));
        await redraw();
        const share2 = colW() / (q(".wv-pp-tracks").getBoundingClientRect().width - 16);
        assert.isAtMost(Math.abs(share2 - 0.35), 0.01, "after a redraw, still 35 % (" + f1(share2 * 100) + " %)");
        Zotero.Prefs.clear("weavero.people.split");
        await redraw();
        const pw = colW(), mw = W(q("[data-wv-pp-track='main']"));
        assert.isAtMost(Math.abs(pw - mw), 2, "the pref at its default: halves again (" + f1(pw) + " / " + f1(mw) + ")");
    });

    it("each track keeps its floor: a drag past it stops there (far past the profile's it folds, people-colfold.spec.js)", async function () {
        const tracks = q(".wv-pp-tracks"), h = q(".wv-pp-tracks > .wv-split");
        const tr = tracks.getBoundingClientRect();
        await drag(h, tr.left + 200);
        assert.isAtLeast(colW(), 279.5, "the profile keeps 280 px (" + f1(colW()) + ")");
        await drag(q(".wv-pp-tracks > .wv-split"), tr.right - 10);
        assert.isAtLeast(W(q("[data-wv-pp-track='main']")), 319.5, "the main track keeps 320 px (" + f1(W(q("[data-wv-pp-track='main']"))) + ")");
        Zotero.Prefs.clear("weavero.people.split");
        await redraw();
    });

    it("the item pane: 340 px by default; a drag resizes it, kept; the list keeps its floor; a double-click resets", async function () {
        const grid = q("[data-wv-pp-sec='works'] .wv-pp-wgrid");
        const ip = q("[data-wv-pp-sec='works'] .wv-pp-ip"), list = q("[data-wv-pp-sec='works'] .wv-pp-wtable");
        const h = q("[data-wv-pp-sec='works'] .wv-pp-wgrid > .wv-split[data-wv-split='ipane']");
        assert.isOk(grid && ip && list && h, "the list, the handle, the pane");
        assert.isAtMost(Math.abs(W(ip) - 340), 0.5, "340 px by default (" + f1(W(ip)) + ")");
        assert.isAtMost(Math.abs(h.getBoundingClientRect().width - 14), 0.5, "the handle is the 14-px gap");
        const gr = grid.getBoundingClientRect();
        await drag(h, gr.right - 500 - 7);
        assert.isAtMost(Math.abs(W(q("[data-wv-pp-sec='works'] .wv-pp-ip")) - 500), 1, "dragged to 500 px (" + f1(W(q("[data-wv-pp-sec='works'] .wv-pp-ip"))) + ")");
        assert.strictEqual(Number(pref("people.ipaneW")), 500, "kept: weavero.people.ipaneW");
        await redraw();
        assert.isAtMost(Math.abs(W(q("[data-wv-pp-sec='works'] .wv-pp-ip")) - 500), 1, "after a redraw, still 500 px");
        await drag(q("[data-wv-pp-sec='works'] .wv-pp-wgrid > .wv-split"), gr.left + 10);
        assert.isAtLeast(W(q("[data-wv-pp-sec='works'] .wv-pp-wtable")), 319.5, "the list keeps 320 px (" + f1(W(q("[data-wv-pp-sec='works'] .wv-pp-wtable"))) + ")");
        await drag(q("[data-wv-pp-sec='works'] .wv-pp-wgrid > .wv-split"), gr.right - 10);
        assert.isAtLeast(W(q("[data-wv-pp-sec='works'] .wv-pp-ip")), 259.5, "the pane keeps 260 px");
        await dbl(q("[data-wv-pp-sec='works'] .wv-pp-wgrid > .wv-split"));
        assert.isAtMost(Math.abs(W(q("[data-wv-pp-sec='works'] .wv-pp-ip")) - 340), 0.5, "the double-click: 340 px again");
        assert.strictEqual(userSet("people.ipaneW"), false, "and the pref back to its default");
    });

    it("narrow: one track, one column of Publications, no handle shown", async function () {
        await resize(760, 900);
        await openPage();
        const prof = q("[data-wv-pp-track='profile']"), main = q("[data-wv-pp-track='main']");
        assert.isAtLeast(main.getBoundingClientRect().top, prof.getBoundingClientRect().bottom - 0.5, "the main track under the profile");
        // psplit140: the page's top / bottom handle stays (the height is shared at any width); the columns' go.
        for (const h of qa(".wv-split:not([data-wv-split='psplit'])")) assert.strictEqual(win.getComputedStyle(h).display, "none", "no handle shown (" + h.getAttribute("data-wv-split") + ")");
        const ip = q("[data-wv-pp-sec='works'] .wv-pp-ip"), list = q("[data-wv-pp-sec='works'] .wv-pp-wtable");
        assert.isAtLeast(ip.getBoundingClientRect().top, list.getBoundingClientRect().bottom - 0.5, "the item pane under the list");
        await resize(1600, 1000);
        await openPage();
    });
});
