/* global describe, it, before, after, afterEach, assert, Zotero, PathUtils, wvT */

// A note in a window that is not Zotero's current one. Zotero.getMainWindow() passes over a window without a library, or
// whose library tab was not shown yet, for another one (xpcom/zotero.js, Zotero 11): a note tab moved to a window of its
// own is in such a window. What Weavero opened from that note was the other window's. Here the current window is set by
// hand: which one Zotero names depends on the last clicks.
describe("Weavero — a note in another window than Zotero's current one", function () {
    this.timeout(120000);
    const T = "WV-TEST-OTHERWIN", WEB = "https://example.org/wvow";
    let wv, win, w2, note, target, ed;
    const current = Zotero.getMainWindow;
    const tabOf = (w, id) => w.Zotero_Tabs.getTabIDByItemID(id);
    const make = async (html) => {
        const n = new Zotero.Item("note");
        n.libraryID = Zotero.Libraries.userLibraryID;
        n.setNote(html);
        await n.saveTx({ skipSelect: true });
        return n;
    };

    before(async () => {
        wv = wvT.plugin(); win = Zotero.getMainWindow();
        for (const m of ["_openNoteLinkContextMenu", "_showLinkTooltipFromIframe", "_hideLinkTooltipFromIframe", "_wvBlOpenSource", "_wvLkOpenMenu", "_launchURL", "_buildOpenLink", "_wvRefsCardOpenImage"]) wvT.method(m);
        target = await make("<p>" + T + " target</p>");
        note = await make("<p>" + T + ' <a href="' + WEB + '">web</a></p>');
        w2 = await wvT.openMainWindow();
        assert.isOk(w2, "fixture: a second window");
        await w2.ZoteroPane.openNote(note.id, { openInWindow: false });
        ed = await wvT.waitFor(() => {
            const id = tabOf(w2, note.id), box = id && w2.document.getElementById(id), ne = box && box.querySelector("note-editor");
            const f = ne && ne.querySelector("iframe"), d = f && f.contentDocument, a = d && d.querySelector(".ProseMirror a");
            return a ? { ne, f, d, a } : null;
        }, 45000, 100);
        assert.isOk(ed, "fixture: the note open in the second window");
        Zotero.getMainWindow = () => win;
    });
    afterEach(() => {
        wv._hideLinkTooltipFromIframe();
        for (const w of [win, w2]) for (const id of ["wv-note-link-menu", "wv-note-link-tooltip-panel"]) { const m = w && w.document.getElementById(id); if (m) m.remove(); }
    });
    after(async () => {
        Zotero.getMainWindow = current;
        for (const n of [note, target]) for (const w of [win, w2]) { const id = n && w && !w.closed && tabOf(w, n.id); if (id) w.Zotero_Tabs.close(id); }
        await wvT.closeMainWindowsBut([win]);
        for (const n of [note, target]) if (n) await n.eraseTx();
    });
    const has = (id) => [win, w2].map((w) => !!w.document.getElementById(id));

    it("the right-click menu of its link is its own window's", () => {
        assert.strictEqual(Zotero.getMainWindow(), win, "fixture: Zotero's current window is the other one");
        wv._openNoteLinkContextMenu(ed.a, ed.d, w2.screenX + 80, w2.screenY + 160, { ne: ed.ne, iframe: ed.f, x: 20, y: 20 });
        assert.deepEqual(has("wv-note-link-menu"), [false, true], "[the current window, the note's]");
    });

    it("the tooltip of its link too, and it goes when another window is the current one by then", () => {
        wv._showLinkTooltipFromIframe(WEB, w2.screenX + 80, w2.screenY + 160, ed.a);
        assert.deepEqual(has("wv-note-link-tooltip-panel"), [false, true], "[the current window, the note's]");
        const panel = w2.document.getElementById("wv-note-link-tooltip-panel");
        assert.strictEqual(panel.textContent, WEB);
        wv._hideLinkTooltipFromIframe();
        assert.isFalse(panel.isConnected && panel.state === "open", "hidden");
        // The other way round: shown while the note's window is the current one, hidden from the other.
        Zotero.getMainWindow = () => w2;
        try { wv._showLinkTooltipFromIframe(WEB, w2.screenX + 80, w2.screenY + 160, ed.a); }
        finally { Zotero.getMainWindow = () => win; }
        wv._hideLinkTooltipFromIframe();
        assert.deepEqual(has("wv-note-link-tooltip-panel"), [false, false], "gone from both");
    });

    // What a click opens. Zotero's own list of an item's notes opens them in the window it is in. Zotero 10 opens every note
    // tab in its current window (xpcom/data/notes.js open), which is the last main window clicked: the clicked one there, so
    // on Zotero 10 these three are controls, right before the repair too.
    for (const [what, open] of /** @type {[string, () => unknown][]} */ ([
        ["a backlink row whose source is a note", () => wv._wvBlOpenSource(target, null, { from: ed.ne })],
        ["Show in Source, in the menu of a row of the Links list,", () => {
            wv._wvLkOpenMenu({ target: ed.ne, screenX: w2.screenX + 80, screenY: w2.screenY + 160 }, { src: target, entry: { ref: "link", url: WEB }, target: null });
            const menu = w2.document.getElementById("wv-links-menu");
            try { menu.querySelector('[data-l10n-id="weavero-menu-ref-show-in-source"]').doCommand(); }
            finally { menu.hidePopup(); menu.remove(); }
        }],
        ["a plain click on a link to a note", () => wv._launchURL(wv._buildOpenLink(target), Zotero.Libraries.userLibraryID, ed.f)],
    ])) it(what + " opens it in the window clicked", async () => {
        const tabs = () => [win, w2].map((w) => !!tabOf(w, target.id));
        assert.deepEqual(tabs(), [false, false], "fixture: not open");
        if (!wvT.nativeWindows()) Zotero.getMainWindow = () => w2;
        try {
            await open();
            await wvT.waitFor(() => tabs().includes(true), 15000);
            assert.deepEqual(tabs(), [false, true], "[the other window, the one clicked]");
        }
        finally {
            Zotero.getMainWindow = () => win;
            for (const w of [win, w2]) { const id = tabOf(w, target.id); if (id) w.Zotero_Tabs.close(id); }
            await wvT.waitFor(() => !tabs().includes(true), 8000);
        }
    });

    it("the picture of a reference's card: the question before it opens is asked in the card's window", async () => {
        const pic = /** @type {any} */ (new Zotero.Item("attachment")), asked = [];
        pic.libraryID = Zotero.Libraries.userLibraryID;
        pic.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_FILE;
        pic.attachmentContentType = "image/png";
        pic.attachmentPath = PathUtils.join(Zotero.getTempDirectory().path, "wv-other-window.png");
        await pic.saveTx({ skipSelect: true });
        wv._wvMayOpenAttachment = async (_att, w) => { asked.push(w === w2 ? "the card's" : w === win ? "the current one" : "none"); return false; };
        try { await wv._wvRefsCardOpenImage(pic.id, ed.ne); }
        finally { delete wv._wvMayOpenAttachment; await pic.eraseTx(); }
        assert.deepEqual(asked, ["the card's"]);
    });
});
