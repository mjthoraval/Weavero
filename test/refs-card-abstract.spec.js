/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */
// The abstract set apart in the reference card (MJT 2026-12-22 17:59, the card of a citation in a PDF: "I feel
// that the abstract should be more clearly distinguished"): a 1-px line across the card, then the caption
// Zotero's item pane gives it ("Abstract"), then the text. One builder (refs.ts wvRefsAbsCap) for every surface:
// here the card's menu (References, Cited by, Citing Papers); the citation popup's card in refs-cards.spec.js,
// the Researchers tab's pane in people-ipane-abstract.spec.js.
describe("Weavero — references: the card's abstract under a line and its caption", function () {
    this.timeout(120000);
    const H = "http://www.w3.org/1999/xhtml";
    let wv, win, doc, mark, withAbs, noAbs, onlyPic;
    const made = [];
    const ABS = "We study drops falling on a plate heated above the Leidenfrost point inside a vacuum chamber. "
        + "High-speed imaging resolves the first microseconds of the impact, and simulations reproduce the shapes measured. "
        + "The maximal spreading follows a scaling law derived from an energy balance that includes the vapour layer. "
        + "Three regimes are separated by critical impact velocities, and a model explains the transitions between them. "
        + "The heated plate changes none of them below a critical temperature.";
    const word = () => { try { return String(/** @type {any} */ (Zotero).ftl.formatValueSync("pane-abstract") || "") || "Abstract"; } catch (e) { return "Abstract"; } };
    const box = (el) => el.getBoundingClientRect();

    async function openMenu(it) {
        wv._wvRefsMenu({ _window: win, itemID: null, tabID: null }, [it.id], "none", mark);
        const m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
        assert.ok(m, "the menu on screen");
        await wvT.sleep(200);   // fixed-wait: the menu's window settles
        return m;
    }
    async function closeMenu(m) {
        try { m.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 3000, 20);
    }
    async function article(title, abs) {
        const it = await wvT.createItem("journalArticle", { title, date: "2016", publicationTitle: "J. Test Mech.", volume: "812", pages: "101", abstractNote: abs });
        made.push(it);
        it.setCreators([{ creatorType: "author", lastName: "Adams", firstName: "J." }]);
        await it.saveTx();
        return it;
    }
    /** A canvas as PNG bytes. */
    function png(c) {
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvRefsMenu");
        win = Zotero.getMainWindow(); doc = win.document;
        withAbs = await article("Drop impact on a heated plate", ABS);
        noAbs = await article("Drop impact on a cold plate", "");
        onlyPic = await article("Drop impact on a wavy plate", "");
        const c = /** @type {HTMLCanvasElement} */ (doc.createElementNS(H, "canvas"));
        c.width = 240; c.height = 120;
        const g = c.getContext("2d");
        g.fillStyle = "#cfe3f7"; g.fillRect(0, 0, 240, 120);
        g.fillStyle = "#2f6fab"; g.beginPath(); g.arc(120, 60, 34, 0, 7); g.fill();
        const path = PathUtils.join(PathUtils.tempDir, "wv-abscap-" + Date.now() + ".png");
        await IOUtils.write(path, png(c));
        made.push(await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: onlyPic.id }));
        try { await IOUtils.remove(path); } catch (e) {}
        mark = doc.createElementNS(H, "div");
        mark.style.cssText = "position: fixed; left: 40px; top: 60px; width: 10px; height: 10px; visibility: hidden; pointer-events: none;";
        doc.documentElement.appendChild(mark);
    });
    after(async function () {
        const p = doc && doc.getElementById("wv-refs-menu");
        if (p) await closeMenu(p);
        if (mark) mark.remove();
        await wvT.erase(...made.slice().reverse());
    });

    it("a line across the card, then Zotero's word for it, then the text; the buttons stay under the reference", async function () {
        const m = await openMenu(withAbs);
        try {
            const card = m.querySelector(":scope > .wv-refs-card");
            const caps = card.querySelectorAll(".wv-refs-card-abscap");
            assert.lengthOf(caps, 1, "one caption");
            const cap = caps[0], abs = card.querySelector(":scope > .wv-refs-card-abs"), ref = card.querySelector(":scope > .wv-refs-card-ref");
            assert.strictEqual(cap.textContent, word(), "Zotero's own word");
            assert.strictEqual(cap.nextElementSibling, abs, "right over the text");
            const row = cap.previousElementSibling;
            assert.ok(row.matches("menugroup.wv-refs-btn-row"), "the button row before it");
            assert.strictEqual(row.previousElementSibling, ref, "right under the reference, as before");
            const cs = win.getComputedStyle(cap);
            assert.equal(cs.borderTopStyle, "solid");
            assert.approximately(parseFloat(cs.borderTopWidth), 1, 0.5, "1 px (a device pixel's rounding)");
            assert.notMatch(cs.borderTopColor, /, 0\)$|^transparent$/, "a colour: " + cs.borderTopColor);
            assert.approximately(box(cap).left, box(ref).left, 0.5, "from the card's text edge");
            assert.approximately(box(cap).right, box(ref).right, 0.5, "to the other");
            const above = box(cap).top - box(row).bottom;
            assert.ok(above >= 5 && above <= 9, "about 6 px above the line: " + above);
            assert.equal(parseFloat(cs.paddingTop), 6, "6 px under it");
            assert.isBelow(parseFloat(cs.fontSize), parseFloat(win.getComputedStyle(abs).fontSize), "small");
            assert.notEqual(cs.color, win.getComputedStyle(abs).color, "muted");
            assert.isFalse(card.querySelector(".wv-refs-card-more").hidden, "fixture: a cut abstract, its More");
        }
        finally { await closeMenu(m); }
    });

    it("no abstract: no line, no caption -- nor over a picture alone", async function () {
        for (const [it, what] of [[noAbs, "nothing"], [onlyPic, "a picture alone"]]) {
            const m = await openMenu(it);
            try {
                assert.isNull(m.querySelector(".wv-refs-card-abscap"), what);
                assert.isNull(m.querySelector(".wv-refs-card-abs"), what);
                assert.equal(!!m.querySelector(".wv-refs-card-ga"), it === onlyPic, "fixture: " + what);
            }
            finally { await closeMenu(m); }
        }
    });

    // Pictures for the hand-over, only with WV_TEST_OUT: <WV_TEST_OUT>/abscard-shots/menu-<case>-<tone>-<scale>-z<major>.png.
    // A menu is its own widget, out of the window's drawSnapshot: its content is copied onto a menu-coloured block with the
    // menu's id (add-missing.spec.js does the same).
    it("pictures of the menu's card, light and dark (only with WV_TEST_OUT)", async function () {
        let dir = "";
        try { dir = Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "abscard-shots") : ""; } catch (e) {}
        if (!dir) return;
        const DARK = "ui.systemUsesDarkTheme", major = String(Services.appinfo.version).split(".")[0];
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        try {
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                for (const [it, what] of [[withAbs, "abstract"], [noAbs, "none"], [onlyPic, "picture"]]) {
                    const m = await openMenu(it);
                    if (it === onlyPic) await wvT.waitFor(() => { const i = m.querySelector(".wv-refs-card-ga > img"); return i && i.complete && i.naturalWidth; }, 5000, 20);
                    const host = doc.createElementNS(H, "div");
                    host.setAttribute("style", "position: fixed; top: 60px; left: 40px; z-index: 2147483647; background: Menu; color: MenuText; font: menu; border: 1px solid ThreeDShadow; border-radius: 8px; padding: 4px 0;");
                    for (const k of Array.from(m.childNodes)) host.appendChild(k.cloneNode(true));
                    // A <menu> makes its label and arrow again when the copy enters the page.
                    for (const k of Array.from(host.querySelectorAll("menu"))) k.replaceChildren();
                    await closeMenu(m);
                    const kept = doc.getElementById("wv-refs-menu");
                    if (kept) kept.remove();
                    host.id = "wv-refs-menu";
                    doc.documentElement.appendChild(host);
                    try {
                        await wvT.sleep(250);   // fixed-wait: layout and the theme's repaint
                        const r = box(host);
                        for (const scale of [1, 2]) {
                            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left - 12, r.top - 12, r.width + 24, r.height + 24), scale, "white");
                            const c = /** @type {HTMLCanvasElement} */ (doc.createElementNS(H, "canvas"));
                            c.width = bmp.width; c.height = bmp.height;
                            c.getContext("2d").drawImage(bmp, 0, 0);
                            await IOUtils.write(PathUtils.join(dir, "menu-" + what + "-" + tone + "-x" + scale + "-z" + major + ".png"), png(c));
                        }
                    }
                    finally { host.remove(); }
                }
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
    });
});
