/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The row of tabs of a researcher's page stands still (typeplus142; MJT 2026-12-25 18:18, on the Overview then the Notes:
// "The position and fonts are jumping": the row 8 px lower on the Notes, its letters drawn another way). At one place on the
// Overview, the Notes and Sources disagree: the page scrolled or not, the left column folded, in one column, the buttons on a
// line of their own; before, during and after a look-up, whose words move neither the buttons beside them nor the row. The
// font: every tab's text over an opaque background, inside the part that scrolls (a transparent layer loses ClearType). An
// invented researcher.

describe("Weavero — Researchers: the row of tabs of a page stands still", function () {
    this.timeout(120000);
    const TABS = ["overview", "notes", "disagree"];
    let wv, win, doc, rec, unroom;
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record]");
    const top = () => q(".wv-pp-ptop");
    /** What scrolls the Overview: its column, or in one column the whole part. */
    const part = () => { const o = q(".wv-pp-overview"); return o && win.getComputedStyle(o).overflowY === "auto" ? o : top(); };
    const row = () => q(".wv-pp-upane > .wv-pp-uhead");
    const tab = (k) => row().querySelector("[data-wv-pp-ptabof='" + k + "']");
    const until = async (f, what, ms = 8000) => { let v; const ok = await wvT.waitFor(() => { v = f(); return v ? true : null; }, ms, 30); assert.isOk(ok, what); return v; };
    const L = (fact, value, source, status) => ({ fact, value, source, status, date: "2026-12-20" });
    const frames = () => new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(r)));
    const go = async (k) => {
        wv._wvPeopleUtabSet(win, k);
        await until(() => q(".wv-pp-upane").getAttribute("data-wv-pp-utab") === k && (k !== "notes" || q(".wv-pp-notepane").getClientRects().length), k);
        kept();
        await frames();
    };
    /** Where the row, its tabs and the head's buttons are. */
    const at = () => ({ y: row().getBoundingClientRect().top, tabs: TABS.map((k) => { const r = tab(k).getBoundingClientRect(); return [r.left, r.top]; }), acts: (({ left, top: t }) => [left, t])(q(".wv-pp-head .wv-pp-actions").getBoundingClientRect()) });
    const same = (a, b, what) => {
        const flat = (o) => [o.y, ...o.tabs.flat(), ...o.acts];
        const off = flat(a).map((v, i) => Math.abs(v - flat(b)[i]));
        // On a screen too small for the page Zotero is drawn smaller (wvT.room; GitHub's Macs, 2027-01-01: 59 %): what is less than one of the screen's
        // pixels there, 1.7 of the page's, is its rounding.
        assert.isAtMost(Math.max(...off), win.devicePixelRatio < 1 ? 1 / win.devicePixelRatio : 0.5, what + ": " + JSON.stringify([a, b]));
    };
    /** The three tabs one after the other, as a user goes to them, and back: the row where it is on the first. */
    const still = async (what, scroll) => {
        await go("overview");
        part().scrollTop = scroll || 0;
        await frames();
        const first = at();
        for (const k of ["notes", "disagree", "notes", "overview"]) { await go(k); same(first, at(), what + ", " + k); }
        return first;
    };
    // The width asked for stays the page's, also when the page is drawn again meanwhile (a new element, without it).
    let asked = 0;
    const kept = () => { if (asked && main().style.width !== asked + "px") { wide(asked); wv._wvPeopleScopeFit(win); } };
    const wide = (px) => { asked = px; main().style.cssText = px ? "box-sizing: border-box; min-width: 0; width: " + px + "px; max-width: " + px + "px;" : ""; };
    const status = async (kind, text) => {
        if (!wv._wvPpStatus) wv._wvPpStatus = new Map();
        if (text) wv._wvPpStatus.set(rec.id, { kind, text }); else wv._wvPpStatus.delete(rec.id);
        const css = main().style.cssText;
        wv._wvPeopleTabRender(win);
        await until(() => row() && q(".wv-pp-uhead [data-wv-pp-part='all']"), "drawn again");
        main().style.cssText = css;
        wv._wvPeopleScopeFit(win);
        await frames();
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleUtabSet", "_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleScopeFit", "_wvPeopleSplitFoldSet", "_wvPeopleCacheWrite"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of ["split", "split.state", "psplit", "psplit.state"]) Services.prefs.clearUserPref("extensions.zotero.weavero.people." + k);
        unroom = await wvT.room(win, 1720, 1000);
        await wvT.waitFor(() => (win.innerWidth >= 1500 ? true : null), 3000, 50);
        rec = await wv._wvPeopleCreate("Harrowmere", "Ulla");
        rec.check = false;
        rec.lines.push(L("position", "Professor", "orcid", "confirmed"), L("institution", "Imaginary Institute of Flows", "orcid", "confirmed"), L("institution", "University of Nowhere", "scholar", "suggested"),
            L("phd.year", "1992", "orcid", "confirmed"), L("phd.year", "1993", "wikidata", "suggested"));
        // A left column longer than the right one: the sticky column had room to go down.
        rec.custom = Array.from({ length: 40 }, (_x, i) => ({ id: "f" + i, label: "Field " + (i + 1), value: "Value " + (i + 1) }));
        await wv._wvPeopleSave([rec]);
        const works = ["journalArticle", "journalArticle", "conferencePaper", "thesis"].flatMap((type, k) => Array.from({ length: 12 }, (_x, i) => ({ id: "W77" + (100 + 12 * k + i), doi: "10.5555/wv-still-" + k + "-" + i, title: "WV-TEST still work " + (12 * k + i),
            year: 2024 - i, venue: "Journal of Imaginary Flows " + (i % 9), authors: ["Ulla Harrowmere", ["Iris Bellamy", "Ngozi Okafor", "Tore Lindqvist"][i % 3]], nAuthors: 2, type, volume: "", issue: "", pages: "", cited: i })));
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-23T07:00:00.000Z", raw: {}, worksCount: works.length, works });
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => main() && main().getAttribute("data-wv-pp-record") === rec.id && q(".wv-pp-uhead [data-wv-pp-part='all']") && tab("disagree"), "the page, its three tabs");
    });

    after(async function () {
        try { if (wv._wvPpStatus) wv._wvPpStatus.delete(rec.id); wv._wvPeopleSplitFoldSet(win, false); } catch (e) {}
        try { wide(0); wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("beside the left column: at one place on the three tabs, the page at its top and scrolled; the Notes end with the page's upper part", async function () {
        const a = await still("at the top", 0);
        await go("notes");
        const end = q(".wv-pp-upane > .wv-pp-notepane").getBoundingClientRect().bottom, t = top().getBoundingClientRect().bottom;
        assert.isTrue(end <= t - 11 && end >= t - 14.5, "the notes to its end, over its padding: " + JSON.stringify([end, t]));
        const side = q(".wv-pp-track-profile");
        assert.isAbove(side.scrollHeight - side.clientHeight, 100, "the other column scrolls");
        assert.isAtMost(top().scrollHeight, top().clientHeight, "the page does not");
        for (const s of [3, 90, 200]) same(a, await still("scrolled by " + s, s), "scrolled by " + s);
        // The Overview passes under the row: nothing of it is met on the row (over it, its shadow hides what passes: below).
        await go("overview");
        part().scrollTop = 200;
        await frames();
        const r = row().getBoundingClientRect();
        for (const y of [r.top + 4, r.bottom - 6]) {
            const el = doc.elementFromPoint(r.left + r.width * 0.45, y);
            assert.isFalse(!!el && !!el.closest(".wv-pp-overview"), "at " + y + ": " + (el && el.className));
        }
        const cs = win.getComputedStyle(row());
        assert.notMatch(cs.backgroundColor, /^rgba\(|transparent/, "opaque");
        assert.include(cs.boxShadow, "-8px", "and over it");
        part().scrollTop = 0;
    });

    it("the left column folded; one column: at one place too, also where the other tab's content is too short to be scrolled as far", async function () {
        wv._wvPeopleSplitFoldSet(win, true);
        await frames();
        for (const s of [0, 20, 90]) await still("folded, scrolled by " + s, s);
        wv._wvPeopleSplitFoldSet(win, false);
        await frames();
        try {
            wide(780);
            wv._wvPeopleScopeFit(win);
            await frames();
            // The page drawn again meanwhile, as after a save or a look-up: a new element, without the width given above.
            wv._wvPeopleTabRender(win);
            await until(() => row() && q(".wv-pp-uhead [data-wv-pp-part='all']"), "drawn again");
            const a = await still("one column", 0);
            assert.isAbove(a.y - top().getBoundingClientRect().top, 200, "one column: under the left one");
            for (const s of [150, 1e5]) await still("one column, scrolled by " + s, s);
        }
        finally { wide(0); top().scrollTop = 0; }
        await go("overview");
    });

    const tabsY = () => row().querySelector("[data-wv-pp-ptabof='overview']").getBoundingClientRect().top;
    it("a narrow page, the buttons on a line of their own under the tabs: the tabs do not move on the other two, which have no such line", async function () {
        try {
            for (const px of [440, 330, 250]) {
                wide(px);
                await go("overview");
                wv._wvPeopleScopeFit(win);
                await still("a page of " + px + " px, " + row().getAttribute("data-wv-pp-scw"), 0);
            }
            assert.match(row().getAttribute("data-wv-pp-scw"), /^line/, "the last one: a line of its own");
            // Measured again while another tab is on screen (the window made narrower there, the page drawn on it): the same.
            wide(330);
            for (const tab of ["notes", "disagree"]) {
                await go("overview");
                wv._wvPeopleScopeFit(win);
                const y = tabsY(), form = row().getAttribute("data-wv-pp-scw"), high = row().getBoundingClientRect().height;
                assert.match(form, /^line/);
                await go(tab);
                wv._wvPeopleScopeFit(win);
                assert.strictEqual(row().getAttribute("data-wv-pp-scw"), form, tab + ": measured the same");
                assert.isBelow(row().getBoundingClientRect().height, high - 20, tab + ": no empty line");
                assert.approximately(tabsY(), y, 0.5, tab + ": the tabs where they were");
                assert.isFalse(row().hasAttribute("data-wv-pp-scfit"), "measured, and done");
            }
        }
        finally { wide(0); }
        await go("overview");
        wv._wvPeopleScopeFit(win);
    });

    it("before, during and after a look-up, wide and narrow: its words move nothing", async function () {
        try {
            for (const px of [0, 600, 460, 330]) {
                wide(px);
                await status("", "");
                const a = await still("before, " + (px || "wide"), 0);
                for (const [kind, text] of [["busy", "Looking them up…"], ["info", "Nothing new found (2026-12-25)."]]) {
                    await status(kind, text);
                    same(a, await still(text + ", " + (px || "wide"), 0), text + ", " + (px || "wide"));
                    if (!px) {
                        const s = q(".wv-pp-hstatus");
                        assert.strictEqual(s.textContent, text);
                        assert.isAbove(s.getBoundingClientRect().width, 100, "there to read");
                    }
                }
                await status("", "");
                assert.strictEqual(win.getComputedStyle(q(".wv-pp-hstatus")).visibility, "hidden");
                same(a, at(), "gone again");
            }
        }
        finally { wide(0); await status("", ""); }
    });

    it("the letters: one font on the three tabs, and an opaque background inside the part that scrolls", async function () {
        const font = () => TABS.map((k) => { const s = win.getComputedStyle(tab(k).querySelector(".wv-pp-ptablab")); return [s.fontFamily, s.fontSize, s.fontWeight, s.color, s.opacity].join("|"); });
        await go("overview");
        const f = font();
        assert.strictEqual(new Set(f).size, 1, "selected or not");
        for (const k of ["notes", "disagree"]) {
            await go(k);
            assert.deepEqual(font(), f, k);
            // The column that stays in place is one more layer.
            assert.notMatch(win.getComputedStyle(q(".wv-pp-track-main")).backgroundColor, /^rgba\(|transparent/, k + ": its column opaque too");
        }
        const t = q(".wv-pp-ptop > .wv-pp-tracks");
        assert.notMatch(win.getComputedStyle(t).backgroundColor, /^rgba\(|transparent/, "opaque under all of it");
        await go("overview");
    });
});
