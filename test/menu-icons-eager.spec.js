/* global describe, it, before, after, assert, Zotero, wvT */

// Weavero's menu icons are never left to Firefox 153's lazy loading.
//
// Zotero 11 (Firefox 153) draws a menu entry's `image` attribute as an
// `<html:img loading="lazy" class="menu-icon">` (toolkit elements/menu.js,
// `.menu-icon: srcset=image`), and Firefox 153 ESR can leave such an icon in a
// popup unloaded for good: the 16-px box is laid out, nothing is drawn (Mozilla
// bug 2084270, wontfix on ESR 153). MJT 2026-12-02: the reference card's button
// row was an empty band. Every Weavero entry with an `image` goes through
// lib/menu.ts wvMenuImage, which remembers it; a window popupshowing pass
// (wvMenuIconsWire, in the main, reader and note windows' wiring) loads those
// icons at once. Zotero's own `image` entries (Move To, Locate, the
// reader's colours) are left as Zotero draws them.
//
// The headless runner loads lazy icons anyway (the clipping of bug 2084270
// does not happen there; run cards1202red), so the checks read the img's
// `loading` attribute -- the cure -- not only whether the picture loaded.
// Zotero 10 (Firefox 140) draws a xul:image, never lazy: the lazy checks find
// nothing to check there and the "at least one" counts apply on 11 only.

describe("Weavero — menu icons load at once (Firefox 153 lazy menu icons)", function () {
    this.timeout(90000);
    let wv, lib, win, doc;
    const ICON = "data:image/svg+xml;utf8," + encodeURIComponent(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"16\" height=\"16\" viewBox=\"0 0 16 16\"><rect width=\"16\" height=\"16\" fill=\"#3a7\"/></svg>");

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        if (!lib) wvT.absent("Zotero.Weavero.lib");
        if (typeof lib.wvMenuItem !== "function") wvT.absent("lib.wvMenuItem");
        win = wvT.win();
        doc = win.document;
    });

    /** Zotero 11: toolkit menu.js renders an entry's icon as a lazy img. */
    const lazyPlatform = () => {
        try {
            const C = win.customElements.get("menuitem");
            return !!(C && C.fragment && C.fragment.querySelector("img.menu-icon[loading]"));
        }
        catch (e) { return false; }
    };
    const iconOf = (el) => el && el.querySelector(":scope > img.menu-icon");
    const name = (el) => el.id || el.getAttribute("label") || el.getAttribute("data-l10n-id") || el.localName;
    const isWeavero = (el) => {
        if (el.id && el.id.startsWith("wv-")) return true;
        for (const c of el.classList) if (c.startsWith("wv-") || c.startsWith("weavero@mjthoraval-")) return true;
        for (const a of el.attributes) if (a.name.startsWith("data-wv")) return true;
        const id = el.getAttribute("data-l10n-id");
        return !!(id && id.startsWith("weavero-"));
    };
    /** Weavero's `image` entries of `popup` itself (not of its submenus), drawn. */
    const wvIconEntries = (popup) => [...popup.querySelectorAll(":scope > menu[image], :scope > menuitem[image], :scope > menugroup > menuitem[image]")]
        .filter(el => isWeavero(el) && iconOf(el));
    const lazyOf = (els) => els.filter(el => iconOf(el).getAttribute("loading") === "lazy").map(name);

    async function openAtScreen(popup) {
        popup.openPopupAtScreen(win.screenX + 220, win.screenY + 180, false);
        assert.ok(await wvT.waitFor(() => popup.state === "open", 4000, 30), (popup.id || "popup") + " opened");
    }
    async function openSub(menu) {
        const sp = menu.querySelector(":scope > menupopup");
        if (!sp) return null;
        menu.open = true;
        return (await wvT.waitFor(() => sp.state === "open", 2000, 30)) ? sp : null;
    }
    async function closeAll(popup) {
        try { for (const sp of popup.querySelectorAll("menupopup")) if (sp.state !== "closed") sp.hidePopup(); } catch (e) {}
        try { popup.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => popup.state === "closed", 2000, 30);
    }
    /** `ids` selected in the items list. */
    async function selectIDs(ZP, ids) {
        await ZP.selectItems(ids);
        await wvT.waitFor(() => { const s = ZP.getSelectedItems(true) || []; return s.length === ids.length && ids.every(id => s.includes(id)); }, 3000, 30);
    }

    it("a Weavero entry's icon loads at once; an `image` Weavero did not set is left lazy", async () => {
        const pop = doc.createXULElement("menupopup");
        pop.id = "wv-test-menuicons-a";
        (doc.getElementById("mainPopupSet") || doc.documentElement).appendChild(pop);
        try {
            const ours = lib.wvMenuItem(doc, { label: "WV-TEST ours", image: ICON }, pop);
            // A stand-in for Zotero's own `image` entries (createMenuForTarget, locateMenu.js).
            const theirs = doc.createXULElement("menuitem");
            theirs.classList.add("menuitem-iconic");
            theirs.setAttribute("label", "WV-TEST theirs");
            theirs.setAttribute("image", ICON);
            pop.appendChild(theirs);
            await openAtScreen(pop);
            if (lazyPlatform()) {
                assert.ok(iconOf(ours), "the entry is drawn with an img icon");
                assert.notEqual(iconOf(ours).getAttribute("loading"), "lazy", "Weavero's icon is not left lazy");
                assert.ok(await wvT.waitFor(() => iconOf(ours).complete && iconOf(ours).naturalWidth > 0, 3000, 30), "Weavero's icon is drawn");
                assert.equal(iconOf(theirs).getAttribute("loading"), "lazy", "an entry Weavero did not mark is left as toolkit drew it");
            }
            else {
                assert.isNull(iconOf(ours), "Zotero 10: no img icon (xul:image)");
            }
        }
        finally {
            await closeAll(pop);
            pop.remove();
        }
    });

    it("a submenu, an entry built at popupshowing, and one added while the menu is open", async () => {
        if (typeof lib.wvMenuImage !== "function") wvT.absent("lib.wvMenuImage");
        const pop = doc.createXULElement("menupopup");
        pop.id = "wv-test-menuicons-b";
        (doc.getElementById("mainPopupSet") || doc.documentElement).appendChild(pop);
        const menu = doc.createXULElement("menu");
        menu.classList.add("menu-iconic");
        menu.setAttribute("label", "WV-TEST submenu");
        lib.wvMenuImage(menu, ICON);
        const sub = doc.createXULElement("menupopup");
        menu.appendChild(sub);
        pop.appendChild(menu);
        // As Weavero's builders do: the submenu is filled at its own popupshowing.
        let built = null;
        sub.addEventListener("popupshowing", (e) => {
            if (e.target !== sub || built) return;
            built = lib.wvMenuItem(doc, { label: "WV-TEST in the submenu", image: ICON }, sub);
        });
        let atShowing = null;
        pop.addEventListener("popupshowing", (e) => {
            if (e.target !== pop || atShowing) return;
            atShowing = doc.createXULElement("menuitem");
            atShowing.classList.add("menuitem-iconic");
            atShowing.setAttribute("label", "WV-TEST at popupshowing");
            lib.wvMenuImage(atShowing, ICON);
            pop.appendChild(atShowing);
        });
        try {
            await openAtScreen(pop);
            const late = lib.wvMenuItem(doc, { label: "WV-TEST added while open", image: ICON }, pop);
            const sp = await openSub(menu);
            assert.ok(sp, "the submenu opened");
            if (lazyPlatform()) {
                const els = [menu, atShowing, late, built];
                for (const el of els) assert.ok(el && iconOf(el), "drawn with an img icon: " + (el && name(el)));
                assert.deepEqual(lazyOf(els), [], "no Weavero icon left lazy");
            }
        }
        finally {
            await closeAll(pop);
            pop.remove();
        }
    });

    describe("Weavero's own menus", function () {
        let parent, att, found = [];
        const lazyFound = [];
        before(async function () {
            parent = await wvT.createItem("book", { title: "WV-TEST menu icons" });
            att = await wvT.createTestPDFItem("wv-menuicons", { parentItemID: parent.id });
        });
        after(async function () {
            await wvT.erase(att, parent);
        });

        /** Open `popup` with `open()`, record its Weavero icons and those of the
         *  Weavero submenus, close it. */
        async function audit(popup, label, open) {
            open();
            assert.ok(await wvT.waitFor(() => popup.state === "open", 4000, 30), label + " opened");
            try {
                const els = wvIconEntries(popup);
                found.push(...els.map(el => label + ": " + name(el)));
                lazyFound.push(...lazyOf(els).map(n => label + ": " + n));
                for (const m of [...popup.querySelectorAll(":scope > menu")]) {
                    if (!isWeavero(m) || m.hidden || m.disabled) continue;
                    const sp = await openSub(m);
                    if (!sp) continue;
                    const sub = wvIconEntries(sp);
                    found.push(...sub.map(el => label + " > " + name(m) + ": " + name(el)));
                    lazyFound.push(...lazyOf(sub).map(n => label + " > " + name(m) + ": " + n));
                    try { sp.hidePopup(); } catch (e) {}
                    await wvT.waitFor(() => sp.state === "closed", 2000, 30);
                }
            }
            finally {
                await closeAll(popup);
            }
        }

        it("the items list's, the collections' and the library tab's context menus leave no Weavero icon lazy", async function () {
            const ZP = win.ZoteroPane;
            try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
            await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
            await selectIDs(ZP, [parent.id]);
            const im = doc.getElementById("zotero-itemmenu");
            await audit(im, "items menu", () => im.openPopupAtScreen(win.screenX + 300, win.screenY + 200, true));
            await selectIDs(ZP, [att.id]);
            await audit(im, "items menu (PDF)", () => im.openPopupAtScreen(win.screenX + 300, win.screenY + 200, true));
            const cm = doc.getElementById("zotero-collectionmenu");
            await audit(cm, "collections menu", () => cm.openPopupAtScreen(win.screenX + 200, win.screenY + 200, true));
            // The tab menu is built anew in the popupset at each opening (tabs.js _openMenu).
            const ps = doc.querySelector("popupset");
            let tabPop = null;
            const on = (e) => { if (e.target && e.target.parentNode === ps && e.target.localName === "menupopup") tabPop = e.target; };
            ps.addEventListener("popupshowing", on, true);
            try {
                win.Zotero_Tabs._openMenu(win.screenX + 300, win.screenY + 60, "zotero-pane");
                assert.ok(await wvT.waitFor(() => tabPop && tabPop.state === "open", 4000, 30), "the library tab's menu opened");
                await audit(tabPop, "library tab menu", () => {});
            }
            finally { ps.removeEventListener("popupshowing", on, true); }
            assert.deepEqual(lazyFound, [], "Weavero icons left lazy (found: " + JSON.stringify(found) + ")");
            if (lazyPlatform()) assert.isAbove(found.length, 0, "Weavero icons checked in these menus");
        });
    });

    // Every menu icon Weavero sets goes through wvMenuImage, the one place that
    // marks it: a hand-written `setAttribute("image", ...)` would be left lazy.
    it("the bundle sets `image` in one place only (lib/menu.ts wvMenuImage)", async () => {
        const rootURI = await wvT.rootURI();
        const bundle = await (await fetch(rootURI + "index.js")).text();
        assert.isAbove(bundle.length, 1000, "bundle read");
        const hits = bundle.match(/setAttribute\(\s*["']image["']/g) || [];
        assert.equal(hits.length, 1, "setAttribute(\"image\" sites in the bundle: " + hits.length);
    });
});
