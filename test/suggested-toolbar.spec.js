/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The Suggested button in the collections pane's toolbar (src/modules/suggested-toolbar.ts; MJT 2026-12-26 11:20, of the Suggested
// tab: "it is difficult to discover and access"):
//   - beside the Researchers button, one per library view; its own setting, and none while the Suggested tab is off (betas);
//   - it is for what the user is looking at: the selected papers (two or more), else the collections, the saved search or the
//     library selected; a place that is none of these (Trash, Duplicate Items) gives the library, and the tooltip says so;
//   - on a tab open already it changes what that is based on; the bases left stay first in "Based On";
//   - in a narrow pane it goes before the Researchers button, and nothing of Zotero's is pushed.
// Without the button every case fails at the fixture. All data invented; nothing asks the network.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/suggested-toolbar/, the tooltips' words in tips-z<major>.txt.

describe("Weavero — the Suggested button in the collections toolbar", function () {
    this.timeout(120000);
    const ID = "wv-sg-tb-button", PP = "wv-pp-tb-button", MENU = "wv-sg-tb-menu", PREF = "weavero.suggestedToolbarButton", LAYOUT = "weavero.bookmarksLayout", DARK = "ui.systemUsesDarkTheme";
    const made = [], tips = [], kept = [];
    let wv, lib, win, doc, zp, ZT, drops, films, search, size = null, asked = 0;
    const user = () => Zotero.Libraries.userLibraryID;
    const prefSet = (key, value) => {
        kept.push([key, Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(key) ? Zotero.Prefs.get(key) : undefined]);
        if (value === undefined) Zotero.Prefs.clear(key); else Zotero.Prefs.set(key, value);
    };
    const until = (f, what, ms = 10000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const all = (w = win) => Array.from(w.document.querySelectorAll("#" + ID));
    /** The left pane of the library view on screen, and its button. */
    const col = (w = win) => { const v = w.ZoteroPane.libraryView; return v && typeof v.getElement === "function" ? v.getElement("zotero-collections-pane") : w.document.getElementById("zotero-collections-pane"); };
    const btn = (w = win) => col(w).querySelector("#" + ID), pp = (w = win) => col(w).querySelector("#" + PP);
    const drawn = (el) => { const r = el.getBoundingClientRect(), cs = win.getComputedStyle(el); return cs.display !== "none" && cs.visibility === "visible" && r.width > 0; };
    const view = (w = win) => wv._wvSgViewOf(w), sgTabs = () => ZT._tabs.filter((t) => String(t.type).startsWith("wvsuggested"));
    const libTab = () => ZT._tabs.find((t) => String(t.type).startsWith("library"));
    /** The tooltip, as the pointer brings it. */
    const tip = (b = btn()) => { b.dispatchEvent(new win.MouseEvent("mouseenter")); const t = b.getAttribute("tooltiptext"); tips.push(t); return t; };
    const press = (b = btn()) => b.doCommand();
    const front = async () => {
        if (ZT.selectedID === libTab().id) return;
        ZT.select(libTab().id);
        await until(() => ZT.selectedID === libTab().id, "the library in front");
        await wvT.sleep(300);   // fixed-wait: Zotero focuses the list from a timer, and selects its first row when none is. Two collections selected in that same moment put their library's heading in that row, and Zotero stops (its own fault: no Weavero code in between).
    };
    const none = async () => { wv._wvSgClose(win); await front(); };
    const place = async (go) => { await front(); await go(zp.collectionsView); await until(() => zp.itemsView && zp.itemsView.rowCount >= 0, "its list"); await zp.itemsView.waitForLoad(); zp.itemsView.selection.clearSelection(); };
    const shows = (b, what) => until(() => view() && ZT.selectedID === sgTabs()[0].id && Object.entries(b).every(([k, v]) => JSON.stringify(view().base[k]) === JSON.stringify(v)), what + ": " + JSON.stringify(view() && view().base));
    const idle = () => until(() => view() && !view().busy && view().settled, "counted", 60000);
    async function paper(title) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = user();
        it.setField("title", title);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function collection(name, items) {
        /** @type {any} */
        const c = new Zotero.Collection();
        c.libraryID = user();
        c.name = name;
        await c.saveTx();
        await Zotero.DB.executeTransaction(async () => { await c.addItems(items.map((x) => x.id)); });
        return c;
    }
    async function shot(state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "suggested-toolbar");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const r = col().getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(0, r.top, r.right + 260, 260), 2, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvSgTbWire", "_wvSgTbOpen", "_wvSgTbRemove", "_wvSgViewOf", "_wvSgClose", "_wvLtMenuOpen", "_wvPeopleGet"]) wvT.method(m);
        lib = wvT.lib();
        win = Zotero.getMainWindow(); doc = win.document; zp = win.ZoteroPane; ZT = win.Zotero_Tabs;
        size = [win.outerWidth, win.outerHeight];
        await wvT.room(win, 1280, 860);
        wv._wvPeopleGet = async () => { asked++; throw new Error("no request here"); };
        prefSet("weavero.suggestedTab", true);
        prefSet("weavero.enablePeople", true);
        prefSet("weavero.enableSplitView", true);
        prefSet("weavero.peopleToolbarButton", true);
        prefSet(LAYOUT, "button");
        prefSet(PREF, undefined);
        const l = [];
        for (const t of ["Drops on felt", "Drops on slate", "Drops on cork", "Films on wire", "Films on mesh"]) l.push(await paper("wv-sgtb " + t));
        drops = await collection("Drops", l.slice(0, 3));
        films = await collection("Films", l.slice(3));
        search = new Zotero.Search();
        search.libraryID = user();
        search.name = "Wv Slate";
        search.addCondition("title", "contains", "wv-sgtb");
        await search.saveTx();
        await none();
        await until(() => btn(), "the button");
    });
    after(async function () {
        if (!wv || !win) return;
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { doc.getElementById(MENU)?.hidePopup(); } catch (e) {}
        for (const s of (win._wvTSplits || []).slice()) { try { wv._wvTabSplitSeparate(win, s.id); } catch (e) {} }
        try { await none(); await zp.collectionsView.selectLibrary(user()); } catch (e) {}
        try { delete wv._wvPeopleGet; } catch (e) {}
        for (const [key, had] of kept.splice(0).reverse()) { try { if (had === undefined) Zotero.Prefs.clear(key); else Zotero.Prefs.set(key, had); } catch (e) {} }
        for (const x of [search, films, drops]) { try { if (x) await x.eraseTx(); } catch (e) {} }
        await wvT.erase(...made.slice().reverse());
        const out = Services.env.get("WV_TEST_OUT"), dir = PathUtils.join(Zotero.DataDirectory.dir, "weavero");
        for (const f of ["suggested.json", "suggested-tabs.json"]) await IOUtils.remove(PathUtils.join(dir, f), { ignoreAbsent: true });
        await IOUtils.remove(PathUtils.join(dir, "suggested"), { ignoreAbsent: true, recursive: true });
        if (out) {
            await IOUtils.makeDirectory(PathUtils.join(out, "suggested-toolbar"), { createAncestors: true });
            await IOUtils.writeUTF8(PathUtils.join(out, "suggested-toolbar", "tips-z" + String(Services.appinfo.version).split(".")[0] + ".txt"), Array.from(new Set(tips)).join("\n--\n") + "\n");
        }
        await wvT.room(win, size[0], size[1]);
    });

    it("right before Researchers on Weavero's row, right after it in Zotero's toolbar; as large; Zotero's ink and Weavero's amber", async function () {
        const was = col().style.width;
        try {
            col().style.width = "340px";
            await until(() => drawn(btn()) && drawn(pp()), "both drawn");
            assert.strictEqual(btn().nextElementSibling, pp());
            const a = btn().getBoundingClientRect(), b = pp().getBoundingClientRect();
            assert.approximately(a.width, b.width, 0.5, "as wide");
            assert.approximately(a.height, b.height, 0.5, "as high");
            assert.approximately(a.top, b.top, 0.5, "on one line");
            assert.isAtMost(Math.abs(b.left - a.right), 1, "side by side");
            assert.include(win.getComputedStyle(btn()).getPropertyValue("-moz-context-properties"), "stroke", "the amber reaches the picture");
            assert.strictEqual(all().length, lib.wvViewEls(doc, "zotero-collections-toolbar").length, "one per library view");
            await place((cv) => cv.selectCollection(drops.id));
            await shot("wide");
            await wvT.withPref(LAYOUT, "v125", () => wvT.withPref("weavero.leftTabFeeds", false, async () => {
                await until(() => btn() && pp() && pp().nextElementSibling === btn() && drawn(btn()), "in Zotero's toolbar, right after Researchers");
                assert.strictEqual(all().length, 1);
                const ink = win.getComputedStyle(btn());
                assert.strictEqual(ink.fill, ink.color, "Zotero's ink, not black");
                assert.strictEqual(ink.color, win.getComputedStyle(col().querySelector(":is(#zotero-tb-collection-add, .zotero-tb-collection-add)")).color, "as its neighbour's");
                await shot("v125");
                await wvT.withPref("weavero.enablePeople", false, () => until(() => btn() && !pp() && drawn(btn()), "Researchers off: still there"));
            }));
            await until(() => btn() && btn().nextElementSibling === pp(), "back on the row");
        }
        finally { col().style.width = was; }
    });

    it("each place: the tooltip names it, a press shows it", async function () {
        const lib_ = Zotero.Libraries.userLibrary.name, key = (c) => c.key;
        await place((cv) => cv.selectCollection(drops.id));
        assert.strictEqual(tip(), "Suggested Papers for “Drops”");
        assert.strictEqual(btn().getAttribute("aria-label"), "Suggested Papers for “Drops”");
        press();
        await shows({ kind: "collection", key: drops.key }, "a collection");

        await place((cv) => cv.selectCollection(films.id));
        assert.strictEqual(tip(), "Suggested Papers for “Films”");
        press();
        await shows({ kind: "collection", key: films.key }, "another: the open tab goes to it");
        assert.lengthOf(sgTabs(), 1, "one tab");

        await place((cv) => cv.selectSearch(search.id));
        assert.strictEqual(tip(), "Suggested Papers for “Wv Slate”");
        press();
        await shows({ kind: "search", key: search.key }, "a saved search");

        await place((cv) => cv.selectLibrary(user()));
        assert.strictEqual(tip(), "Suggested Papers for “" + lib_ + "”");
        press();
        await shows({ kind: "library", lib: user() }, "the library");

        await place((cv) => cv.selectCollection(drops.id));
        const iv = zp.itemsView;
        await iv.selectItems([made[0].id]);
        assert.strictEqual(tip(), "Suggested Papers for “Drops”", "one paper selected: its collection");
        await iv.selectItems([made[0].id, made[2].id]);
        assert.strictEqual(tip(), "Suggested Papers for 2 Selected Papers");
        press();
        await shows({ kind: "items" }, "the selected papers");
        assert.sameMembers(view().base.keys, [made[0], made[2]].map(key));
    });

    it("several collections selected: those", async function () {
        await place((cv) => cv.selectCollection(drops.id));
        const cv = zp.collectionsView;
        cv.selection.toggleSelect(cv.getRowIndexByID("C" + films.id));
        if (!zp.getCollectionTreeRows || zp.getCollectionTreeRows().length < 2) { assert.isBelow(Number(Services.appinfo.version.split(".")[0]), 140, "one place at a time only before Zotero 10"); return; }
        await zp.itemsView.waitForLoad();
        await until(() => zp.itemsView.rowCount >= 5, "the papers of both, under their library's name");
        const t = tip();
        assert.isTrue(t.startsWith("Suggested Papers for “") && !t.includes("\n"), t);
        press();
        await shows({ kind: "collections" }, "both");
        assert.sameMembers(view().base.keys, [drops.key, films.key]);
        await place((v) => v.selectCollection(drops.id));
    });

    it("a place suggestions cannot be based on: the library, and the tooltip says so", async function () {
        await none();
        for (const id of ["T", "D"]) {
            await place((cv) => cv.selectByID(id + user()));
            const row = zp.getCollectionTreeRows ? zp.getCollectionTreeRows()[0] : zp.getCollectionTreeRow(), name = row.getName();
            assert.isTrue(id === "T" ? row.isTrash() : row.isDuplicates(), "fixture: " + name);
            assert.strictEqual(tip(), "Suggested Papers for “" + Zotero.Libraries.userLibrary.name + "”\nSuggestions cannot be based on “" + name + "”: these are for the whole library");
            press();
            await shows({ kind: "library", lib: user() }, name);
        }
    });

    it("the bases left stay first in Based On, the last three; one of them goes back to it", async function () {
        await none();
        for (const c of [drops, films]) { await place((cv) => cv.selectCollection(c.id)); press(); await shows({ key: c.key }, c.name); await idle(); }
        await place((cv) => cv.selectSearch(search.id)); press(); await shows({ kind: "search" }, "the search"); await idle();
        await place((cv) => cv.selectLibrary(user())); press(); await shows({ kind: "library" }, "the library"); await idle();
        const open = async () => {
            doc.querySelector("#tabs-deck > [data-wv-suggested] .wv-sg-base").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            return until(() => Array.from(doc.querySelectorAll("menupopup")).find((m) => m.state === "open" && m.querySelector("[data-wv-sg-base]")), "Based On");
        };
        const pop = await open(), l = Array.from(pop.querySelectorAll('[data-wv-sg-base^="last-"]'));
        assert.deepEqual(l.map((x) => x.getAttribute("label")), ["Wv Slate", "Films", "Drops"]);
        l[1].dispatchEvent(new win.Event("command", { bubbles: true }));
        pop.hidePopup();
        await shows({ key: films.key }, "Films again");
        await idle();
        assert.deepEqual(view().last.map((b) => b.kind), ["library", "search", "collection"], "the one shown is not offered, the oldest is Drops");
        assert.deepEqual(view().saved().last.map((b) => b.kind), ["library", "search", "collection"], "kept with the tab");
    });

    it("pressed for what the tab shows already, or while the tab is in front: only brought to the front", async function () {
        await none();
        await place((cv) => cv.selectCollection(drops.id));
        press();
        await shows({ key: drops.key }, "Drops");
        await idle();
        const was = view().calc, last = view().last.length;
        await place((cv) => cv.selectCollection(drops.id));
        press();
        await shows({ key: drops.key }, "Drops still");
        assert.strictEqual(view().calc, was, "nothing counted again");
        await wv._wvSgTbOpen(win, btn(), "here");
        assert.strictEqual(view().base.key, drops.key);
        assert.lengthOf(view().last, last);
    });

    it("the keyboard: focused, it says what it is for; Enter opens it", async function () {
        await none();
        await place((cv) => cv.selectCollection(films.id));
        win.focus();
        btn().focus();
        assert.strictEqual(doc.activeElement, btn(), "takes the focus");
        btn().dispatchEvent(new win.FocusEvent("focus"));
        assert.strictEqual(btn().getAttribute("aria-label"), "Suggested Papers for “Films”");
        wvT.realKey(win, "Enter");
        await shows({ key: films.key }, "Enter");
    });

    it("a middle click opens it behind; Ctrl/Cmd+click beside the library", async function () {
        await none();
        await place((cv) => cv.selectCollection(drops.id));
        btn().dispatchEvent(new win.MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }));
        await until(() => view() && view().base.key === drops.key, "opened");
        assert.strictEqual(ZT.selectedID, libTab().id, "the library stays in front");
        await none();
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, !Zotero.isMac, false, false, !!Zotero.isMac, 0, null, 0);
        btn().dispatchEvent(ev);
        const s = await until(() => sgTabs()[0] && wv._wvTabSplitOf(win, sgTabs()[0].id), "in a split view");
        assert.include([s.left, s.right], libTab().id, "beside the library");
        wv._wvTabSplitSeparate(win, s.id);
        await none();
    });

    it("the narrowest pane: it goes first, whole; Researchers' own room is as without it; nothing of Zotero's is pushed", async function () {
        const was = col().style.width;
        /** What is drawn on both rows, and whether it is inside the pane. */
        const kids = () => Array.from(col().querySelectorAll(":scope > .wv-lt-bar > *, .wv-lt-pin, [id^='zotero-collections-toolbar'] > *")).filter((el) => el.id !== ID && drawn(el) && el.localName !== "spacer" && !el.querySelector(".wv-lt-pin"));
        const boxes = () => kids().map((el) => [el.id || el.className, Math.round(el.getBoundingClientRect().width)]);
        try {
            for (const layout of ["button", "tabs", "v125"]) {
                await wvT.withPref(LAYOUT, layout, async () => {
                    let gone = 0, both = 0;
                    // As in a library with groups and feeds: their two pins on the row (left-pane-toolbar.spec.js has real ones).
                    const map = zp.collectionsView._rowMap, had = { HG: map.HG, F1: map.F1 };
                    for (const k of Object.keys(had)) if (map[k] === undefined) map[k] = 0;
                    wv._wvLjRowsChanged(zp.collectionsView);
                    for (const w of [340, 300, 280, 260, 240, 220, 200]) {
                        col().style.width = w + "px";
                        await until(() => btn(), "the button");
                        await wvT.sleep(150);   // fixed-wait: the row's own observers have run.
                        const at = layout + " at " + w + " px", on = drawn(btn()), r = btn().getBoundingClientRect(), edge = col().getBoundingClientRect().right + 0.5;
                        if (on) {
                            assert.isAtLeast(r.width, 27.5, at + ": whole");
                            assert.approximately(r[layout === "v125" ? "left" : "right"], pp().getBoundingClientRect()[layout === "v125" ? "right" : "left"], layout === "v125" ? 9 : 1, at + ": beside Researchers");
                            const lb = layout === "tabs" && col().querySelector(":scope > .wv-lt-bar");
                            if (lb) assert.approximately(pp().getBoundingClientRect().right, lb.getBoundingClientRect().right - parseFloat(win.getComputedStyle(lb).paddingRight), 1, at + ": both at the row's end");
                            assert.isAtMost(r.right, edge, at + ": inside the pane");
                            assert.isTrue(drawn(pp()) && pp().getBoundingClientRect().width > 27, at + ": Researchers there too");
                            both++;
                        }
                        else gone++;
                        if (layout === "button" && (w === 340 || w === 200)) await shot("d-" + w);
                        for (const el of kids()) assert.isAtMost(el.getBoundingClientRect().right, edge, at + ": " + (el.id || el.className) + " inside the pane");
                        const with_ = on ? null : boxes();
                        if (with_) await wvT.withPref(PREF, false, async () => {
                            await until(() => !all().length, "off");
                            await wvT.sleep(150);   // fixed-wait: as above.
                            assert.deepEqual(with_, boxes(), at + ": as without it");
                        });
                    }
                    for (const k of Object.keys(had)) if (had[k] === undefined) delete map[k];
                    wv._wvLjRowsChanged(zp.collectionsView);
                    assert.isAbove(both, 0, layout + ": seen somewhere");
                    if (layout === "button") assert.isAbove(gone, 0, layout + ": gone somewhere");
                });
            }
            col().style.width = "340px";
            await until(() => btn() && drawn(btn()), "room again: back");
        }
        finally { col().style.width = was; }
    });

    it("Hide Suggested Button: gone from both windows; back from the row's menu; the tab off, none and no entry", async function () {
        const w2 = await wvT.openMainWindow();
        assert.ok(w2, "a second main window");
        try {
            await until(() => btn(w2), "its button", 30000);
            await w2.ZoteroPane.collectionsView.selectCollection(films.id);
            await place((cv) => cv.selectCollection(drops.id));
            btn(w2).dispatchEvent(new w2.MouseEvent("mouseenter"));
            assert.strictEqual(btn(w2).getAttribute("tooltiptext"), "Suggested Papers for “Films”", "each window for its own place");
            assert.strictEqual(tip(), "Suggested Papers for “Drops”");
            btn(w2).doCommand();
            await until(() => view(w2) && view(w2).base.key === films.key, "opened in its own window");
            assert.isNotOk(view(), "not in the other");
            await wvT.front(win);   // The other window was in front: its menu would close as this one comes forward.
            btn().dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 200, screenY: 200 }));
            const m = await until(() => { const x = doc.getElementById(MENU); return x && x.state === "open" && x; }, "its menu");
            const items = Array.from(m.querySelectorAll("menuitem"));
            await until(() => items[0].getAttribute("label"), "its words");
            assert.deepEqual(items.map((x) => x.getAttribute("label")), ["Hide Suggested Button"]);
            items[0].doCommand();
            m.hidePopup();
            await until(() => !all().length && !all(w2).length, "gone from both");
            assert.strictEqual(Zotero.Prefs.get(PREF), false);
            assert.ok(pp(), "Researchers stays");
            const row = async () => {
                await wv._wvLtMenuOpen(win, col().querySelector(":scope > .wv-lt-bar"), { screenX: 0, screenY: 0, preventDefault() {}, stopPropagation() {} });
                return until(() => { const x = doc.getElementById("wv-lt-menu"); return x && x.state === "open" && x; }, "the row's menu");
            };
            let r = await row();
            const mi = r.querySelector("#wv-lt-mi-suggested-button");
            assert.ok(mi, "its entry");
            await until(() => mi.getAttribute("label") === "Suggested Button", "named");
            assert.notStrictEqual(mi.getAttribute("checked"), "true");
            assert.strictEqual(r.querySelector("#wv-lt-mi-researchers-button").nextElementSibling, mi, "after Researchers'");
            mi.doCommand();
            r.hidePopup();
            await until(() => btn() && btn(w2), "back in both");
            await wvT.withPref("weavero.suggestedTab", false, async () => {
                await until(() => !all().length && !all(w2).length, "the tab off: none, whatever its own setting says");
                assert.isNull(doc.getElementById("wv-sg-tb-style"), "nor its sheet");
                r = await row();
                assert.isNull(r.querySelector("#wv-lt-mi-suggested-button"), "no entry");
                r.hidePopup();
            });
            await until(() => btn() && btn(w2), "on again: back");
        }
        finally {
            try { wv._wvSgClose(w2); } catch (e) {}
            w2.close();
            await wvT.waitFor(() => !Zotero.getMainWindows().includes(w2) || null, 10000, 100);
            await wvT.settleSecondaryWindows();
            win.focus();
        }
    });

    it("a second library tab has its own, for its own place (Zotero 11)", async function () {
        if (!wvT.nativeWindows() || typeof zp.newLibraryTab !== "function") { assert.lengthOf(all(), 1); return; }
        await none();
        await place((cv) => cv.selectCollection(drops.id));
        const first = ZT.selectedID, had = new Set(ZT._tabs.map((t) => t.id));
        await zp.newLibraryTab();
        const tab = await until(() => ZT._tabs.find((t) => !had.has(t.id) && String(t.type).startsWith("library")), "a second library tab");
        try {
            ZT.select(tab.id);
            const v = await until(() => { const x = zp.getLibraryView(tab.id); return x && x.loaded && x.collectionsView && x; }, "its view", 20000);
            // Loaded for Zotero too: until then it still puts the new tab on the first one's place.
            await until(() => ZT._tabs.find((t) => t.id === tab.id).type === "library", "loaded", 20000);
            await v.collectionsView.selectCollection(films.id);
            await until(() => v.getCollectionTreeRows()[0].ref.id === films.id, "on Films");
            const b2 = await until(() => { const c = v.getElement("zotero-collections-pane"); return c && c.querySelector("#" + ID); }, "its button");
            assert.lengthOf(all(), 2);
            await until(() => tip(b2) === "Suggested Papers for “Films”", "its own place");
            await until(() => tip(all().find((x) => x !== b2)) === "Suggested Papers for “Drops”", "the first tab's stays its own");
            press(b2);
            await shows({ key: films.key }, "its own place shown");
        }
        finally {
            wv._wvSgClose(win);
            ZT.select(first);
            ZT.close(tab.id);
            await wvT.waitFor(() => (!zp.getLibraryView(tab.id) && !doc.getElementById(tab.id)) || null, 8000);
        }
        await until(() => all().length === 1, "the closed tab's button gone");
    });

    it("the wiring's undo leaves nothing; wired again, one in its place; another instance's is built again; nothing was asked", async function () {
        assert.isTrue(wv._wvUnwireMainEntry(win, "suggested-toolbar-button"));
        assert.lengthOf(all(), 0);
        assert.isNull(doc.getElementById("wv-sg-tb-style"));
        assert.isNull(doc.getElementById(MENU));
        assert.isTrue(wv._wvWireMainEntry(win, "suggested-toolbar-button"));
        const b = await until(() => btn(), "back");
        wv._wvSgTbWire(win);
        assert.strictEqual(btn(), b, "left alone");
        b.setAttribute("data-wv-tag", "another");
        wv._wvSgTbWire(win);
        assert.notStrictEqual(btn(), b);
        assert.lengthOf(all(), 1);
        assert.strictEqual(asked, 0, "no request");
    });
});
