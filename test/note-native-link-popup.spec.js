/* global describe, it, before, after, expect, Zotero, Components, wvT */

// Issue #90 (2026-12-17): with a link kind's "Show:" box unticked (URLs, Zotero links...), Weavero
// steps aside and Zotero's own link popup shows on a click in a note. Its Unlink and Edit buttons did
// nothing with Weavero 1.3.6: the popup is hidden by CSS unless the editor's body carries
// `wv-note-native-link`, and Weavero's pointerdown set that class from the link under the pointer --
// a press on the popup's own button is on no link, so the class went and the popup was hidden under
// the press, and the click never reached the button (note-editor.ts `onPointerDown`).
//
// Each press here is a press as Gecko makes it: windowUtils.sendMouseEvent where the runner has it
// (Zotero 10: a trusted pointerdown / mousedown / mouseup / click, hit-tested by the pres shell);
// elsewhere (Zotero 11 has no such pointer: zz-reload-hovercard.spec.js) the same order scripted,
// each event sent to what is under the point AT THAT MOMENT, the click to the common ancestor of the
// mousedown and mouseup targets (as Gecko does), the caret put where the press lands, and a canceled
// pointerdown taking the mouse events away. So a popup hidden at the pointerdown is missed by the
// rest of the press, on both runners.

describe("Weavero — Zotero's own link popup in a note, a link kind unticked (issue #90)", function () {
    const Cu = Components.utils;
    const P = (k) => "weavero." + k;
    const NEEDLE = "WV-NATIVE-POPUP-90";
    const PREFS = ["enableLinksAndRelations", "enableNotes", "enableInlineUrls", "enableZoteroLinks"];
    const prefBak = {};
    /** @type {any} */ let win;
    /** @type {any} */ let wv;
    /** @type {any} */ let note = null;
    /** @type {any} */ let edoc = null;
    /** @type {any} */ let iwin = null;
    let downs = 0;
    const onDown = () => { downs++; };

    function editorDoc() {
        for (const ne of win.document.querySelectorAll("note-editor")) {
            const f = ne.querySelector("iframe#editor-view");
            const d = f && f.contentDocument;
            if (d && d.querySelector(".ProseMirror") && (d.body.textContent || "").includes(NEEDLE)) return d;
        }
        return null;
    }
    const pm = () => edoc.querySelector(".ProseMirror");
    /** The link in the editor whose text is `text`, or null. */
    const linkOf = (text) => [...pm().querySelectorAll("a")].find((a) => a.textContent === text) || null;
    /** Zotero's link popup when it is on screen (not hidden by Weavero's sheet), else null. */
    function shownPopup() {
        const p = edoc.querySelector(".popup.link-popup");
        if (!p) return null;
        const r = p.getBoundingClientRect();
        return iwin.getComputedStyle(p).display !== "none" && r.width > 0 && r.height > 0 ? p : null;
    }
    const popupState = () => {
        const p = edoc.querySelector(".popup.link-popup");
        return p ? "display " + iwin.getComputedStyle(p).display + ", body class " + edoc.body.className : "no popup";
    };
    const stored = () => /** @type {any} */ (Zotero.Items.get(note.id)).getNote();

    function commonAncestor(a, b) {
        for (let n = a; n; n = n.parentNode) if (n.contains && n.contains(b)) return n;
        return edoc.documentElement;
    }
    function scriptedPress(x, y) {
        const opts = (type) => Cu.cloneInto({ bubbles: true, cancelable: true, composed: true,
            clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: /down$/.test(type) ? 1 : 0,
            detail: 1, pointerId: 1, pointerType: "mouse", isPrimary: true }, iwin);
        const at = () => edoc.elementFromPoint(x, y) || edoc.body;
        const t1 = at();
        const pd = new iwin.PointerEvent("pointerdown", opts("pointerdown"));
        const compat = t1.dispatchEvent(pd);
        const t2 = at();
        let mdOk = true;
        if (compat) mdOk = t2.dispatchEvent(new iwin.MouseEvent("mousedown", opts("mousedown")));
        if (mdOk) {
            // What a real press does by default: focus what was pressed, put the caret there.
            const f = t2.closest && t2.closest("button, input, a[href]");
            const inPM = pm().contains(t2);
            if (inPM) {
                pm().focus();
                const cp = edoc.caretPositionFromPoint(x, y);
                if (cp && cp.offsetNode) iwin.getSelection().collapse(cp.offsetNode, cp.offset);
            }
            else if (f) f.focus();
        }
        const t3 = at();
        t3.dispatchEvent(new iwin.PointerEvent("pointerup", opts("pointerup")));
        if (compat) t3.dispatchEvent(new iwin.MouseEvent("mouseup", opts("mouseup")));
        commonAncestor(t2, t3).dispatchEvent(new iwin.MouseEvent("click", opts("click")));
    }
    /** A left press and release at the middle of `el`'s first box. */
    async function press(el, what) {
        const r = el.getClientRects()[0] || el.getBoundingClientRect();
        expect(r.width * r.height, "fixture: " + what + " laid out").to.be.above(0);
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const before = downs;
        const wu = iwin.windowUtils;
        if (wu && typeof wu.sendMouseEvent === "function") {
            wu.sendMouseEvent("mousedown", x, y, 0, 1, 0);
            wu.sendMouseEvent("mouseup", x, y, 0, 1, 0);
        }
        else scriptedPress(x, y);
        expect(downs - before, "fixture: one pointerdown reached the editor for " + what).to.equal(1);
        await wvT.sleep(50);   // the editor's selectionchange and React's render come on later tasks
    }
    /** Press the link `text` and wait for Zotero's popup. */
    async function openPopup(text) {
        const a = linkOf(text);
        expect(a, "fixture: the link \"" + text + "\" in the editor").to.be.ok;
        await press(a, "the link \"" + text + "\"");
        const p = await wvT.waitFor(() => shownPopup(), 4000);
        expect(p, "Zotero's link popup shows on \"" + text + "\" (" + popupState() + ")").to.be.ok;
        return p;
    }
    async function setPrefs(urls, zlinks) {
        Zotero.Prefs.set(P("enableInlineUrls"), urls);
        Zotero.Prefs.set(P("enableZoteroLinks"), zlinks);
        await wvT.sleep(50);
    }
    /** Put the caret in the plain paragraph, so no popup is up between tests. */
    async function caretAway() {
        const plain = [...pm().querySelectorAll("p")].find((p) => p.textContent.startsWith("Plain words"));
        if (plain) await press(plain, "the plain paragraph");
        await wvT.waitFor(() => !shownPopup(), 3000);
    }

    before(async function () {
        this.timeout(60000);
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        for (const k of PREFS) { prefBak[k] = Zotero.Prefs.get(P(k)); Zotero.Prefs.set(P(k), true); }
        Zotero.Prefs.set(P("enableInlineUrls"), false);
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote('<div data-schema-version="9"><p>' + NEEDLE + "</p>"
            + '<p>See <a href="https://example.org/one">example page</a> first.</p>'
            + '<p>Then <a href="https://example.org/keep">keep this link</a> here.</p>'
            + '<p>And <a href="zotero://select/library/items/ABCD1234">the paper</a> too.</p>'
            + "<p>Plain words with no link at all, long enough to press on.</p></div>");
        await note.saveTx();
        await win.ZoteroPane.selectItem(note.id);
        edoc = await wvT.waitFor(() => {
            const d = editorDoc();
            // The sheet goes in in the same task as the press listeners (note-editor.ts wireUp).
            return d && d.getElementById("weavero-note-editor-styles") ? d : null;
        }, 30000);
        expect(edoc, "fixture: the note's editor, wired by Weavero").to.be.ok;
        iwin = edoc.defaultView;
        iwin.addEventListener("pointerdown", onDown, true);
    });

    after(function () { wvT.pointerAway(win); });   // left where the last press was
    after(async function () {
        this.timeout(20000);
        try { if (iwin) iwin.removeEventListener("pointerdown", onDown, true); } catch (e) {}
        for (const k of PREFS) {
            if (prefBak[k] === undefined) Zotero.Prefs.clear(P(k));
            else Zotero.Prefs.set(P(k), prefBak[k]);
        }
        if (note) {
            // Let a pending save land before the erase (tests.md: a save on an erased note crashes Zotero).
            await wvT.sleep(1500);   // fixed-wait: the editor's save debounce after the last edit
            try { await note.eraseTx(); } catch (e) {}
        }
    });

    it("Unlink in Zotero's popup (URLs unticked) makes that link plain text, the others stay", async function () {
        this.timeout(20000);
        await setPrefs(false, true);
        const p = await openPopup("example page");
        const btns = p.querySelectorAll("button");
        expect(btns.length, "fixture: the popup's view mode (Edit, Unlink)").to.equal(2);
        await press(btns[1], "the popup's Unlink button");
        const gone = await wvT.waitFor(() => !linkOf("example page"), 3000);
        expect(gone, "\"example page\" is no link any more (" + popupState() + ")").to.equal(true);
        expect(pm().textContent, "its text stays").to.include("example page");
        expect(linkOf("keep this link"), "the next link stays").to.be.ok;
        expect(linkOf("the paper"), "the Zotero link stays").to.be.ok;
        const saved = await wvT.waitFor(() => !stored().includes("example.org/one"), 8000);
        expect(saved, "the saved note lost that link").to.equal(true);
        expect(stored(), "the saved note keeps the others").to.include("example.org/keep");
        await caretAway();
    });

    it("Edit in Zotero's popup opens Zotero's own field; Enter there changes the address", async function () {
        this.timeout(20000);
        await setPrefs(false, true);
        const p = await openPopup("keep this link");
        await press(p.querySelectorAll("button")[0], "the popup's Edit button");
        const input = await wvT.waitFor(() => { const s = shownPopup(); return s && s.querySelector("input"); }, 3000);
        expect(input, "Zotero's own edit field, on screen (" + popupState() + ")").to.be.ok;
        Cu.waiveXrays(input).value = "https://example.org/changed";
        input.dispatchEvent(new iwin.KeyboardEvent("keydown", Cu.cloneInto({ key: "Enter", code: "Enter", bubbles: true, cancelable: true }, iwin)));
        const changed = await wvT.waitFor(() => { const a = linkOf("keep this link"); return a && a.getAttribute("href") === "https://example.org/changed"; }, 3000);
        expect(changed, "the link's address changed").to.equal(true);
        const saved = await wvT.waitFor(() => stored().includes("example.org/changed"), 8000);
        expect(saved, "the saved note holds the new address").to.equal(true);
        await caretAway();
    });

    it("Escape in Zotero's edit field closes it and leaves the link as it was", async function () {
        this.timeout(20000);
        await setPrefs(false, true);
        const p = await openPopup("keep this link");
        await press(p.querySelectorAll("button")[0], "the popup's Edit button");
        const input = await wvT.waitFor(() => { const s = shownPopup(); return s && s.querySelector("input"); }, 3000);
        expect(input, "Zotero's own edit field (" + popupState() + ")").to.be.ok;
        Cu.waiveXrays(input).value = "https://example.org/never";
        input.dispatchEvent(new iwin.KeyboardEvent("keydown", Cu.cloneInto({ key: "Escape", code: "Escape", bubbles: true, cancelable: true }, iwin)));
        expect(await wvT.waitFor(() => !shownPopup(), 3000), "the popup closed").to.equal(true);
        expect(linkOf("keep this link").getAttribute("href"), "the address unchanged").to.equal("https://example.org/changed");
        await caretAway();
    });

    it("the address in Zotero's popup opens the page", async function () {
        this.timeout(20000);
        await setPrefs(false, true);
        const zp = win.ZoteroPane;
        const had = Object.prototype.hasOwnProperty.call(zp, "loadLinkURI");
        const orig = zp.loadLinkURI;
        const opened = [];
        zp.loadLinkURI = (url) => { opened.push(String(url)); };
        try {
            const p = await openPopup("keep this link");
            const a = p.querySelector(".link a");
            expect(a, "fixture: the address in the popup").to.be.ok;
            await press(a, "the popup's address");
            expect(await wvT.waitFor(() => opened.length > 0, 3000), "Zotero opened it (" + popupState() + ")").to.equal(true);
            expect(opened, "once, that address").to.deep.equal(["https://example.org/changed"]);
        }
        finally {
            if (had) zp.loadLinkURI = orig;
            else delete zp.loadLinkURI;
        }
        await caretAway();
    });

    it("a press elsewhere in the note puts Zotero's popup away", async function () {
        this.timeout(20000);
        await setPrefs(false, true);
        await openPopup("keep this link");
        const plain = [...pm().querySelectorAll("p")].find((x) => x.textContent.startsWith("Plain words"));
        await press(plain, "the plain paragraph");
        expect(await wvT.waitFor(() => !shownPopup(), 3000), "no popup after the press (" + popupState() + ")").to.equal(true);
    });

    it("Ctrl+K on a link of an unticked kind opens Zotero's own edit field", async function () {
        this.timeout(20000);
        await setPrefs(false, true);
        await openPopup("keep this link");
        pm().focus();
        pm().dispatchEvent(new iwin.KeyboardEvent("keydown", Cu.cloneInto(Object.assign({ key: "k", code: "KeyK", bubbles: true, cancelable: true },
            Zotero.isMac ? { metaKey: true } : { ctrlKey: true }), iwin)));
        const input = await wvT.waitFor(() => { const s = shownPopup(); return s && s.querySelector("input"); }, 3000);
        expect(input, "Zotero's own edit field (" + popupState() + ")").to.be.ok;
        input.dispatchEvent(new iwin.KeyboardEvent("keydown", Cu.cloneInto({ key: "Escape", code: "Escape", bubbles: true, cancelable: true }, iwin)));
        await wvT.waitFor(() => !shownPopup(), 3000);
        await caretAway();
    });

    it("Unlink works the same on a Zotero link with Zotero links unticked", async function () {
        this.timeout(20000);
        await setPrefs(true, false);
        const p = await openPopup("the paper");
        await press(p.querySelectorAll("button")[1], "the popup's Unlink button");
        const gone = await wvT.waitFor(() => !linkOf("the paper"), 3000);
        expect(gone, "\"the paper\" is no link any more (" + popupState() + ")").to.equal(true);
        expect(linkOf("keep this link"), "the web link stays").to.be.ok;
        const saved = await wvT.waitFor(() => !stored().includes("zotero://select/library/items/ABCD1234"), 8000);
        expect(saved, "the saved note lost that link").to.equal(true);
        await caretAway();
    });

    it("URLs ticked: no popup on a web link, Weavero opens it", async function () {
        this.timeout(20000);
        await setPrefs(true, true);
        const opened = [];
        wv._launchURL = (url) => { opened.push(String(url)); };
        try {
            const a = linkOf("keep this link");
            await press(a, "the link \"keep this link\"");
            expect(await wvT.waitFor(() => opened.length > 0, 3000), "Weavero opened the link").to.equal(true);
            expect(opened, "once, that address").to.deep.equal(["https://example.org/changed"]);
            await wvT.sleep(300);   // fixed-wait: give a wrong popup the time to show
            expect(shownPopup(), "no popup of Zotero's (" + popupState() + ")").to.equal(null);
            expect(edoc.body.classList.contains("wv-note-native-link"), "no native-link mark").to.equal(false);
        }
        finally { delete wv._launchURL; }
    });
});
