/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// A researcher's cards, compact (psplit140 add. 1, MJT 2026-12-20 21:48: "These are taking too much space. Optimize"):
// in the view mode, a field's many values flow on a line that wraps; a person is a chip (their avatar when they are
// in Researchers; a click, or Enter on it, opens their page); past 5 values a "+N" chip shows the rest in place, the
// family tree's rule (never a "+1"). One rule for Facts, Identifiers and Links; the values of a fact whose
// sources differ open under it, one a line (srcdis140). A name's form with its other script in parentheses stands for the forms it
// repeats. The edit mode keeps one value a line, every value.

describe("Weavero — Researchers: the cards' many values on a line, people as chips, +N", function () {
    this.timeout(90000);
    let wv, win, rec, co;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source, status }, more || {});
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    const mode = () => { const m = page(); return m ? m.getAttribute("data-wv-pp-mode") : null; };
    const shownRows = (fv) => Array.from(fv.querySelectorAll(":scope > .wv-pp-val")).filter((r) => r.getClientRects().length > 0);
    const FORMS = ["D. Cardo", "Dan Cardo", "D.A. Cardo", "Daniel A. Cardo", "Dani Cardo", "D. Cardo-Ruiz", "Daniel Cardo-Ruiz", "Dan A. Cardo-Ruiz"];
    const PEOPLE = ["Carl Coadv", "Ana Bee", "Ola Cee", "Ze Dee", "Ivo Eff", "Uma Gee", "Eli Hach"];
    // Postdoc hosts: on the page, the family card's chips, not a Links card field (ppage140 cut 4, dev.47).
    const HOSTS = ["Bruno Hostel", "Kita, Hana"];
    // A name's words in any order, accents dropped (people-pane.spec.js's parity check): "Kita, Hana" = "Hana Kita".
    const words = (x) => String(x || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(" ");
    const open = async (id) => {
        wv._wvPeopleTabOpen(win, { personID: id });
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-record") === id && mode() === "view" ? true : null), 8000, 40), "the page of " + id);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleFvalsCap", "_wvPeopleVchip", "_wvPeopleViewOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        co = await wv._wvPeopleCreate("Coadv", "Carl");
        await wv._wvPeopleSave([co]);
        rec = await wv._wvPeopleCreate("Cardo", "Daniel");
        rec.check = false;
        for (const f of FORMS) rec.lines.push(L("name.other", f, "me", "chosen"));
        for (const p of PEOPLE) rec.lines.push(L("link.linked", p, "me", "chosen"));
        for (const p of HOSTS) rec.lines.push(L("link.postdoc", p, "me", "chosen"));
        // Two sources disagree on the institution: its mark (people-values.ts).
        rec.lines.push(L("institution", "University of Twente", "orcid", "confirmed"), L("institution", "Twente", "scholar", "suggested"));
        await wv._wvPeopleSave([rec]);
        await open(rec.id);
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a field's values on one line that wraps: 5, then +3; +3 shows the rest in place, Show fewer back, both the buttons under Trainees; kept open on a redraw", async function () {
        const fv = q("[data-wv-pp-fact='name.other']");
        assert.isOk(fv, "Other names");
        assert.strictEqual(fv.getAttribute("data-wv-pp-inline"), "true");
        assert.strictEqual(win.getComputedStyle(fv).flexDirection, "row", "on a line");
        assert.strictEqual(win.getComputedStyle(fv).flexWrap, "wrap", "that wraps");
        assert.lengthOf(shownRows(fv), 5, "5 shown");
        const more = fv.querySelector("[data-wv-pp-fmore]");
        assert.strictEqual(more.textContent, "+3", "+3");
        assert.strictEqual(more.getAttribute("title"), "3 more");
        // At most 2 lines for the 5 values and their chip in the profile track (it was 8 lines, one a value).
        const lh = parseFloat(win.getComputedStyle(fv).lineHeight) || 1.3 * parseFloat(win.getComputedStyle(fv).fontSize);
        assert.isAtMost(fv.getBoundingClientRect().height, 2 * Math.max(lh, more.getBoundingClientRect().height) + 4, "at most 2 lines: " + fv.getBoundingClientRect().height.toFixed(0));
        // A muted dot between plain values; none after the last shown.
        const rows = shownRows(fv);
        assert.strictEqual(win.getComputedStyle(rows[0], "::after").content, "\"·\"");
        assert.notStrictEqual(win.getComputedStyle(rows[4], "::after").content, "\"·\"", "none after the last one shown");
        more.click();
        assert.lengthOf(shownRows(fv), 8, "+3: all 8, in place");
        assert.isNull(fv.querySelector("[data-wv-pp-fmore]"), "the +3 gone");
        assert.isOk(fv.isConnected, "no redraw");
        // Its way back, and one look for every "+N" and "Show fewer" of the page: the family tree's (pwmore140).
        const fewer = () => fv.querySelector("[data-wv-pp-ffewer]");
        assert.strictEqual(fewer().textContent, "Show fewer");
        assert.strictEqual(win.document.activeElement, fewer(), "the keyboard on it");
        const look = (el, cls) => {
            const ref = win.document.createElementNS("http://www.w3.org/1999/xhtml", "button");
            ref.className = "wv-pp-vbtn " + cls;
            ref.textContent = el.textContent;
            const chips = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
            chips.className = "wv-pp-cochips";
            chips.appendChild(ref);
            fv.parentElement.appendChild(chips);
            const of = (x) => { const s = win.getComputedStyle(x), r = x.getBoundingClientRect(); return [s.font, s.padding, s.border, s.borderRadius, s.backgroundColor, s.color, Math.round(r.width), Math.round(r.height)]; };
            try { assert.deepEqual(of(el), of(ref), cls); } finally { chips.remove(); }
        };
        look(fewer(), "wv-pp-lt-summore");
        fewer().click();
        assert.lengthOf(shownRows(fv), 5, "Show fewer: 5 again");
        assert.isNull(fewer());
        const again = fv.querySelector("[data-wv-pp-fmore]");
        assert.strictEqual(again.textContent, "+3");
        assert.strictEqual(win.document.activeElement, again, "the keyboard on it");
        look(again, "wv-pp-lt-summore");
        again.click();
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-fact='name.other']") && q("[data-wv-pp-fact='name.other']") !== fv ? true : null), 8000, 40), "redrawn");
        assert.lengthOf(shownRows(q("[data-wv-pp-fact='name.other']")), 8, "still open after a redraw");
    });

    it("the people of a link are chips: a researcher's with their avatar; a click, or Enter on it, opens their page; capped as the others", async function () {
        const fv = q("[data-wv-pp-fact='link.linked']");
        assert.isOk(fv, "Linked (link.linked: the Links card keeps it; dev.50 moved the advisor, student and postdoc links to the family tree)");
        const chips = Array.from(fv.querySelectorAll(":scope > .wv-pp-val.wv-pp-vchip"));
        assert.lengthOf(chips, 7, "every one a chip");
        assert.lengthOf(shownRows(fv), 5, "5 shown");
        assert.strictEqual(fv.querySelector("[data-wv-pp-fmore]").textContent, "+2");
        const coChip = chips.find((c) => c.querySelector(".wv-pp-vtext").getAttribute("data-wv-pp-target") === co.id);
        assert.isOk(coChip, "Carl Coadv, a researcher");
        assert.isOk(coChip.querySelector(":scope > .wv-pp-avatar"), "his avatar");
        assert.strictEqual(coChip.querySelector(".wv-pp-avatar").textContent, "CC");
        const other = chips.find((c) => c !== coChip);
        assert.isNull(other.querySelector(".wv-pp-avatar"), "not in Researchers: no avatar");
        assert.notStrictEqual(win.getComputedStyle(coChip).backgroundColor, "rgba(0, 0, 0, 0)", "the chip's background");
        const vt = coChip.querySelector(".wv-pp-vtext");
        assert.strictEqual(vt.getAttribute("tabindex"), "0", "the keyboard reaches it");
        vt.click();
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-record") === co.id ? true : null), 8000, 40), "a click: his page");
        await open(rec.id);
        const vt2 = q("[data-wv-pp-fact='link.linked'] .wv-pp-vtext[data-wv-pp-target='" + co.id + "']");
        vt2.focus();
        vt2.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-record") === co.id ? true : null), 8000, 40), "Enter: his page");
        await open(rec.id);
    });

    it("a postdoc host is a chip of the family card, not a Links card field (ppage140 cut 4, MJT 2026-12-20 22:34)", async function () {
        const famChips = () => qa(".wv-pp-main [data-wv-pp-sec='family'] .wv-pp-lt-chip .wv-pp-coname").map((e) => words(e.textContent));
        assert.isOk(await wvT.waitFor(() => (HOSTS.every((h) => famChips().includes(words(h))) ? true : null), 8000, 40),
            "the family card's chips name both hosts: " + JSON.stringify(famChips()));
        assert.isNull(q(".wv-pp-main [data-wv-pp-fact='link.postdoc']"), "not in the Links card too");
    });

    it("one rule for every card: the Identifiers', Facts' and Links' values flow on a line", async function () {
        for (const fv of qa("[data-wv-pp-sec='ids'] .wv-pp-fvals, [data-wv-pp-sec='facts'] .wv-pp-fvals, [data-wv-pp-sec='links'] .wv-pp-fvals")) {
            assert.strictEqual(fv.getAttribute("data-wv-pp-inline"), "true", fv.getAttribute("data-wv-pp-fact"));
        }
    });

    it("a fact whose sources differ: the value shown with a small mark at the end of its row, which opens the Sources disagree tab, its values there one a line (srcdis140)", async function () {
        const d = q("[data-wv-pp-fact='institution']");
        assert.lengthOf(shownRows(d), 1, "the value shown alone");
        const mark = d.querySelector(".wv-pp-val > .wv-pp-vmark");
        assert.strictEqual(mark.textContent.replace(/[\u2068\u2069]/g, ""), "2 values");
        mark.click();
        assert.strictEqual(wv._wvPeopleUtabOf(win), "disagree");
        const opts = Array.from(q(".wv-pp-decide [data-wv-pp-decide='institution']").querySelectorAll(".wv-pp-vopt"));
        assert.deepEqual(opts.map((o) => o.querySelector(".wv-pp-vtext").textContent), ["University of Twente", "Twente"]);
        assert.isAtLeast(opts[1].getBoundingClientRect().top, opts[0].getBoundingClientRect().bottom, "one a line");
        // The source a muted label of its own after the value (MJT 22:51).
        assert.strictEqual(opts[0].querySelector(".wv-pp-vsrc").textContent, "ORCID");
        assert.notStrictEqual(win.getComputedStyle(opts[0].querySelector(".wv-pp-vsrc")).color, win.getComputedStyle(opts[0].querySelector(".wv-pp-vtext")).color, "muted");
        assert.isNull(d.querySelector(".wv-pp-vbox"), "nothing opened in the row");
        wv._wvPeopleUtabSet(win, "overview");
    });

    it("a name typed with its Chinese form in parentheses is two forms, each once; a Latin parenthesis is a part of the name", async function () {
        const r2 = await wv._wvPeopleCreate("Lemaire", "Paul");
        r2.check = false;
        try {
            await open(r2.id);
            for (const f of ["李安娜", "Lee, Ana (李安娜)", "Ana B. Lee", "Smith (Jr)"]) await wv._wvPeopleFactEdit(win, r2.id, "name.other", f, null);
            const forms = () => { const fv = q("[data-wv-pp-fact='name.other']"); return fv ? shownRows(fv).map((r) => r.getAttribute("data-value")).sort() : []; };
            await wvT.waitFor(() => (forms().length >= 4 ? true : null), 4000, 30);
            assert.deepEqual(forms(), ["Ana B. Lee", "Lee, Ana", "Smith (Jr)", "李安娜"]);
        }
        finally { await open(rec.id); }
    });

    it("the edit mode keeps one value a line and every value", async function () {
        q("[data-wv-pp-act='page-edit']").click();
        assert.isOk(await wvT.waitFor(() => (mode() === "edit" ? true : null), 4000, 30), "the edit mode");
        const fv = q("[data-wv-pp-fact='name.other']");
        assert.isFalse(fv.hasAttribute("data-wv-pp-inline"));
        assert.strictEqual(win.getComputedStyle(fv).flexDirection, "column");
        assert.isNull(fv.querySelector("[data-wv-pp-fmore]"));
        assert.lengthOf(shownRows(fv), 8);
        assert.lengthOf(q("[data-wv-pp-fact='link.linked']").querySelectorAll(".wv-pp-vchip"), 0, "no chip");
        q("[data-wv-pp-act='page-done']").click();
        assert.isOk(await wvT.waitFor(() => (mode() === "view" ? true : null), 4000, 30), "back to the view mode");
    });

    // look142 (MJT 2026-12-25 18:56, of a known person drawn as blue text only: "This blue is difficult to read. Why not the
    // same identification mark as in the item pane of the library tab?").
    it("not as a chip (the edit mode, the list's pane): the library's mark before a linked person who has a page, their name in the text's colour; the others keep their link; the names in line", async function () {
        const look = async (host, where) => {
            const vts = () => { const h = q(host + " [data-wv-pp-fact='link.linked']"); return h ? Array.from(h.querySelectorAll(":scope > .wv-pp-val > .wv-pp-vtext")) : []; };
            assert.isOk(await wvT.waitFor(() => (vts().length === PEOPLE.length ? true : null), 8000, 40), where + ": the linked people, " + vts().length);
            const known = vts().find((t) => t.getAttribute("data-wv-pp-target") === co.id), others = vts().filter((t) => t !== known);
            assert.isOk(known, where + ": Carl Coadv");
            const plain = win.getComputedStyle(known.closest(".wv-pp-val")).color;
            assert.strictEqual(win.getComputedStyle(known).color, plain, where + ": the text's colour");
            assert.isFalse(known.hasAttribute("role"), where + ": his name is text");
            const m = known.querySelector(".wv-pp-cmark");
            assert.isOk(m, where + ": his mark");
            assert.strictEqual(m.getAttribute("role"), "button");
            assert.strictEqual(m.getAttribute("tabindex"), "0");
            assert.include(m.getAttribute("title"), "is in Researchers");
            const mb = m.getBoundingClientRect(), x = (t) => { const r = win.document.createRange(); r.selectNodeContents(t.querySelector(".wv-pp-vname").lastChild); return r.getClientRects()[0]; };
            assert.closeTo(x(known).left - mb.right, 4, 1, where + ": 4 px before the name");
            assert.closeTo(mb.top + mb.height / 2, x(known).top + x(known).height / 2, 2.5, where + ": at the name's middle");
            const fv = known.closest(".wv-pp-fvals").getBoundingClientRect();
            assert.isAtLeast(mb.left, fv.left - 0.5, where + ": inside the field");
            for (const t of others) {
                assert.isNull(t.querySelector(".wv-pp-cmark"), where + ": none before one without a page");
                assert.strictEqual(t.getAttribute("role"), "link", where + ": a click offers to add them");
                assert.notStrictEqual(win.getComputedStyle(t).color, plain, where);
                assert.closeTo(x(t).left, x(known).left, 0.6, where + ": the names in line");
            }
            return m;
        };
        await open(rec.id);
        const v = wv._wvPeopleViewOf(win);
        v.pageEdit = true; v.pageEditFor = rec.id;
        try {
            wv._wvPeopleTabRender(win);
            const m = await look(".wv-pp-main", "the edit mode");
            m.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-record") === co.id ? true : null), 8000, 40), "Enter on the mark: his page");
        }
        finally { v.pageEdit = false; v.pageEditFor = null; }
        v.sel = null; v.view = "table"; v.paneSel = rec.id; v.checked = new Set();
        wv._wvPeopleTabRender(win);
        (await look(".wv-pp-pane", "the pane")).click();
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-record") === co.id ? true : null), 8000, 40), "a click on the mark: his page");
    });
});
