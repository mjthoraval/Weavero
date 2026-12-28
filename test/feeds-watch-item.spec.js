/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// "Watch for Citations" on an item's right-click, DEC-48 Q12 (MJT 2026-12-15 20:41, "E2: small window" with a "Watch
// for Citations" entry on an item's right-click as a second way to watch a paper; drawing SE3). One checkbox entry,
// after Zotero's own entries: ticked when the item is in the watched papers (a line holding its DOI, or its title);
// choosing it adds the item's line ("<DOI> <title>") or takes that line out. One regular item only, and only while
// Feeds is on. The matching itself: test/unit/feeds-follow.unit.ts. (feeds48, slice 3)

describe("Weavero — Feeds: Watch for Citations on an item (DEC-48 Q12)", function () {
    this.timeout(60000);
    let wv, doc, art, bare, note, orig = null;
    const settingsPath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "settings.json");
    const entry = () => (wv._wvFdItemMenus || []).find((m) => m.l10nID === "weavero-feeds-menu-watch");
    const ctxFor = (items) => {
        const c = { items, menuElem: doc.createXULElement("menuitem"), v: null };
        c.setVisible = (v) => { c.v = v; };
        return c;
    };
    const show = (items) => { const c = ctxFor(items); entry().onShowing(null, c); return c; };
    const ticked = (c) => wvT.lib().wvBoolAttrOn(c.menuElem, "checked");
    const watched = async () => { wv._wvFdSettings = null; return (await wv._wvFdSettingsGet()).watched || []; };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvFdSettingsGet", "_wvFdSettingsSet"]) wvT.method(m);
        doc = Zotero.getMainWindow().document;
        try { orig = await IOUtils.readUTF8(settingsPath()); } catch (e) { orig = null; }
        await wv._wvFdSettingsSet({ watched: ["Another paper"] });
        art = new Zotero.Item("journalArticle");
        art.setField("title", "Wvfdw a paper to watch");
        art.setField("DOI", "10.1234/WVFDW.1");
        await art.saveTx();
        bare = new Zotero.Item("book");
        bare.setField("title", "Wvfdw a book without a DOI");
        await bare.saveTx();
        note = new Zotero.Item("note");
        note.setNote("Wvfdw a note");
        await note.saveTx();
    });

    after(async function () {
        // The switch-over mark's copy goes too: _wvFdSettingsGet reads it when settings.json has no mark, and a later
        // feeds spec in the same profile would run "switched over" (review of c59cfad9, Minor 6).
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "move.json"), { ignoreAbsent: true }); } catch (e) {}
        for (const it of [art, bare, note]) { try { if (it) await it.eraseTx(); } catch (e) {} }
        try {
            if (orig == null) await IOUtils.remove(settingsPath(), { ignoreAbsent: true });
            else await IOUtils.writeUTF8(settingsPath(), orig);
        } catch (e) {}
        wv._wvFdSettings = null;
    });

    it("one regular item: the entry, a checkbox, not ticked; nothing for a note, two items or Feeds off", async function () {
        assert.ok(entry(), "registered on the item menu");
        await wvT.withPref("weavero.enableFeeds", true, async () => {
            const c = show([art]);
            assert.isTrue(c.v, "shown");
            // MenuManager writes the label from the l10n id on the real element; this stand-in only gets onShowing's work.
            assert.equal(entry().l10nID, "weavero-feeds-menu-watch");
            assert.equal(wvT.lib().wvStr("weavero-feeds-menu-watch"), "Watch for Citations");
            assert.equal(c.menuElem.id, "wv-fd-mi-watch");
            assert.equal(c.menuElem.getAttribute("type"), "checkbox");
            assert.isFalse(ticked(c), "not watched yet");
            assert.isFalse(show([note]).v, "not on a note");
            assert.isFalse(show([art, bare]).v, "not on two items");
        });
        await wvT.withPref("weavero.enableFeeds", false, async () => {
            assert.isFalse(show([art]).v, "not while Feeds is off");
        });
    });

    it("in the open menu: its icon while it is not ticked, the tick in the icon's place while it is", async function () {
        const win = Zotero.getMainWindow(), popup = doc.getElementById("zotero-itemmenu");
        await win.ZoteroPane.selectItem(art.id);
        const open = async () => {
            await win.ZoteroPane.buildItemContextMenu();
            popup.openPopupAtScreen(win.screenX + 200, win.screenY + 200, true);
            await wvT.waitFor(() => popup.state === "open", 10000, 50);
            const mi = doc.getElementById("wv-fd-mi-watch"), pic = mi.querySelector(".menu-icon"), cs = win.getComputedStyle(pic);
            return { mi, w: pic.getBoundingClientRect().width, shown: cs.visibility + " " + cs.display, look: cs.appearance, art: cs.content + " " + cs.listStyleImage, own: mi.style.getPropertyValue("--custom-menu-icon-light") };
        };
        const close = async () => { popup.hidePopup(); await wvT.waitFor(() => popup.state === "closed", 10000, 50); };
        await wvT.withPref("weavero.enableFeeds", true, async () => {
            try {
                await wv._wvFdSettingsSet({ watched: [] });
                const off = await open();
                assert.isTrue(off.mi.classList.contains("menuitem-iconic"), "an entry with an icon");
                // The Mac draws this menu itself: there is no box to measure.
                if (!Zotero.isMac) assert.equal(Math.round(off.w), 16);
                assert.match(off.shown, /^visible /);
                assert.include(off.own, "data:image/svg+xml", "its own icon");
                // On the Mac Zotero hides every icon of this menu, its own entries' too (_menu.scss, macOS-hide-menu-icons).
                if (Zotero.isMac) assert.isTrue(/ none$/.test(off.shown) || off.art === "normal none", "no icon drawn, as Zotero's own entries: " + off.shown + ", " + off.art);
                else assert.include(off.art, "data:image/svg+xml", "its own icon, drawn");
                if (Zotero.isLinux) assert.equal(off.look, "none", "no empty box under the icon");
                await close();
                await wv._wvFdSettingsSet({ watched: ["10.1234/WVFDW.1 Wvfdw a paper to watch"] });
                const on = await open();
                assert.isTrue(wvT.lib().wvBoolAttrOn(on.mi, "checked"), "ticked");
                assert.match(on.shown, /^visible /);
                if (!Zotero.isMac) assert.match(on.art, /check\.svg/, "the tick is drawn");
                await close();
            }
            finally {
                if (popup.state !== "closed") popup.hidePopup();
                await wv._wvFdSettingsSet({ watched: ["Another paper"] });
                // The entry remembers what it showed last, until it is chosen: shown again on the list as it is now.
                show([art]);
            }
        });
    });

    it("choosing it adds the item's line, ticked at the next opening; choosing it again takes the line out", async function () {
        await wvT.withPref("weavero.enableFeeds", true, async () => {
            await entry().onCommand(null, ctxFor([art]));
            assert.deepEqual(await watched(), ["Another paper", "10.1234/WVFDW.1 Wvfdw a paper to watch"]);
            assert.isTrue(ticked(show([art])), "ticked");
            await entry().onCommand(null, ctxFor([art]));
            assert.deepEqual(await watched(), ["Another paper"], "the line taken out, the others kept");
            assert.isFalse(ticked(show([art])));
        });
    });

    it("a line written another way (the DOI in lower case, a doi.org address; the title alone) counts, and is the one taken out", async function () {
        await wvT.withPref("weavero.enableFeeds", true, async () => {
            await wv._wvFdSettingsSet({ watched: ["Another paper", "https://doi.org/10.1234/wvfdw.1", "wvfdw a book without a DOI"] });
            assert.isTrue(ticked(show([art])), "the DOI found");
            assert.isTrue(ticked(show([bare])), "the title found");
            await entry().onCommand(null, ctxFor([bare]));
            assert.deepEqual(await watched(), ["Another paper", "https://doi.org/10.1234/wvfdw.1"]);
            await entry().onCommand(null, ctxFor([bare]));
            assert.deepEqual(await watched(), ["Another paper", "https://doi.org/10.1234/wvfdw.1", "Wvfdw a book without a DOI"], "a title alone when there is no DOI");
        });
    });

    // ---- rev-feeds, 2026-12-23
    it("the lists not read yet this session: the tick comes with them, and a click before it never un-watches (2)", async function () {
        await wvT.withPref("weavero.enableFeeds", true, async () => {
            const line = "10.1234/WVFDW.1 Wvfdw a paper to watch";
            await wv._wvFdSettingsSet({ watched: [line] });
            wv._wvFdSettings = null;
            const c = show([art]);
            assert.isTrue(c.v, "the entry shows");
            assert.isFalse(ticked(c), "fixture: not known yet");
            await entry().onCommand(null, c);
            assert.deepEqual(await watched(), [line], "clicked to watch: still watched, once");
            wv._wvFdSettings = null;
            const c2 = show([art]);
            assert.ok(await wvT.waitFor(() => ticked(c2), 5000, 20), "the tick, once the lists are read");
            await entry().onCommand(null, c2);
            assert.deepEqual(await watched(), [], "ticked, then clicked: taken out");
        });
    });

    // The mark of the switch-over goes to move.json first; settings.json was then written from the lists as they were before
    // that wait, over a line added meanwhile: gone at the next start (2026-12-28).
    it("a line added while the switch-over's mark is being written is in the file too", async function () {
        const Z = /** @type {any} */ (Zotero), mark = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "move.json");
        const idle = () => wvT.waitFor(() => !Object.keys(Z._wvStoreChains || {}).length || null, 10000, 20);
        await wvT.withPref("weavero.enableFeeds", true, async () => {
            await wv._wvFdSettingsSet({ myNames: [], followed: [], watched: [], move: null });
            assert.ok(await idle(), "fixture: all written");
            let release = () => {};
            const held = new Promise((r) => { release = () => r(undefined); });
            const chains = Z._wvStoreChains || (Z._wvStoreChains = Object.create(null));
            chains[mark] = held;   // move.json's write waits
            const marking = wv._wvFdMarkEnsure();
            try {
                assert.ok(await wvT.waitFor(() => !!(wv._wvFdSettings && wv._wvFdSettings.move) || null, 5000, 10), "fixture: the mark is on its way");
                await wv._wvFdSettingsSet({ watched: ["Added meanwhile"] });
            }
            finally {
                release();
                await marking;
                if (chains[mark] === held) delete chains[mark];
            }
            assert.ok(await idle(), "all written");
            const disk = JSON.parse(await IOUtils.readUTF8(settingsPath()));
            assert.deepEqual([disk.watched, !!disk.move], [["Added meanwhile"], true], "the line and the mark, in the file");
            assert.deepEqual(await watched(), ["Added meanwhile"], "read again, as at a start");
        });
    });

    // ---- feedrev141b, 2026-12-23: a click that did nothing said nothing
    it("the list that cannot be read, or written, says so in Weavero's notice, as an import that fails", async function () {
        const toast = () => doc.getElementById("wv-fd-watch-toast");
        const lines = () => { const b = toast() && toast().querySelector(":scope > .wv-notice-main > .wv-notice-body"); return b ? [...b.children].map((c) => c.textContent) : []; };
        const clear = () => { if (toast()) toast().remove(); };
        const ctx = (it) => { const c = ctxFor([it]); doc.documentElement.appendChild(c.menuElem); return c; };
        const run = async (what) => {
            clear();
            const c = ctx(art);
            try { await entry().onCommand(null, c); }
            finally { c.menuElem.remove(); }
            assert.deepEqual(lines(), ["Watch for Citations", "That did not work: " + what]);
        };
        await wvT.withPref("weavero.enableFeeds", true, async () => {
            await wv._wvFdSettingsSet({ watched: ["Another paper"] });
            try {
                wv._wvFdSettingsGet = async () => { throw new Error("not readable"); };
                await run("not readable");
                delete wv._wvFdSettingsGet;
                wv._wvFdSettingsSet = async () => { throw new Error("disk full"); };
                await run("disk full");
                delete wv._wvFdSettingsSet;
                assert.deepEqual(await watched(), ["Another paper"], "nothing changed");
                clear();
                await entry().onCommand(null, ctxFor([art]));
                assert.isNull(toast(), "a click that works says nothing");
            }
            finally {
                delete wv._wvFdSettingsGet;
                delete wv._wvFdSettingsSet;
                clear();
            }
        });
    });
});
