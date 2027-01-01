/* global describe, it, before, beforeEach, after, assert, Zotero, Services, PathUtils, IOUtils, ChromeUtils, wvT */

// The row of item types every page has (src/modules/type-row.ts; MJT 2026-12-31: "The UI for filtering by item type should be made more consistent"),
// in Library Overview (libover-kinds.ts): the four most frequent with their names, those chosen further down, More with all of them and their numbers;
// then To Complete, a menu of the same kind. On a researcher's page: people-scope-types.spec.js. The pictures of both. Invented papers and people.

describe("Weavero — the row of item types", function () {
    this.timeout(180000);
    const DARK = "ui.systemUsesDarkTheme", bare = (s) => String(s || "").replace(/[\u2068\u2069]/g, ""), ACC = Zotero.isMac ? { metaKey: true } : { ctrlKey: true };
    /** @type {Array<[any, number]>} */
    const MANY = [["journalArticle", 12], ["conferencePaper", 8], ["preprint", 5], ["bookSection", 4], ["document", 3], ["thesis", 2], ["report", 2], ["book", 1], ["presentation", 1], ["dataset", 1], ["patent", 1], ["magazineArticle", 1], ["computerProgram", 1], ["blogPost", 1], ["encyclopediaArticle", 1]];
    /** @type {Array<[any, number]>} */
    const FEW = [["journalArticle", 9], ["conferencePaper", 5], ["thesis", 1]];
    const WHO = [["Valdemar", "Ines"], ["Okonjo", "Per"], ["Lindqvist", "Tove"], ["Harrow", "Bea"]];
    /** @type {any} */
    let wv;
    /** @type {any} */
    let win;
    /** @type {any} */
    let many, few, unroom;
    /** @type {any[]} */
    const items = [], people = [];
    const user = () => Zotero.Libraries.userLibraryID, view = () => /** @type {any} */ (wv._wvLoViewOf(win)), $ = (s) => view().box.querySelector(s), $$ = (s) => Array.from(view().box.querySelectorAll(s));
    const until = async (f, what, ms = 15000) => { let v; const ok = await wvT.waitFor(() => { try { v = f(); } catch (e) { v = null; } return v ? true : null; }, ms, 30); assert.isOk(ok, what); return v; };
    const seen = (e) => !!e && e.getClientRects().length > 0;
    const row = (g) => '.wv-lo-kinds > [data-wv-lo-group="' + g + '"]', on = (g) => $$(row(g) + " > .wv-scope-count").filter(seen), keys = (g) => on(g).map((b) => b.dataset.wvTy), type = (k) => $(row("type") + ' > [data-wv-ty="' + k + '"]');
    const press = (e, o = {}) => e.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
    const shown = () => bare($(".wv-lo-count > [role=status]").textContent), chosen = (g) => { const s = view().saved().st.of[g]; return [s.inc, s.exc]; };
    const menu = (id) => /** @type {any} */ (win.document.getElementById(id)), rows = (id) => (menu(id) ? Array.from(menu(id).querySelectorAll("[data-wv-ty-row]")) : []);
    const openMenu = async (g) => { const id = g === "type" ? "wv-lo-types-menu" : "wv-lo-todo-menu"; press($(row(g) + ' > [data-wv-ty="+"]')); await until(() => menu(id) && menu(id).state === "open", "its menu open"); return id; };
    const closeMenus = async () => { for (const id of ["wv-lo-types-menu", "wv-lo-todo-menu", "wv-pp-types-menu"]) if (menu(id)) { menu(id).hidePopup(); await until(() => !menu(id), "closed"); } };
    /** The pointer let go of `x` px from the start of an entry, then the command Gecko sends for it. */
    // Pressed and let go of `x` px from the start of the entry, as a hand does: the command is Gecko's own, one for each press.
    const take = async (id, k, x, alt = false) => {
        const e = /** @type {any} */ (rows(id).find((m) => m.getAttribute("data-wv-ty-row") === k)), r = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, button: 0, altKey: alt, clientX: r.left + x, clientY: r.top + r.height / 2 };
        let n = 0;
        const count = () => { n++; };
        win.addEventListener("command", count, true);
        try {
            e.dispatchEvent(new win.MouseEvent("mousedown", o));
            e.dispatchEvent(new win.MouseEvent("mouseup", o));
            await until(() => n, "the command of " + k);
            assert.strictEqual(n, 1, "one command for one press");
        }
        finally { win.removeEventListener("command", count, true); }
    };
    /** The page as in a window of that size, whatever the runner's is. */
    const sized = (w, h) => Object.assign(view().box.style, w ? { minWidth: w + "px", maxWidth: w + "px", minHeight: h + "px", maxHeight: h + "px" } : { minWidth: "", maxWidth: "", minHeight: "", maxHeight: "" });
    const openOn = async (coll) => {
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { scope: { lib: user(), coll: coll.key, sub: true } });
        await until(() => view() && view().box.getAttribute("data-wv-lo-state") === "ready" && on("type").length, "the page");
        view().relook({ layout: "above", facts: { open: { right: false, above: false, left: false }, cards: {}, wide: 0 } });
        sized(1400, 900);
        await wvT.sleep(150);   // fixed-wait: its ResizeObserver, and the frame after it.
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvLoOpen", "_wvLoClose", "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleCacheWrite", "_wvPeopleWfPick"]) wvT.method(m);
        win = Zotero.getMainWindow();
        unroom = await wvT.room(win, 1720, 1100);
        const fill = async (/** @type {string} */ name, /** @type {[any, number][]} */ of) => {
            const c = new Zotero.Collection({ name, libraryID: user() });
            await c.saveTx({ skipSelect: true });
            for (const [t, n] of of) for (let i = 0; i < n; i++) {
                const it = new Zotero.Item(t), k = items.length;
                it.setField("title", "Wv types " + t + " " + (i + 1) + (t === "journalArticle" && !i ? ": a review" : ""));
                it.setField("date", String(2004 + (k * 7) % 20));
                it.setCreators(/** @type {any} */ ([{ creatorType: Zotero.CreatorTypes.getName(/** @type {any} */ (Zotero.CreatorTypes.getPrimaryIDForType(it.itemTypeID))), lastName: WHO[k % 4][0], firstName: WHO[k % 4][1] }]));
                if (t === "journalArticle") it.setField("publicationTitle", ["Annals of Small Fluids", "Letters on Foam", "Quarterly of Wet Surfaces"][i % 3]);
                it.setCollections([c.key]);
                await it.saveTx({ skipSelect: true });
                items.push(it);
            }
            return c;
        };
        many = await fill("Wv Fifteen Types", MANY);
        few = await fill("Wv Three Types", FEW);
    });
    beforeEach(async function () { await closeMenus(); await openOn(many); });
    after(async function () {
        try { Services.prefs.clearUserPref(DARK); wvT.pageWidth(win, 0); await closeMenus(); wv._wvLoClose(win); wv._wvPeopleTabClose(win); } catch (e) {}
        for (const p of people) { try { await wv._wvPeopleRemove(p.id); } catch (e) {} }
        for (const it of items) await it.eraseTx();
        for (const c of [many, few]) if (c) await c.eraseTx();
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "libover-tabs.json"), { ignoreAbsent: true });
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the four most frequent types with their names, no number; the rest in More; To Complete after them, on the line of the years; three types: three buttons", async function () {
        assert.deepEqual(keys("type"), ["journalArticle", "conferencePaper", "preprint", "bookSection", "+"]);
        assert.deepEqual(on("type").map((b) => b.textContent), ["Journal Article", "Conference Paper", "Preprint", "Book Section", "More"]);
        assert.match(bare(type("journalArticle").title), /^Journal Article \(12\)\nClick: show only these/);
        assert.deepEqual(on("todo").map((b) => b.textContent), ["To Complete"]);
        const mid = (e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
        assert.approximately(mid($(".wv-lo-kinds")), mid($(".wv-lo-yr-name")), 3, "beside the years");
        assert.isAtMost(on("todo")[0].getBoundingClientRect().right, $(".wv-lo-yr-head").getBoundingClientRect().right + 1);
        await openOn(few);
        assert.deepEqual(keys("type").slice(0, 3), ["journalArticle", "conferencePaper", "thesis"]);
    });

    it("a click shows only this type, another instead; Ctrl+click adds; Alt+click hides; Clear once two are chosen; the keys stay", async function () {
        const n = items.length - FEW.reduce((a, [, k]) => a + k, 0), clear = () => $(row("type") + " > .wv-ty-clear");
        press(type("journalArticle"));
        assert.deepEqual([chosen("type"), shown()], [[["journalArticle"], []], "12 of " + n + " papers"]);
        press(type("preprint"));
        assert.deepEqual([chosen("type"), shown(), seen(clear())], [[["preprint"], []], "5 of " + n + " papers", false], "instead");
        const at = () => keys("type").map((k) => Math.round(type(k).getBoundingClientRect().left)), was = at();
        press(type("journalArticle"), ACC);
        assert.deepEqual([shown(), seen(clear()), at()], ["17 of " + n + " papers", true, was], "too, and no button moves");
        press(clear());
        assert.deepEqual(chosen("type"), [[], []]);
        press(type("journalArticle"), { altKey: true });
        assert.deepEqual([chosen("type"), shown(), type("journalArticle").dataset.excluded], [[[], ["journalArticle"]], n - 12 + " of " + n + " papers", "true"]);
        press(type("journalArticle"));
        assert.deepEqual(chosen("type"), [[], []], "back");
        type("bookSection").focus();
        type("bookSection").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.deepEqual([chosen("type")[0], win.document.activeElement === type("bookSection")], [["bookSection"], true]);
    });

    it("More: all of them by their number, the reviews under the articles; its name shows only it, its box adds; it stays open, and what is chosen comes into the row", async function () {
        const was = keys("type"), id = await openMenu("type"), said = () => rows(id).map((m) => m.getAttribute("data-wv-ty-row") + " " + bare(m.getAttribute("acceltext")));
        const order = said();
        assert.deepEqual(order.slice(0, 5), ["* 44", "journalArticle 12", "review 1", "others 11", "conferencePaper 8"]);
        assert.lengthOf(order, 1 + 15 + 2);
        // One box for each: none of Gecko's in the place of the icon an entry does not have.
        const icon = (i) => { const e = i.querySelector(":scope > .menu-icon"), c = e && win.getComputedStyle(e); return !!c && c.visibility !== "hidden" && c.display !== "none"; };
        assert.deepEqual(rows(id).slice(0, 5).map(icon), [false, true, false, false, true], "an icon where there is one");
        await take(id, "patent", 90);
        assert.deepEqual([chosen("type")[0], keys("type")], [["patent"], [...was.slice(0, 4), "patent", "+"]]);
        await take(id, "dataset", 8);
        assert.deepEqual([chosen("type")[0].slice().sort(), menu(id).state], [["dataset", "patent"], "open"], "the box adds");
        assert.deepEqual(said(), order, "every entry and its number where it was");
        await take(id, "journalArticle", 90, true);
        assert.deepEqual(chosen("type")[1], ["journalArticle"], "Alt hides");
        await take(id, "*", 90);
        assert.deepEqual([chosen("type"), keys("type")], [[[], []], was], "All Types");
    });

    it("To Complete: a menu with each thing that is missing and its number; one chosen stands beside it", async function () {
        const id = await openMenu("todo"), order = rows(id).map((m) => m.getAttribute("data-wv-ty-row"));
        assert.deepEqual(order.slice(0, 3), ["any", "pdf", "doi"]);
        assert.isNull(menu(id).querySelector("[data-wv-ty-row='*']"));
        assert.isTrue(rows(id).every((m) => { const e = m.querySelector(":scope > .menu-icon"); return !e || win.getComputedStyle(e).display === "none"; }), "one box each, no icon");
        await take(id, "doi", 90);
        assert.deepEqual([chosen("todo")[0], keys("todo")], [["doi"], ["doi", "+"]]);
        await take(id, "pdf", 90);
        assert.deepEqual(chosen("todo")[0], ["pdf"]);
    });

    it("Gecko draws both menus, never macOS: marked as they are opened (lib/menu.ts wvMenuNonNative)", async function () {
        const P = /** @type {any} */ (win).XULPopupElement.prototype, open = P.openPopup, marks = [];
        P.openPopup = function (...a) { if (/^wv-lo-(types|todo)-menu$/.test(this.id)) marks.push([this.id, this.getAttribute("nonnative")]); return open.apply(this, a); };
        try { for (const g of ["type", "todo"]) { await openMenu(g); await closeMenus(); } } finally { P.openPopup = open; }
        assert.deepEqual(marks, [["wv-lo-types-menu", "true"], ["wv-lo-todo-menu", "true"]]);
    });

    it("narrower: a line of their own under the years; then the icons alone, then fewer buttons; never past the edge, and the chart keeps its place under them", async function () {
        const got = [];
        for (const w of [1400, 1100, 900, 760, 620, 520, 430, 360]) {
            sized(w, 900);
            await until(() => view().box.clientWidth === w, w + " px");
            await wvT.sleep(150);   // fixed-wait: its ResizeObserver, and the frame after it.
            const h = $(".wv-lo-yr-head").getBoundingClientRect(), all = [...on("type"), ...on("todo")].map((b) => b.getBoundingClientRect());
            assert.isAtMost(Math.max(...all.map((r) => r.right)), h.right + 1, w + ": in the page");
            assert.isAtMost(Math.max(...all.map((r) => r.top)) - Math.min(...all.map((r) => r.top)), 3, w + ": one line");
            assert.isAtLeast($(".wv-lo-yr-chart").getBoundingClientRect().top, Math.max(...all.map((r) => r.bottom)) - 1, w + ": over the chart");
            got.push(($(".wv-lo-kinds").hasAttribute("data-wv-lo-own") ? "own" : "beside") + ($(row("type")).hasAttribute("data-wv-ty-bare") ? " icons " : " names ") + (on("type").length - 1));
        }
        assert.strictEqual(got[0], "beside names 4", String(got));
        for (const g of got) if (g.includes("names")) assert.match(g, /4$/, "the names go before a button: " + got);
        assert.include(got[got.length - 1], "own", String(got));
        Zotero.debug("[wv-types] " + got.join(", "));
    });

    // Pictures: only when WV_TEST_OUT names a folder (.claude/rules/tests.md), at twice the size, as
    // <WV_TEST_OUT>/typerow/<overview|person>-<15|3>-<none|one|two|hidden>-<wide|narrow|full>-<light|dark>.png; the menus, in no picture of the
    // window, as pictures of the whole screen (<…>-menu-<light|dark>.png) where the computer has the tool.
    it("pictures: Library Overview and a researcher's page, 15 and 3 types, each state, wide and narrow, the menu, light and dark (only with WV_TEST_OUT)", async function () {
        this.timeout(600000);
        const out = Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : "";
        if (!out) return;
        const dir = PathUtils.join(out, "typerow");
        await IOUtils.makeDirectory(dir, { createAncestors: true, ignoreExisting: true });
        const both = async (f) => {
            for (const [dark, tone] of /** @type {Array<[number, string]>} */ ([[0, "light"], [1, "dark"]])) {
                Services.prefs.setIntPref(DARK, dark);
                await until(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, tone);
                await wvT.sleep(350);   // fixed-wait: the theme's repaint.
                await f(tone);
            }
            Services.prefs.clearUserPref(DARK);
        };
        const shot = (name, el, high) => both(async (tone) => {
            const r = el().getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, high)), 2, "white"), c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, name + "-" + tone + ".png"), new Uint8Array(await blob.arrayBuffer()));
        });
        const screen = async (name) => {
            if (Services.appinfo.OS !== "Linux") return;
            const { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs");
            let tool = "";
            try { tool = await Subprocess.pathSearch("import"); } catch (e) { return; }
            await both(async (tone) => { const p = await Subprocess.call({ command: tool, arguments: ["-window", "root", PathUtils.join(dir, name + "-menu-" + tone + ".png")], environmentAppend: true, stderr: "stdout" }); while (await p.stdout.readString()); await p.wait(); });
        };
        /** @type {Array<[string, (last: string) => Array<[string, any]>]>} */
        const STATES = [["none", () => []], ["one", () => [["journalArticle", {}]]], ["two", (last) => [["journalArticle", {}], [last, { add: true }]]], ["hidden", () => [["conferencePaper", { alt: true }]]]];
        for (const [n, coll, last] of /** @type {Array<[string, any, string]>} */ ([["15", many, "patent"], ["3", few, "thesis"]])) {
            await openOn(coll);
            const part = () => view().kinds.rows.type.part;
            for (const [w, wide] of /** @type {Array<[number, string]>} */ ([[1250, "wide"], [520, "narrow"]])) {
                sized(w, 900);
                await wvT.sleep(300);   // fixed-wait: its ResizeObserver, and the frame after it.
                for (const [state, does] of STATES) {
                    if (wide === "narrow" && state === "hidden") continue;
                    part().clear();
                    for (const [k, o] of does(last)) part().pick(k, { alt: !!o.alt, add: !!o.add });
                    await shot("overview-" + n + "-" + state + "-" + wide, () => view().box, 560);
                }
                part().clear();
            }
            if (n === "15") {
                sized(1000, 900);
                await wvT.sleep(300);   // fixed-wait: as above.
                part().pick("journalArticle", { alt: false, add: false });
                part().pick("patent", { alt: false, add: true });
                await openMenu("type");
                await screen("overview-15");
                await closeMenus();
                await openMenu("todo");
                await screen("overview-15-todo");
                await closeMenus();
            }
        }
        for (const [n, of, last] of /** @type {Array<[string, Array<[string, number]>, string]>} */ ([["15", MANY, "patent"], ["3", FEW, "thesis"]])) {
            const p = await wv._wvPeopleCreate("Valdemar", n === "15" ? "Ines" : "Ivo");
            people.push(p);
            p.check = false;
            await wv._wvPeopleSave([p]);
            const works = of.flatMap(([t, k]) => Array.from({ length: k }, () => t)).map((t, i) => ({ id: "W77" + n + (100 + i), doi: "10.5555/wv-ty-" + n + "-" + i, title: "Wv types of a person " + (i + 1), year: 2004 + (i * 7) % 20, venue: ["Annals of Small Fluids", "Letters on Foam", "Quarterly of Wet Surfaces"][i % 3],
                authors: ["Ines Valdemar", WHO[1 + i % 3][1] + " " + WHO[1 + i % 3][0]], nAuthors: 2, type: t, volume: "", issue: "", pages: "", cited: i }));
            await wv._wvPeopleCacheWrite(p.id, { v: 1, date: "2026-12-23T07:00:00.000Z", raw: {}, worksCount: works.length, works });
            wv._wvPeopleTabOpen(win, { personID: p.id });
            const root = () => wv._wvPeopleRootOf(win), main = () => root().querySelector(".wv-pp-main[data-wv-pp-record='" + p.id + "']"), ready = () => until(() => main() && main().querySelector(".wv-pp-uhead .wv-ty > .wv-scope-count"), "their page");
            await ready();
            const pick = (k, o) => wv._wvPeopleWfPick(win, "type", [k], { altKey: !!o.alt, ctrlKey: !!o.add, metaKey: !!o.add }), clear = () => wv._wvPeopleWfClear(win, "type");
            for (const [w, wide] of /** @type {Array<[number, string]>} */ ([[0, "wide"], [560, "narrow"]])) {
                wvT.pageWidth(win, w);
                await wvT.sleep(300);   // fixed-wait: its ResizeObserver.
                for (const [state, does] of STATES) {
                    if (wide === "narrow" && state === "hidden") continue;
                    clear();
                    for (const [k, o] of does(last)) pick(k, o);
                    await wvT.sleep(200);   // fixed-wait: the list and the overview drawn after the choice.
                    if (wide === "narrow") main().querySelector(".wv-pp-upane").scrollIntoView({ block: "start" });
                    await shot("person-" + n + "-" + state + "-" + wide, () => (wide === "narrow" ? main().querySelector(".wv-pp-upane") : main()), 520);
                }
                clear();
            }
            wvT.pageWidth(win, 0);
            // The left column folded: the names have the room.
            const fold = () => root().querySelector("[data-wv-pp-act='profile-toggle']").click();
            fold();
            for (const [state, does] of STATES) {
                clear();
                for (const [k, o] of does(last)) pick(k, o);
                await wvT.sleep(300);   // fixed-wait: its ResizeObserver, and the list drawn after the choice.
                await shot("person-" + n + "-" + state + "-full", main, 520);
            }
            clear();
            fold();
            if (n === "15") {
                // Narrower, its left column folded: clear of the window the tests write in.
                fold();
                wvT.pageWidth(win, 1000);
                await wvT.sleep(300);   // fixed-wait: its ResizeObserver.
                pick("journalArticle", {});
                pick("patent", { add: true });
                press(main().querySelector(".wv-pp-uhead .wv-ty > [data-wv-ty='+']"));
                await until(() => menu("wv-pp-types-menu") && menu("wv-pp-types-menu").state === "open", "its menu");
                await screen("person-15");
                await closeMenus();
                clear();
                wvT.pageWidth(win, 0);
                fold();
            }
        }
    });
});
