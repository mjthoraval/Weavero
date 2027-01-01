/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT, PathUtils, IOUtils */
// "Search In" (chpdf140, cut 2; src/lib/search-in.ts, search-in-menu.ts): one more entry in the menus of a
// reference and of a paper in none of your libraries whose title is Chinese, and of a researcher in China or
// with a name in Chinese: a submenu of Chinese sites. A click opens the site's own search in the browser; for
// everybody else the menus are what they were. The addresses themselves: test/unit/search-in.unit.ts.
//
// Nothing is opened and no site is asked here: Zotero.launchURL records. Titles and names are invented.

describe("Search In: the Chinese sites", function () {
    this.timeout(60000);

    let wv, win, origLaunchURL, launched = [];
    const people = [];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const ZH = "液滴撞击壁面的试验", Q = encodeURIComponent(ZH);
    const SITES = [["cnki", "CNKI", "https://kns.cnki.net/kns8s/defaultresult/index?kw=" + Q + "&korder=TI"], ["wanfang", "Wanfang", "https://s.wanfangdata.com.cn/paper?q=" + Q],
        ["vip", "VIP", "https://www.cqvip.com/search?k=" + Q], ["baidu", "Baidu Scholar", "https://xueshu.baidu.com/s?wd=" + Q]];
    const zhEntry = { text: "[12] 甲乙, 丙丁. " + ZH + "[J]. 试验学报, 2019, 41(2): 10-20.", rects: [[1, 10, 10, 50, 20]], label: "[12]" };
    const enEntry = { text: "[13] Doe J, Roe K. Drops on a wall. J. Tests 12, 34 (2019).", rects: [[1, 10, 30, 50, 40]], label: "[13]" };
    const ctx = () => ({ wvLib: false, itemID: 0, _window: win, tabID: null, type: "pdf" });
    const entryOf = (pop) => pop.querySelector(":scope > menu[data-wv-search-in='menu']");
    const sitesOf = (menu) => Array.from(menu.querySelectorAll(":scope > menupopup > menuitem"));

    function withAnchor(fn) {
        const anchor = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        win.document.documentElement.appendChild(anchor);
        try { return fn(anchor, [win.mozInnerScreenX + 60, win.mozInnerScreenY + 160]); }
        finally { anchor.remove(); }
    }
    const opened = async (id) => {
        const pop = await wvT.waitFor(() => { const m = win.document.getElementById(id); return m && m.state === "open" ? m : null; }, 5000, 50);
        assert.ok(pop, "the menu opened: " + id);
        return pop;
    };
    const refMenu = async (entry) => { withAnchor((a, at) => wv._wvRefsWebMenu(ctx(), entry, a, at, true)); return opened("wv-refs-menu"); };
    async function closeAll() {
        for (const id of ["wv-refs-menu", "wv-am-work-menu"]) {
            const m = win.document.getElementById(id);
            if (m) { try { m.hidePopup(); } catch (e) {} await wvT.waitFor(() => !m.isConnected || m.state === "closed", 5000, 30); }
        }
        for (const m of Array.from(win.document.querySelectorAll("menupopup"))) if (m.querySelector("[data-wv-pp-rmenu]")) { try { m.hidePopup(); } catch (e) {} await wvT.waitFor(() => !m.isConnected || m.state === "closed", 5000, 30); }
    }
    /** The sites of the entry in the menu `open` gives, then a click on each: the menu opened again for each one,
     *  its submenu opened for real (a command on an entry of a popup never opened is not delivered, and one that
     *  is closes the menu: .claude/rules/tests.md). */
    async function sitesAre(open, want) {
        const show = (menu) => sitesOf(menu).map((m) => [m.getAttribute("data-wv-search-in"), m.getAttribute("label")]);
        assert.deepEqual(show(entryOf(await open())), want.map((s) => [s[0], s[1]]));
        for (const [key, , url] of want) {
            await closeAll();
            const pop = await open(), menu = entryOf(pop), sub = menu.querySelector(":scope > menupopup");
            assert.ok(await wvT.waitFor(() => pop.state === "open", 5000, 20), "the menu is open (" + pop.state + ")");
            menu.open = true;
            assert.ok(await wvT.waitFor(() => sub.state === "open", 5000, 20), "Search In opens (" + sub.state + ")");
            launched = [];
            sitesOf(menu).find((m) => m.getAttribute("data-wv-search-in") === key).doCommand();
            await wvT.waitFor(() => launched.length, 3000, 20);
            assert.deepEqual(launched, [url], key);
        }
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsWebMenu", "_wvAmWorkMenu", "_wvPeopleRowMenu", "_wvPeopleCreate"]) wvT.method(m);
        win = Zotero.getMainWindow();
        origLaunchURL = Zotero.launchURL;
        Zotero.launchURL = (u) => { launched.push(String(u)); };
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
    });
    afterEach(async function () { await closeAll(); launched = []; });
    after(async function () {
        Zotero.launchURL = origLaunchURL;
        for (const id of people) { try { await wv._wvPeopleRemove(id); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
    });

    it("a Chinese reference: one entry under Open in Browser with the four sites; each opens its own search, none before a click", async function () {
        const pop = await refMenu(zhEntry);
        const menu = entryOf(pop);
        assert.ok(menu, "the entry");
        assert.strictEqual(menu.getAttribute("label"), "Search In");
        assert.strictEqual(menu.previousElementSibling.getAttribute("data-wv-refs-act"), "web", "under Open in Browser");
        assert.deepEqual(launched, [], "nothing opened by the menu itself");
        // As drawn in the open menu (the pictures below are of a copy): one label, one icon, in the colour of the globe above it.
        const drawn = (sel) => Array.from(menu.querySelectorAll(":scope > " + sel)).filter((e) => e.getBoundingClientRect().width > 0);
        assert.lengthOf(drawn(".menu-text"), 1, "one label");
        assert.lengthOf(drawn(".menu-icon"), 1, "one icon");
        const colour = (el) => { const cs = win.getComputedStyle(el); return [cs.getPropertyValue("-moz-context-properties"), cs.fill]; };
        const globe = menu.previousElementSibling.querySelector(":scope > .menu-icon");
        assert.include(colour(globe)[0], "fill", "fixture: Zotero colours the globe");
        assert.deepEqual(colour(drawn(".menu-icon")[0]), colour(globe), "the magnifier's colour is the globe's");
        assert.include(sitesOf(menu)[0].getAttribute("tooltiptext"), "https://kns.cnki.net/", "the address in its tooltip");
        assert.include(sitesOf(menu)[0].getAttribute("tooltiptext"), ZH, "readable");
        await closeAll();
        await sitesAre(() => refMenu(zhEntry), SITES);
    });

    it("an English reference: no entry", async function () {
        const pop = await refMenu(enEntry);
        assert.ok(pop.querySelector("[data-wv-refs-act='web']"), "Open in Browser");
        assert.notOk(entryOf(pop));
    });

    it("a Japanese reference in Chinese characters only: no entry in a list with kana, in the reference's menu and in a row's", async function () {
        const ID = 987654321, now = wv._wvRefsEntriesNow || (wv._wvRefsEntriesNow = new Map());
        const ja = { text: "日本食事会(1982):児童生徒健康状況調査報告書", rects: [[1, 10, 50, 50, 60]] };
        const kana = [{ text: "甲乙(1980):食事のしらべ,1", rects: [[1, 10, 70, 50, 80]] }, { text: "丙丁(1981):こどもの健康,2", rects: [[1, 10, 90, 50, 100]] }];
        const menus = {
            card: (entry) => { withAnchor((a, at) => wv._wvRefsWebMenu({ ...ctx(), itemID: ID }, entry, a, at, true)); return opened("wv-refs-menu"); },
            row: async (entry) => {
                withAnchor((a, at) => wv._wvRowWebMenu({ ...ctx(), itemID: ID }, entry, a, { at }));
                const pop = await wvT.waitFor(() => Array.from(win.document.querySelectorAll("menupopup")).find((m) => m.state === "open" && m.querySelector("[data-wv-refs-act='web']")), 5000, 50);
                assert.ok(pop, "the row's menu opened");
                return pop;
            },
        };
        const close = async (pop) => { pop.hidePopup(); await wvT.waitFor(() => !pop.isConnected || pop.state === "closed", 5000, 30); };
        try {
            for (const [where, open] of Object.entries(menus)) {
                now.set(ID, [ja, ...kana]);
                let pop = await open(ja);
                assert.ok(pop.querySelector("[data-wv-refs-act='web']"), where + ": Open in Browser");
                assert.notOk(entryOf(pop), where + ": no Chinese sites");
                await close(pop);
                now.set(ID, [zhEntry, enEntry]);
                pop = await open(zhEntry);
                assert.ok(entryOf(pop), where + ": a Chinese list keeps them");
                await close(pop);
            }
        }
        finally { now.delete(ID); }
    });

    it("a scan's spaces between Chinese or Japanese characters: closed in the entry its row, card and searches read", function () {
        const t = "山 田 花 子(1982):国 民 食 事 の 現 状, 昭 和55年 成 績,41";
        const doc = { content: [{ type: "heading", content: [{ text: "References" }] }, { type: "list", content: [{ type: "listitem", reference: true, content: [{ text: t }] }] }] };
        assert.deepEqual(Array.from(Zotero.Weavero.lib.wvRefListFlagged(doc), (e) => e.text), ["山田花子(1982):国民食事の現状, 昭和55年成績,41"]);
    });

    it("a paper you do not have (a researcher's Publications): the entry for a Chinese title, with no DOI too; none for an English one", async function () {
        const work = (title, doi, url) => withAnchor((a, at) => wv._wvAmWorkMenu(win, a, at, { title, doi }, url));
        await sitesAre(() => { assert.ok(work(ZH, "", ""), "a menu"); return opened("wv-am-work-menu"); }, SITES);
        await closeAll();
        assert.ok(work("Drops on a wall", "10.5555/wv.drops", "https://doi.org/10.5555/wv.drops"));
        assert.notOk(entryOf(await opened("wv-am-work-menu")));
        await closeAll();
        assert.notOk(work("Drops on a wall", "", ""), "nothing to show: no menu, as before");
    });

    it("a researcher: the entry for a name in Chinese, with the one site that searches by author; none for another name", async function () {
        const zh = await wv._wvPeopleCreate("甲", "小乙"), en = await wv._wvPeopleCreate("Doe", "Jane");
        people.push(zh.id, en.id);
        const pop = wv._wvPeopleRowMenu(win, zh.id, null, 10, 10);
        const menu = entryOf(pop);
        assert.ok(menu, "the entry");
        assert.strictEqual(menu.previousElementSibling.getAttribute("data-wv-pp-rmenu"), "refresh");
        await closeAll();
        await sitesAre(async () => wv._wvPeopleRowMenu(win, zh.id, null, 10, 10), [["wanfang", "Wanfang", "https://s.wanfangdata.com.cn/paper?q=" + encodeURIComponent("作者:甲小乙")]]);
        await closeAll();
        assert.notOk(entryOf(wv._wvPeopleRowMenu(win, en.id, null, 10, 10)));
    });

    // The menus' pictures, light and dark (design review): only when WV_TEST_OUT names a folder
    // (.claude/rules/tests.md). A menu is a widget of its own, which the window's drawSnapshot does not hold:
    // its entries are copied onto a menu-coloured block in the window, and that block is drawn.
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "searchin-shots") : ""; } catch (e) { return ""; } };
    async function shot(name, pops) {
        const doc = win.document, H = "http://www.w3.org/1999/xhtml";
        const host = doc.createElementNS(H, "div");
        host.setAttribute("style", "position: fixed; top: 60px; left: 40px; z-index: 2147483647; display: flex; align-items: flex-start; gap: 4px; padding: 12px; background: Field;");
        for (const p of pops) {
            const box = doc.createXULElement("vbox");
            box.id = p.id;
            box.className = p.className;
            box.setAttribute("style", "appearance: none; background: Menu; color: MenuText; border: 1px solid ThreeDShadow; border-radius: 6px; padding: 4px 0;" + (p.id === "wv-refs-menu" ? " width: 420px;" : " min-width: 150px;"));
            // A `menu` draws its own children: a deep copy would have them twice.
            for (const k of Array.from(p.children)) box.appendChild(k.cloneNode(k.localName !== "menu"));
            host.appendChild(box);
        }
        await closeAll();
        doc.documentElement.appendChild(host);
        // Zotero colours the icons inside a menupopup only (scss/components/_menu.scss).
        for (const i of Array.from(host.querySelectorAll(".menu-icon"))) i.setAttribute("style", "-moz-context-properties: fill, fill-opacity; fill: var(--fill-secondary);");
        try {
            await wvT.sleep(300); // fixed-wait: the copy's layout and the theme's repaint
            const r = host.getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
            const c = doc.createElementNS(H, "canvas");
            c.width = bmp.width;
            c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const bin = atob(c.toDataURL("image/png").split(",")[1]);
            await IOUtils.makeDirectory(outDir(), { ignoreExisting: true });
            await IOUtils.write(PathUtils.join(outDir(), name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), Uint8Array.from(bin, (x) => x.charCodeAt(0)));
        }
        finally { host.remove(); }
    }
    it("pictures of the menus, light and dark (only with WV_TEST_OUT)", async function () {
        if (!outDir()) return;
        const DARK = "ui.systemUsesDarkTheme";
        const zh = people[0];
        try {
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                let pop = await refMenu(zhEntry);
                await shot("reference-zh-" + tone, [pop, entryOf(pop).querySelector("menupopup")]);
                await shot("reference-en-" + tone, [await refMenu(enEntry)]);
                pop = wv._wvPeopleRowMenu(win, zh, null, 10, 10);
                await shot("researcher-zh-" + tone, [pop, entryOf(pop).querySelector("menupopup")]);
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
    });
});
