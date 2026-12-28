/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Researchers: the "Suggested links" queue (the Nodus study's idea 1, approved by
// MJT 2026-11-26), drawn as pictures since MJT 2026-12-02 ("Make the suggested
// links into a more intuitive graphical design"). Contracts:
//  - every link a source SUGGESTED that the user has neither kept nor rejected, for
//    all researchers; a link a source confirmed (ORCID, theses.fr, IdRef), or one
//    the user chose or rejected, is not asked about;
//  - a count on the side's button; in the centre pane one picture per researcher in
//    the family tree's cards: the suggested advisors above, the researcher in the
//    middle, the suggested students below; a suggested card is dashed and carries
//    its sources (their dates in the tooltips) and Keep / Reject; an advisor already
//    settled stands beside a suggested one, solid, without buttons; the edge says
//    the kind and the years;
//  - Keep and Reject act at once and only that card goes; K and R do the same on the
//    card that has the focus, which then moves to the next card; the researcher's
//    card opens the page, whose Back arrow comes back to the queue;
//  - many students wrap into rows; at a narrow width one column, nothing overflows.
// The layout itself (rows, wrap, edges): test/unit/people-suggest.unit.ts.

describe("Weavero — Researchers: the Suggested links queue", function () {
    this.timeout(60000);
    let wv, lib, win;
    const recs = {};
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const cards = () => qa(".wv-pp-sl-pic .wv-pp-lt-card[data-wv-pp-sl='suggested']");
    const cardOf = (value) => cards().find((c) => c.getAttribute("data-value") === value);
    const rect = (el) => el.getBoundingClientRect();
    const line = (fact, value, source, status, extra) => Object.assign({ fact, value, source, status }, extra || {});
    // The invented students of the wrap tests.
    const MANY = ["Abel Tarn", "Bea Unwin", "Cal Voss", "Dee Wren", "Eli Yarrow", "Fay Zell", "Gus Arden"];

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPeopleRenderQueue", "_wvPeopleFactAct", "_wvPeopleCreate", "_wvLtSuggestPicture", "_wvLtCardBox"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        recs.A = await wv._wvPeopleCreate("Saubrel", "Aldwin");
        recs.A.lines.push(
            line("link.advisor", "Jarrit Snoevik", "openalex", "suggested", { years: "2008–2011", date: "2026-11-20" }),
            line("link.advisor", "Jarrit Snoevik", "wikidata", "suggested", { date: "2026-11-21" }),
            // A co-advisor a source confirmed (an invented name): not asked about, drawn beside the suggested advisor.
            line("link.coadvisor", "Ines Vallat", "thesesfr", "confirmed"),
            line("link.student", "Virgor Thiévrol", "wikidata", "suggested"));
        recs.B = await wv._wvPeopleCreate("Lostrel", "Dorvin");
        recs.B.lines.push(line("link.advisor", "Sievert Grosswind", "thesesfr", "confirmed"));
        recs.C = await wv._wvPeopleCreate("Birrel", "Jamis");
        recs.C.lines.push(line("link.advisor", "Hobart Stonnel", "openalex", "rejected"));
        recs.D = await wv._wvPeopleCreate("Thoranel", "Mette-Jane");
        recs.D.lines.push(line("link.lab", "Cristan Josserel", "me", "chosen"));
        // Dates (idea 2): Saubrel's PhD 2005, his advisor's (Snoevik) 2008 -- not before; the
        // advisor link's years 2008-2011 do not hold 2005. Snoevik's own record names Saubrel
        // as a student (confirmed, so not in the queue): the same pair, one issue.
        recs.A.lines.push(line("phd.year", "2005", "me", "chosen"));
        recs.E = await wv._wvPeopleCreate("Snoevik", "Jarrit");
        recs.E.lines.push(line("phd.year", "2008", "me", "chosen"), line("link.student", "Aldwin Saubrel", "thesesfr", "confirmed"));
        // A rejected link is not checked: Birrel (2010) and Stonnel (2020) would clash.
        recs.C.lines.push(line("phd.year", "2010", "me", "chosen"));
        recs.F = await wv._wvPeopleCreate("Stonnel", "Hobart");
        recs.F.lines.push(line("phd.year", "2020", "me", "chosen"));
        await wv._wvPeopleSave(Object.values(recs));
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.filter = "all"; v.view = "table";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => q("[data-wv-pp-act='queue']"), 8000), "the button");
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of ["people.sort", "people.show", "people.filters"]) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the queue holds the suggested links only: not the confirmed, the chosen or the rejected", function () {
        const items = lib.wvPpLinkQueue(wv._wvPeopleAllSync());
        assert.deepEqual(items.map((i) => [i.rec.last, i.fact, i.value]), [["Saubrel", "link.advisor", "Jarrit Snoevik"], ["Saubrel", "link.student", "Virgor Thiévrol"]]);
        assert.lengthOf(items[0].lines, 2, "both sources of the advisor link");
        assert.strictEqual(items[0].years, "2008–2011");
        assert.strictEqual(q("[data-wv-pp-act='queue']").getAttribute("data-count"), "2", "the count on the button");
    });

    it("date checks: an advisor's PhD not before the student's, a link's years without the PhD; a pair once; a rejected link not checked", function () {
        const issues = lib.wvPpDateChecks(wv._wvPeopleAllSync());
        assert.deepEqual(issues.map((i) => [i.kind, i.rec.last, i.value]).sort(), [["advisor", "Saubrel", "Jarrit Snoevik"], ["years", "Saubrel", "Jarrit Snoevik"]]);
        const adv = issues.find((i) => i.kind === "advisor");
        assert.strictEqual(adv.other.id, recs.E.id, "the advisor's record found");
        assert.deepEqual([adv.year, adv.otherYear], [2005, 2008]);
    });

    it("one picture per researcher: the suggested advisor above, the researcher in the middle, the suggested student below", async function () {
        q("[data-wv-pp-act='queue']").click();
        assert.isOk(await wvT.waitFor(() => (cards().length === 2 ? true : null), 4000, 30), "two suggested cards");
        assert.deepEqual(qa(".wv-pp-sl-group").map((g) => g.getAttribute("data-wv-pp-person")), [recs.A.id], "one picture, Saubrel's");
        const me = q(".wv-pp-sl-group .wv-pp-lt-card[data-wv-pp-node='self']");
        const adv = cardOf("Jarrit Snoevik"), stu = cardOf("Virgor Thiévrol");
        assert.isOk(me && adv && stu, "the researcher's card and the two suggested ones");
        assert.strictEqual(me.getAttribute("data-wv-pp-person"), recs.A.id);
        assert.deepEqual([adv.getAttribute("data-wv-pp-fact"), adv.getAttribute("data-wv-pp-node")], ["link.advisor", "advisor"]);
        assert.deepEqual([stu.getAttribute("data-wv-pp-fact"), stu.getAttribute("data-wv-pp-node")], ["link.student", "student"]);
        assert.isAtMost(rect(adv).bottom, rect(me).top, "the advisor above the researcher");
        assert.isAtLeast(rect(stu).top, rect(me).bottom, "the student below");
        // The advisor has a record in Researchers: the tree's own mark for it.
        assert.strictEqual(adv.getAttribute("data-people"), "true");
        assert.strictEqual(stu.getAttribute("data-people"), "false");
        // The question the list asked is the card's accessible name.
        const name = adv.getAttribute("aria-label");
        assert.include(name, "Jarrit Snoevik");
        assert.include(name, "Aldwin Saubrel");
        // The kind and the years on the edge, beside the card, as the tree writes them.
        const labelOf = (c) => qa(".wv-pp-sl-pic .wv-pp-lt-elabel").find((t) => t.getAttribute("data-wv-sl-for") === c.getAttribute("data-wv-sl-key"));
        assert.include(labelOf(adv).textContent, "2008–2011");
        assert.isOk(labelOf(stu), "the student's edge has its label too");
        const chips = Array.from(adv.querySelectorAll(".wv-pp-src"));
        assert.deepEqual(chips.map((c) => c.getAttribute("data-source")), ["openalex", "wikidata"]);
        assert.include(chips[0].getAttribute("title"), "2026-11-20");
        // Keep and Reject on the card, named for a screen reader and in the tooltip.
        for (const c of [adv, stu]) {
            const bs = Array.from(c.querySelectorAll("button[data-wv-pp-do]"));
            assert.deepEqual(bs.map((b) => b.getAttribute("data-wv-pp-do")), ["keep", "reject"]);
            for (const b of bs) assert.isOk(b.getAttribute("aria-label") && b.getAttribute("aria-label") === b.getAttribute("title"), "a button's words");
            assert.strictEqual(c.getAttribute("tabindex"), "0", "a suggested card takes the keyboard");
        }
        // A suggested card is dashed; the co-advisor a source confirmed stands in the advisor's row, solid, with no button.
        const kept = q(".wv-pp-sl-pic .wv-pp-lt-card[data-wv-pp-sl='kept']");
        assert.isOk(kept, "the settled co-advisor, for context");
        assert.strictEqual(win.getComputedStyle(adv).borderTopStyle, "dashed");
        assert.strictEqual(win.getComputedStyle(stu).borderTopStyle, "dashed");
        assert.strictEqual(win.getComputedStyle(kept).borderTopStyle, "solid");
        assert.isNull(kept.querySelector("[data-wv-pp-do]"), "nothing to answer on a settled link");
        assert.strictEqual(Math.round(rect(kept).top), Math.round(rect(adv).top), "in the advisors' row");
        assert.lengthOf(qa(".wv-pp-sl-pic path.wv-pp-lt-edge"), 3, "an edge per card");
        // Nothing past the centre's width.
        const main = q(".wv-pp-main");
        assert.isAtMost(main.scrollWidth, main.clientWidth, "no horizontal scroll");
        // The dates to check, above the pictures, each with both years in its words.
        const box = q("[data-wv-pp-queue] .wv-pp-dateissues");
        assert.isOk(box, "the dates box");
        assert.strictEqual(box.getAttribute("data-wv-pp-dates"), "2");
        const text = box.querySelector(".wv-pp-dateissue[data-kind='advisor']").textContent;
        assert.include(text, "2008");
        assert.include(text, "2005");
        assert.notInclude(text, "2,008", "years not grouped as numbers");
        assert.isOk(box.compareDocumentPosition(q(".wv-pp-sl-list")) & win.Node.DOCUMENT_POSITION_FOLLOWING, "the dates first");
    });

    it("a date issue opens the record; the record's Links card says it too", async function () {
        q("[data-wv-pp-queue] .wv-pp-dateissue[data-kind='advisor']").click();
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + recs.A.id + "']") ? true : null), 4000, 30), "Saubrel's page");
        assert.isOk(q("[data-wv-pp-sec='links'] .wv-pp-dateissues"), "in his Links card");
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-queue]") ? true : null), 4000, 30), "back to the queue");
    });

    it("Keep: the link is the user's, only its card goes, the count follows", async function () {
        cardOf("Jarrit Snoevik").querySelector("[data-wv-pp-do='keep']").click();
        assert.isOk(await wvT.waitFor(() => (cards().length === 1 ? true : null), 4000, 30), "one suggested card left");
        const st = wv._wvPeopleGetRec(recs.A.id).lines.filter((l) => l.fact === "link.advisor").map((l) => l.status);
        assert.deepEqual(st, ["chosen", "chosen"]);
        assert.strictEqual(q("[data-wv-pp-act='queue']").getAttribute("data-count"), "1");
        assert.isOk(cardOf("Virgor Thiévrol"), "the student's card stays");
        assert.lengthOf(qa(".wv-pp-sl-group"), 1, "and the researcher's picture with it");
        // No advisor is asked about any more: the settled ones are not drawn beside a student.
        assert.lengthOf(qa(".wv-pp-sl-pic .wv-pp-lt-card[data-wv-pp-sl='kept']"), 0);
    });

    it("the researcher's card opens the page; its Back arrow comes back to the queue", async function () {
        q(".wv-pp-sl-group .wv-pp-lt-card[data-wv-pp-node='self']").click();
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + recs.A.id + "']") ? true : null), 4000, 30), "Saubrel's page");
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-queue]") && cards().length === 1 ? true : null), 4000, 30), "the queue again");
    });

    it("R on the card that has the focus rejects it; the last answer empties the screen, the keyboard on Back", async function () {
        const c = cards()[0];
        c.focus();
        assert.strictEqual(win.document.activeElement, c, "the card takes the focus");
        c.dispatchEvent(new win.KeyboardEvent("keydown", { key: "r", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (cards().length === 0 && q("[data-wv-pp-queue] .wv-pp-hint") ? true : null), 4000, 30), "the empty queue");
        assert.deepEqual(wv._wvPeopleGetRec(recs.A.id).lines.filter((l) => l.fact === "link.student").map((l) => l.status), ["rejected"]);
        assert.strictEqual(q("[data-wv-pp-act='queue']").getAttribute("data-count"), "0");
        assert.lengthOf(qa(".wv-pp-sl-group"), 0, "a researcher with no suggestion left has no picture");
        assert.strictEqual(win.document.activeElement, q("[data-wv-pp-act='queue-back']"), "the keyboard is not lost");
        q("[data-wv-pp-act='queue-back']").click();
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-table") ? true : null), 4000, 30), "back to the table");
    });

    /** Seven suggested students of one invented researcher, their cards on screen. Made anew at each call: what an
     *  earlier case or try left would count too (28 Dec 2026: 14 links at a second try, so no retry could pass). */
    async function sevenCards() {
        if (recs.G) await wv._wvPeopleRemove(recs.G.id);
        recs.G = await wv._wvPeopleCreate("Quenby", "Orla");
        recs.G.lines.push(...MANY.map((n) => line("link.student", n, "wikidata", "suggested")));
        await wv._wvPeopleSave([recs.G]);
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-act='queue']") && q("[data-wv-pp-act='queue']").getAttribute("data-count") === "7" ? true : null), 4000, 30), "seven links to review");
        q("[data-wv-pp-act='queue']").click();
        assert.isOk(await wvT.waitFor(() => (cards().length === 7 ? true : null), 4000, 30), "seven cards");
    }

    it("many students wrap into rows; at a narrow width one column, and nothing overflows", async function () {
        await sevenCards();
        // The cards per row, top to bottom.
        const rows = () => {
            const by = new Map();
            for (const c of cards()) { const t = Math.round(rect(c).top); by.set(t, (by.get(t) || 0) + 1); }
            return Array.from(by.keys()).sort((a, b) => a - b).map((t) => by.get(t));
        };
        const inside = () => {
            const b = rect(q(".wv-pp-sl-list"));
            return qa(".wv-pp-sl-pic .wv-pp-lt-card").every((c) => rect(c).left >= b.left - 0.5 && rect(c).right <= b.right + 0.5);
        };
        const wide = rows();
        assert.strictEqual(wide.reduce((s, n) => s + n, 0), 7);
        assert.isAtMost(Math.max(...wide), 4, "never more than four cards in a row");
        assert.isTrue(inside(), "every card inside the column: " + JSON.stringify(wide));
        const me = q(".wv-pp-sl-group .wv-pp-lt-card[data-wv-pp-node='self']");
        for (const c of cards()) assert.isAtLeast(rect(c).top, rect(me).bottom, "every student below the researcher");
        // A narrow centre: the pictures follow its width (a ResizeObserver), one card per row.
        // A redraw of the tab puts a new centre in its place, as wide as before: the one shown is narrowed
        // (red once on Windows and once on Linux, both on Zotero 11, 2026-12-27/28).
        const NARROW = "0 0 300px";
        const narrow = () => { const m = q(".wv-pp-main"); if (m.style.flex !== NARROW) m.style.flex = NARROW; return m; };
        try {
            assert.isOk(await wvT.waitFor(() => { narrow(); return rows().length === 7 ? true : null; }, 4000, 30), "one column at 300 px: " + JSON.stringify(rows()));
            const main = q(".wv-pp-main");
            assert.isTrue(inside(), "every card inside the narrow column");
            assert.isAtMost(main.scrollWidth, main.clientWidth, "no horizontal scroll at 300 px");
            assert.isAtMost(rect(cards()[0]).width, 300, "a card no wider than the room");
        }
        finally { q(".wv-pp-main").style.flex = ""; }
        assert.isOk(await wvT.waitFor(() => (rows().join() === wide.join() ? true : null), 4000, 30), "wide again: " + JSON.stringify(rows()));
    });

    it("K keeps the card that has the focus; the keyboard is on the next card and the screen has not moved", async function () {
        await sevenCards();
        const main = q(".wv-pp-main");
        const first = cardOf(MANY[0]);
        first.focus();
        const top = main.scrollTop;
        first.dispatchEvent(new win.KeyboardEvent("keydown", { key: "k", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (cards().length === 6 ? true : null), 4000, 30), "six cards left");
        assert.deepEqual(wv._wvPeopleGetRec(recs.G.id).lines.filter((l) => l.value === MANY[0]).map((l) => l.status), ["chosen"]);
        const ae = win.document.activeElement;
        assert.strictEqual(ae && ae.getAttribute("data-value"), MANY[1], "the focus on the next card");
        assert.strictEqual(q(".wv-pp-main").scrollTop, top, "the scroll position kept");
        // The letter alone is the answer: with Ctrl, Alt or Cmd held it is some other shortcut's key.
        ae.dispatchEvent(new win.KeyboardEvent("keydown", { key: "r", ctrlKey: true, bubbles: true, cancelable: true }));
        await wvT.sleep(60);
        assert.lengthOf(cards(), 6, "Ctrl+R answers nothing");
        // A key held down: its repeats land on the card the focus moved to, and answer nothing
        // (each card gets its own press). Before the guard the repeat kept this second card.
        const held = win.document.activeElement;
        assert.strictEqual(held && held.getAttribute("data-value"), MANY[1], "the focus still on the second card");
        for (const key of ["k", "r"]) held.dispatchEvent(new win.KeyboardEvent("keydown", { key, repeat: true, bubbles: true, cancelable: true }));
        await wvT.sleep(60);
        assert.lengthOf(cards(), 6, "a repeated K or R answers nothing");
        assert.isFalse(held.hasAttribute("data-wv-sl-done"), "the card not marked as answered");
        assert.deepEqual(wv._wvPeopleGetRec(recs.G.id).lines.filter((l) => l.value === MANY[1]).map((l) => l.status), ["suggested"], "nothing written for it");
    });

    // The sources' chips in a card's foot: never under Zotero's smallest text (11 px). At the
    // card's 12 px the chips' 0.85em gave 10.2 px, on a screen with no zoom of its own.
    it("a suggested card's source chips are drawn at 11 px or more", function () {
        const chips = qa(".wv-pp-sl-pic .wv-pp-lt-card[data-wv-pp-sl='suggested'] .wv-pp-lt-foot .wv-pp-src");
        assert.isAbove(chips.length, 0, "chips on the cards");
        for (const c of chips) assert.isAtLeast(parseFloat(win.getComputedStyle(c).fontSize), 11, "a chip's size: " + c.textContent);
        // The foot still fits its card: the chips shrink before Keep / Reject do.
        for (const card of cards()) {
            const foot = card.querySelector(".wv-pp-lt-foot");
            const acts = card.querySelector(".wv-pp-sl-acts");
            assert.isAtMost(rect(acts).right, rect(card).right + 0.5, "Keep / Reject inside the card");
            assert.isAtMost(foot.scrollWidth, foot.clientWidth + 1, "the foot not overflowing");
        }
    });
});
