/* global describe, it, before, after, assert, Zotero, wvT */

// No size container of Weavero's in the main window while its page is not the one shown (src/lib/page-away.ts; MJT 2026-12-30 18:48, on the
// switch to a tab that is not loaded: "It is still way too slow"). One such element, shown or not, makes Gecko lay the whole window out before
// each style read: Zotero's Info section then pays a layout per row at every tab switch.
//
// The fixture: Researchers on an invented researcher's page and Library Overview open behind a reader; both pages have containers.
describe("Weavero — the pages behind the shown tab hold no size container", function () {
    this.timeout(180000);
    let wv, win, doc, ZT, unroom, rec, pdf, reader, pp, lo;
    const box = (attr) => doc.querySelector("#tabs-deck > [" + attr + "]");
    /** Every element of the window, Zotero's and other plugins' too, that is a size container and has a box (what is in a closed menu has no style at all: ""). */
    const containers = (root = doc) => Array.from(root.querySelectorAll("*")).filter((e) => { const c = win.getComputedStyle(e); return /size/.test(c.containerType) && c.display !== "none"; })
        .map((e) => e.localName + (e.id ? "#" + e.id : "") + "." + String(e.getAttribute("class") || "").split(" ").join("."));
    const select = async (id) => { ZT.select(id); assert.isOk(await wvT.waitFor(() => (ZT.selectedID === id ? true : null), 5000, 25), "selected"); await wvT.sleep(400); };   // fixed-wait: what the pages draw once shown.
    const libID = () => ZT._tabs.find((t) => String(t.type).startsWith("library")).id;
    /** Where all is in a page, and what is scrolled there. */
    const place = (root) => Array.from(root.querySelectorAll("*")).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height, e.scrollTop]; });
    /** The same places, to half a pixel; compared as numbers: two that are nearly one were rounded apart (926.5 and 927, a Mac, 2027-01-01). */
    const sameAs = (now, was, what) => {
        assert.strictEqual(now.length, was.length, what + ": as many elements");
        assert.deepEqual(now.map((r, i) => (r.some((v, k) => Math.abs(v - was[i][k]) > 0.5) ? i + ": " + was[i].join(" ") + " -> " + r.join(" ") : "")).filter(Boolean), [], what);
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleCreate", "_wvPeopleSave", "_wvPeopleRemove", "_wvLoOpen", "_wvLoClose"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        unroom = await wvT.room(win, 1280, 900);
        pdf = await wvT.createTestPDFItem("wv-page-containers");
        await Zotero.Reader.open(pdf.id, null, { openInWindow: false });
        reader = await wvT.waitFor(() => { const t = ZT._tabs.find((x) => x.data && x.data.itemID === pdf.id && String(x.type).startsWith("reader")); return t ? t.id : null; }, 20000, 50);
        assert.isOk(reader, "fixture: a reader tab");
        rec = await wv._wvPeopleCreate("Containerly", "Ada");
        rec.check = false;
        rec.lines.push({ fact: "orcid", value: "0000-0002-1825-0097", source: "me", status: "chosen" }, { fact: "position", value: "Professor", source: "orcid", status: "confirmed" }, { fact: "institution", value: "Institut des Gouttes", source: "orcid", status: "confirmed" }, { fact: "institution", value: "IDG", source: "scholar", status: "suggested" });
        await wv._wvPeopleSave([rec]);
        pp = wv._wvPeopleTabOpen(win, { personID: rec.id }).id;
        assert.isOk(await wvT.waitFor(() => box("data-wv-people")?.querySelector(".wv-pp-tracks") || null, 20000, 50), "fixture: the researcher's page");
        lo = wv._wvLoOpen(win, {}).id;
        assert.isOk(await wvT.waitFor(() => box("data-wv-libover")?.querySelector(".wv-lo-head") || null, 20000, 50), "fixture: the overview");
        await wvT.sleep(1500);   // fixed-wait: both pages have drawn what they read.
    });
    after(async function () {
        for (const go of [() => wv._wvLoClose(win), () => wv._wvPeopleTabClose(win), () => ZT.close(reader), () => ZT.select(libID())]) { try { go(); } catch (e) { Zotero.debug("page-containers.spec: " + e); } }
        if (rec) await wv._wvPeopleRemove(rec.id);
        await wvT.erase(pdf);
        if (unroom) await unroom();
    });

    it("a reader shown, then the library: no element of the window is one; each page has its own back when it is shown", async function () {
        for (const [what, id] of [["a reader", reader], ["the library", libID()], ["a reader again", reader]]) {
            await select(id);
            assert.deepEqual(containers(), [], what);
        }
        await select(pp);
        assert.include(containers().join(" "), "wv-pp-main", "Researchers, shown");
        assert.deepEqual(containers(box("data-wv-libover")), [], "the overview behind it");
        await select(lo);
        assert.include(containers().join(" "), "wv-lo-head", "the overview, shown");
        assert.deepEqual(containers(box("data-wv-people")), [], "Researchers behind it");
    });

    it("in a split view the page on screen keeps them", async function () {
        const s = win.document.getElementById("tabs-deck"), el = box("data-wv-people");
        await select(reader);
        s.setAttribute("wv-tsplit", ""); el.classList.add("wv-tsplit-panel");
        try { assert.include(containers(el).join(" "), "wv-pp-main", "beside the reader"); }
        finally { s.removeAttribute("wv-tsplit"); el.classList.remove("wv-tsplit-panel"); }
        assert.deepEqual(containers(), [], "the split gone");
    });

    it("back on a page, all is where it was, the scrolled lists too, in the switch itself and after it", async function () {
        for (const [what, id, attr] of [["Researchers", pp, "data-wv-people"], ["the overview", lo, "data-wv-libover"]]) for (const width of [1280, 900]) {
            win.resizeTo(width, 900);
            await select(id);
            await wvT.sleep(800);   // fixed-wait: the page at its new width.
            let n = 0;
            for (const e of box(attr).querySelectorAll("*")) if (e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(win.getComputedStyle(e).overflowY)) { e.scrollTop = 35; n++; }
            await wvT.sleep(400);   // fixed-wait: what a scroll draws.
            const was = place(box(attr));
            await select(reader);
            ZT.select(id);
            sameAs(place(box(attr)), was, what + ", " + width + " px, " + n + " scrolled, at once");
            await wvT.sleep(800);   // fixed-wait: a late redraw would move it.
            sameAs(place(box(attr)), was, what + ", " + width + " px, a moment later");
        }
        win.resizeTo(1280, 900);
    });

    it("the left pane's toolbar is not widened by its buttons", async function () {
        await select(libID());
        const bar = await wvT.waitFor(() => doc.querySelector("#zotero-collections-pane > toolbar.wv-lt-bar[data-wv-lt-jumps]"), 10000, 50);
        assert.isOk(bar, "fixture: the toolbar with its jumps");
        const c = win.getComputedStyle(bar);
        assert.strictEqual(c.containerType, "normal");
        assert.include(c.contain, "inline-size");
        const pane = doc.getElementById("zotero-collections-pane").getBoundingClientRect(), r = bar.getBoundingClientRect();
        assert.isAtMost(r.width, pane.width + 0.5);
    });
});
