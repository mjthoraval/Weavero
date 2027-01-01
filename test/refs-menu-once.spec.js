/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Components, Services */
// A reference's menu -- the card of the cited work, then its entries -- opens ONCE,
// at its final size (refs.ts refsCardMoreAhead, refsGaBoxSize). MJT 2026-11-24, a
// green in-library mark of a PDF's reference list clicked: "the menu opens in two
// steps with a flicker". "More" (the abstract cut at four lines) was decided at
// popupshown and the graphical abstract's box shown when its picture had loaded:
// the menu was drawn, then grew -- a native resize of a menu already on screen.
// The mark, a row's ⋯ and a right-click all open it through _wvRefsMenu, called
// here directly (a stand-in reader in the main window: no PDF needed).
// The menu's height is read at its popupshown in the CAPTURE phase at the window,
// before any listener of the menu's own runs (the card's work is one), i.e. the
// size it was shown at; then again once that work has settled (the picture
// loaded). The two are equal.
describe("Weavero — references: the card's menu opens once, at its final size", function () {
    this.timeout(120000);
    let wv, win, doc;
    const made = [];
    let long, longImg, wideImg, short, sweep, withKids, goneImg, linkedImg, linkedPath, linkedDir;
    const LONG = "We study drops falling on a plate heated above the Leidenfrost point inside a vacuum chamber. "
        + "High-speed imaging resolves the first microseconds of the impact, and simulations reproduce the shapes measured. "
        + "The maximal spreading follows a scaling law derived from an energy balance that includes the vapour layer. "
        + "Three regimes are separated by critical impact velocities, and a model of the vapour layer under the drop explains "
        + "the transitions between them. The model agrees with the experiments within ten percent over two decades of pressure.";

    async function pngBytes(w, h) {
        const c = /** @type {any} */ (Zotero.getMainWindow().document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
        c.width = w; c.height = h;
        const g = c.getContext("2d");
        g.fillStyle = "#2c7be5"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#f5a623"; g.beginPath(); g.arc(w / 2, h / 2, h / 3, 0, Math.PI * 2); g.fill();
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const a = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
        return a;
    }
    async function article(title, abs) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", "2016");
        it.setField("abstractNote", abs);
        it.setCreators([{ creatorType: "author", lastName: "Adams", firstName: "J." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function picture(parent, w, h) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-refs-once-" + w + "x" + h + "-" + Date.now() + ".png");
        await IOUtils.write(path, await pngBytes(w, h));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        try { await IOUtils.remove(path); } catch (e) {}
        made.unshift(att);
        return att;
    }

    /** The menu as it is drawn: its height (the element's and its window's), "More" on
     *  screen or not, the picture's box. */
    function snap(pop) {
        const card = pop.querySelector(".wv-refs-card");
        const more = card && card.querySelector(".wv-refs-card-more");
        const box = card && card.querySelector(".wv-refs-card-ga");
        const br = box ? box.getBoundingClientRect() : null;
        return {
            h: pop.getBoundingClientRect().height,
            oh: pop.getOuterScreenRect().height,
            more: !!more && win.getComputedStyle(more).display !== "none",
            box: br ? [Math.round(br.width * 10) / 10, Math.round(br.height * 10) / 10] : null,
        };
    }

    /** Open `item`'s menu; its snap when it was shown (capture at the window) and once
     *  the card's work has settled. */
    async function openMenu(item, picture) {
        const reader = { _window: win, itemID: null, tabID: null };
        const btn = doc.getElementById("tab-bar-container") || doc.documentElement;
        let first = null;
        const onShown = (e) => {
            const p = doc.getElementById("wv-refs-menu");
            if (p && e.target === p && !first) { try { first = snap(p); } catch (er) { first = { err: String(er) }; } }
        };
        win.addEventListener("popupshown", onShown, true);
        let pop;
        try {
            wv._wvRefsMenu(reader, [item.id], "primary", btn);
            pop = doc.getElementById("wv-refs-menu");
            assert.ok(pop, "the menu");
            assert.ok(await wvT.waitFor(() => first, 5000, 10), "shown (" + pop.state + ")");
        }
        finally { win.removeEventListener("popupshown", onShown, true); }
        if (picture) {
            assert.ok(await wvT.waitFor(() => { const i = pop.querySelector(".wv-refs-card-ga > img"); return i && i.complete && i.naturalWidth > 0; }, 5000, 20), "the picture loaded");
        }
        await wvT.sleep(400);
        return { pop, first, last: snap(pop) };
    }
    async function closeMenu(pop) {
        try { pop.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 3000, 50);
    }
    function sameSize(m, what) {
        assert.notProperty(m.first, "err");
        assert.approximately(m.last.h, m.first.h, 0.5, what + ": the menu's height as it was shown (" + JSON.stringify(m.first) + " -> " + JSON.stringify(m.last) + ")");
        assert.approximately(m.last.oh, m.first.oh, 0.5, what + ": its window's too");
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvRefsMenu");
        win = Zotero.getMainWindow(); doc = win.document;
        long = await article("Drop impact on a heated plate in a vacuum chamber", LONG);
        longImg = await article("Drop impact, with a graphical abstract", LONG);
        await picture(longImg, 480, 280);
        wideImg = await article("Drop impact, with a wide graphical abstract", LONG);
        await picture(wideImg, 600, 150);
        short = await article("Splashing of ethanol drops", "Ethanol drops splash on glass.");
        sweep = await article("Drop impact, abstracts of every length", LONG);
        goneImg = await article("Drop impact, a picture gone from the disk", "Ethanol drops splash on glass.");
        const gonePic = await picture(goneImg, 480, 280);
        assert.isTrue(await gonePic.fileExists(), "fixture: the picture's file, seen by Zotero");
        const gonePath = await gonePic.getFilePathAsync();
        assert.ok(gonePath, "fixture: the picture's path");
        if (gonePath) await IOUtils.remove(gonePath);
        // A LINKED picture (a file outside Zotero's storage, maybe on a network share).
        linkedImg = await article("Drop impact, a linked graphical abstract", "Ethanol drops splash on glass.");
        linkedDir = PathUtils.join(PathUtils.tempDir, "wv-refs-once-linked-" + Date.now());
        await IOUtils.makeDirectory(linkedDir);
        const linkedFile = PathUtils.join(linkedDir, "graphical-abstract.png");
        await IOUtils.write(linkedFile, await pngBytes(480, 280));
        const linkedAtt = await /** @type {any} */ (Zotero.Attachments).linkFromFile({ file: Zotero.File.pathToFile(linkedFile), parentItemID: linkedImg.id });
        linkedAtt.attachmentContentType = "image/png";
        await linkedAtt.saveTx();
        made.unshift(linkedAtt);
        linkedPath = linkedAtt.getFilePath();
        assert.ok(linkedPath, "fixture: the linked picture's path");
        withKids = await article("Drop impact, with a link and a PDF", "Ethanol drops splash on glass.");
        const link = await /** @type {any} */ (Zotero.Attachments).linkFromURL({ url: "https://example.org/wv-once-page", parentItemID: withKids.id, title: "Data repository page" });
        made.unshift(link);
        const pdf = await wvT.createTestPDFItem("wv-refs-once", { parentItemID: withKids.id });
        made.unshift(pdf);
    });

    after(async function () {
        const p = doc && doc.getElementById("wv-refs-menu");
        if (p) await closeMenu(p);
        await wvT.erase(...made);
        if (linkedDir) { try { await IOUtils.remove(linkedDir, { recursive: true }); } catch (e) {} }
    });

    it("a long abstract: \"More\" is there when the menu is first drawn, and the menu keeps its height", async function () {
        const m = await openMenu(long, false);
        try {
            assert.isTrue(m.first.more, "More at the menu's first layout: " + JSON.stringify(m.first));
            assert.isTrue(m.last.more, "and after");
            sameSize(m, "a long abstract");
        }
        finally { await closeMenu(m.pop); }
    });

    it("a short abstract: no \"More\", and the menu keeps its height", async function () {
        const m = await openMenu(short, false);
        try {
            assert.isFalse(m.first.more, "no More: " + JSON.stringify(m.first));
            assert.isFalse(m.last.more);
            sameSize(m, "a short abstract");
        }
        finally { await closeMenu(m.pop); }
    });

    // The cut is decided on an off-screen double of the card (the menu's content has no
    // layout before it opens): its verdict must be the open menu's own, on both sides of
    // the fourth line.
    it("at every length of abstract, the \"More\" decided before the open is the open menu's own verdict", async function () {
        const words = LONG.split(" ");
        const reader = { _window: win, itemID: null, tabID: null };
        const btn = doc.getElementById("tab-bar-container") || doc.documentElement;
        const out = [];
        for (let n = 24; n <= words.length; n += 3) {
            sweep.setField("abstractNote", words.slice(0, n).join(" "));
            await sweep.saveTx();
            let at = null;
            const onShown = (e) => {
                const p = doc.getElementById("wv-refs-menu");
                if (!p || e.target !== p || at) return;
                const abs = p.querySelector(".wv-refs-card-abs"), more = p.querySelector(".wv-refs-card-more");
                at = { n, ahead: !more.hidden, menu: abs.scrollHeight > abs.clientHeight + 1, lines: Math.round(abs.scrollHeight / Math.max(1, parseFloat(win.getComputedStyle(abs).lineHeight) || 17)) };
            };
            win.addEventListener("popupshown", onShown, true);
            try {
                wv._wvRefsMenu(reader, [sweep.id], "primary", btn);
                assert.ok(await wvT.waitFor(() => at, 5000, 10), "shown, " + n + " words");
            }
            finally { win.removeEventListener("popupshown", onShown, true); }
            await closeMenu(doc.getElementById("wv-refs-menu"));
            out.push(at);
        }
        assert.deepEqual(out.filter(x => x.ahead !== x.menu), [], "the verdict before the open is the menu's: " + JSON.stringify(out));
        assert.ok(out.some(x => x.menu) && out.some(x => !x.menu), "both sides of the cut tried: " + JSON.stringify(out));
    });

    it("a graphical abstract: its box has its room before the picture loads; the menu keeps its height", async function () {
        const m = await openMenu(longImg, true);
        try {
            assert.isTrue(m.first.more, "More at the first layout");
            assert.deepEqual(m.first.box, [240, 140], "the picture's room kept from the start (240 x 140: its size not known yet)");
            assert.deepEqual(m.last.box, [240, 140], "the same once it has loaded");
            const r = m.pop.querySelector(".wv-refs-card-ga > img").getBoundingClientRect();
            assert.ok(r.width <= 240.5 && r.height <= 140.5 && r.width > 50, "the picture at most 240 x 140 (" + r.width + " x " + r.height + ")");
            sameSize(m, "a graphical abstract");
        }
        finally { await closeMenu(m.pop); }
    });

    // MJT 2026-11-24, the card's menu "first appears as a rectangle with a grey background": Windows
    // 11 draws menus on its Mica backdrop, and a NEW popup window shows that backdrop alone until
    // Gecko's first frame of it (filmed off the screen: 60-80 ms; Zotero's own items-list menu at its
    // first opening only, a kept menu never). The reference menu was a new menupopup at every opening;
    // it is now one element per window, kept between openings with its popup window (refs.ts
    // refsMenuPopup). What a spec can see is that element: the same at every opening, the new
    // reference's content in it, and, closed, emptied and out of the way -- no #wv-refs-menu, none of
    // this instance's listeners or expandos left on it.
    it("one menu element per window, kept between openings (its popup window with it), emptied while closed", async function () {
        const Cu = Components.utils;
        const scope = Cu.getGlobalForObject(wv._wvWireTag);
        const ours = (el) => Array.from(Services.els.getListenerInfoFor(el)).filter((li) => { try { return typeof li.listenerObject === "function" && Cu.getGlobalForObject(li.listenerObject) === scope; } catch (e) { return false; } }).length;
        const m1 = await openMenu(long, false);
        const el = m1.pop;
        const n1 = ours(el);
        m1.pop._wvFdFeed = 1;   // an opener's expando (feeds-badge.ts)
        await closeMenu(m1.pop);
        // Booleans, never an element, in an assertion: a failure carrying one is not reported.
        assert.isFalse(!!doc.getElementById("wv-refs-menu"), "closed: no #wv-refs-menu");
        const idle = doc.getElementById("wv-refs-menu-idle");
        assert.isTrue(!!idle && idle === el, "the closed menu waits, the same element (" + (idle ? idle.localName : "none") + ")");
        assert.equal(idle.childNodes.length, 0, "emptied");
        assert.equal(ours(idle), 0, "none of the opening's listeners left on it");
        assert.isFalse("_wvFdFeed" in idle, "nor its expandos");
        const m2 = await openMenu(short, false);
        try {
            assert.isTrue(m2.pop === el, "the next opening is the same element");
            assert.equal(m2.pop.querySelector(":scope > .wv-refs-card").getAttribute("data-wv-refs-card"), String(short.id), "with the new reference's card, alone");
            assert.equal(m2.pop.querySelectorAll(".wv-refs-card").length, 1);
            assert.equal(ours(m2.pop), n1, "as many listeners as one opening has (" + n1 + ")");
            sameSize(m2, "the kept menu");
        }
        finally { await closeMenu(m2.pop); }
    });

    // MJT 2026-12-30 22:14. Firefox 153 takes the window of a closed popup away after 15 s; a spec sees no window, so: what tells it not to,
    // on Windows alone, on the kept element only, and gone with it.
    it("Windows: the kept menu says that its window is to be kept (Firefox 153 takes it away after 15 s); gone with the plugin's end", async function () {
        const Z = /** @type {any} */ (Zotero), was = Z.isWin, drop = (d) => { const el = d.getElementById("wv-refs-menu-idle"); if (el) el.remove(); };
        const opened = async (isWin) => {
            drop(doc);   // made anew
            Z.isWin = isWin;
            let m;
            try { m = await openMenu(short, false); }
            finally { Z.isWin = was; }
            const up = m.pop.getAttribute("neverhidden");
            await closeMenu(m.pop);
            const idle = doc.getElementById("wv-refs-menu-idle");
            return { up, idle: idle ? idle.getAttribute("neverhidden") : "no element" };
        };
        try {
            assert.deepEqual(await opened(false), { up: null, idle: null }, "elsewhere: nothing");
            assert.deepEqual(await opened(true), { up: "true", idle: "true" }, "Windows: open, and kept closed");
            // Another window has its own.
            const w2 = await wvT.openMainWindow(), d2 = w2.document;
            try {
                Z.isWin = true;
                try { wv._wvRefsMenu({ _window: w2, itemID: null, tabID: null }, [short.id], "primary", d2.getElementById("tab-bar-container") || d2.documentElement); }
                finally { Z.isWin = was; }
                const other = await wvT.waitFor(() => { const p = d2.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
                assert.isTrue(!!other && other.getAttribute("neverhidden") === "true", "the other window's menu");
                other.hidePopup();
                assert.ok(await wvT.waitFor(() => d2.getElementById("wv-refs-menu-idle"), 3000, 20), "kept there too");
                // What the plugin's end does with them (_wvRefsDestroy).
                wv._wvRefsDropMenus();
                assert.deepEqual([doc, d2].map((d) => !!(d.getElementById("wv-refs-menu-idle") || d.getElementById("wv-refs-menu"))), [false, false], "gone from both, their windows with them");
            }
            finally { w2.close(); await wvT.closedMainWindowsGone(); }
            assert.deepEqual(await opened(true), { up: "true", idle: "true" }, "and this one's again, the other window closed");
        }
        finally { Z.isWin = was; drop(doc); }
    });

    // MJT 2026-12-30 22:19, "Still coming on top of the mouse position": a dot at 815 of 1040, a card 266 high, 225 of room under it.
    it("with less room under its line than it is high, the menu goes over the line, never on it; else under it, and at the screen's side it is moved along", async function () {
        const s = win.screen, was = [win.screenX, win.screenY, win.outerWidth, win.outerHeight], says = [];
        const row = doc.createElementNS("http://www.w3.org/1999/xhtml", "div"), dot = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
        row.className = "wv-refs-sec-row";
        row.style.cssText = "position: fixed; left: 40px; width: 300px; height: 24px; margin: 0; padding: 0; z-index: 9999;";
        dot.style.cssText = "position: absolute; left: 20px; top: 8px; width: 8px; height: 8px;";
        row.appendChild(dot);
        const open = async () => {
            wv._wvRefsMenu({ _window: win, itemID: null, tabID: null }, [long.id], "primary", dot);
            const pop = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 10);
            assert.ok(pop, "open");
            await wvT.sleep(300);   // fixed-wait: it is where it stays
            const m = pop.getOuterScreenRect(), r = row.getBoundingClientRect(), y = win.mozInnerScreenY, x = win.mozInnerScreenX;
            await closeMenu(pop);
            return { menu: [m.left, m.top, m.right, m.bottom].map(Math.round), line: [r.top + y, r.bottom + y].map(Math.round), dot: Math.round(x + dot.getBoundingClientRect().left) };
        };
        try {
            win.moveTo(s.availLeft, s.availTop); win.resizeTo(s.availWidth, s.availHeight);
            await wvT.sleep(500);   // fixed-wait: the window takes its place
            (doc.body || doc.documentElement).appendChild(row);
            // Windows lets a menu lie over the taskbar (nsMenuPopupFrame.cpp, GetConstraintRect): its room ends with the screen there
            // (GitHub's, 2027-01-01: a menu whole at 761 px of 768, the taskbar from 720).
            const foot = (Zotero.isWin ? s.top + s.height : s.availTop + s.availHeight) - win.mozInnerScreenY;
            row.style.top = "60px";
            const plain = await open(), high = plain.menu[3] - plain.menu[1];
            assert.isAtLeast(plain.menu[1], plain.line[1] - 6, "room enough: under its line " + JSON.stringify(plain));
            for (const [name, room, over] of [["41 px too few", high - 41, true], ["at the very foot", 10, true], ["enough", high + 30, false]]) {
                row.style.top = (foot - Number(room) - 24) + "px";
                const at = await open(), [, top, , bottom] = at.menu;
                says.push(name + " " + JSON.stringify(at));
                assert.isTrue(over ? bottom <= at.line[0] + 6 : top >= at.line[1] - 6, "off its line (its frame's edge apart), " + says[says.length - 1]);
                assert.approximately(bottom - top, high, 1, "whole, " + name);
            }
            row.style.top = "60px"; row.style.left = (s.availLeft + s.availWidth - win.mozInnerScreenX - 60) + "px";
            const side = await open();
            assert.isAbove(side.menu[2], side.dot + 8, "at the screen's side: moved along, not turned to the other side of the dot " + JSON.stringify(side));
        }
        finally { row.remove(); win.moveTo(was[0], was[1]); win.resizeTo(was[2], was[3]); }
        this.test.title += " (" + says.join("; ") + ")";
    });

    // A picture whose file has gone from the disk (MJT 2026-12-02, "Why the empty space?"): no
    // room kept for it -- a box that never gets its picture is an empty band, and dropping it
    // once the menu is up is a second resize. Zotero's cached answer still says "there".
    it("a picture whose file is gone: no room kept for it, and the menu keeps its height", async function () {
        const m = await openMenu(goneImg, false);
        try {
            assert.isTrue(!m.first.box || (m.first.box[0] === 0 && m.first.box[1] === 0), "no picture's room at the first layout: " + JSON.stringify(m.first));
            sameSize(m, "a picture whose file is gone");
        }
        finally { await closeMenu(m.pop); }
    });

    // A LINKED picture (review 2026-12-02): its file may be on a network share, where a stat on
    // the main thread holds the menu until the share's timeout. No stat of it while the menu is
    // built (Zotero's cached answer instead, the box kept when it is unknown); the picture still
    // has its room from the start and loads.
    it("a linked picture: no stat of its file while the menu is built, its room kept, the picture drawn", async function () {
        const F = /** @type {any} */ (Zotero.File);
        const origPath = F.pathToFile;
        const seen = [];
        /** @this {any} */
        const spy = function (p) { seen.push(String(p)); return origPath.apply(this, arguments); };
        // Only the menu's synchronous build is watched: the stat it must not do.
        const hadOwn = Object.prototype.hasOwnProperty.call(wv, "_wvRefsMenu");
        const origMenu = wv._wvRefsMenu;
        wv._wvRefsMenu = /** @this {any} */ function () {
            F.pathToFile = spy;
            try { return origMenu.apply(this, arguments); }
            finally { F.pathToFile = origPath; }
        };
        let m;
        try { m = await openMenu(linkedImg, true); }
        finally {
            if (hadOwn) wv._wvRefsMenu = origMenu;
            else delete wv._wvRefsMenu;
            F.pathToFile = origPath;
        }
        try {
            assert.deepEqual(seen.filter(p => p === linkedPath), [], "no stat of the linked file while the menu is built: " + JSON.stringify(seen));
            assert.deepEqual(m.first.box, [240, 140], "the picture's room kept from the start");
            sameSize(m, "a linked picture");
        }
        finally { await closeMenu(m.pop); }
    });

    // The rows of the cited item's attachments (every one since 2026-12-02) with their icons,
    // loaded eagerly (refs.ts refsMenuIconsEager): the icons' boxes have their size before the
    // pictures load, so the menu is drawn at its final height.
    it("attachments' rows: their icons load after the menu is shown, and the menu keeps its height", async function () {
        const m = await openMenu(withKids, false);
        try {
            // A document's entry is inside its row with its buttons (2026-12-03).
            const rows = Array.from(m.pop.querySelectorAll(':scope > [data-wv-refs-act="child"], :scope > menugroup.wv-refs-att-row > [data-wv-refs-act="child"]'));
            assert.equal(rows.length, 2, "the PDF's row and the link's");
            // Zotero 11 (Firefox 143+): the icon is an <html:img>, its picture loaded; Zotero 10: a xul:image.
            if (parseInt(String(Services.appinfo.platformVersion), 10) >= 143) {
                assert.ok(await wvT.waitFor(() => rows.every(r => { const i = r.querySelector("img.menu-icon"); return i && i.complete && i.naturalWidth > 0; }) || null, 3000, 20), "their icons drawn");
            }
            m.last = snap(m.pop);
            sameSize(m, "attachments' rows");
        }
        finally { await closeMenu(m.pop); }
    });

    it("a picture of another shape: reserved whole the first time, fitted to the picture from the next opening on", async function () {
        const m1 = await openMenu(wideImg, true);
        try {
            assert.deepEqual(m1.first.box, [240, 140], "first opening: the whole room");
            const r = m1.pop.querySelector(".wv-refs-card-ga > img").getBoundingClientRect();
            assert.approximately(r.width, 240, 0.5, "the picture fitted in its width");
            assert.approximately(r.height, 60, 0.5, "and its height (600 x 150 at 240 wide)");
            sameSize(m1, "a wide picture, first opening");
        }
        finally { await closeMenu(m1.pop); }
        const m2 = await openMenu(wideImg, true);
        try {
            assert.deepEqual(m2.first.box, [240, 60], "next opening: the box fits the picture");
            sameSize(m2, "a wide picture, next opening");
        }
        finally { await closeMenu(m2.pop); }
    });
});
