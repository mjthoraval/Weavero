/* global describe, it, before, after, assert, Zotero, wvT, Services */

// A researcher's page in the view mode's two tracks (DEC-46, 1.4.0-rtab): MJT 2026-12-14 22:05 on rtab.7,
// "Use the full width for the Publications section / Make the section titles easier to identify and read".
// His screenshot: the Publications list began at the main track's edge, the whole area under the profile's last
// card (Links) empty; the section heads small grey text.
//   - the Publications come after both tracks and span the page's content box (their list's left edge = the
//     page's content left edge), at a wide tab and at a narrow one, nothing past the page's width;
//   - in each row the in-library mark stays clear of its year's digits (before them until ptable140 cut 3 gave the
//     mark its own column at the end, Zotero's order), and the year's digits sit inside the
//     year's own box (the rects of the mark and of the year's TEXT, measured -- his annotation's red box read as
//     the dot covering the year: "026") -- and both the mark and the item type's icon on the year's line: the
//     rows are two lines or more, and centred on the row they sat between the lines, 3 to 39 px under the year
//     (rtab.7 measured on 11.0-beta.10; the fourth and fifth checks failed on 1.4.0-pubwide.2);
//   - every section head of the page has one look in both modes: Zotero's Settings heading (15 / 13 of the text,
//     600, the text colour), what follows the name keeping the text's size.
// Written before the code: the first and third tests failed on 1.4.0-rtab.7.

describe("Weavero — Researchers: the Publications take the page's whole width; one look for the section heads", function () {
    this.timeout(120000);
    let wv, win, doc, rec, size;
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source: source || "me", status: status || "chosen" }, more || {});
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    /** The page's content box: inside its border, padding and scrollbar. */
    const content = () => {
        const m = page();
        const r = m.getBoundingClientRect(), cs = win.getComputedStyle(m);
        const left = r.left + m.clientLeft + parseFloat(cs.paddingLeft);
        const right = r.left + m.clientLeft + m.clientWidth - parseFloat(cs.paddingRight);
        return { left, right };
    };
    const f1 = (n) => Number(n).toFixed(1);
    const resize = async (w, h) => {
        win.resizeTo(w, h);
        await wvT.waitFor(() => (Math.abs(win.outerWidth - w) < 30 || win.outerWidth > w ? true : null), 4000, 50);
        await wvT.sleep(150);   // fixed-wait: the page's container queries settle after the window's resize.
    };
    /** `n`: the rows drawn at least. A narrow window's list is three rows high (paperinfo141e), so not all 8 are drawn. */
    const openPage = async (n = 8) => {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (qa("[data-wv-pp-works='openalex'] [data-wv-pp-work]").length >= n ? true : null), 15000, 50),
            "the page with its 8 publications");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeoplePageEdit", "_wvPpPopOpen", "_wvPpPopClose", "_wvPpPopOf"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        size = [win.outerWidth, win.outerHeight];
        rec = await wv._wvPeopleCreate("Pubwide", "Ana");
        rec.check = false;
        rec.lines.push(L("orcid", "0000-0002-1825-0097"), L("institution", "Institut des Gouttes", "orcid", "confirmed"),
            L("position", "Associate Professor"), L("phd.year", "2012"),
            L("link.advisor", "Paul Durand", "me", "chosen", { years: "2012" }), L("link.student", "Lea Martin"));
        await wv._wvPeopleSave([rec]);
        const W = (i, title, year) => ({ id: "W88000" + String(100 + i), doi: "10.5555/wv-pubwide-" + i, title, year, venue: "Journal of Fluid Mechanics",
            authors: ["Ana Pubwide", "Chidi Okafor"], nAuthors: 2, type: "journalArticle", volume: String(900 + i), issue: "", pages: "A" + i, cited: i });
        const works = [W(1, "Axisymmetric simulation of a drop impact onto a deep pool under a vertical uniform magnetic field: capillary wave propagation on the main drop side", 2026),
            W(2, "Singular jets and entrapments from compound drop impact", 2026), W(3, "Rings and swinging jets", 2025),
            W(4, "Impact force of an air-in-liquid compound drop", 2024), W(5, "Outcomes from water drop impact on hydrophobic meshes", 2023),
            W(6, "Drop impact on a mesh", 2022), W(7, "Dynamics of finite-size air filaments", 2019), W(8, "Air layers in drop impact", 2012)];
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-14T21:00:00.000Z", raw: {}, works, worksCount: 10 });
        await resize(1600, 1000);
        await openPage();
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the page's scrolling parts have the theme's scrollbar colors, as Zotero's own", function () {
        const parts = [root(), ...qa("*")].filter((e) => /auto|scroll/.test(win.getComputedStyle(e).overflowY));
        assert.isAbove(parts.length, 1, "fixture: parts that scroll");
        const bad = parts.filter((e) => !/rgb.*rgb/.test(win.getComputedStyle(e).scrollbarColor)).map((e) => e.className);
        assert.deepEqual(bad, []);
    });

    it("the Publications are the part below the cards and span the page's content box, wide and narrow", async function () {
        for (const [w, h, wide] of [[1600, 1000, true], [760, 900, false]]) {
            await resize(w, h);
            await openPage(wide ? 8 : 3);
            if (!wide) {
                // Three rows whole at the least, and all 8 reached: the last one by the list's own scroll.
                const b = q("[data-wv-pp-works='openalex'] .virtualized-table-body");
                const whole = () => { const v = b.getBoundingClientRect(); return qa("[data-wv-pp-works='openalex'] [data-wv-pp-work]").filter((r) => { const x = r.getBoundingClientRect(); return x.height > 0 && x.top >= v.top - 1 && x.bottom <= v.bottom + 1; }).sort((a, z) => a.getBoundingClientRect().top - z.getBoundingClientRect().top).map((r) => r.getAttribute("data-wv-pp-work")); };
                const seen = whole();
                assert.isAtLeast(seen.length, 3, "three whole rows in the narrow window");
                assert.strictEqual(seen[0], "W88000101", "from the first publication on");
                b.scrollTop = b.scrollHeight;
                assert.isOk(await wvT.waitFor(() => (whole().includes("W88000108") ? true : null), 5000, 50), "the 8th publication, whole, at the list's end: " + whole());
                b.scrollTop = 0;
                assert.isOk(await wvT.waitFor(() => (whole()[0] === "W88000101" ? true : null), 5000, 50), "the first again");
            }
            const prof = q("[data-wv-pp-track='profile']"), main = q("[data-wv-pp-track='main']");
            const tracks = prof && prof.parentElement;
            assert.isOk(prof && main && tracks, "the view mode's two tracks");
            const pr = prof.getBoundingClientRect(), mr = main.getBoundingClientRect();
            const at = "window " + w + " px (tab " + f1(page().clientWidth) + " px)";
            if (wide) assert.isAtMost(pr.right, mr.left, "fixture, " + at + ": the tracks side by side (profile " + f1(pr.left) + "-" + f1(pr.right) + ", main " + f1(mr.left) + "-" + f1(mr.right) + ")");
            // Since the page's fixed split (psplit140, MJT 2026-12-20 21:48 "Fixed split (Recommended)"): the
            // Publications are the part below, under the cards' part (the tracks, then Citing my work),
            // the whole width of the page; their toolbar and table start at the section's content left, the cards'
            // left edge (both parts padded alike).
            const sec = q("[data-wv-pp-sec='works']"), tools = q("[data-wv-pp-sec='works'] .wv-pp-wtable"), ptop = q(".wv-pp-main > .wv-pp-ptop");
            assert.isOk(sec && tools && ptop, "the Publications, their table, the cards' part");
            const c = content(), sr = sec.getBoundingClientRect(), lr = tools.getBoundingClientRect();
            const scs = win.getComputedStyle(sec);
            const secLeft = sr.left + parseFloat(scs.paddingLeft);
            assert.isAtLeast(sr.top, ptop.getBoundingClientRect().bottom - 0.5, at + ": the Publications under the cards' part (section top " + f1(sr.top) + ")");
            assert.isAtMost(Math.abs(sr.left - c.left), 0.5, at + ": the section's left edge " + f1(sr.left) + " = the page's content left " + f1(c.left));
            assert.isAtMost(Math.abs(sr.right - c.right), 0.5, at + ": the section's right edge " + f1(sr.right) + " = the page's content right " + f1(c.right));
            assert.isAtMost(Math.abs(lr.left - secLeft), 0.5, at + ": the table's left edge " + f1(lr.left) + " = the section's content left " + f1(secLeft));
            const tl = tracks.getBoundingClientRect().left;
            assert.isAtMost(Math.abs(lr.left - tl), 0.5, at + ": level with the cards' left edge " + f1(tl));
            assert.isAtMost(page().scrollWidth, page().clientWidth, at + ": nothing past the page's width");
            // The notes: a tab of the upper right column (notetop140, MJT 2026-12-22 16:07), none beside the Publications.
            assert.isOk(q(".wv-pp-ptop .wv-pp-upane > [data-wv-pp-sec='notes']"), at + ": the notes in the cards' part");
            assert.isNull(q(".wv-pp-bpane [data-wv-pp-sec='notes']"), at + ": no notes in the bottom pane");
        }
        await resize(1600, 1000);
        await openPage();
    });

    // Since the items list's column order (ptable140 cut 3, MJT 2026-12-20 22:54 "Use the same columns ... as in the
    // items tree"): the mark has its own column at the end, where Zotero puts Attachments and Notes, so it no longer
    // comes before the year. What MJT's 12-14 annotation asked stays checked: the mark never covers the year's digits,
    // it is drawn inside its own cell, and it sits on the year's line.
    it("each row's in-library mark stays clear of its year's digits, in its own cell; the digits inside the year's box", async function () {
        const rows = qa("[data-wv-pp-works='openalex'] [data-wv-pp-work]");
        assert.strictEqual(rows.length, 8, "the 8 rows");
        for (const row of rows) {
            const mark = row.querySelector(".wv-pp-wmark"), year = row.querySelector(".wv-pp-wyear");
            assert.isOk(mark && year, "a mark and a year in row " + row.getAttribute("data-wv-pp-work"));
            const mr = mark.getBoundingClientRect(), yr = year.getBoundingClientRect();
            const rg = doc.createRange();
            rg.selectNodeContents(year);
            const tr = rg.getBoundingClientRect();
            const id = row.getAttribute("data-wv-pp-work") + " (" + year.textContent + ")";
            assert.isAbove(mr.width, 0, id + ": the mark is drawn");
            assert.isAbove(tr.width, 0, id + ": the year's digits are drawn");
            assert.isOk(mr.right <= tr.left + 0.5 || mr.left >= tr.right - 0.5,
                id + ": the mark (" + f1(mr.left) + "-" + f1(mr.right) + ") clear of the year's digits (" + f1(tr.left) + "-" + f1(tr.right) + ")");
            const cr = mark.parentElement.getBoundingClientRect();
            assert.isOk(mark.parentElement !== year && mr.left >= cr.left - 0.5 && mr.right <= cr.right + 0.5,
                id + ": the mark (" + f1(mr.left) + "-" + f1(mr.right) + ") inside its own cell (" + f1(cr.left) + "-" + f1(cr.right) + ")");
            assert.isAtLeast(tr.left, yr.left - 0.5, id + ": the digits start inside the year's box (" + f1(tr.left) + " >= " + f1(yr.left) + ")");
            assert.isAtMost(tr.right, yr.right + 0.5, id + ": the digits end inside the year's box (" + f1(tr.right) + " <= " + f1(yr.right) + ")");
            // On the year's line: the row is two lines or more, and a mark centred on the row fell between them.
            const mc = (mr.top + mr.bottom) / 2, yc = (tr.top + tr.bottom) / 2;
            assert.isAtMost(Math.abs(mc - yc), 1.5, id + ": the mark's centre " + f1(mc) + " on the year's line (its centre " + f1(yc) + ", row " + f1(row.getBoundingClientRect().height) + " px high)");
        }
    });

    it("the item type's icon sits on the year's line too", async function () {
        const rows = qa("[data-wv-pp-works='openalex'] [data-wv-pp-work]");
        assert.strictEqual(rows.length, 8, "the 8 rows");
        for (const row of rows) {
            const icon = row.querySelector(".wv-pp-wicon"), year = row.querySelector(".wv-pp-wyear");
            assert.isOk(icon && year, "an icon slot and a year in row " + row.getAttribute("data-wv-pp-work"));
            const ir = icon.getBoundingClientRect();
            const rg = doc.createRange();
            rg.selectNodeContents(year);
            const tr = rg.getBoundingClientRect();
            const ic = (ir.top + ir.bottom) / 2, yc = (tr.top + tr.bottom) / 2;
            assert.isAtMost(Math.abs(ic - yc), 1.5, row.getAttribute("data-wv-pp-work") + ": the icon's centre " + f1(ic) + " on the year's line (" + f1(yc) + ")");
        }
    });

    it("every section head of the page has one look in both modes, larger and bolder than the text, in the text colour", async function () {
        const check = (mode) => {
            const p = page();
            const base = parseFloat(win.getComputedStyle(p).fontSize), ink = win.getComputedStyle(p).color;
            const heads = qa(".wv-pp-main[data-wv-pp-record] .wv-pp-sectitle").filter((h) => h.getClientRects().length);
            // Three since the mentors and trainees are two lines of the Facts (ltpane140).
            assert.isAtLeast(heads.length, 3, mode + ": the page's section heads (" + heads.length + ")");
            for (const h of heads) {
                const cs = win.getComputedStyle(h);
                const name = String(h.firstChild && h.firstChild.textContent || "").trim();
                assert.isAtMost(Math.abs(parseFloat(cs.fontSize) - base * 15 / 13), 0.05, mode + " '" + name + "': " + cs.fontSize + " for 15 / 13 of the page's " + base + " px");
                assert.isAtLeast(Number(cs.fontWeight), 600, mode + " '" + name + "': bold (" + cs.fontWeight + ")");
                assert.strictEqual(cs.color, ink, mode + " '" + name + "': the text colour");
            }
            return heads.length;
        };
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-sec='works'][data-wv-pp-inlib]") ? true : null), 8000, 50), "the Publications' count");
        check("view");
        await wv._wvPeoplePageEdit(win, true);
        try {
            assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-mode") === "edit" && q("[data-wv-pp-sec='facts'] .wv-pp-sectitle") ? true : null), 8000, 50), "the edit mode");
            check("edit");
        }
        finally {
            await wv._wvPeoplePageEdit(win, false, "cancel");
        }
        // What follows a head's name keeps the text's own size: the Publications' count, in their own window (the page's
        // chips say it, people-scope.ts; the edit mode shows no Publications, editpubs140).
        const w = wv._wvPpPopOpen(win);
        try {
            const cnt = await wvT.waitFor(() => (w.document && w.document.querySelector("[data-wv-pp-sec='works'] .wv-pp-sectitle > span[data-wv-pp-inlib]")) || null, 15000, 50);
            assert.isOk(cnt, "the count in the window's head");
            const cs = w.getComputedStyle(cnt), base = parseFloat(w.getComputedStyle(cnt.closest("[data-wv-pp-sec='works']")).fontSize);
            assert.isAtMost(Math.abs(parseFloat(cs.fontSize) - base * 0.92), 0.05, "the count's " + cs.fontSize + " = 0.92 of " + base);
            assert.strictEqual(cs.fontWeight, "400", "the count not bold");
        }
        finally {
            wv._wvPpPopClose(win);
            await wvT.waitFor(() => (wv._wvPpPopOf(win) ? null : true), 8000, 50);
        }
    });
});
