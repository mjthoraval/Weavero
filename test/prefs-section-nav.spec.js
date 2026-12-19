/* global describe, it, before, after, assert, Zotero, Services, wvT */

// A click on a section in the bar at the top of Weavero's settings shows that
// section's HEADER as the first line under the bar (MJT 2026-12-18: "When I
// click at the top to reach a section, I would expect the first line to be the
// header of the section just selected"). The section was scrolled to the top
// of the pane, where the sticky bar covers it: one line of tabs or more, with
// the window's width.

describe("Weavero — Settings: a click in the section bar shows the section's header", function () {
    this.timeout(120000);
    /** @type {any} */
    let pw;
    let paneID = "";
    let folded = null;
    const IDS = ["links", "filters", "bookmarks", "tabswindows", "feeds", "people", "extras", "backups", "updates"].map(k => "wv-sec-" + k);
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const nav = () => pw.document.querySelector(".wv-nav");
    const content = () => pw.document.getElementById("prefs-content");
    const tab = (id) => pw.document.querySelector(`.wv-nav-tab[data-target="${id}"]`);
    const head = (id) => pw.document.querySelector(`#${id} > .wv-tophead`);
    const rect = (el) => el.getBoundingClientRect();
    /** The bar has wrapped: its last tab stands at least half a tab below its first. */
    const wrapped = () => {
        const t = [...nav().children].map(rect);
        return t[t.length - 1].top - t[0].top > t[0].height / 2;
    };
    const lines = () => new Set([...nav().children].map(t => Math.round(rect(t).top))).size;

    /** The scroll has ended: the same scrollTop at 8 polls in a row. */
    const settled = async () => {
        let last = NaN, same = 0;
        await wvT.waitFor(() => {
            const t = content().scrollTop;
            same = t === last ? same + 1 : 0;
            last = t;
            return same >= 8;
        }, 8000, 50);
    };
    const activeIs = async (id) => {
        await wvT.waitFor(() => tab(id).classList.contains("is-active"), 3000, 50);
        const a = nav().querySelector(".wv-nav-tab.is-active");
        return a && a.getAttribute("data-target");
    };
    /** What is wrong with the header's place, or "". */
    const misplaced = (id) => {
        const bar = rect(nav()), h = rect(head(id)), c = rect(content());
        const gap = h.top - bar.bottom;
        if (Math.abs(bar.top - c.top) > 1 && content().scrollTop > 60) return `${id}: the bar is not at the pane's top (${bar.top} / ${c.top})`;
        return gap >= 0 && gap <= 16 ? "" : `${id}: header ${gap.toFixed(1)} px from the bar's bottom (bar ${bar.height.toFixed(1)} px, ${lines()} lines)`;
    };
    const go = async (id) => { tab(id).click(); await settled(); };
    const width = async (w) => {
        pw.resizeTo(w, 700);
        await wvT.waitFor(() => Math.abs(pw.innerWidth - w) < 40, 8000, 50);
        await settled();
    };

    before(async function () {
        folded = Zotero.Prefs.get("weavero._prefsCollapsed");
        Zotero.Prefs.clear("weavero._prefsCollapsed");
        await wvT.waitFor(() => !prefsOpen(), 8000);
        pw = Zotero.Utilities.Internal.openPreferences("general");
        await wvT.waitFor(() => {
            try { paneID = [...pw.Zotero_Preferences.panes.keys()].find(k => /weavero@mjthoraval/.test(k)); }
            catch (e) {}
            return !!paneID;
        }, 15000);
        await pw.Zotero_Preferences.navigateToPane(paneID);
        // The dots are prefs.js's: the bar is wired.
        assert.ok(await wvT.waitFor(() => nav() && nav().querySelector(".wv-nav-dot"), 15000), "the pane rendered, its bar wired");
        assert.ok(await wvT.waitFor(() => tab(IDS[8]).textContent.trim(), 8000), "the bar has its words");
    });

    after(async function () {
        try { pw.close(); } catch (e) {}
        if (folded) Zotero.Prefs.set("weavero._prefsCollapsed", folded);
        else Zotero.Prefs.clear("weavero._prefsCollapsed");
        await wvT.waitFor(() => !prefsOpen(), 8000);
    });

    const heights = {}, wraps = {};
    for (const w of [1100, 640]) {
        it(`every section, in a window ${w} px wide`, async function () {
            await width(w);
            heights[w] = rect(nav()).height;
            wraps[w] = wrapped();
            const bad = [];
            for (const id of IDS) {
                await go(id);
                const m = misplaced(id);
                if (m) bad.push(m);
                const a = await activeIs(id);
                if (a !== id) bad.push(`${id}: the bar marks ${a}`);
            }
            assert.deepEqual(bad, []);
        });
    }

    // The two tests above mean something only with a bar of more than one line in one of them. Where
    // it wraps depends on the platform's font and the window's least width: on Windows the bar has two
    // lines at 1100 px already, and the window goes no narrower than 800 (2026-12-19, both 65 px).
    it("the narrow window's bar had more than one line, the wide one's no more than that", function () {
        const got = JSON.stringify({ heights, wraps });
        assert.isTrue(wraps[640], "wrapped in the narrow window " + got);
        if (wraps[1100]) assert.isAtLeast(heights[640], heights[1100], "wrapped in both " + got);
        else assert.isAbove(heights[640], heights[1100], "wrapped in the narrow one only: taller " + got);
    });

    it("from the last section back to an early one, and two quick clicks: the last one wins", async function () {
        await width(1100);
        await go(IDS[8]);
        await go(IDS[1]);
        assert.equal(misplaced(IDS[1]), "");
        tab(IDS[4]).click();
        await new Promise(r => pw.requestAnimationFrame(() => pw.requestAnimationFrame(r)));
        await go(IDS[8]);
        assert.equal(misplaced(IDS[8]), "");
    });

    it("the room made under the last section goes once it is out of view", async function () {
        content().scrollTo({ top: 0, behavior: "instant" });
        await settled();
        // Below the pane's last block: Zotero's own margins, and nothing else.
        const blank = () => content().scrollHeight + rect(content()).top - content().scrollTop
            - Math.max(...[...pw.document.querySelector(".wv-pane").children].map(e => rect(e).bottom));
        await wvT.waitFor(() => blank() < 80, 4000, 50);
        assert.isBelow(blank(), 80, "no blank left at the end");
    });

    // The structure data's counts fill in once their block is in view, and
    // grew the pane by 72 px under a smooth scroll (2026-12-18).
    it("a block that grows above the section while the pane scrolls to it", async function () {
        content().scrollTo({ top: 0, behavior: "instant" });
        await settled();
        const block = pw.document.querySelector(".wv-pane > .wv-block");
        tab(IDS[4]).click();
        assert.ok(await wvT.waitFor(() => content().scrollTop > 20, 3000, 10), "the pane scrolls");
        block.style.paddingBottom = "90px";
        try {
            await settled();
            assert.equal(misplaced(IDS[4]), "");
        }
        finally { block.style.paddingBottom = ""; }
        await settled();
    });

    it("folded sections", async function () {
        const arrows = IDS.map(id => head(id).querySelector(".wv-collapse-arrow"));
        arrows.forEach(a => a.click());
        try {
            await settled();
            const bad = [];
            for (const id of [IDS[4], IDS[7], IDS[0], IDS[8]]) {
                await go(id);
                const m = misplaced(id);
                if (m) bad.push(m);
            }
            assert.deepEqual(bad, []);
        }
        finally { arrows.forEach(a => a.click()); }
        await settled();
    });

    it("the bar is away while Zotero's Settings search is on, and works after it", async function () {
        const box = pw.document.getElementById("prefs-search");
        box.value = "relevance";
        await pw.Zotero_Preferences._search("relevance");
        try { assert.equal(rect(nav()).height, 0, "Zotero's search hides the bar (no-highlight)"); }
        finally {
            box.value = "";
            await pw.Zotero_Preferences._search("");
        }
        await pw.Zotero_Preferences.navigateToPane(paneID);
        await wvT.waitFor(() => rect(nav()).height > 10, 5000);
        await settled();
        await go(IDS[4]);
        assert.equal(misplaced(IDS[4]), "");
    });

    it("Zotero's own jump into the pane (navigateToPane's scrollTo)", async function () {
        const bad = [];
        for (const sel of ["#wv-sec-feeds", "#wv-sec-bookmarks > .wv-tophead"]) {
            await pw.Zotero_Preferences.navigateToPane(paneID, { scrollTo: sel });
            await settled();
            const id = sel.slice(1).split(" ")[0];
            const gap = rect(head(id)).top - rect(nav()).bottom;
            if (!(gap >= 0 && gap <= 40)) bad.push(`${sel}: header ${gap.toFixed(1)} px from the bar's bottom`);
        }
        assert.deepEqual(bad, []);
    });
});
