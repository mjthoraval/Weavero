/* global describe, it, before, after, assert, Zotero, wvT */

// The buttons of Zotero's own reader toolbar say their shortcut in their tooltip, "Back (Alt+Left)" (lib/tip-keys.ts, MJT
// 2026-12-27: "Is there a shortcut for this? Why is it not in the tooltip?"), in a tab and in a reader window. Zotero's
// buttons keep their `title`; a listener after Gecko's own completes the tooltip shown.
describe("Weavero — the shortcuts in the tooltips of Zotero's reader toolbar", function () {
    this.timeout(120000);
    const mac = Zotero.isMac, K = (accel, alt, shift, key) => (mac ? (alt ? "⌥" : "") + (shift ? "⇧" : "") + (accel ? "⌘" : "") + key : (accel ? "Ctrl+" : "") + (alt ? "Alt+" : "") + (shift ? "Shift+" : "") + key);
    const BACK = mac ? "⌘[" : "Alt+Left";
    const TOOLS = [".highlight", ".underline", ".note", ".text", ".area", ".ink"];
    let win, pdf, epub, reader;
    const idocOf = (r) => r._iframeWindow.document;
    const button = (r, sel) => { const b = idocOf(r).querySelector(".toolbar " + sel); assert.isOk(b, "fixture: the button " + sel); return b; };

    /** What a tooltip with `words` says once shown over `node`: a tooltip of our own in the window, its words set as Gecko
     *  sets them, and its `popupshowing`. Zotero's own is in the case "Zotero's own tooltip". */
    function shown(w, node, words) {
        const d = w.document, tip = d.createXULElement("tooltip");
        d.documentElement.appendChild(tip);
        try {
            tip.setAttribute("label", words);
            Object.defineProperty(tip, "triggerNode", { value: node, configurable: true });
            tip.dispatchEvent(new w.Event("popupshowing", { bubbles: true, cancelable: true }));
            return tip.getAttribute("label");
        }
        finally { tip.remove(); }
    }
    const says = (w, r, sel) => { const b = button(r, sel); return shown(w, b.firstElementChild || b, b.title); };
    const plus = (r, sel, key) => button(r, sel).title + " (" + key + ")";
    const until = async (f, ms, what) => { const v = await wvT.waitFor(() => { try { return f(); } catch (e) { return null; } }, ms, 50); assert.isOk(v, what); return v; };

    before(async function () {
        wvT.plugin();
        win = Zotero.getMainWindow();
        pdf = await wvT.createTestPDFItem("wv-tip-keys");
        reader = await wvT.openReaderTab(pdf.id);
        await until(() => idocOf(reader).querySelector(".toolbar .ink"), 20000, "fixture: the toolbar");
    });
    after(async function () {
        wvT.closeReaderTab(reader);
        await wvT.erase(pdf);
        if (epub) await wvT.erase(epub);
    });

    it("a PDF in a tab: each button that has a shortcut, Zotero's words first", function () {
        const want = { "#navigateBack": BACK, "#zoomOut": K(1, 0, 0, "-"), "#zoomIn": K(1, 0, 0, "+"), "#zoomAuto": K(1, 0, 0, "0"), ".find": K(1, 0, 0, "F"),
            "#previous": K(0, 1, 0, mac ? "↑" : "Up"), "#next": K(0, 1, 0, mac ? "↓" : "Down") };
        TOOLS.forEach((s, i) => { want[s] = K(0, 1, 0, String(i + 1)); });
        if (idocOf(reader).querySelector("#read-aloud")) want["#read-aloud"] = K(1, 0, 1, "R");
        for (const s in want) assert.strictEqual(says(win, reader, s), plus(reader, s, want[s]), s);
    });

    it("a button without one, and Weavero's own, stay as they are", function () {
        for (const s of ["#sidebarToggle", "#appearance", "#readingMode", ".toolbar-dropdown-button", ".context-pane-toggle", "[data-wv-undo='undo']"]) {
            const b = idocOf(reader).querySelector(".toolbar " + s);
            if (b) assert.strictEqual(shown(win, b, b.title), b.title, s);
        }
    });

    it("nothing is written on the buttons, and a key Zotero says itself does not stand twice", function () {
        const b = button(reader, "#navigateBack"), was = b.title;
        says(win, reader, "#navigateBack");
        assert.strictEqual(b.title, was);
        try { b.title = was + " (Alt+Left Arrow)"; assert.strictEqual(shown(win, b, b.title), was + " (Alt+Left Arrow)"); }
        finally { b.title = was; }
    });

    it("another tooltip of the page is left alone", function () {
        const page = idocOf(reader).body;
        assert.strictEqual(shown(win, page, "Back"), "Back", "not on a button");
        assert.strictEqual(shown(win, win.document.documentElement, "Back"), "Back", "not in a reader");
        assert.strictEqual(shown(win, button(reader, "#navigateBack"), "Something else"), "Something else", "not the button's words");
    });

    // A pointer opens no tooltip in a headless window: Zotero's own tooltip is opened as Gecko opens it, over the button.
    it("Zotero's own tooltip, opened over a button: Gecko's words, then the key, at each showing", async function () {
        const w = reader._iframeWindow, b = button(reader, "#zoomIn"), tip = win.document.getElementById("html-tooltip");
        assert.isOk(tip, "fixture: the tooltip");
        let over = null;
        b.addEventListener("mousemove", (e) => { over = e; }, { once: true });
        b.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true }));
        for (let i = 0; i < 2; i++) {
            try {
                tip.openPopup(null, "after_start", 20, 20, false, false, over);
                await until(() => tip.state === "open", 5000, "fixture: it opens");
                assert.strictEqual(tip.getAttribute("label"), b.title + " (" + K(1, 0, 0, "+") + ")");
            }
            finally { tip.hidePopup(); }
            await until(() => tip.state === "closed", 5000, "it closes");
        }
    });

    it("a reader window", async function () {
        const mine = new Set(Zotero.Reader._readers);
        const att = await wvT.createTestPDFItem("wv-tip-keys-window");
        let r = null, w = null;
        try {
            await Zotero.Reader.open(att.id, null, { openInWindow: true });
            r = await until(() => Zotero.Reader._readers.find((x) => !mine.has(x) && x.itemID === att.id && x._iframeWindow && x._iframeWindow.document.querySelector(".toolbar .ink")), 40000, "fixture: the reader window");
            w = r._window;
            assert.notStrictEqual(w, win, "fixture: a window of its own");
            await until(() => says(w, r, "#navigateBack") !== button(r, "#navigateBack").title, 10000, "the window is wired");
            assert.strictEqual(says(w, r, "#navigateBack"), plus(r, "#navigateBack", BACK));
            assert.strictEqual(says(w, r, ".ink"), plus(r, ".ink", K(0, 1, 0, "6")));
        }
        finally {
            if (w && w !== win) { w.close(); await wvT.waitFor(() => w.closed, 8000, 50); }
            await wvT.erase(att);
        }
    });

    it("a book: three tools, and the page keys only while it is in pages", async function () {
        epub = await wvT.createTestEPUBItem("wv-tip-keys");
        const r = await wvT.openReaderTab(epub.id);
        try {
            await until(() => idocOf(r).querySelector("#next") && r._internalReader.flowMode, 20000, "fixture: the book");
            assert.strictEqual(says(win, r, ".note"), plus(r, ".note", K(0, 1, 0, "3")));
            for (const mode of ["paginated", "scrolled"]) {
                r._internalReader.flowMode = mode;
                await until(() => r._internalReader.flowMode === mode, 8000, "fixture: " + mode);
                assert.strictEqual(says(win, r, "#next"), mode === "paginated" ? plus(r, "#next", "Page Down") : button(r, "#next").title, mode);
            }
        }
        finally { wvT.closeReaderTab(r); }
    });

    it("a listener of Gecko's system group goes with the others when Weavero is switched off", function () {
        const lib = Zotero.Weavero.lib, d = win.document, ran = [], go = () => d.documentElement.dispatchEvent(new win.Event("wv-test-sys", { bubbles: true }));
        for (const off of [() => lib.wvUnlisten(d, "wvtest:sys"), (tag) => lib.wvUnlistenAll(tag)]) {
            const tag = "wv-test#sys-" + Math.random();
            ran.length = 0;
            assert.isTrue(lib.wvListen(d, "wvtest:sys", "wv-test-sys", () => ran.push(1), { mozSystemGroup: true }, tag));
            go(); assert.lengthOf(ran, 1, "it runs");
            off(tag);
            go(); assert.lengthOf(ran, 1, "gone");
        }
    });
});
