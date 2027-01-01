/* global describe, it, before, beforeEach, after, assert, Zotero, PathUtils, IOUtils, wvT */

// The page of the Library Overview tab (src/modules/libover-view.ts), its bar (libover-bar.ts), its item types (libover-kinds.ts), the legend of its
// years (libover-legend.ts) and its lists (libover-lists.ts): where the parts are, what a click on a row does to the others, what is chosen, the
// order and the length of a list, the pointer that changes nothing. The years: libover-chart.spec.js; the
// tab and its menus: libover.spec.js; the counting: test/unit/libover-count.unit.ts.
//
// A review among the articles, an annotated paper and the marks they leave; Back and Forward; a line moved.
//
// The fixture, invented: a collection of 6 papers with two collections in it. By author: Rin Okuwa 4 (first of 2, last of 2; alone on one), Ada
// Vexholm 4 (first of 3, last of 1; alone on one), Mette Thoranel 1; one paper without an author. In "Wv Rim Letters" 3, "Wv Foam Physics" 2; one book.
describe("Weavero — the page of the Library Overview", function () {
    this.timeout(120000);
    let wv, win, coll, near, far, items = [];
    const user = () => Zotero.Libraries.userLibraryID, view = () => wv._wvLoViewOf(win), box = () => view().box, $ = (s) => box().querySelector(s), $$ = (s) => Array.from(box().querySelectorAll(s));
    const list = (l) => $('.wv-lo-list[data-wv-lo-group="' + l + '"]'), rows = (l) => Array.from(list(l).querySelectorAll(".wv-lo-row"));
    const name = (r) => r.querySelector(".wv-lo-name").textContent, row = (l, n) => { const r = rows(l).find((x) => name(x) === n); assert.isOk(r, "the row " + n); return r; };
    /** The rows of a list as "name number", what they say of the whole after it. */
    const said = (l) => rows(l).map((r) => name(r) + " " + r.querySelector(".wv-lo-n").textContent.replace(/[\u2068\u2069]/g, ""));
    const click = (el, o = {}) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
    /** How many papers the bar says there are. */
    const count = () => $(".wv-lo-count > [role=status]").textContent.replace(/[\u2068\u2069]/g, "");
    /** The page as in a window of that size, whatever the one of the runner is: 108 px of it are over and under the page's body. */
    const roomy = async (w, h) => {
        Object.assign(box().style, w ? { minWidth: w + "px", maxWidth: w + "px", minHeight: h - 67 + "px", maxHeight: h - 67 + "px" } : { minWidth: "", maxWidth: "", minHeight: "", maxHeight: "" });
        if (!w) return;
        assert.isOk(await wvT.waitFor(() => box().clientWidth === w && /** @type {any} */ (view()).drawn.box === w && Math.abs(/** @type {any} */ (view()).drawn.body - (h - 108)) < 8, 8000, 30), "a page of " + w + " x " + h + ": " + JSON.stringify([/** @type {any} */ (view()).drawn, box().clientHeight]));
    };
    /** The page's letters a little larger, until the tiles of the list `l` are under its name: in a page of one width it is the computer's letters
     *  that decide (GitHub's Windows, 2027-01-01: narrower, the tiles beside the name at 900 px). The size goes back after each case. */
    const underName = (l) => {
        const was = parseFloat(win.getComputedStyle(box()).fontSize), there = () => !!list(l).querySelector(".wv-lo-cap > .wv-lo-tiles");
        for (let i = 1; i <= 12 && !there(); i++) { box().style.fontSize = was + i / 4 + "px"; view().relook({}); }
        assert.isTrue(there(), "under the name of " + l + ", letters of " + was + " px made " + (box().style.fontSize || "no larger"));
    };
    const chips = () => $$(".wv-lo-line [data-wv-said]").map((c) => c.querySelector(".wv-chip-value").textContent + (c.hasAttribute("data-excluded") ? " hidden" : ""));
    const shown = () => count().replace(/ papers?.*$/, ""), chip = (g, k) => $(g === "type" || g === "todo" ? '.wv-lo-kinds [data-wv-lo-group="' + g + '"] [data-wv-lo-key="' + k + '"]' : '.wv-lo-legend [data-wv-lo-g="' + g + '"][data-wv-lo-k="' + k + '"]'), clear = () => $(".wv-lo-line .wv-chosen-clear"), titles = () => $$(".wv-lo-pvt .row[data-wv-lo-paper]").map((r) => r.dataset.wvLoPaper);
    /** A tile of the head of a list (its mark), and what it shows of its state. */
    const tile = (at) => $('.wv-lo-tiles [data-wv-lo-at="' + at + '"]'), lit = (l) => Array.from(list(l).querySelectorAll(".wv-lo-tiles > .wv-filter-opt")).map((b) => b.textContent + (b.dataset.selected ? " shown" : b.dataset.excluded ? " hidden" : "") + " " + b.getAttribute("aria-pressed"));
    /** The menu of the order of a list, open. */
    const orderMenu = async (l) => { click(list(l).querySelector(".wv-lo-pick")); const m = /** @type {any} */ (await wvT.waitFor(() => { const p = /** @type {any} */ (win.document.getElementById("wv-lo-order-menu")); return p && p.state === "open" ? p : null; }, 10000, 50)); assert.isOk(m, "its menu"); return m; };
    /** One of its entries taken: Zotero closes the menu and gives the command after it. `done`: it has acted. What had its mark before. */
    const take = async (l, at, done) => {
        const m = await orderMenu(l), on = Array.from(m.querySelectorAll('[checked][type="checkbox"]')).map((x) => x.getAttribute("data-wv-lo-entry"));
        m.querySelector('[data-wv-lo-entry="' + at + '"]').doCommand();
        assert.isOk(await wvT.waitFor(done, 5000, 20), "taken: " + at);
        m.hidePopup();
        assert.isOk(await wvT.waitFor(() => !win.document.getElementById("wv-lo-order-menu"), 5000, 20), "closed");
        return on;
    };
    /** @returns {any[]} */
    const by = (/** @type {string[]} */ ...l) => l.map((s) => { const [lastName, firstName] = s.split(", "); return { creatorType: "author", lastName, firstName }; });
    /** @type {any[]} */
    const PAPERS = [
        ["journalArticle", "Wv thin rims", ["Vexholm, Ada", "Okuwa, Rin"], "Wv Rim Letters", ["wv rim"], "near"],
        ["journalArticle", "Wv thick rims", ["Vexholm, Ada", "Thoranel, Mette", "Okuwa, Rin"], "Wv Rim Letters", ["wv rim", "wv ice"], "near"],
        ["journalArticle", "Wv foams", ["Okuwa, Rin", "Vexholm, Ada"], "Wv Foam Physics", ["wv ice"], "far"],
        ["journalArticle", "Wv dry foams", ["Okuwa, Rin"], "Wv Foam Physics", [], "far"],
        ["journalArticle", "Wv unsigned rims: a review", [], "Wv Rim Letters", [], ""],
        ["book", "Wv a book of rims", ["Vexholm, Ada"], "", [], ""],
    ];

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvLoOpen");
        win = Zotero.getMainWindow();
        const make = async (n, parentID) => { const c = new Zotero.Collection({ name: n, libraryID: user(), parentID }); await c.saveTx({ skipSelect: true }); return c; };
        coll = await make("Wv Overview Page");
        near = await make("Wv Near", coll.id);
        far = await make("Wv Far", coll.id);
        for (const [type, title, who, pub, tags, inside] of PAPERS) {
            const it = new Zotero.Item(type);
            it.setField("title", title);
            it.setField("date", "2012");
            if (pub) it.setField("publicationTitle", pub);
            it.setCreators(by(...who));
            for (const t of tags) it.addTag(t);
            it.setCollections([coll.key, ...(inside === "near" ? [near.key] : inside === "far" ? [far.key] : [])]);
            await it.saveTx({ skipSelect: true });
            items.push(it);
        }
    });
    beforeEach(async function () {
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { scope: { lib: user(), coll: coll.key, sub: true } });
        const ok = await wvT.waitFor(() => !!(view() && box().getAttribute("data-wv-lo-state") === "ready" && list("au")), 20000, 50);
        assert.isOk(ok, "the page is drawn");
        // The facts folded: what is checked here is the filters, in the room they had before there were any (libover-facts.spec.js has the facts).
        view().relook({ layout: "right", facts: { open: { right: false, above: false, left: false }, cards: {}, wide: 0 }, dense: false, small: true, size: {}, third: "co", kind: "type", tags: { inc: [], exc: [] }, order: { au: "n", jo: "n", co: "n", tag: "n" } });
    });
    afterEach(function () { if (view()) { Object.assign(box().style, { minWidth: "", maxWidth: "", minHeight: "", maxHeight: "", fontSize: "" }); } });
    after(async function () {
        if (win) wv._wvLoClose(win);
        for (const it of items) await it.eraseTx();
        for (const c of [near, far, coll]) if (c) await c.eraseTx();
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "libover-tabs.json"), { ignoreAbsent: true });
    });

    it("each list by its number, the bar's blue part without a PDF, what no row holds in the last line", function () {
        assert.sameMembers(said("au").slice(0, 2), ["Rin Okuwa 4 of 4", "Ada Vexholm 4 of 4"]);
        assert.strictEqual(said("au")[2], "Mette Thoranel 1 of 1");
        assert.deepEqual(rows("jo").map(name), ["Wv Rim Letters", "Wv Foam Physics"]);
        assert.sameMembers(rows("co").map(name), ["Wv Near", "Wv Far"]);
        assert.sameMembers(rows("tag").map(name), ["wv rim", "wv ice"]);
        assert.match(list("au").querySelector(".wv-lo-left").textContent.replace(/[\u2068\u2069]/g, ""), /^1 without a researcher$/);
        const bar = row("jo", "Wv Rim Letters").querySelector(".wv-lo-bar");
        assert.deepEqual(Array.from(bar.children).map((x) => x.dataset.wvLoBar).filter((x) => x !== "rest"), ["no"]);
        assert.strictEqual(win.getComputedStyle(bar.firstElementChild).backgroundColor, "rgb(64, 114, 229)");
        assert.match(count(), /^6 papers$/);
    });

    it("a list without a row in the place counted is not there; one emptied by what is chosen says so", function () {
        view().rebase({ lib: user(), coll: near.key, sub: true });
        assert.isNull(list("co"), "nothing is inside it");
        assert.isOk(list("tag"));
        view().rebase({ lib: user(), coll: coll.key, sub: true });
        click(row("au", "Mette Thoranel"));
        click(row("tag", "wv rim"), { altKey: true });
        assert.lengthOf(rows("jo"), 0);
        assert.match(list("jo").querySelector(".wv-lo-nothing").textContent, /No paper fits/);
        click(clear());
        click(chip("type", "book"));
        assert.deepEqual([shown(), list("jo").querySelector(".wv-lo-nothing").textContent, list("tag").querySelector(".wv-lo-nothing").textContent], ["1 of 6", "No journal here", "No tag here"], "there is a paper");
    });

    it("a click keeps a row's papers and counts the other lists, another adds, Alt+click hides, a chip's × and Clear let go", function () {
        click(row("jo", "Wv Foam Physics"));
        assert.deepEqual(view().saved().st.of.jo.inc.length, 1);
        assert.strictEqual(row("jo", "Wv Foam Physics").getAttribute("aria-pressed"), "true");
        assert.deepEqual(said("au"), ["Rin Okuwa 2 of 4", "Ada Vexholm 1 of 4"]);
        for (const l of ["au", "jo"]) assert.isNull(list(l).querySelector(".wv-lo-side-name"), "the choice of two names is the third list's alone");
        assert.lengthOf(rows("jo"), 2, "the list pressed keeps its rows");
        assert.match(count(), /^2 of 6 papers/);
        assert.deepEqual(chips(), ["Wv Foam Physics"]);
        click(row("au", "Ada Vexholm"), { altKey: true });
        assert.deepEqual(chips().sort(), ["Ada Vexholm hidden", "Wv Foam Physics"]);
        assert.match(count(), /^1 of 6 papers/);
        click($$(".wv-lo-line .wv-chip-remove")[0]);
        assert.lengthOf(chips(), 1);
        click($(".wv-lo-line .wv-chosen-clear"));
        assert.lengthOf(chips(), 0);
        click(list("au").querySelector(".wv-lo-left"));
        assert.match(chips()[0].replace(/[\u2068\u2069]/g, ""), /without a researcher$/);
        assert.match(count(), /^1 of 6 papers/);
    });

    it("a click on what is crossed out brings it back, on a row, a last line, an item type, the legend and a tile, by the mouse and by Enter; nothing is chosen by it", async function () {
        await roomy(1909, 965);
        const none = JSON.stringify(view().saved().st), last = () => list("au").querySelector(".wv-lo-left"), key = (el, o = {}) => el.dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: "Enter", bubbles: true, cancelable: true }, o)));
        /** @type {Array<[string, () => any]>} */
        const all = [["a researcher", () => row("au", "Rin Okuwa")], ["a journal", () => row("jo", "Wv Foam Physics")], ["a collection", () => row("co", "Wv Near")], ["without a researcher", last], ["an item type", () => chip("type", "book")], ["reviews", () => chip("type", "review")], ["the legend", () => chip("pdf", "no")], ["First", () => tile("pos first")]];
        const out = (el) => el.dataset.wvLoChosen === "-1" || el.dataset.excluded === "true" || el.getAttribute("aria-pressed") === "mixed";
        for (const [what, el] of all) {
            assert.isOk(el(), "fixture: " + what);
            click(el(), { altKey: true });
            assert.isTrue(out(el()), what + ": crossed out");
            click(el());
            assert.deepEqual([JSON.stringify(view().saved().st), shown(), chips(), out(el())], [none, "6", [], false], what + ": back, nothing chosen");
        }
        for (const [what, el] of [all[0], all[4], all[7]]) {
            el().focus();
            key(el(), { altKey: true });
            assert.isTrue(out(el()), what + ": crossed out by the keys");
            key(el());
            assert.deepEqual([JSON.stringify(view().saved().st), shown()], [none, "6"], what + ": back by the keys");
        }
        // Reviews hidden among the articles chosen come back among them.
        click(chip("type", "journalArticle"));
        click(chip("type", "review"), { altKey: true });
        assert.strictEqual(shown(), "4 of 6");
        click(chip("type", "review"));
        assert.deepEqual([view().saved().st.of.type, shown()], [{ inc: ["journalArticle"], exc: [] }, "5 of 6"]);
        click(clear());
    });

    it("First and Last: tiles of the items filter; one, both, all but one, all but both; the names, their numbers and the last line, counted by hand", async function () {
        await roomy(1909, 965);
        const bare = (s) => s.replace(/[\u2068\u2069]/g, ""), foot = () => Array.from(list("au").querySelectorAll(".wv-lo-left")).map((x) => bare(x.textContent)).join(), now = () => [lit("au"), said("au").sort(), foot()];
        assert.deepEqual(lit("au"), ["First false", "Last false"], "nothing lit: every author");
        assert.deepEqual([tile("pos first").title, tile("pos first").getAttribute("aria-label"), tile("pos first").type], ["First Author\nAlt+Click to Exclude", "First Author", "button"]);
        // First: Vexholm of the two rims and the book, Okuwa of the two foams. Last: Okuwa of the two rims, Vexholm of one foam. Alone, one is first and not last: a foam, the book.
        click(tile("pos first"));
        assert.deepEqual(now(), [["First shown true", "Last false"], ["Ada Vexholm 3 of 3", "Rin Okuwa 2 of 2"], "1 without a researcher"]);
        click(row("au", "Ada Vexholm"));
        assert.deepEqual([shown(), chips().map(bare)], ["3 of 6", ["Ada Vexholm, First Author"]], "a click takes the papers counted");
        click(tile("pos last"));
        assert.deepEqual([lit("au"), shown(), chips().map(bare)], [["First shown true", "Last shown true"], "4 of 6", ["Ada Vexholm, First or Last Author"]], "both: first or last");
        click(clear());
        assert.deepEqual(now(), [["First shown true", "Last shown true"], ["Ada Vexholm 4 of 4", "Rin Okuwa 4 of 4"], "1 without a researcher"], "Clear leaves the tiles");
        click(tile("pos first"));
        assert.deepEqual(now(), [["First false", "Last shown true"], ["Ada Vexholm 1 of 1", "Rin Okuwa 2 of 2"], "2 with a single author"], "a second click lets go");
        click(tile("pos first"), { altKey: true });
        assert.deepEqual(now(), [["First hidden mixed", "Last false"], ["Ada Vexholm 1 of 1", "Mette Thoranel 1 of 1", "Rin Okuwa 2 of 2"], "2 with a single author"], "Alt+click: where they are not the first; the one shown is let go of");
        click(row("au", "Rin Okuwa"));
        assert.deepEqual([shown(), chips().map(bare)], ["2 of 6", ["Rin Okuwa, Not First Author"]]);
        click(clear());
        click(tile("pos last"), { altKey: true });
        assert.deepEqual(now()[0], ["First hidden mixed", "Last hidden mixed"]);
        assert.deepEqual(said("au"), ["Mette Thoranel 1 of 1"], "between the two");
        const others = await (async () => { click(list("au").querySelector('[data-wv-lo-at="others au"]')); const m = /** @type {any} */ (await wvT.waitFor(() => win.document.getElementById("wv-lo-left-menu"), 5000, 20)), l = Array.from(m.querySelectorAll("menuitem")).map((x) => bare(x.getAttribute("label"))); m.hidePopup(); return l; })();
        assert.sameMembers(others, ["1 without a researcher", "2 with a single author", "2 with two authors"]);
        click(tile("pos first"), { altKey: true });
        assert.deepEqual(now(), [["First false", "Last hidden mixed"], ["Ada Vexholm 3 of 3", "Mette Thoranel 1 of 1", "Rin Okuwa 2 of 2"], "1 without a researcher"]);
        click(tile("pos last"), { altKey: true });
        assert.deepEqual([lit("au"), view().saved().st.pos], [["First false", "Last false"], { inc: [], exc: [] }]);
    });

    it("the tiles by the keys, which stay on them; kept with the page, and one word of an older build read", async function () {
        await roomy(1909, 965);
        const key = (k, o = {}) => win.document.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o)));
        tile("pos last").focus();
        key("Enter");
        assert.deepEqual([lit("au"), win.document.activeElement === tile("pos last")], [["First false", "Last shown true"], true]);
        key(" ");
        assert.deepEqual(lit("au"), ["First false", "Last false"]);
        key("Enter", { altKey: true });
        assert.deepEqual([lit("au"), win.document.activeElement === tile("pos last")], [["First false", "Last hidden mixed"], true]);
        tile("tags own").focus();
        key(" ", { altKey: true });
        assert.deepEqual(lit("tag"), ["Manual hidden mixed", "Automatic false"]);
        const st = JSON.parse(JSON.stringify(view().saved()));
        assert.deepEqual([st.st.pos, st.look.tags], [{ inc: [], exc: ["last"] }, { inc: [], exc: ["own"] }]);
        const again = async (x) => { wv._wvLoClose(win); wv._wvLoOpen(win, { st: x }); assert.isOk(await wvT.waitFor(() => view() && box().getAttribute("data-wv-lo-state") === "ready" && list("tag"), 20000, 50), "drawn"); await roomy(1909, 965); return [lit("au"), lit("tag")]; };
        assert.deepEqual(await again(st), [["First false", "Last hidden mixed"], ["Manual hidden mixed", "Automatic false"]]);
        assert.deepEqual(await again({ ...st, st: { ...st.st, pos: "first" }, look: { ...st.look, tags: "auto" } }), [["First shown true", "Last false"], ["Manual false", "Automatic shown true"]]);
        assert.deepEqual(await again({ ...st, st: { ...st.st, pos: "any" }, look: { ...st.look, tags: "all" } }), [["First false", "Last false"], ["Manual false", "Automatic false"]]);
    });

    it("the tiles look as those of the items filter; lit, crossed out or not, nothing in the head moves or is cut, in six languages at 1909, 1280 and 900 px", async function () {
        const lib = wvT.lib(), T = win.document.createElement("button"), look = (b) => { const c = win.getComputedStyle(b); return ["fontSize", "paddingTop", "paddingLeft", "borderTopWidth", "borderTopColor", "borderRadius", "backgroundColor", "backgroundImage", "boxShadow", "cursor", "color"].map((k) => k + " " + c[k]).join("; "); };
        await roomy(1909, 965);
        // A tile as the popup makes it (filter.ts), under no rule of the page.
        T.className = "wv-filter-opt";
        T.textContent = "First";
        win.document.documentElement.appendChild(T);
        try {
            T.style.color = win.getComputedStyle(list("au")).color;
            for (const [k, o] of /** @type {Array<[string, any]>} */ ([["", null], ["selected", {}], ["", {}], ["excluded", { altKey: true }], ["", { altKey: true }]])) {
                if (o) click(tile("pos first"), o);
                for (const x of ["selected", "excluded"]) if (x === k) T.dataset[x] = "true"; else delete T.dataset[x];
                assert.strictEqual(look(tile("pos first")), look(T), k || "neither");
            }
        }
        finally { T.remove(); }
        const cut = [], seen = [], under = [], menu = [], idle = [], need = {}, tiles = new Map();
        /** How wide the line under the name would be with the tiles that are in the menu, beside the longest order (libover-lists.ts roomUnder). */
        const capWith = (l, of) => Math.max(...["by-n", "by-cited", "by-name"].map((o) => {
            const out = win.document.createElement("div"), c = list(l).querySelector(".wv-lo-cap").cloneNode(true), pick = c.querySelector(".wv-lo-pick");
            out.className = "wv-lo-list wv-lo-sized";
            pick.querySelector(":scope > span").textContent = lib.wvStr("weavero-lo-" + o, null, null);
            pick.closest(".wv-lo-main").after(tiles.get(of).cloneNode(true));
            out.appendChild(c);
            list(l).parentNode.appendChild(out);
            const w = c.getBoundingClientRect().width;
            out.remove();
            return w;
        }));
        /** How wide the head would be with the tiles that are under it: the same head, out of the flow, as wide as its words. */
        const headWith = (l) => {
            const out = win.document.createElement("div"), c = list(l).querySelector(".wv-lo-list-head").cloneNode(true);
            out.className = "wv-lo-list wv-lo-sized";
            c.appendChild(list(l).querySelector(".wv-lo-cap > .wv-lo-tiles").cloneNode(true));
            out.appendChild(c);
            list(l).parentNode.appendChild(out);
            const w = c.getBoundingClientRect().width;
            out.remove();
            return w;
        };
        /** A list opened, or none. The place is counted again then: how many each list has is said again, as a library's. */
        const open_ = (l) => { view().take({ ...view().carried(), now: { open: l, find: {}, sel: [] } }); Object.assign(wvT.lib().wvLoFilled(/** @type {any} */ (view()).ctx()), { au: 36012, tag: 36012 }); view().relook({}); };
        // The longest numbers of a library of 36,012 names, in the head too.
        const long = (l, open) => { const t = list(l).querySelector(".wv-lo-total"); t.textContent = open ? wvT.lib().wvStr("weavero-lo-n-of", { n: "36,012", all: "36,012" }, null) : "36,012"; };
        try {
            for (const loc of ["en-US", "fr-FR", "de", "es-ES", "it-IT", "zh-CN"]) {
                const L = new win.Localization(["weavero.ftl"], true, undefined, [loc]);
                lib.wvL10nStub((id, args) => L.formatValueSync(id, args ? JSON.parse(JSON.stringify(args)) : undefined));
                for (const [W, layout] of /** @type {Array<[number, any]>} */ ([[1909, "above"], [1909, "right"], [1280, "above"], [1280, "right"], [900, "above"], [900, "right"]])) {
                    await roomy(W, 965);
                    view().relook({ layout });
                    for (const [l, at, open] of /** @type {Array<[string, string, boolean]>} */ ([["au", "pos first", false], ["tag", "tags auto", false], ["au", "pos first", true], ["tag", "tags auto", true]])) {
                        open_(open ? l : "");
                        long(l, open);
                        const where = [loc, W, layout, l].join(" ") + (open ? " opened" : ""), head = () => list(l).querySelector(".wv-lo-list-head"), cap = () => list(l).querySelector(".wv-lo-cap"), place = () => [head(), cap()].flatMap((x) => Array.from(x.children).concat(Array.from(x.querySelectorAll("button")))).map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(" "); }).join(" | ");
                        const name = head().querySelector(".wv-lo-list-name"), h = head().getBoundingClientRect(), last = head().lastElementChild.getBoundingClientRect();
                        if (name.scrollWidth > name.clientWidth + 1 || head().scrollWidth > head().clientWidth + 1 || last.right > h.right + 0.5) cut.push(where);
                        const b = tile(at);
                        if (!b) { assert.isOk(list(l).querySelector(".wv-lo-pick"), where + ": in the menu of the order"); menu.push(where);
                            // There only where that line has no room for them either, whatever the fonts are.
                            assert.isTrue(tiles.has(loc + l), "fixture: seen in a wider window");
                            const w = capWith(l, loc + l), has = cap().getBoundingClientRect().width;
                            if (w <= has - 1) idle.push(where + ", in the menu: " + w.toFixed(1) + " in " + has.toFixed(1));
                            continue;
                        }
                        if (!tiles.has(loc + l)) tiles.set(loc + l, b.closest(".wv-lo-tiles").cloneNode(true));
                        // In the head, or on the line under it.
                        const low = !!b.closest(".wv-lo-cap"), r = b.getBoundingClientRect(), t = (low ? cap() : head()).getBoundingClientRect(), order = cap().querySelector(".wv-lo-pick > span");
                        if (low && (cap().scrollWidth > cap().clientWidth + 1 || order.scrollWidth > order.clientWidth + 1)) cut.push(where + ": the line under the name");
                        if (r.height > t.height || Math.abs(r.top + r.height / 2 - t.top - t.height / 2) > 0.5 || b.scrollWidth > b.clientWidth + 1) cut.push(where + ": the tile");
                        (low ? under : seen).push(where);
                        // Under it only where the head has no room for them, whatever the fonts are.
                        if (low) { const w = headWith(l); if (w <= h.width - 1) idle.push(where + ": " + w.toFixed(1) + " in " + h.width.toFixed(1)); }
                        if (where === "fr-FR 1280 right au") Object.assign(need, { at: low ? "under" : "head", room: h.width, words: low ? headWith(l) : h.width - head().querySelector(".wv-lo-gap").getBoundingClientRect().width });
                        const was = place();
                        for (const altKey of [false, false, true, true]) { click(tile(at), { altKey }); long(l, open); assert.strictEqual(place(), was, where); }
                    }
                }
            }
        }
        finally { lib.wvL10nStub(null); view().take({ ...view().carried(), now: { open: "", find: {}, sel: [] } }); }
        this.test.title += " [fr-FR 1280 right au: " + JSON.stringify(need) + "]";
        assert.deepEqual(cut, []);
        assert.deepEqual(idle, [], "under the name with room in the head, or in the menu with room under the name");
        // At 1280 px below, a list is 295 px wide: enough in four languages, for both; in Spanish and French some are under the name, as in every
        // language in the narrow lists; where even that line is too short, in the menu.
        for (const w of ["en-US 1909 above au", "de 1909 above tag", "fr-FR 1909 right tag", "en-US 1909 above tag opened", "de 1909 above au opened", ...["en-US", "de", "it-IT", "zh-CN"].flatMap((x) => [x + " 1280 above au", x + " 1280 above tag"])]) assert.include(seen, w, "the tiles are in the head: " + seen.join(", "));
        // The fonts of the systems differ: these are whole in each. The French authors at 1280 px are in the head or under it by a few px of
        // them (`need`, in the title): never in the menu.
        assert.include([...seen, ...under], "fr-FR 1280 right au", "in the menu: " + menu.join(", "));
        // The German authors at 900 px are under it or in the menu by a few px of the fonts (a Mac's, 2027-01-01: in the menu): never in the head.
        assert.include([...under, ...menu], "de 900 above au", "in the head: " + seen.join(", "));
        for (const w of ["en-US 900 above au", "es-ES 1280 right au", "en-US 900 right tag"]) assert.include(under, w, "under the name: " + under.join(", ") + "; in the menu: " + menu.join(", "));
    });

    it("the order of a list; Enter on a row, the arrows between them, the focus kept", async function () {
        view().relook({ order: { ...view().look.order, jo: "name" } });
        assert.deepEqual(rows("jo").map(name), ["Wv Foam Physics", "Wv Rim Letters"]);
        const key = (el, k, o = {}) => el.dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o)));
        rows("jo")[0].focus();
        key(rows("jo")[0], "ArrowDown");
        assert.strictEqual(win.document.activeElement, rows("jo")[1]);
        key(rows("jo")[1], "Enter");
        assert.deepEqual(chips(), ["Wv Rim Letters"]);
        assert.strictEqual(name(win.document.activeElement), "Wv Rim Letters", "still on it once drawn again");
        key(win.document.activeElement, "Enter", { altKey: true });
        assert.deepEqual(chips(), ["Wv Rim Letters hidden"]);
    });

    it("manual and automatic tags: Zotero's icon and colors, both numbers in the tooltip, two tiles for the ones or the others; one chosen and not listed holds", async function () {
        const pace = wvT.lib().WV_LO_PACE, was = { ...pace }, pref = "tagSelector.showAutomatic", had = Zotero.Prefs.get(pref), tags = () => list("tag") ? rows("tag").map(name) : [];
        const bare = (s) => s.replace(/[\u2068\u2069]/g, ""), mark = (n) => row("tag", n).querySelector(".wv-lo-tag-mark"), tip = (n) => { const r = row("tag", n); r.dispatchEvent(new win.PointerEvent("pointerover", { bubbles: true })); return bare(r.title); };
        const color = (css) => { const x = win.document.createElement("span"); x.style.color = css; box().appendChild(x); const c = win.getComputedStyle(x).color; x.remove(); return c; };
        Object.assign(pace, { quiet: 100, least: 0, times: 0 });
        /** @type {any} How many each list has: as a library's. */
        let has = {};
        try {
            await roomy(1909, 965);
            Zotero.Prefs.set(pref, true);
            // On two papers: a tag on one waits for the rest of the list.
            for (const it of [items[3], items[4]]) it.addTag("wv auto", 1);
            items[3].addTag("wv ice", 1);
            for (const it of [items[3], items[4]]) await it.saveTx();
            assert.isOk(await wvT.waitFor(() => tags().includes("wv auto") && said("tag").includes("wv auto 2 of 2") && said("tag").includes("wv ice 3 of 3"), 20000, 50), "read: " + tags());
            has = wvT.lib().wvLoFilled(/** @type {any} */ (view()).ctx());
            assert.deepEqual(["wv rim", "wv ice", "wv auto"].map((n) => mark(n).dataset.wvLoTag), ["own", "own", "auto"]);
            assert.deepEqual(["wv rim", "wv auto"].map((n) => win.getComputedStyle(mark(n)).color), [color("var(--accent-blue)"), color("var(--fill-secondary)")]);
            assert.deepEqual(["wv rim", "wv auto"].map((n) => mark(n).getAttribute("aria-label")), ["Manual tag", "Automatic tag"], "in words too");
            assert.include(tip("wv ice"), "Manual on 2, automatic on 1");
            click(row("jo", "Wv Foam Physics"));
            assert.include(said("tag"), "wv ice 2 of 3");
            assert.match(tip("wv ice"), /Manual on 1, automatic on 1\nIn .*: manual on 2, automatic on 1/, "of what is shown, then of the library");
            click($(".wv-lo-line .wv-chosen-clear"));
            // The pick is in the heading's line or under it: the block keeps its size and its place.
            const at = () => { const r = list("tag").getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }, here = at();
            const press = (k, altKey = false) => { click(tile("tags " + k), { altKey }); return tags().sort(); }, manual = ["wv ice", "wv rim"], all = ["wv auto", ...manual];
            assert.deepEqual([lit("tag"), tile("tags own").title], [["Manual false", "Automatic false"], "Manual tag\nAlt+Click to Exclude"]);
            assert.deepEqual(press("own"), manual, "one that is both is the user's");
            assert.deepEqual([at(), view().saved().look.tags, list("tag").querySelector(".wv-lo-total").textContent, /Manual/.test(list("tag").querySelector(".wv-lo-pick").textContent)], [here, { inc: ["own"], exc: [] }, "2", false]);
            assert.deepEqual([press("auto"), lit("tag"), at()], [all, ["Manual shown true", "Automatic shown true"], here], "both add up");
            assert.deepEqual([press("own"), press("auto")], [["wv auto"], all], "let go of, one after the other");
            assert.deepEqual([press("own", true), lit("tag"), at()], [["wv auto"], ["Manual hidden mixed", "Automatic false"], here]);
            assert.deepEqual([press("auto", true), list("tag").querySelector(".wv-lo-nothing").textContent, at()], [[], "Manual and automatic tags are both left out", here]);
            assert.deepEqual([press("own", true), press("auto"), press("auto")], [manual, all, ["wv auto"]], "a click brings back what is hidden, the next one shows it alone");
            // Without room in the head the tiles are on the line under the name; in Compact the menu of the order has them, and its button says which.
            Object.assign(has, { tag: 36012 });
            await roomy(900, 965);
            underName("tag");
            assert.deepEqual([!!list("tag").querySelector(".wv-lo-cap > .wv-lo-tiles"), lit("tag"), list("tag").querySelector(".wv-lo-pick").textContent], [true, ["Manual false", "Automatic shown true"], "Papers"]);
            view().relook({ dense: true, third: "tag" });
            const pick = () => list("tag").querySelector(".wv-lo-pick").textContent, state = () => view().saved().look.tags;
            assert.deepEqual([list("tag").querySelector(".wv-lo-tiles"), pick()], [null, "Papers, Automatic"]);
            assert.deepEqual([await take("tag", "tags-not-auto", () => state().exc.length), pick(), tags().sort()], [["tags-auto"], "Papers, Not Automatic", manual]);
            assert.deepEqual([await take("tag", "tags-own", () => state().inc.length), pick(), state()], [["tags-not-auto"], "Papers, Manual", { inc: ["own"], exc: [] }]);
            // Each side of a tile is an entry of its own: the one without a mark takes the other's place.
            view().relook({ tags: { inc: [], exc: ["own"] } });
            assert.deepEqual([await take("tag", "tags-own", () => state().inc.length), pick(), state()], [["tags-not-own"], "Papers, Manual", { inc: ["own"], exc: [] }]);
            view().relook({ dense: false, third: "co", tags: { inc: ["auto"], exc: [] } });
            await roomy(1909, 965);
            click(row("tag", "wv auto"));
            assert.match(count(), /^2 of 6 papers/);
            view().relook({ tags: { inc: ["own"], exc: [] } });
            assert.notInclude(tags(), "wv auto");
            assert.deepEqual([chips(), /^2 of 6 papers/.test(count())], [["wv auto"], true], "chosen, not listed: it holds, and the bar says so");
            click($$(".wv-lo-line .wv-chip-remove")[0]);
            assert.match(count(), /^6 papers$/);
            // Zotero's own setting hides them: the list says why it is empty.
            view().relook({ tags: { inc: [], exc: ["own"] } });
            Zotero.Prefs.set(pref, false);
            assert.isOk(await wvT.waitFor(() => list("tag") && list("tag").querySelector(".wv-lo-nothing"), 20000, 50), "none left: " + tags());
            assert.match(list("tag").querySelector(".wv-lo-nothing").textContent, /Tag Selector hides automatic tags/);
            assert.strictEqual(Zotero.Prefs.get(pref), false, "the setting is Zotero's");
            view().relook({ tags: { inc: [], exc: [] } });
            assert.match(tip("wv ice"), /Manual tag\n.*Tag Selector hides/, "nobody knows where it is automatic");
        }
        finally {
            Zotero.Prefs.set(pref, had);
            view().relook({ tags: { inc: [], exc: [] } });
            for (const t of ["wv auto", "wv ice"]) items[3].removeTag(t);
            items[4].removeTag("wv auto");
            for (const it of [items[3], items[4]]) await it.saveTx();
            await wvT.waitFor(() => box().getAttribute("data-wv-lo-state") === "ready" && !tags().includes("wv auto") && said("tag").includes("wv ice 2 of 2"), 20000, 50);
            Object.assign(pace, was);
        }
    });

    it("told of a change while it draws what it has just read, the page reads again", async function () {
        const pref = "tagSelector.showAutomatic", had = Zotero.Prefs.get(pref), pace = wvT.lib().WV_LO_PACE, was = { ...pace }, v = /** @type {any} */ (view()), tags = () => rows("tag").map(name);
        Object.assign(pace, { quiet: 0, least: 0, times: 0 });
        let told = false;
        try {
            Zotero.Prefs.set(pref, false);
            items[3].addTag("wv auto", 1);
            items[4].addTag("wv auto", 1);
            for (const it of [items[3], items[4]]) await it.saveTx();
            await wvT.sleep(500);   // fixed-wait: all that is told of these is told
            assert.isOk(await wvT.waitFor(() => !v.run && !v.old, 10000, 20), "at rest");
            assert.notInclude(tags(), "wv auto", "fixture: hidden, as in Zotero");
            // Zotero's automatic tags are shown again when the first of the parts is drawn: the page is told a turn later, before the last.
            const draw = v.drawPart;
            v.drawPart = function (part) {
                if (v.run && v.drawing) { if (part === "frame") Zotero.Prefs.set(pref, true); else if (v.old) told = true; }
                return draw.call(this, part);
            };
            try {
                items[4].addTag("wv late");
                await items[4].saveTx();
                assert.isOk(await wvT.waitFor(() => told, 10000, 5), "fixture: told during the drawing");
            }
            finally { delete v.drawPart; }
            assert.isOk(await wvT.waitFor(() => !v.run && tags().includes("wv auto"), 5000, 20), "read again: " + tags());
        }
        finally {
            Zotero.Prefs.set(pref, had);
            for (const [i, t] of /** @type {Array<[number, string]>} */ ([[3, "wv auto"], [4, "wv auto"], [4, "wv late"]])) items[i].removeTag(t);
            for (const it of [items[3], items[4]]) await it.saveTx();
            await wvT.waitFor(() => !v.run && !tags().includes("wv auto") && !tags().includes("wv late"), 20000, 50);
            Object.assign(pace, was);
        }
    });

    it("the pointer or the keys resting on a row, a year or a color change nothing but its tooltip; a click filters", async function () {
        assert.isOk(await wvT.waitFor(() => titles().length === 6, 8000, 50), "all six");
        const texts = (s) => $$(s).map((x) => x.textContent), page = () => ({ count: count(), papers: titles(), bar: texts(".wv-lo-line"), numbers: texts(".wv-lo-n"), bars: $$(".wv-lo-bar").map((x) => x.innerHTML), small: $$("svg.wv-lo-years-small").map((x) => x.innerHTML), legend: texts(".wv-lo-legend"), years: $$(".wv-lo-yr-slot").map((x) => ["data-wv-lo-years", "data-wv-lo-n", "data-wv-lo-state"].map((k) => x.getAttribute(k)).join()), state: view().saved().st });
        const year = () => $('.wv-lo-yr-slot[data-wv-lo-half="up"][data-wv-lo-years="2012-2012"]');
        for (const [what, at, kind] of /** @type {Array<[string, () => any, any]>} */ ([["a researcher", () => row("au", "Mette Thoranel"), "type"], ["a journal", () => row("jo", "Wv Foam Physics"), "type"], ["a collection", () => row("co", "Wv Near"), "type"], ["a tag", () => row("tag", "wv rim"), "type"], ["an item type", () => chip("type", "book"), "type"], ["the reviews", () => chip("type", "review"), "type"], ["something to complete", () => chip("todo", "author"), "todo"], ["what no row holds", () => list("au").querySelector(".wv-lo-left"), "type"], ["a year", year, "type"], ["a color of the bars", () => chip("pdf", "no"), "type"]])) {
            view().relook({ kind });
            const was = page(), el = at(), r = el.getBoundingClientRect();
            for (const type of ["pointerover", "pointermove"]) el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
            el.focus({ focusVisible: true });
            await wvT.sleep(500);   // fixed-wait: twice as long as the pointer once had to rest for the page to answer.
            assert.deepEqual(page(), was, what);
            assert.strictEqual(at(), el, what + ": the same row");
            if (el.classList.contains("wv-lo-row")) assert.isNotEmpty(el.title, what + ": its tooltip");
            click(el);
            assert.notStrictEqual(count(), was.count, what + ": a click filters");
            click(clear());
            assert.strictEqual(count(), was.count);
        }
        // The years have the keys together: the arrows go from one to the next, and only Enter filters.
        const chart = $('[data-wv-lo="years"]'), key = (k) => chart.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })), was = page();
        chart.focus({ focusVisible: true });
        for (const k of ["End", "ArrowLeft", "ArrowRight", "Home"]) {
            key(k);
            await wvT.sleep(300);   // fixed-wait: longer than the pointer once had to rest for the page to answer.
            assert.deepEqual(page(), was, "the years, " + k);
        }
        key("Enter");
        assert.notStrictEqual(count(), was.count, "Enter filters");
        assert.strictEqual(view().saved().st.years.pub.inc.length, 1);
        click(clear());
    });

    it("Clear: there once something is chosen, wherever; it lets go of everything, the words looked for too", function () {
        const said = () => $(".wv-lo-count > [role=status]"), q = $('[data-wv-lo="search"]');
        assert.isNull(clear(), "nothing to let go of");
        click(row("jo", "Wv Rim Letters"));
        assert.isOk(clear(), "a journal chosen");
        click(row("tag", "wv rim"));
        click(chip("type", "journalArticle"));
        assert.deepEqual(chips(), ["Wv Rim Letters", "wv rim", Zotero.ItemTypes.getLocalizedString("journalArticle")], "in the order chosen");
        const el = said();
        click(clear());
        assert.deepEqual([chips(), shown(), clear()], [[], "6", null]);
        assert.strictEqual(said(), el, "the same words: a screen reader hears them change");
        q.value = "thin";
        q.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.deepEqual([chips(), shown(), $(".wv-lo-seek").hasAttribute("data-wv-lo-on")], [[], "1 of 6", true], "no chip: its field says so");
        click(clear());
        assert.deepEqual([q.value, shown(), $(".wv-lo-seek").hasAttribute("data-wv-lo-on")], ["", "6", false]);
        // Who came to Clear by the keys goes on in the field; who pressed it is not taken there.
        for (const keys of [false, true]) {
            click(row("jo", "Wv Rim Letters"));
            const b = clear();
            b.focus({ focusVisible: keys });
            if (keys) b.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            else { b.dispatchEvent(new win.PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 })); click(b); }
            assert.deepEqual(chips(), [], "let go of");
            assert.strictEqual(win.document.activeElement === q, keys, "by the keys: " + keys);
        }
    });

    it("the first thing chosen moves nothing: not the count, no block, in the three places", function () {
        const at = () => [".wv-lo-count", ".wv-lo-seek", ".wv-lo-years", ".wv-lo-kinds", ".wv-lo-lists", '[data-wv-lo-group="co"]', '[data-wv-lo-group="tag"]', ".wv-lo-papers"].map((s) => { const r = $(s).getBoundingClientRect(); return s + " " + [r.left, r.top, r.width].map(Math.round).join(" "); });
        for (const layout of ["right", "above", "left"]) {
            view().relook({ layout });
            const was = at();
            for (const [l, n] of [["jo", "Wv Rim Letters"], ["au", "Ada Vexholm"], ["tag", "wv rim"], ["au", "Mette Thoranel"]]) { click(row(l, n)); assert.deepEqual(at(), was, layout + ": " + n); }
            click(clear());
            assert.deepEqual(at(), was, layout + ": let go");
        }
    });

    it("more than five things chosen: a button for the others, whose menu has them all and stays open while they are let go of", async function () {
        for (const [l, n] of [["au", "Rin Okuwa"], ["au", "Ada Vexholm"], ["au", "Mette Thoranel"], ["jo", "Wv Rim Letters"], ["jo", "Wv Foam Physics"], ["co", "Wv Near"], ["co", "Wv Far"]]) click(row(l, n));
        const more = $(".wv-lo-line .wv-chosen-more"), there = () => $$(".wv-lo-line .wv-filter-chip:not([hidden])").length;
        assert.isAtMost(there(), 5);
        assert.deepEqual([more.hidden, more.textContent, more.getAttribute("aria-label").replace(/[\u2068\u2069]/g, "")], [false, "+" + (7 - there()), 7 - there() + " more chosen"]);
        assert.isAtMost($(".wv-lo-line").scrollWidth, $(".wv-lo-line").clientWidth + 1, "nothing cut");
        const P = /** @type {any} */ (win).XULPopupElement.prototype, openPopup = P.openPopup, marks = [];
        P.openPopup = function (...a) { if (this.id === "wv-lo-chosen-menu") marks.push(this.getAttribute("nonnative")); return openPopup.apply(this, a); };
        try { for (const t of ["pointerdown", "click"]) more.dispatchEvent(new win[t === "click" ? "MouseEvent" : "PointerEvent"](t, { bubbles: true, cancelable: true, button: 0 })); }
        finally { P.openPopup = openPopup; }
        const pop = /** @type {any} */ (await wvT.waitFor(() => { const p = /** @type {any} */ (win.document.getElementById("wv-lo-chosen-menu")); return p && p.state === "open" ? p : null; }, 10000, 50));
        assert.isOk(pop, "its menu");
        // A Mac's own menu would draw no tick of ours and close at a choice (lib/menu.ts wvMenuNonNative). Firefox decides as it is opened.
        assert.deepEqual(marks, ["true"], "marked when it is opened: Gecko draws it, never macOS");
        const entries = Array.from(pop.children);
        assert.lengthOf(entries, 7);
        entries[6].dispatchEvent(new win.Event("command", { bubbles: true, cancelable: true }));
        assert.deepEqual([view().saved().st.of.co.inc.length, pop.state, entries[6].hasAttribute("checked"), pop.children.length], [1, "open", false, 7], "let go of; its entry stays where it is");
        entries[0].dispatchEvent(new win.Event("command", { bubbles: true, cancelable: true }));
        assert.strictEqual(view().saved().st.of.au.inc.length, 2);
        assert.strictEqual($(".wv-lo-line .wv-chosen-more"), more, "the same button under the menu");
        pop.hidePopup();
        assert.isOk(await wvT.waitFor(() => !win.document.getElementById("wv-lo-chosen-menu"), 5000, 20), "closed");
    });

    it("a period up to the last year reads Since", function () {
        /** @type {any} */
        const v = view(), y = new Date().getFullYear(), of = (pub, add) => { v.act({ ...v.st, years: { ...v.st.years, pub: { inc: pub, exc: [], at: null }, add: { inc: add, exc: [], at: null } } }); return $$(".wv-lo-line .wv-chip-value").map((x) => x.textContent.replace(/[\u2068\u2069]/g, "")); };
        assert.deepEqual(of([[2010, 2012]], [[2020, y]]), ["Since 2010", "Added since 2020"]);
        assert.deepEqual(of([[2010, 2011]], [[2020, 2021]]), ["2010–2011", "Added 2020–2021"]);
        assert.deepEqual(of([[2012, 2012]], []), ["2012"]);
    });

    it("the tooltip of a type says what its click does: only these, these too, or instead", function () {
        const tip = (k) => { chip("type", k).dispatchEvent(new win.PointerEvent("pointerover", { bubbles: true })); return chip("type", k).title; };
        assert.match(tip("book"), /show only these/);
        click(chip("type", "journalArticle"));
        assert.match(tip("book"), /show these too/);
        assert.match(tip("review"), /show only these/, "in the place of the articles");
        assert.match(tip("journalArticle"), /show all/);
        click(chip("type", "book"));
        assert.match(tip("journalArticle"), /leave these out/);
        assert.strictEqual(shown(), "6 of 6");
    });

    it("reviews: a part of the articles, alone, hidden, in turn with them; the paper says why", async function () {
        assert.strictEqual(chip("type", "journalArticle").nextElementSibling, chip("type", "review"), "beside the articles");
        assert.strictEqual(chip("type", "review").querySelector(".wv-lo-n > b").textContent, "1");
        click(chip("type", "review"));
        assert.strictEqual(shown(), "1 of 6");
        assert.deepEqual(rows("jo").map(name), ["Wv Rim Letters"], "the lists count it alone");
        assert.isOk(await wvT.waitFor(() => $(".wv-lo-pvt .wv-lo-prev"), 5000, 50), "said on its row");
        assert.match($(".wv-lo-pvt .wv-lo-prev").title, /title/);
        click(chip("type", "journalArticle"));
        assert.strictEqual(shown(), "5 of 6", "in its place, not beside it");
        click(chip("type", "review"), { altKey: true });
        assert.strictEqual(shown(), "4 of 6", "the articles without the reviews");
        assert.strictEqual(chip("type", "review").dataset.wvLoChosen, "-1");
        click(clear());
        assert.strictEqual(shown(), "6");
    });

    it("why a paper is a review, under the pointer, in the columns too", async function () {
        await roomy(1909, 965);
        assert.isOk(await wvT.waitFor(() => $(".wv-lo-pvt .cell .wv-lo-prev"), 8000, 50), "fixture: said in a column");
        const el = $(".wv-lo-pvt .cell .wv-lo-prev"), why = el.title;
        assert.isOk(why, "fixture: written");
        // Zotero's table takes the tooltip of a text that is not cut away at this event.
        el.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true, cancelable: true }));
        assert.strictEqual(el.title, why);
    });

    it("a tag's color is read as a color: Zotero's for one of its nine, nothing for another value", function () {
        /** @type {any} */
        const ix = /** @type {any} */ (view()).ix, was = ix.tags.map((t) => t.color), probe = win.document.createElementNS("http://www.w3.org/1999/xhtml", "span"), dot = (n) => row("tag", n).querySelector(".wv-lo-color");
        try {
            ix.tags.find((t) => t.name === "wv rim").color = "#ff8c19";
            ix.tags.find((t) => t.name === "wv ice").color = "linear-gradient(#ffffff, #000000)";
            // Counted again: the lists made of a count are kept, and nothing but a reading gives a tag another color.
            view().take(view().carried());
            box().appendChild(probe);
            probe.style.color = "var(--tag-orange-opaque, #ff8c19)";
            const css = win.getComputedStyle(dot("wv rim"));
            assert.deepEqual([css.backgroundColor, css.backgroundImage], [win.getComputedStyle(probe).color, "none"]);
            assert.isTrue(!dot("wv ice") || win.getComputedStyle(dot("wv ice")).backgroundImage === "none", "no color, nothing drawn");
        }
        finally { probe.remove(); ix.tags.forEach((t, i) => { t.color = was[i]; }); }
    });

    it("the keys stay on the page: the field of a list closed, a name let go of that ranks lower", async function () {
        await roomy(1909, 965);
        /** @type {any} */
        const v = view(), ae = () => /** @type {any} */ (win.document.activeElement), key = (k) => ae().dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        const more = () => list("au").querySelector('[data-wv-lo-at="more au"]');
        // Room for two names of three.
        v.plan = { ...v.plan, rows: 2, half: 2 };
        v.place = () => {};
        try {
            v.relook({});
            assert.deepEqual([rows("au").length, !!more()], [2, true], "fixture: one name more");
            click(more());
            assert.isTrue(ae().matches(".wv-lo-list-find"), "fixture: in the field");
            key("Escape");
            assert.isNull(list("au").querySelector(".wv-lo-list-find"), "closed");
            assert.strictEqual(ae(), more(), "on what opened it");

            click(more());
            const low = name(rows("au")[2]);
            click(rows("au")[2]);
            click(more());
            assert.strictEqual(name(rows("au")[1]), low, "fixture: chosen, in the last place");
            rows("au")[1].focus();
            key("Enter");
            assert.notInclude(rows("au").map(name), low, "gone");
            assert.strictEqual(ae(), rows("au")[0], "on the one beside it");
        }
        finally { delete v.place; }
    });

    it("annotated: in the legend once a first annotation is there, with its color of the bars", async function () {
        assert.isTrue(!chip("ann", "yes"), "none yet");
        const pace = wvT.lib().WV_LO_PACE, was = { ...pace }, att = await wvT.createTestPDFItem("wv-lo-ann", { parentItemID: items[2].id });
        try {
            Object.assign(pace, { quiet: 100, least: 0, times: 0 });
            await wvT.waitFor(() => box().getAttribute("data-wv-lo-state") === "ready", 15000, 50);
            const a = new Zotero.Item("annotation");
            a.libraryID = user();
            a.parentItemID = att.id;
            a.annotationType = "highlight";
            a.annotationText = "wv rims";
            a.annotationColor = "#ffd400";
            a.annotationPageLabel = "1";
            a.annotationSortIndex = "00000|000100|00000";
            a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 90, 20]] });
            await a.saveTx();
            const bar = () => row("jo", "Wv Foam Physics").querySelector('[data-wv-lo-bar="ann"]');
            // The legend is drawn a turn before the lists.
            assert.isOk(await wvT.waitFor(() => chip("ann", "yes") && bar(), 20000, 50), "its button, then its bar: " + !!chip("ann", "yes") + ", " + !!bar());
            assert.strictEqual(win.getComputedStyle(chip("ann", "yes").querySelector(".wv-lo-fmark")).color, win.getComputedStyle(bar()).backgroundColor, "the color explained");
            click(chip("ann", "yes"));
            assert.strictEqual(shown(), "1 of 6");
            assert.deepEqual(Array.from(row("jo", "Wv Foam Physics").querySelectorAll(".wv-lo-bar > span")).map((x) => /** @type {any} */ (x).dataset.wvLoBar)[0], "ann");
            assert.match(chips().join(), /Annotated/);
            click($(".wv-lo-line .wv-chosen-clear"));
        }
        finally { Object.assign(pace, was); await att.eraseTx(); }
    });

    // Review of 2026-12-30: "J. Quorl" and "James Quorl" are two people here, for there is a Jane too, and one person in the group.
    it("two authors chosen, one person in another library: both are chosen again back here, whatever else was clicked there", async function () {
        const made = [], g = /** @type {any} */ (new Zotero.Group());
        Object.assign(g, { id: Zotero.Utilities.rand(100000, 1000000), name: "Wv Overview Group", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        const paper = async (libraryID, who, more = {}) => {
            const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
            it.libraryID = libraryID;
            it.setField("title", "Wv by " + who); it.setField("date", "2012"); it.setField("publicationTitle", "Wv Rim Letters");
            it.setCreators(by(who));
            if (more.coll) it.setCollections([more.coll]);
            await it.saveTx({ skipSelect: true });
            made.push(it);
        };
        const ready = (lib) => wvT.waitFor(() => view().scope.lib === lib && box().getAttribute("data-wv-lo-state") === "ready" && !!list("au"), 20000, 50), back = () => view().rebase({ lib: user(), coll: coll.key, sub: true });
        await g.saveTx();
        try {
            for (const who of ["Quorl, J.", "Quorl, James", "Quorl, Jane"]) await paper(user(), who, { coll: coll.key });
            for (const who of ["Quorl, J.", "Quorl, James"]) await paper(g.libraryID, who);
            wv._wvLoClose(win);
            wv._wvLoOpen(win, { scope: { lib: user(), coll: coll.key, sub: true } });
            assert.isOk(await wvT.waitFor(() => !!view() && box().getAttribute("data-wv-lo-state") === "ready" && !!list("au") && rows("au").some((r) => name(r) === "Jane Quorl"), 20000, 50), "read");
            click(row("au", "J. Quorl"));
            click(row("au", "James Quorl"));
            // How many fit, whatever there is in the place.
            const both = ["J. Quorl", "James Quorl"], fit = () => shown().split(" ")[0];
            assert.deepEqual([chips().sort(), fit()], [both, "2"], "fixture: two people");
            view().rebase({ lib: g.libraryID });
            assert.isOk(await ready(g.libraryID), "the group");
            assert.deepEqual([chips().length, fit()], [1, "2"], "one person there, chosen once");
            back();
            assert.isOk(await ready(user()));
            assert.deepEqual([chips().sort(), fit()], [both, "2"], "back: both");
            view().rebase({ lib: g.libraryID });
            assert.isOk(await ready(g.libraryID));
            click(row("jo", "Wv Rim Letters"));
            assert.lengthOf(chips(), 2, "the person and the journal");
            back();
            assert.isOk(await ready(user()));
            assert.deepEqual(chips().sort(), [...both, "Wv Rim Letters"], "with what was chosen there");
            view().rebase({ lib: g.libraryID });
            assert.isOk(await ready(g.libraryID));
            click(rows("au")[0]);
            assert.deepEqual(chips(), ["Wv Rim Letters"], "one click lets go of the person");
            back();
            assert.isOk(await ready(user()));
            assert.deepEqual(chips(), ["Wv Rim Letters"], "of both names");
        }
        finally {
            wv._wvLoClose(win);
            await wvT.erase(...made);
            await g.eraseTx();
        }
    });

    it("Back and Forward: each choice, each place; typing is one step; Alt with the arrows", function () {
        const at = (k) => { const by = k === "back" ? -1 : 1; return { disabled: !view().can(by), click: () => view().go(by) }; };
        assert.deepEqual([at("back").disabled, at("forward").disabled], [true, true]);
        click(row("jo", "Wv Foam Physics"));
        click(row("au", "Ada Vexholm"));
        view().rebase({ lib: user(), coll: near.key, sub: true });
        at("back").click();
        assert.deepEqual([view().scope.coll, chips().sort()], [coll.key, ["Ada Vexholm", "Wv Foam Physics"]], "the place, with what was chosen there");
        box().dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowLeft", altKey: true, bubbles: true, cancelable: true }));
        assert.deepEqual(chips(), ["Wv Foam Physics"]);
        at("forward").click();
        assert.lengthOf(chips(), 2);
        at("back").click();
        at("back").click();
        assert.deepEqual([chips().length, at("back").disabled, at("forward").disabled], [0, true, false]);
        const q = $('[data-wv-lo="search"]'), type = (s) => { q.value = s; q.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); };
        type("thi");
        type("thin");
        assert.isTrue(at("forward").disabled, "another way from here");
        at("back").click();
        assert.lengthOf(chips(), 0, "both words at once");
    });

    it("the line between the overview and the papers: moved, kept with the page, back at a double click", async function () {
        if (box().clientWidth < 860) return;
        const h = $('.wv-lo-body > .wv-split:not([data-wv-split-dir="row"])'), r = h.getBoundingClientRect(), w = () => $(".wv-lo-over").getBoundingClientRect().width, was = w(), y = r.top + 100, x = r.left + r.width / 2;
        const ev = (el, t, dx, b) => el.dispatchEvent(new win.PointerEvent(t, { bubbles: true, cancelable: true, button: b ? 0 : -1, buttons: 1, pointerId: 1, isPrimary: true, clientX: x + dx, clientY: y }));
        ev(h, "pointerdown", 0, true);
        for (const dx of [-40, -80, -120]) ev(h, "pointermove", dx, false);
        ev(h, "pointerup", -120, true);
        assert.isOk(await wvT.waitFor(() => Math.abs(w() - (was - 120)) < 6, 3000, 20), "120 px less: " + was + " -> " + w());
        assert.isAbove(view().saved().look.size.right, 0);
        h.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 }));
        assert.isOk(await wvT.waitFor(() => Math.abs(w() - was) < 2, 3000, 20), "back: " + w());
    });

    it("papers below: the line dragged, kept, and back at a double click; the lists follow", async function () {
        await roomy(1909, 965);
        /** @type {any} */
        const v = view();
        v.relook({ layout: "above" });
        const h = $('.wv-lo-body > .wv-split[data-wv-split-dir="row"]'), high = () => $(".wv-lo-over").getBoundingClientRect().height, was = high(), r = h.getBoundingClientRect();
        const ev = (t, dy, b) => h.dispatchEvent(new win.PointerEvent(t, { bubbles: true, cancelable: true, button: b ? 0 : -1, buttons: 1, pointerId: 1, isPrimary: true, clientX: r.left + 300, clientY: r.top + dy }));
        ev("pointerdown", 0, true);
        for (const dy of [40, 80, 120]) ev("pointermove", dy, false);
        await wvT.sleep(200);   // fixed-wait: the lists are drawn for the new height, the line stays under the pointer.
        assert.approximately(high(), was + 120, 4, "while it is dragged");
        ev("pointerup", 120, true);
        assert.isOk(await wvT.waitFor(() => Math.abs(high() - was - 120) < 4 && v.saved().look.size.above > 0, 3000, 20), "120 px more: " + was + " -> " + high());
        click($('[data-wv-lo-to="right"]'));
        click($('[data-wv-lo-to="above"]'));
        assert.approximately(high(), was + 120, 4, "kept from one place to the other");
        h.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 }));
        assert.isOk(await wvT.waitFor(() => Math.abs(high() - was) < 2, 3000, 20), "back: " + high());
        // Dragged up it stops where no list is cut: with its names whole, or under the years.
        const stops = v.plan.stops, r2 = h.getBoundingClientRect();
        for (const [to, stop] of [[stops[1] - 20, stops[1]], [stops[0] + 20, stops[0]]]) {
            const dy = to - was;
            ev("pointerdown", 0, true);
            for (const f of [0.3, 0.6, 1]) ev("pointermove", dy * f, false);
            ev("pointerup", dy, true);
            assert.isOk(await wvT.waitFor(() => Math.abs(high() - stop) < 2, 3000, 20), "stopped at " + stop + ": " + high() + " from " + r2.top);
            if (stop === stops[1]) assert.isAtMost($(".wv-lo-over").scrollHeight, $(".wv-lo-over").clientHeight, "nothing cut");
            h.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 }));
            assert.isOk(await wvT.waitFor(() => Math.abs(high() - was) < 2, 3000, 20), "back: " + high());
        }
        await roomy();
    });

    it("a researcher added elsewhere: their mark once the tab is in front again; nothing changed, nothing read again", async function () {
        for (const m of ["_wvPeopleCreate", "_wvPeopleRemove"]) wvT.method(m);
        const R = wvT.lib().wvLoReader, Z = win.Zotero_Tabs, mark = () => row("au", "Mette Thoranel").querySelector("[data-wv-person]"), had = R.now([user()]);
        const back = async () => { Z.select("zotero-pane"); await wvT.sleep(200); wv._wvLoOpen(win, {}); };   // fixed-wait: the other tab is in front.
        assert.isNull(mark());
        await back();
        await wvT.sleep(500);   // fixed-wait: a reading would have begun.
        assert.strictEqual(R.now([user()]), had, "the same index");
        assert.strictEqual(box().getAttribute("data-wv-lo-state"), "ready");
        const rec = await wv._wvPeopleCreate("Thoranel", "Mette");
        try {
            await wv._wvPeopleSave([rec]);
            await back();
            assert.isOk(await wvT.waitFor(() => list("au") && !!mark(), 20000, 50), "their mark");
        }
        finally { await wv._wvPeopleRemove(rec.id); }
        await back();
        assert.isOk(await wvT.waitFor(() => list("au") && !mark(), 20000, 50), "gone with them");
    });

    it("the item types: beside the years, under them without room; after another library was read too", async function () {
        /** @type {any} */
        const v = view(), kinds = () => $(".wv-lo-kinds > .wv-lo-list"), r = (s) => $(s).getBoundingClientRect(), beside = () => !!kinds() && r(".wv-lo-kinds").left >= r(".wv-lo-years").right - 1;
        v.relook({ layout: "above" });
        const wide = beside();
        if (r(".wv-lo-top").width >= 720) assert.isTrue(wide, "beside");
        // As a library not read yet leaves the page (scoped): emptied, then drawn once it is read.
        v.ix = v.base = v.got = null;
        v.draw();
        assert.isNull(kinds(), "taken out");
        v.old = true;
        v.read();
        assert.isOk(await wvT.waitFor(() => box().getAttribute("data-wv-lo-state") === "ready" && !!kinds(), 20000, 50), "read");
        assert.strictEqual(beside(), wide);
        try {
            box().style.maxWidth = "560px";
            assert.isOk(await wvT.waitFor(() => !beside() && r(".wv-lo-kinds").top >= r(".wv-lo-years").bottom - 1, 5000, 50), "under them");
        }
        finally { box().style.maxWidth = ""; }
        assert.isOk(await wvT.waitFor(() => beside() === wide, 5000, 50), "wide again");
    });

    it("Others: the articles that are not reviews, by one click; another lets go of both", function () {
        const others = () => $(".wv-lo-others"), of = () => { const t = view().saved().st.of.type; return [t.inc, t.exc]; };
        others().dispatchEvent(new win.PointerEvent("pointerenter"));
        assert.match(others().title.replace(/[\u2068\u2069]/g, ""), /: 4$/, "how many");
        others().focus();
        click(others());
        assert.deepEqual([of(), shown(), others().getAttribute("aria-pressed"), win.document.activeElement === others()], [[["journalArticle"], ["review"]], "4 of 6", "true", true]);
        // Zotero presses a button of its window at Enter: once, and not the row the button stands in.
        others().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.deepEqual([of(), shown(), others().getAttribute("aria-pressed")], [[[], []], "6", "false"], "by the keys");
        click(others());
        click(others());
        assert.deepEqual([of(), shown(), others().getAttribute("aria-pressed")], [[[], []], "6", "false"], "by the mouse");
        click(chip("type", "review"), { altKey: true });
        const n = chip("type", "journalArticle").querySelector(".wv-lo-n > b").textContent;
        click(chip("type", "journalArticle"));
        assert.deepEqual([n, shown(), of(), others().getAttribute("aria-pressed"), chip("type", "review").dataset.wvLoChosen], ["4", "4 of 6", [["journalArticle"], ["review"]], "true", "-1"], "the reviews hidden stay so: the row's number is what its click lists");
        click(clear());
    });

    it("Item Types and To Complete: one list under two names, the one shown is kept; without two types, To Complete alone", async function () {
        await roomy(1909, 965);
        const names = () => $$(".wv-lo-kinds .wv-lo-side-name"), tall = () => $(".wv-lo-kinds .wv-lo-rows").getBoundingClientRect().height, was = tall(), todo = () => $$('.wv-lo-kinds .wv-lo-row').map((r) => r.dataset.wvLoKey + " " + r.querySelector(".wv-lo-n > b").textContent);
        assert.deepEqual(names().map((b) => b.textContent + " " + b.getAttribute("aria-pressed")), ["Item Types true", "To Complete false"]);
        const total = () => [$(".wv-lo-kinds .wv-lo-total").textContent, $(".wv-lo-kinds .wv-lo-total").previousElementSibling === names()[0]], left = () => names().map((b) => Math.round(b.getBoundingClientRect().left)), at = left();
        assert.deepEqual(total(), ["2", true], "right after Item Types; the reviews are no type of their own");
        click(names()[1]);
        assert.deepEqual([total(), left()], [["2", true], at], "whichever is shown, and no name moves");
        assert.sameMembers(todo(), ["pdf 5", "doi 5", "author 1"], "nobody asks the book for a PDF");
        assert.deepEqual(todo().slice(0, 2), ["pdf 5", "doi 5"], "the most first");
        assert.deepEqual([view().saved().look.kind, tall()], ["todo", was]);
        click(chip("todo", "author"));
        assert.deepEqual([shown(), chips()], ["1 of 6", ["No Creator"]]);
        click(clear());
        view().relook({ kind: "type" });
        view().rebase({ lib: user(), coll: near.key, sub: true });
        assert.lengthOf(names(), 0);
        assert.strictEqual($(".wv-lo-kinds .wv-lo-list-name").textContent, "To Complete");
        assert.isNull($(".wv-lo-kinds .wv-lo-total"), "how many lines it has is no number of papers");
        assert.strictEqual(view().saved().look.kind, "type", "the choice stays for a place that has both");
    });

    it("a switch of one part draws that part alone: every other one keeps what it is made of", async function () {
        await roomy(1909, 965);
        view().relook({ facts: { open: { right: true, above: true, left: true }, cards: {}, wide: 0 } });
        // The years keep their bars from one drawing to the next (libover-chart.ts): their highest number is written each time.
        const PARTS = { bar: ".wv-lo-count > *", years: ".wv-lo-yr-pic .wv-lo-yr-peak", kinds: ".wv-lo-kinds .wv-lo-row", lists: ".wv-lo-lists > .wv-lo-list", facts: ".wv-lo-facts .wv-lo-fcard" }, keys = Object.keys(PARTS);
        for (const k of keys) assert.isOk($(PARTS[k]), "there: " + k);
        /** The parts made again by what `f` does. */
        const made = (f) => { const was = keys.map((k) => $(PARTS[k])); f(); return keys.filter((k, i) => $(PARTS[k]) !== was[i]); };
        const at = (a) => () => click($('[data-wv-lo-at="' + a + '"]')), got = {}, look = (o) => () => view().relook(o);
        for (const [n, f] of [["to complete", at("kind todo")], ["item types", at("kind type")], ["manual", at("tags own")], ["not manual", at("tags own")], ["by name", look({ order: { au: "name", jo: "n", co: "n", tag: "n" } })], ["modified", look({ low: "mod" })], ["added", look({ low: "add" })], ["a card", at("card contents")], ["the papers", look({ papers: { by: "title", down: false } })]]) got[n] = made(f);
        assert.deepEqual(got, { "to complete": ["kinds"], "item types": ["kinds"], manual: ["lists"], "not manual": ["lists"], "by name": ["lists"], modified: ["years"], added: ["years"], "a card": ["facts"], "the papers": [] });
        // The size the lists were drawn for is no other because the item types were drawn: a window resized meanwhile is still to be answered.
        const v = /** @type {any} */ (view()), was = v.drawn;
        v.drawn = { ...was, over: 1 };
        click($('[data-wv-lo-at="kind todo"]'));
        assert.strictEqual(v.drawn.over, 1, "not the lists' size");
        v.drawn = was;
        assert.sameMembers(made(() => v.relook({})), ["years", "kinds", "lists"], "of no setting: all that is not the same");
        // What was not drawn again still acts on the page as it is now.
        click(row("jo", "Wv Foam Physics"));
        click(chip("type", "book") || $('[data-wv-lo-at="kind type"]'));
        const { st, look: l } = view().saved();
        assert.deepEqual([st.of.jo.inc.length, l.kind, l.order.au, l.low, l.papers.by], [1, "type", "name", "add", "title"]);
    });

    it("many item types: the rest opens in the same height, new ones in sight at once, the keys on the first; Show Fewer", async function () {
        const c = new Zotero.Collection({ name: "Wv Overview Types", libraryID: user() }), made = [], pace = wvT.lib().WV_LO_PACE, was0 = { ...pace };
        await c.saveTx({ skipSelect: true });
        // A library read a moment ago is not read again for half a minute: here it is.
        Object.assign(pace, { quiet: 100, least: 0, times: 0 });
        try {
            // Seven types; a lower window has five (lib/libover-plan.ts).
            await roomy(1909, 965);
            for (const [type, n] of /** @type {Array<[any, number]>} */ ([["journalArticle", 4], ["book", 3], ["thesis", 2], ["report", 2], ["patent", 1], ["letter", 1], ["map", 1], ["film", 1], ["podcast", 1], ["preprint", 1], ["bookSection", 1]])) for (let i = 0; i < n; i++) {
                const it = new Zotero.Item(type);
                it.setField("title", "Wv type " + type + i + (type === "journalArticle" && !i ? ": a review" : ""));
                it.setCollections([c.key]);
                await it.saveTx({ skipSelect: true });
                made.push(it);
            }
            view().rebase({ lib: user(), coll: c.key, sub: true });
            const all = () => $$(".wv-lo-kinds .wv-lo-row"), more = () => $(".wv-lo-kinds .wv-lo-more"), tall = () => $(".wv-lo-kinds").getBoundingClientRect().height;
            assert.isOk(await wvT.waitFor(() => box().getAttribute("data-wv-lo-state") === "ready" && all().length === 7 && more() && /5/.test(more().textContent), 20000, 50), "seven, with all that was made: " + all().length);
            const was = tall(), last = all()[6].dataset.wvLoKey, seen = all().map((r) => r.dataset.wvLoKey);
            assert.deepEqual(seen.slice(0, 2), ["journalArticle", "review"]);
            assert.strictEqual(more().textContent.replace(/[\u2068\u2069]/g, ""), "+5", "11 types and the reviews, less 7");
            click(more());
            const r = $(".wv-lo-kinds .wv-lo-rows").getBoundingClientRect(), inView = all().filter((x) => { const b = x.getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= r.bottom + 1; }).map((x) => x.dataset.wvLoKey);
            assert.lengthOf(all(), 12);
            assert.isAtLeast(inView.filter((k) => !seen.includes(k)).length, 5, "new ones in sight: " + inView);
            assert.isFalse(seen.includes(/** @type {any} */ (win.document.activeElement).dataset.wvLoKey), "the keys on a new one");
            assert.strictEqual(all()[6].dataset.wvLoKey, last, "in the same order");
            assert.approximately(tall(), was, 1, "nothing under it moves");
            click(more());
            assert.lengthOf(all(), 7);
        }
        finally { Object.assign(pace, was0); for (const it of made) await it.eraseTx(); await c.eraseTx(); }
    });

    it("a name being composed in the field of a list: the field stays until its end", async function () {
        view().take({ ...view().carried(), now: { open: "au", find: {}, sel: [] } });
        const field = () => list("au").querySelector(".wv-lo-list-find"), f = field(), say = (type, C, o) => f.dispatchEvent(new win[C](type, Object.assign({ bubbles: true }, o)));
        say("compositionstart", "CompositionEvent", {});
        f.value = "v";
        say("input", "InputEvent", { isComposing: true });
        view().relook({ small: false });
        assert.strictEqual(field(), f, "the same field, whatever draws the page");
        assert.lengthOf(rows("au"), 3, "nothing looked for yet");
        f.value = "vex";
        say("compositionend", "CompositionEvent", { data: "vex" });
        say("input", "InputEvent", { isComposing: false });
        assert.deepEqual(rows("au").map(name), ["Ada Vexholm"]);
        assert.strictEqual(field().value, "vex");
        view().take({ ...view().carried(), now: { open: "", find: {}, sel: [] } });
    });

    it("a word being composed in the field of the bar: whatever draws the page meanwhile, it stays; looked for at its end", async function () {
        const q = $('[data-wv-lo="search"]'), say = (type, C, o) => q.dispatchEvent(new win[C](type, Object.assign({ bubbles: true }, o)));
        say("compositionstart", "CompositionEvent", {});
        q.value = "thi";
        say("input", "InputEvent", { isComposing: true });
        view().draw();
        assert.deepEqual([q.value, shown()], ["thi", "6"], "neither lost nor looked for");
        q.value = "thin";
        say("compositionend", "CompositionEvent", { data: "thin" });
        assert.isOk(await wvT.waitFor(() => shown() === "1 of 6", 5000, 20), "found: " + shown());
        assert.strictEqual(q.value, "thin");
        click(clear());
        assert.strictEqual(q.value, "");
    });

    it("from right to left: the mark of a chosen row before its name, the fade of a cut bar at its end, the note in the middle, both drawings turned", function () {
        // The direction of a window is that of Zotero's language, which Fluent writes on its root (`localedir`, what :-moz-locale-dir of Zotero's own sheets asks).
        const css = (el, x = "") => win.getComputedStyle(el, x), r = (el) => el.getBoundingClientRect(), note = $(".wv-lo-note"), was = note.hidden, root = win.document.documentElement, had = root.getAttribute("localedir");
        const seen = () => {
            const bar = row("jo", "Wv Foam Physics").querySelector(".wv-lo-bar"), s = bar.appendChild(win.document.createElementNS("http://www.w3.org/1999/xhtml", "span"));
            s.dataset.wvLoBar = "cut";
            note.hidden = false;
            note.textContent = "Updating";
            const out = [/ (-?2px) 0px/.exec(" " + css(row("jo", "Wv Rim Letters")).boxShadow)[1], /\d+deg/.exec(css(s).maskImage)[0], Math.abs(r(note).left + r(note).width / 2 - r(box()).left - r(box()).width / 2) < 1, css($('[data-wv-lo-to="right"] > svg')).transform, css(chip("type", "review").querySelector(".wv-lo-who"), "::before").borderRightWidth];
            s.remove();
            return out;
        };
        click(row("jo", "Wv Rim Letters"));
        try {
            assert.deepEqual(seen(), ["2px", "90deg", true, "none", "0px"]);
            root.setAttribute("localedir", "rtl");
            assert.strictEqual(css(box()).direction, "rtl", "the window from right to left");
            assert.deepEqual(seen(), ["-2px", "270deg", true, "matrix(-1, 0, 0, 1, 0, 0)", "1px"]);
        }
        finally { if (had === null) root.removeAttribute("localedir"); else root.setAttribute("localedir", had); note.textContent = ""; note.hidden = was; click(clear()); }
        assert.strictEqual(css(box()).direction, "ltr");
    });

    it("the same place again changes nothing; without what is inside it, the collections chosen stay", function () {
        const here = { lib: user(), coll: coll.key, sub: true }, back = () => !view().can(-1);
        view().rebase({ ...here });
        assert.isTrue(back(), "no step");
        click(row("co", "Wv Near"));
        view().rebase({ ...here });
        assert.deepEqual(chips(), ["Wv Near"]);
        view().rebase({ ...here, sub: false });
        assert.deepEqual(chips(), ["Wv Near"]);
        assert.strictEqual(shown(), "2 of 6");
        view().rebase({ lib: user(), coll: near.key, sub: true });
        assert.lengthOf(chips(), 0, "another place");
    });

    it("resized while it is being drawn, at any of its parts: laid out for the new width; its tab shown meanwhile: the lists are there", async function () {
        /** @type {any} */
        const v = view(), draw = v.drawPart, wrong = [], width = (w) => Object.assign(box().style, { minWidth: w + "px", maxWidth: w + "px" });
        /** Read and drawn again from nothing, `f` done right after the part `at`. */
        const again = async (at, f) => {
            let done = 0;
            v.drawPart = function (part) { draw.call(this, part); if (part === at && this.drawing && !done++) f(); };
            v.ix = v.base = v.got = v.plan = null;
            v.draw();
            v.old = true;
            v.read();
            await wvT.waitFor(() => done && !v.run && box().getAttribute("data-wv-lo-state") === "ready", 20000, 30);
            delete v.drawPart;
            return done === 1;
        };
        const lay = () => [$(".wv-lo-body").dataset.wvLoLay, list("au") ? rows("au").length : 0, $(".wv-lo-lists").style.getPropertyValue("--wv-lo-cols")].join(" ");
        try {
            await roomy(1400, 965);
            width(700);
            assert.isOk(await wvT.waitFor(() => v.drawn.box === 700 && $(".wv-lo-body").dataset.wvLoLay === "above", 8000, 30), "700 px wide");
            v.draw();
            const right = lay();
            for (const at of ["frame", "bar", "years", "kinds", "lists", "papers", "facts"]) {
                await roomy(1400, 965);
                assert.isOk(await again(at, () => width(700)), "drawn part by part, " + at + " once");
                if (!await wvT.waitFor(() => lay() === right, 3000, 30)) wrong.push("after " + at + ": " + lay() + ", not " + right);
            }
            for (const at of ["frame", "years", "lists"]) {
                box().style.display = "none";
                assert.isOk(await again(at, () => { box().style.display = ""; }), "drawn behind, " + at + " once");
                if (!await wvT.waitFor(() => lay() === right, 3000, 30)) wrong.push("shown after " + at + ": " + lay() + ", not " + right);
            }
            assert.deepEqual(wrong, []);
        }
        finally { delete v.drawPart; box().style.display = ""; await roomy(); }
    });

    it("a list opened: what is looked for in it, Escape empties the field, then closes", async function () {
        await roomy(1909, 965);
        // Six people more than the first rows are not worth their papers here: opened as a click on "+N" does.
        const now = view().carried();
        view().take({ ...now, now: { open: "au", find: {}, sel: [] } });
        const field = list("au").querySelector(".wv-lo-list-find");
        assert.isOk(field, "its field");
        field.value = "vex";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.deepEqual(rows("au").map(name), ["Ada Vexholm"]);
        assert.strictEqual(list("au").querySelector(".wv-lo-total").textContent.replace(/[\u2068\u2069]/g, ""), "1 of 3");
        const rank = rows("au")[0].querySelector(".wv-lo-rank");
        assert.isOk(rank, "a list wide enough for the places");
        assert.strictEqual(rank.textContent, "", "its place in the whole list is not known here");
        const escape = () => list("au").querySelector(".wv-lo-list-find").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        escape();
        assert.deepEqual([list("au").querySelector(".wv-lo-list-find").value, rows("au").length, list("au").querySelector(".wv-lo-total").textContent], ["", 3, "3"]);
        escape();
        assert.isNull(list("au").querySelector(".wv-lo-list-find"));
        assert.lengthOf(rows("au"), 3);
    });

    it("the two places are one click apart, two equals; at the left neither is pressed; too narrow, there is nothing to choose", async function () {
        const to = (l) => $('[data-wv-lo-to="' + l + '"]'), state = () => ["right", "above"].map((l) => to(l).getAttribute("aria-pressed")), r = (s) => $(s).getBoundingClientRect();
        await roomy(1909, 965);
        assert.deepEqual([Array.from($(".wv-lo-place").children).map((b) => b.title), state()], [["Papers at the Right", "Papers Below"], ["true", "false"]]);
        click(row("jo", "Wv Rim Letters"));
        const bar = () => [".wv-lo-count", ".wv-lo-seek", ".wv-lo-place"].map((s) => Math.round(r(s).left)), was = bar();
        click(to("above"));
        assert.deepEqual([view().saved().look.layout, state(), chips()], ["above", ["false", "true"], ["Wv Rim Letters"]]);
        assert.isAtLeast(r(".wv-lo-papers").top, r(".wv-lo-over").bottom - 1);
        assert.deepEqual(bar(), was, "the bar stays");
        click(to("right"));
        assert.deepEqual([view().saved().look.layout, state()], ["right", ["true", "false"]]);
        view().relook({ layout: "left" });
        assert.deepEqual(state(), ["false", "false"]);
        assert.isFalse(view().can(1), "how it is shown is no step");
        for (const s of $$(".wv-lo-place svg")) { const a = s.getBoundingClientRect(), b = s.parentNode.getBoundingClientRect(); assert.isAtMost(Math.abs(a.top + a.height / 2 - b.top - b.height / 2), 0.5, "centered"); }
        await roomy(800, 965);
        for (const layout of ["left", "right", "above"]) { view().relook({ layout }); assert.strictEqual(win.getComputedStyle($(".wv-lo-place")).display, "none", layout); }
        assert.strictEqual($(".wv-lo-body").dataset.wvLoLay, "above");
        await roomy();
    });

    it("at 1909 x 965: below, 12 papers and more under four lists in one row; at the right, the lists two by two, the item types of 7 rows beside the years, nothing cut", async function () {
        /** @type {any} */
        const v = view(), r = (s) => $(s).getBoundingClientRect(), over = () => $(".wv-lo-over"), whole = () => assert.isAtMost(over().scrollHeight, over().clientHeight, "no scrolling: " + v.look.layout), across = () => ["au", "jo", "co", "tag"].map((l) => Math.round(list(l).getBoundingClientRect().top));
        await roomy(1909, 965);
        // The fixture's lists are short: the room is asked for lists as long as a library's.
        const has = wvT.lib().wvLoFilled(v.ctx()), was = { ...has };
        try {
            Object.assign(has, { au: 900, jo: 900, co: 900, tag: 900 });
            // As the page opens: the facts beside. Their line over the filters takes the room of a paper, never a name under six.
            v.relook({ layout: "above", facts: { open: { right: false, above: true, left: false }, cards: {}, wide: 0 } });
            assert.isAtLeast(v.plan.rows, 6, "names; more where the density of Zotero's lists leaves room");
            assert.deepEqual([v.plan.types, v.plan.cols], [7, 4]);
            whole();
            assert.lengthOf(Array.from(new Set(across())), 1, "one row: " + across());
            assert.approximately(r(".wv-lo-kinds").left, list("tag").getBoundingClientRect().left, 1, "the edges line up");
            assert.isAtMost(Math.abs(r(".wv-lo-years").height - r(".wv-lo-kinds").height), 3, "the years as high as the list beside them");
            const at = () => r(".wv-lo-pvt .virtualized-table-body");
            assert.isOk(await wvT.waitFor(() => $(".wv-lo-pvt .row") && r(".wv-lo-pvt .row").height > 0, 8000, 30), "the papers");
            // The runner's Zotero may have the other density: its rows are lower, never higher.
            assert.isAtLeast(Math.floor((r(".wv-lo-papers").bottom - at().top) / r(".wv-lo-pvt .row").height), 12, "whole papers");
            v.relook({ layout: "right" });
            // The line of the facts has the room of one name: nine without it (test/unit/libover-plan.unit.ts).
            assert.deepEqual([v.plan.rows, v.plan.types, v.plan.cols], [8, 7, 2]);
            whole();
            const t = across();
            assert.deepEqual([t[0], t[2]], [t[1], t[3]], "two by two");
            assert.isAbove(t[2], t[0]);
            v.relook({ dense: true });
            assert.deepEqual([v.plan.types, r(".wv-lo-kinds").width], [7, 262], "Compact changes the four lists alone");
            whole();
        }
        finally { Object.assign(has, was); }
        await roomy();
    });

    it("hidden by Alt+click, a type and something to complete leave every row in its place", function () {
        const keys = () => $$(".wv-lo-kinds .wv-lo-row").map((r) => r.dataset.wvLoKey), was = keys();
        click(chip("type", "journalArticle"), { altKey: true });
        assert.deepEqual([shown(), keys(), !!$(".wv-lo-others")], ["1 of 6", was, true]);
        click(clear());
        view().relook({ kind: "todo" });
        const todo = keys();
        click(chip("todo", "pdf"), { altKey: true });
        assert.deepEqual([shown(), keys()], ["1 of 6", todo], "the book, which lacks none");
    });

    it("the +N button keeps the keys while things are let go of in its menu; once all fit, the last chip has them, never Clear", async function () {
        for (const [l, n] of [["au", "Rin Okuwa"], ["au", "Ada Vexholm"], ["au", "Mette Thoranel"], ["jo", "Wv Rim Letters"], ["jo", "Wv Foam Physics"], ["co", "Wv Near"], ["co", "Wv Far"]]) click(row(l, n));
        await roomy(1909, 965);
        const more = $(".wv-lo-line .wv-chosen-more"), ae = () => /** @type {any} */ (win.document.activeElement);
        assert.deepEqual([more.hidden, more.textContent], [false, "+2"]);
        more.focus();
        more.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        const pop = /** @type {any} */ (await wvT.waitFor(() => { const p = /** @type {any} */ (win.document.getElementById("wv-lo-chosen-menu")); return p && p.state === "open" ? p : null; }, 10000, 50));
        assert.isOk(pop, "its menu");
        const let_ = (i) => pop.children[i].dispatchEvent(new win.Event("command", { bubbles: true, cancelable: true }));
        let_(6);
        assert.deepEqual([more.textContent, ae() === more], ["+1", true]);
        let_(5);
        assert.deepEqual([more.hidden, ae().className, ae().closest("[data-wv-said]").querySelector(".wv-chip-value").textContent], [true, "wv-chip-seg wv-chip-remove", "Wv Foam Physics"]);
        pop.hidePopup();
        assert.isOk(await wvT.waitFor(() => !win.document.getElementById("wv-lo-chosen-menu"), 5000, 20), "closed");
    });

    it("words typed while the library is read are looked for once it is there", async function () {
        /** @type {any} */
        const v = view(), q = $('[data-wv-lo="search"]');
        v.ix = v.base = v.got = null;
        v.draw();
        q.value = "thin";
        q.dispatchEvent(new win.InputEvent("input", { bubbles: true }));
        await wvT.sleep(400);   // fixed-wait: longer than typing has to rest.
        assert.strictEqual(q.value, "thin");
        v.old = true;
        v.read();
        assert.isOk(await wvT.waitFor(() => box().getAttribute("data-wv-lo-state") === "ready" && shown() === "1 of 6", 20000, 50), "found: " + shown());
        assert.deepEqual([q.value, v.saved().st.q], ["thin", "thin"]);
        // Nothing typed: what was looked for before stays.
        v.ix = v.base = v.got = null;
        v.draw();
        q.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        v.old = true;
        v.read();
        assert.isOk(await wvT.waitFor(() => box().getAttribute("data-wv-lo-state") === "ready" && shown() === "1 of 6", 20000, 50), "still: " + shown());
        await wvT.sleep(300);   // fixed-wait: a word asked for late would be taken now.
        assert.strictEqual(q.value, "thin");
    });

    it("the bar of a narrow page: with nothing, one and twelve things chosen, under a long name, a chip and Clear are whole", async function () {
        /** @type {any} */
        const v = view(), name = coll.name;
        coll.name = "Wv Overview Page of a collection with a very long name";
        await coll.saveTx();
        try {
            for (const W of [950, 870, 700, 600]) {
                await roomy(W, 965);
                v.draw();
                for (const n of [0, 1, 12]) {
                    const types = ["book", "thesis", "report", "patent", "letter", "map", "film", "podcast", "preprint", "bookSection", "case"], st = wvT.lib().wvLo.state();
                    st.of.type.inc = n ? ["journalArticle", ...types.slice(0, n - 1)] : [];
                    v.act(st);
                    const head = $(".wv-lo-head").getBoundingClientRect(), line = $(".wv-lo-line").getBoundingClientRect(), said = W + " px, " + n + " chosen: ";
                    assert.isAtMost($(".wv-lo-head").scrollWidth, $(".wv-lo-head").clientWidth, said + "the bar");
                    assert.strictEqual(chips().length, n, said);
                    if (!n) continue;
                    const inside = (el, what) => { const r = el.getBoundingClientRect(); assert.isTrue(r.width > 6 && r.left >= line.left - 0.5 && r.right <= Math.min(line.right, head.right) + 0.5, said + what + " " + [r.left, r.right, line.left, line.right].map(Math.round)); };
                    inside(clear(), "Clear");
                    inside($(".wv-lo-line .wv-filter-chip:not([hidden]) .wv-chip-remove"), "the × of the first");
                    if (n === 12) inside($(".wv-lo-line .wv-chosen-more"), "+N");
                }
            }
        }
        finally { coll.name = name; await coll.saveTx(); }
    });

    it("papers below with larger words in a narrow page: the papers have their part of it", async function () {
        box().style.fontSize = "15.6px";
        await roomy(950, 965);
        view().relook({ layout: "above" });
        assert.isOk(await wvT.waitFor(() => $(".wv-lo-papers").getBoundingClientRect().height > 250, 5000, 30), "high: " + $(".wv-lo-papers").getBoundingClientRect().height + " " + JSON.stringify(/** @type {any} */ (view()).plan));
        assert.isAbove($(".wv-lo-over").getBoundingClientRect().height, 250);
    });

    it("a narrow page: the item types are the first of the lists and stay there; which author counts is under the name, in Compact in the menu of the order", async function () {
        await roomy(950, 965);
        const first = () => $(".wv-lo-lists").firstElementChild;
        assert.strictEqual(first(), $(".wv-lo-kinds"), "at the right");
        assert.strictEqual($(".wv-lo-lists").style.getPropertyValue("--wv-lo-cols"), "2");
        assert.isNull($(".wv-lo-rank"));
        click(chip("type", "book"));
        assert.deepEqual([shown(), first() === $(".wv-lo-kinds"), chip("type", "book").getAttribute("aria-pressed")], ["1 of 6", true, "true"]);
        click(clear());
        // The names of a library, as many as they are there: its number has its room.
        const has = wvT.lib().wvLoFilled(/** @type {any} */ (view()).ctx()), had = { ...has };
        Object.assign(has, { au: 36012, tag: 36012 });
        await roomy(900, 965);
        underName("au");
        view().relook({ dense: true });
        assert.isNull($(".wv-lo-tiles"));
        const m = await orderMenu("au"), pos = () => view().saved().st.pos, pick = () => list("au").querySelector(".wv-lo-pick").textContent;
        assert.deepEqual(Array.from(m.querySelectorAll("menuitem")).map((x) => x.getAttribute("data-wv-lo-entry") + ": " + x.getAttribute("label")).filter((x) => x.startsWith("pos")), ["pos-first: First Author", "pos-last: Last Author", "pos-not-first: Not First Author", "pos-not-last: Not Last Author"]);
        m.hidePopup();
        assert.isOk(await wvT.waitFor(() => !win.document.getElementById("wv-lo-order-menu"), 5000, 20), "closed");
        for (const [at, words, on, first] of /** @type {Array<[string, string, any[], string]>} */ ([["first", "First Author", [], "Ada Vexholm"], ["last", "First or Last Author", ["pos-first"], ""], ["not-first", "Not First Author", ["pos-first", "pos-last"], "Rin Okuwa"], ["not-last", "Neither First nor Last Author", ["pos-not-first"], "Mette Thoranel"]])) {
            const was = JSON.stringify(pos());
            assert.deepEqual(await take("au", "pos-" + at, () => JSON.stringify(pos()) !== was), on, "the marks before " + at);
            assert.strictEqual(pick(), "Papers, " + words);
            if (first) assert.strictEqual(name(rows("au")[0]), first);
        }
        view().relook({ dense: false });
        assert.deepEqual([pick(), lit("au")], ["Papers", ["First hidden mixed", "Last hidden mixed"]], "the tiles say it where they are");
        for (const layout of ["right", "above", "left"]) {
            // Each layout has its own room: the letters that put the tiles under the name in one may leave them beside it in the next.
            if (layout === "left") box().style.fontSize = "";
            view().relook({ layout });
            if (layout !== "left") underName("au");
            const b = list("au").querySelector(".wv-lo-pick").getBoundingClientRect(), m = list("au").querySelector(".wv-lo-cap > .wv-lo-main").getBoundingClientRect();
            assert.isAtMost(b.right, m.right + 0.5, layout + ": the button of the order is cut in its place");
            // At the left the list is wide enough for the tiles in its head.
            assert.strictEqual(!!list("au").querySelector(".wv-lo-list-head > .wv-lo-tiles"), layout === "left", layout);
            assert.strictEqual(!!list("au").querySelector(".wv-lo-cap > .wv-lo-tiles"), layout !== "left", layout);
            for (const s of [".wv-lo-head", ".wv-lo-body", ".wv-lo-over", ".wv-lo-lists"]) assert.isAtMost($(s).scrollWidth, $(s).clientWidth + 1, layout + ": " + s);
        }
        view().relook({ layout: "above" });
        Object.assign(has, had);
        assert.strictEqual($(".wv-lo-kinds").parentNode, $(".wv-lo-top"), "below: beside the years");
        assert.strictEqual(new Set(["au", "jo", "co", "tag"].map((l) => Math.round(list(l).getBoundingClientRect().top))).size, 1, "one row of four");
        await roomy();
    });

    /** Show in Library of the menu of "Wv Near", in the page of `w`. */
    const showNear = async (w) => {
        const b = wv._wvLoViewOf(w).box, r = /** @type {any} */ (await wvT.waitFor(() => Array.from(b.querySelectorAll('.wv-lo-list[data-wv-lo-group="co"] .wv-lo-row')).find((x) => name(x) === "Wv Near") || null, 20000, 50));
        assert.isOk(r, "its row");
        const q = r.getBoundingClientRect();
        r.dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: q.left + 5, clientY: q.top + 5, screenX: w.mozInnerScreenX + q.left + 5, screenY: w.mozInnerScreenY + q.top + 5 }));
        const m = /** @type {any} */ (await wvT.waitFor(() => { const p = /** @type {any} */ (w.document.getElementById("wv-lo-coll-menu")); return p && p.state === "open" ? p : null; }, 10000, 50));
        assert.isOk(m, "its menu");
        m.querySelector('[data-wv-lo-entry="show"]').doCommand();
        m.hidePopup();
        const at = () => { const t = w.Zotero_Tabs._tabs.find((x) => x.id === w.Zotero_Tabs.selectedID), cv = w.ZoteroPane.collectionsView, row = cv && cv.selection && cv.getRow(cv.selection.focused); return [t && String(t.type).split("-")[0], row && row.id].join(); };
        await wvT.waitFor(() => at() === "library,C" + near.id, 20000, 50);
        assert.strictEqual(at(), "library,C" + near.id, "the library in front, on the collection");
    };

    it("Show in Library, of a collection: the library tab in front, on it; one hidden in the window is shown while it is selected", async function () {
        const cv = win.ZoteroPane.collectionsView;
        try {
            await showNear(win);
            await cv.selectLibrary(user());
            await wv._wvHidHide([near], win);
            assert.isOk(await wvT.waitFor(() => cv.getRowIndexByID("C" + near.id) === false, 8000, 50), "fixture: hidden");
            wv._wvLoOpen(win);
            await showNear(win);
            assert.isTrue(wv._wvHidIsHidden(near, win), "still one of the hidden");
            await cv.selectLibrary(user());
            assert.isOk(await wvT.waitFor(() => cv.getRowIndexByID("C" + near.id) === false, 8000, 50), "hidden again");
        }
        finally { await wv._wvHidShow(win, user(), ["C" + near.key]); await cv.selectLibrary(user()); }
    });

    it("Show in Library in a window whose library tab was closed (Zotero 11): one is opened, on the collection", async function () {
        if (!wvT.nativeWindows()) return;   // Zotero 10: the library tab cannot be closed
        const w = await wvT.openMainWindow();
        assert.isOk(w, "a second window");
        try {
            wv._wvLoOpen(w, { scope: { lib: user(), coll: coll.key, sub: true } });
            const T = w.Zotero_Tabs, libs = () => T._tabs.filter((t) => String(t.type).startsWith("library"));
            for (const t of libs()) T.close(t.id);
            assert.isOk(await wvT.waitFor(() => !libs().length && !w.ZoteroPane.collectionsView, 10000, 50), "fixture: no library in the window");
            await showNear(w);
            assert.lengthOf(libs(), 1);
        }
        finally { w.close(); await wvT.waitFor(() => w.closed, 8000); await wvT.closedMainWindowsGone(); }
    });

    it("where the papers are; Compact has the same lists; nothing wider than the window", function () {
        const r = (s) => $(s).getBoundingClientRect(), fits = (what) => { for (const s of [".wv-lo-head", ".wv-lo-body", ".wv-lo-side"]) assert.isAtMost($(s).scrollWidth, $(s).clientWidth + 1, what + ": " + s); assert.isAtMost($(".wv-lo-over").scrollWidth, $(".wv-lo-over").clientWidth + 1, what + ": the overview"); };
        const wide = box().clientWidth >= 860;
        for (const dense of [false, true]) {
            view().relook({ dense, layout: "above" });
            assert.isAtLeast(r(".wv-lo-papers").top, r(".wv-lo-over").bottom - 1, "below");
            fits("above");
            view().relook({ layout: "right" });
            if (wide) assert.isAtLeast(r(".wv-lo-papers").left, r(".wv-lo-over").right - 1, "at the right");
            fits("right");
            view().relook({ layout: "left" });
            if (wide) assert.isOk($(".wv-lo-side > .wv-lo-top > .wv-lo-years"), "the years over the papers");
            fits("left");
            for (const l of ["au", "jo"]) assert.isOk(list(l), l);
            assert.isOk(list("co") || list("tag"));
            assert.strictEqual(!!$(".wv-lo-rank"), !dense && list("au").getBoundingClientRect().width >= 380, "the places");
        }
        view().relook({ layout: "right", dense: false });
        assert.isOk($(".wv-lo-over > .wv-lo-top > .wv-lo-years"), "back over the lists");
    });
});
