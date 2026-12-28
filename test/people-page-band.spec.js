/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils */

// A researcher's page, its top (ipcolor140, the master 07:56 and 07:59):
//   - no "Sources disagree" card (srcdis140, MJT 2026-12-22 15:02, on it: "I do not understand why Sources disagree is a
//     title here?"; 07:54: "The sources disagreement is probably wasting space"): the fact's row carries a small mark, the
//     cards start right under the subtitle;
//   - the right column starts right under row 1 (MJT 07:57, on Thorvelsen's page, a box around the empty band of the
//     right column level with the subtitle "Professor · King Abdullah University ...": "I would keep the top line for
//     the options, but otherwise, there is probably some empty space that I could use better"): row 1 (Back, the
//     initials, the name, the options at the end) stays one row (design skill §3.8); the subtitle heads the left
//     column, the right column's first card level with it; nothing overlaps row 1 or the subtitle at the narrowest
//     two-column width nor in the one-column layout (the page's container query, under 900 px).
// With WV_TEST_OUT, the measures go to <WV_TEST_OUT>/pageband/band-<tone>-z<major>.json and the pictures beside them
// (page-<tone>-<width>-z<major>.png, card-<tone>-z<major>.png), before the asserts, so a red run still shows the page.

describe("Weavero — Researchers: the page's top -- the right column under row 1, a fact whose sources differ marked on its row", function () {
    this.timeout(150000);
    let wv, win, rec, item;
    const DARK = "ui.systemUsesDarkTheme";
    const LAST = "Ipband", FIRST = "Sigrun";
    const L = (fact, value, source, status) => ({ fact, value, source, status });
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    const major = () => String(Services.appinfo.version).split(".")[0];
    const outDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "pageband") : ""; }
        catch (e) { return ""; }
    };
    const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
    const theme = async (dark) => {
        Services.prefs.setIntPref(DARK, dark ? 1 : 0);
        await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50);
        await wvT.sleep(300); // fixed-wait: the theme's repaint (variables re-resolved)
    };
    /** The page at exactly `width` px (null: the tab's own), laid out again. The runner's window can be narrower
     *  than a width asked (749 px of tab on linux-a, 2026-12-22): the window is widened in `before`, and the page is
     *  held at the width (flex basis, min and max), so the container queries see it whatever the tab gives. */
    const widthTo = async (width) => {
        const px = width ? width + "px" : "";
        // A late redraw of the profile puts a new page element in place, without the width (Zotero 10, 2026-12-22:
        // 1449 px measured for 700 asked): set again until the page on screen is the one that was set.
        for (let i = 0; i < 12; i++) {
            const m = page();
            m.style.flex = width ? "0 0 " + px : "";
            m.style.minWidth = px;
            m.style.maxWidth = px;
            await wvT.sleep(250); // fixed-wait: the container queries' relayout
            const now = page();
            if (now === m && (!width || Math.round(now.getBoundingClientRect().width) === width)) return;
        }
        assert.fail("the page never held " + (px || "the tab's own width"));
    };
    let winSize = null;
    async function png(rect, name) {
        const dir = outDir();
        if (!dir || !rect || rect.width < 1 || rect.height < 1) return;
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(rect.left, rect.top, rect.width, rect.height), 1, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + major() + ".png"), bytes);
    }
    /** Row 1, the subtitle, the two tracks and the first card of each, measured at the current width. */
    function measure() {
        const head = q(".wv-pp-main[data-wv-pp-record] > .wv-pp-head");
        const prof = q("[data-wv-pp-track='profile']"), main = q("[data-wv-pp-track='main']");
        const first = main ? main.firstElementChild : null;
        // The column starts with its tabs (notetop140).
        const title = first ? first.querySelector(".wv-pp-uhead, .wv-pp-sectitle") || first : null;
        const dis = q("[data-wv-pp-track='profile'] [data-wv-pp-sec='facts']");
        const kids = head ? Array.from(head.children).filter((e) => !e.hidden && e.getBoundingClientRect().height > 0) : [];
        const hb = box(head), sb = box(q(".wv-pp-hsub"));
        return {
            width: Math.round(page().getBoundingClientRect().width),
            oneColumn: !!(prof && main && main.getBoundingClientRect().top >= prof.getBoundingClientRect().bottom - 1),
            head: hb, sub: sb, sub_in_profile: !!q("[data-wv-pp-track='profile'] > .wv-pp-hsub"),
            row1: kids.map((e) => ({ el: e.className, top: Math.round(e.getBoundingClientRect().top), bottom: Math.round(e.getBoundingClientRect().bottom) })),
            profile: box(prof), main: box(main), first: first ? first.getAttribute("data-wv-pp-sec") || first.className : null,
            first_title: box(title), facts: box(dis),
            // The band: from row 1's bottom to the right column's first title.
            band: hb && title ? Math.round(title.getBoundingClientRect().top - hb.bottom) : null,
            // The left column's place: its first card under row 1.
            left: hb && dis ? Math.round(dis.getBoundingClientRect().top - hb.bottom) : null,
        };
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        // Room for the two columns at the tab's own width (the runner's window was 749 px of tab).
        winSize = { w: win.outerWidth, h: win.outerHeight };
        try { win.resizeTo(Math.max(win.outerWidth, 1700), Math.max(win.outerHeight, 1000)); } catch (e) {}
        await wvT.waitFor(() => (win.innerWidth >= 1500 ? true : null), 3000, 50);
        // An item of theirs in My Library (the test profile's), so the right column opens with "In your libraries".
        item = new Zotero.Item("journalArticle");
        item.libraryID = Zotero.Libraries.userLibraryID;
        item.setField("title", "WV-TEST pageband work");
        item.setCreators([{ creatorType: "author", lastName: LAST, firstName: FIRST }]);
        await item.saveTx();
        rec = await wv._wvPeopleCreate(LAST, FIRST);
        rec.check = false;
        rec.lines.push(
            L("position", "Professor", "orcid", "confirmed"),
            // Two sources disagree on the institution and on the country (the confirmed values shown).
            L("institution", "King Abdullah University of Science and Technology", "orcid", "confirmed"),
            L("institution", "KAUST", "scholar", "suggested"),
            L("country", "Saudi Arabia", "orcid", "confirmed"),
            L("country", "Iceland", "scholar", "suggested"));
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (page() && page().getAttribute("data-wv-pp-mode") === "view" && q("[data-wv-pp-track='main']") ? true : null), 15000, 50), "the page, in the view mode");
        // "In your libraries" once the library index has read the item (it redraws the page); the band is measured
        // without it too.
        await wvT.waitFor(() => (q("[data-wv-pp-track='main'] [data-wv-pp-libitems]") ? true : null), 10000, 100);
        await wvT.sleep(300); // fixed-wait: a last redraw (the tracks' sizes)
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { const m = page(); if (m) { m.style.flex = ""; m.style.minWidth = ""; m.style.maxWidth = ""; } } catch (e) {}
        try { if (winSize) win.resizeTo(winSize.w, winSize.h); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { if (item) await item.eraseTx(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    for (const dark of [false, true]) {
        const tone = dark ? "dark" : "light";
        it("in " + tone + ": the right column level with the subtitle, row 1 one row, nothing overlapping at the narrowest width nor in one column; the marks on their rows", async function () {
            await theme(dark);
            // The widths: the tab's own, a wide one, the narrowest that keeps two columns, the one-column layout, a narrow tab.
            const runs = {};
            for (const w of [null, 1400, 910, 700, 420]) {
                await widthTo(w);
                const m = measure();
                runs[w ? String(w) : "tab"] = m;
                const ptop = q(".wv-pp-main[data-wv-pp-record] > .wv-pp-ptop");
                const pr = page().getBoundingClientRect();
                const bottom = ptop ? Math.min(ptop.getBoundingClientRect().bottom, pr.top + 520) : pr.top + 520;
                await png({ left: pr.left, top: pr.top, width: pr.width, height: Math.max(1, bottom - pr.top) }, "page-" + tone + "-" + (w || "tab"));
            }
            await widthTo(null);
            // The facts whose sources differ: each one's label, its value and the mark.
            const sec = q("[data-wv-pp-track='profile'] [data-wv-pp-sec='facts']");
            const card = Array.from(sec.querySelectorAll(".wv-pp-vmark")).map((mk) => {
                const vals = mk.closest("[data-wv-pp-fact]"), f = vals.getAttribute("data-wv-pp-fact");
                return { fact: f, label: box(sec.querySelector("[data-wv-pp-flabel='" + f + "']")), value: box(vals.querySelector(".wv-pp-vtext")), mark: box(mk), field: box(vals) };
            });
            await png(sec.getBoundingClientRect(), "card-" + tone);
            const report = { runs, card };
            if (outDir()) {
                await IOUtils.makeDirectory(outDir(), { ignoreExisting: true });
                await IOUtils.writeJSON(PathUtils.join(outDir(), "band-" + tone + "-z" + major() + ".json"), report);
            }
            const why = JSON.stringify(report);

            // The marks (MJT 15:02).
            assert.isNull(q("[data-wv-pp-track='profile'] [data-wv-pp-sec='disagree']"), "no card of its own");
            assert.deepEqual(card.map((c) => c.fact).sort(), ["country", "institution"], "the two facts whose sources disagree -- " + why);
            for (const c of card) {
                assert.isAtMost(Math.abs(c.label.top - c.value.top), 2, c.fact + ": its label level with its value -- " + why);
                assert.isAtLeast(c.mark.left, c.value.right, c.fact + ": the mark after the value -- " + why);
                assert.isAtMost(c.mark.bottom, c.field.bottom + 2, c.fact + ": on the value's row -- " + why);
                assert.isAtMost(c.mark.right, c.field.right + 1, c.fact + ": inside the card -- " + why);
            }
            // The top (MJT 07:57).
            for (const [k, m] of Object.entries(runs)) {
                const name = m.row1.find((e) => /\bwv-pp-name\b/.test(e.el)), acts = m.row1.find((e) => /\bwv-pp-actions\b/.test(e.el));
                assert.isOk(name && acts, k + ": the name and the options in row 1 -- " + why);
                assert.isBelow(acts.top, name.bottom, k + ": row 1 one row, the options beside the name (§3.8) -- " + why);
                assert.isTrue(m.sub_in_profile, k + ": the subtitle heads the left column -- " + why);
                assert.isAtLeast(m.sub.top, m.head.bottom, k + ": the subtitle under row 1 -- " + why);
                assert.isAtLeast(m.main.top, m.head.bottom, k + ": the right column under row 1 -- " + why);
                assert.isAtLeast(m.profile.top, m.head.bottom, k + ": the left column under row 1 -- " + why);
                if (m.oneColumn) {
                    assert.isAtLeast(m.main.top, m.profile.bottom, k + ": one column, the right one under the left -- " + why);
                }
                else {
                    assert.isAtLeast(m.main.left, m.profile.right, k + ": two columns side by side, not over one another -- " + why);
                    assert.isAtMost(m.sub.right, m.profile.right + 1, k + ": the subtitle within the left column -- " + why);
                    assert.isAtMost(Math.abs(m.first_title.top - m.sub.top), 3, k + ": the right column's tabs level with the subtitle -- " + why);
                }
            }
            assert.isFalse(runs["1400"].oneColumn, "1400 px: two columns -- " + why);
            assert.isFalse(runs["910"].oneColumn, "910 px: still two columns -- " + why);
            assert.isTrue(runs["700"].oneColumn, "700 px: one column -- " + why);
        });
    }
});
