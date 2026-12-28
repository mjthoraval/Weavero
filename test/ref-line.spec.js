// A paper in a list, drawn the same everywhere (modules/ref-line.ts, refline148; MJT 2026-12-26 12:47, "Decide a better way
// to display references, in a more uniform way across the plugin depending on the space available"). The rows are the real
// ones (cited-by.ts _wvCbOnlineRow, refs.ts _wvRefsSecRow) on INVENTED papers, in boxes of the item pane's widths.
/* global describe, it, before, after, assert, Zotero, wvT */
describe("a reference in a list (ref-line)", function () {
    this.timeout(60000);
    let win, doc, wv, box;
    const made = [];
    const JOURNAL = "Journal of Invented Flows and Interfacial Phenomena in Small Containers";
    const LONG = "Scaling laws for the contact time of bouncing drops on soft and textured substrates at moderate Reynolds numbers, a study in many more words than two lines hold";
    const item = async (type, fields, names, kind = "author") => {
        const it = new Zotero.Item(type);
        it.libraryID = Zotero.Libraries.userLibraryID;
        for (const k of Object.keys(fields)) it.setField(k, fields[k]);
        it.setCreators(names.map((n) => ({ firstName: "Mette-Jane", lastName: n, creatorType: kind })));
        await it.saveTx();
        made.push(it);
        return it;
    };
    const row = (it, hit = {}, text = "[7] A printed reference, Nowhere 1 (2001).") => {
        wv._wvRefsSecRow(box, doc, { wvLib: true, itemID: it ? it.id : 0, _window: win, tabID: null, type: "pdf" },
            { i: 0, shown: true, entry: { text, label: "[7]", rects: [] }, hit: it ? { ids: [it.id], how: "doi", pdf: false, away: null, others: 0, ...hit } : null }, [], new Set(), []);
        return box.lastElementChild;
    };
    const tx = (r) => r.querySelector(".wv-refs-sec-text");
    const high = (el) => el.getBoundingClientRect().height;

    before(async function () {
        win = Zotero.getMainWindow();
        doc = win.document;
        wv = wvT.plugin();
        for (const m of ["_wvRefsSecRow", "_wvCbOnlineRow", "_wvCbSecInit"]) wvT.method(m);
        box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        box.style.cssText = "position: fixed; inset-block-start: 40px; inset-inline-start: 40px; z-index: 9999; font-size: 13px; line-height: 16px; background: var(--material-sidepane)";
        doc.documentElement.appendChild(box);
        wv._wvCbSecInit({ body: box, doc, refresh() {} });
    });
    after(async function () {
        if (box) { wv._wvCbSecDestroy({ body: box }); box.remove(); }
        for (const it of made) await it.eraseTx();
    });

    it("one of yours: its number, who and when, the title; then the journal, volume, issue and pages; each kind of item says where it is", async function () {
        const two = await item("journalArticle", { title: "Floating <i>drops</i>", date: "2025-03", publicationTitle: "Lett. Films", volume: "70", issue: "11", pages: "45-67" }, ["Rosby", "Quennell"]);
        const r = row(two);
        assert.equal(tx(r).textContent, "[7] Rosby and Quennell 2025 Floating drops Lett. Films 70 (11), 45–67");
        assert.equal(tx(r).querySelector(".wv-ref-title i").textContent, "drops");
        assert.equal(win.getComputedStyle(tx(r).querySelector(".wv-ref-pub")).fontStyle, "italic");
        assert.equal(win.getComputedStyle(tx(r).querySelector(".wv-ref-nums")).fontStyle, "normal");
        const where = async (type, fields) => { const w = tx(row(await item(type, { title: "WV-TEST", ...fields }, ["Rosby"]))).querySelector(".wv-ref-where"); return w ? w.textContent + (w.querySelector("[data-journal]") ? " *" : "") : null; };
        assert.equal(await where("book", { publisher: "Invented University Press", volume: "2" }), "Invented University Press");
        assert.equal(await where("bookSection", { bookTitle: "Handbook of Drops", publisher: "Invented University Press", pages: "10-20" }), "Handbook of Drops, 10–20");
        assert.equal(await where("thesis", { university: "University of Nowhere" }), "University of Nowhere");
        assert.equal(await where("preprint", { repository: "arXiv", archiveID: "arXiv:2601.01234" }), "arXiv:2601.01234");
        assert.equal(await where("preprint", { repository: "SSRN", archiveID: "4512345" }), "SSRN 4512345");
        assert.isNull(await where("journalArticle", {}), "nothing known: no line");
    });

    it("not surely one of yours, or none: as the paper prints it, no field guessed", async function () {
        const it = await item("journalArticle", { title: "Floating drops", date: "2025", publicationTitle: "Lett. Films" }, ["Rosby"]);
        for (const r of [row(it, { amb: [it.id] }), row(it, { book: true }), row(null)]) {
            assert.equal(tx(r).textContent, "[7] A printed reference, Nowhere 1 (2001).");
            assert.equal(win.getComputedStyle(r.querySelector(".wv-ref-what")).getPropertyValue("-webkit-line-clamp"), "3");
        }
    });

    // rowform357 (MJT 2026-12-27, "Why use different formattinf for papers in my library or not?", "Only show the data that you are sure of").
    it("a printed reference has the form of one of yours as far as its parts are sure: whole; its title, then the rest as printed; the text after its authors; the text whole", function () {
        box.style.width = "330px";
        const at = (text) => {
            const r = row(null, {}, "[7] " + text), t = tx(r), q = (s) => { const e = t.querySelector(s); return e ? e.textContent : null; };
            assert.equal(q(".wv-refs-sec-label"), "[7]", text);
            assert.equal(r.getAttribute("title").split("\n")[0], "[7] " + text, "the tooltip: the whole printed text");
            return [q(".wv-ref-who"), q(".wv-ref-title"), q(".wv-ref-where")];
        };
        const T = "Floating drops on a soft film";
        assert.deepEqual(at("O. Rosby, A. Quennell, and P. Hollis, " + T + ". J. Fluid Mech. 12 (3), 45-67 (2008)."), ["Rosby et al. 2008", T, "J. Fluid Mech. 12 (3), 45\u201367"]);
        assert.equal(win.getComputedStyle(box.lastElementChild.querySelector(".wv-ref-pub")).fontStyle, "italic");
        assert.deepEqual(at("Rosby, O. & Quennell, A. (2008b). " + T + ". Invented University Press."), ["Rosby and Quennell 2008b", T, "Invented University Press."]);
        assert.equal(win.getComputedStyle(box.lastElementChild.querySelector(".wv-ref-pub")).fontStyle, "normal", "as printed: no journal is said");
        assert.deepEqual(at("Rosby O, Quennell A, Hollis P. " + T + ". In Proceedings of the 4th Workshop on Films, 2008."), ["Rosby et al. 2008", T + ". In Proceedings of the 4th Workshop on Films, 2008.", null]);
        const whole = "Rosby, O., Weather Group, Drops on a film, Invented Press, 2008.";
        assert.deepEqual(at(whole), ["Rosby 2008", whole, null]);
        assert.deepEqual(at("See the report of the Invented Group, parts 2 and 3."), [null, null, null]);
        for (const ink of ["", "rgb(255, 255, 255)"]) {
            const r = box.children[box.children.length - 2], css = (s, p = "color") => win.getComputedStyle(r.querySelector(s))[p], fill = (s) => css(s, "webkitTextFillColor");
            if (ink) { r.style.color = ink; assert.equal(css(".wv-ref-who"), ink, "a row in another color"); }
            assert.equal(fill(".wv-ref-what"), css(".wv-ref-title"), "the \u2026 of a cut line has the color of the words before it");
            for (const s of [".wv-ref-who", ".wv-ref-title", ".wv-refs-sec-label"]) assert.equal(fill(s), css(s), "drawn in its own color: " + s);
            assert.notEqual(css(".wv-ref-who"), css(".wv-ref-title"));
            assert.equal(css(".wv-ref-who"), css(".wv-refs-sec-text"), "who and when, and the number, in the row's own color");
            assert.equal(css(".wv-refs-sec-label"), css(".wv-refs-sec-text"));
        }
    });

    it("in 230 to 520 px: the title on two lines at most, the journal alone shortened, the numbers whole", async function () {
        const it = await item("journalArticle", { title: LONG, date: "2010", publicationTitle: JOURNAL, volume: "655", issue: "2", pages: "1012-1038" }, ["Hollis", "Quennell", "Rosby"]);
        const short = await item("journalArticle", { title: "Floating drops", date: "2025", publicationTitle: "Lett. Films", volume: "70" }, ["Rosby"]);
        for (const w of [230, 290, 520]) {
            box.style.width = w + "px";
            const r = row(it), what = r.querySelector(".wv-ref-what"), where = r.querySelector(".wv-ref-where"), pub = r.querySelector(".wv-ref-pub"), nums = r.querySelector(".wv-ref-nums");
            const said = w + " px: ";
            assert.approximately(high(what), 32, 1, said + "two lines");
            assert.approximately(high(where), 16, 1, said + "one line under them");
            assert.isAtLeast(where.getBoundingClientRect().top, what.getBoundingClientRect().bottom - 0.5, said + "under");
            assert.isAtMost(nums.scrollWidth, nums.clientWidth + 1, said + "the numbers whole");
            assert.isAtMost(nums.getBoundingClientRect().right, tx(r).getBoundingClientRect().right + 0.5, said + "in the row");
            if (w < 400) assert.isAbove(pub.scrollWidth, pub.clientWidth, said + "the journal shortened");
            assert.approximately(high(row(short)), 40, 1, said + "a short title: two lines in all");
        }
    });

    it("a publication by name in 230 px: the times cited on a line of their own, under the page numbers and never beside them, which are whole", async function () {
        for (const m of ["_wvPeopleLoad", "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleWorkInfo", "_wvPeopleWorkRow"]) wvT.method(m);
        await wv._wvPeopleLoad();
        // The rows' styles come with the Researchers tab.
        wv._wvPeopleTabOpen(win, {});
        const list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        list.className = "wv-pp-wlist";
        try {
            box.style.width = "230px";
            box.appendChild(list);
            const work = { id: "W5", doi: "10.5555/wv-ref-line-5", title: LONG, year: 2024, venue: JOURNAL, authors: ["Mette-Jane Thoranel", "Ada Ulverton", "B. Two"], nAuthors: 3, type: "journalArticle", volume: "655", issue: "2", pages: "1012-1038", cited: 1027 };
            wv._wvPeopleWorkRow(win, list, wv._wvPeopleWorkInfo(work, null));
            const r = list.lastElementChild, rect = (s) => r.querySelector(s).getBoundingClientRect(), nums = r.querySelector(".wv-ref-nums"), cited = r.querySelector(".wv-pp-wcited");
            assert.equal(nums.textContent.trim(), "655 (2), 1012\u20131038");
            assert.isAtMost(nums.scrollWidth, nums.clientWidth + 1, "the numbers whole");
            assert.isAtMost(rect(".wv-ref-nums").right, r.getBoundingClientRect().right + 0.5, "in the row");
            assert.include(cited.textContent.replace(/[^\d]/g, ""), "1027");
            assert.isAtLeast(rect(".wv-pp-wcited").top, rect(".wv-ref-where").bottom - 0.5, "under the journal's line");
            assert.approximately(rect(".wv-pp-wcited").left, rect(".wv-ref-where").left, 0.5, "where the text starts");
            assert.approximately(rect(".wv-ref-what").height, 32, 1, "the title keeps its two lines");
        }
        finally { list.remove(); wv._wvPeopleTabClose(win); }
    });

    it("the dot of a selected publication shows on the blue row: a ring around it, and no dot takes the look of the empty ring", async function () {
        for (const m of ["_wvPeopleLoad", "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleWorkInfo", "_wvPeopleWorkRow", "_wvPeoplePaneLatestRow"]) wvT.method(m);
        await wv._wvPeopleLoad();
        wv._wvPeopleTabOpen(win, {});
        const css = (e) => win.getComputedStyle(e), NONE = "rgba(0, 0, 0, 0)";
        try {
            for (const cls of ["wv-pp-wlist", "wv-pp-wkblock"]) {
                const list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                list.className = cls;
                box.replaceChildren(list);
                const w = { id: "W6", doi: "", title: LONG, year: 2024, venue: JOURNAL, authors: ["Mette-Jane Thoranel"], nAuthors: 1, type: "journalArticle", volume: "655", issue: "2", pages: "5", cited: 3 }, r = wv._wvPeopleWorkInfo(w, null);
                if (cls === "wv-pp-wlist") wv._wvPeopleWorkRow(win, list, r);
                else wv._wvPeoplePaneLatestRow(win, list, { title: w.title, year: w.year, venue: w.venue, ids: [], r, workId: w.id, item: null, w });
                const row = list.querySelector(".wv-pp-work, .wv-pp-wklatest"), mark = row.querySelector(".wv-pp-wmark"), look = {};
                assert.isOk(mark, cls + ": a dot");
                const rest = css(mark.querySelector("svg")).boxShadow;
                assert.strictEqual(rest, "none", cls + ": no ring at rest");
                row.setAttribute("aria-selected", "true");
                // A real focus matches :focus-within in the active window only, which a runner's need not be.
                win.InspectorUtils.addPseudoClassLock(list, ":focus-within");
                assert.isTrue(list.matches(":focus-within"), cls + ": the keys");
                const back = css(row).backgroundColor, ink = css(row).color;
                assert.notInclude([NONE, ink], back, cls + ": the row is filled");
                for (const kind of ["pdf", "nopdf", "web"]) {
                    mark.setAttribute("data-wv-refs-kind", kind);
                    look[kind] = css(mark).color;
                    assert.notStrictEqual(look[kind], back, cls + ", " + kind + ": not the row's own color");
                    const ring = css(mark.querySelector("svg")).boxShadow;
                    if (kind === "web") assert.deepEqual([ring, look[kind]], ["none", ink], cls + ": the empty ring in the text's color");
                    else assert.include(ring, ink, cls + ", " + kind + ": a ring in the text's color");
                }
                // The accent is the system's, and need not be blue here: that blue, told from the dot by itself.
                assert.notStrictEqual(look.nopdf, "rgb(64, 114, 229)", cls + ": darker than Zotero's blue row");
            }
        }
        finally { box.replaceChildren(); wv._wvPeopleTabClose(win); }
    });

    it("the marks and the words found stay where the title is", async function () {
        box.style.width = "290px";
        const work = { id: "W7", doi: "10.5555/wv-ref-line", title: "Floating drops", authors: ["Mette-Jane van der Thoranel", "B. Two", "C. Three"], year: "2025", pub: "Lett. Films" };
        const r = wv._wvCbOnlineRow(box, work, { doc, ctx: null, words: ["films", "thoranel"] }, null);
        assert.equal(tx(r).textContent, "van der Thoranel et al. 2025 Floating drops Lett. Films");
        assert.deepEqual(Array.from(r.querySelectorAll("mark.wv-lf-hl")).map((m) => m.textContent), ["Thoranel", "Films"]);
        assert.include(r.getAttribute("title"), "B. Two, C. Three 2025. Floating drops. Lett. Films", "the tooltip: every author it had");
    });
});
