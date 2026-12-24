/* global describe, it, before, afterEach, after, assert, Zotero, Services, Components, ChromeUtils, wvT */

// "Open without confirmation dialog" and the links of other libraries (MJT 2026-12-22, "Ask once per link").
// A link of the user's own library opens at once, as before. One of a group library, or whose library cannot be
// told, asks the first time -- Weavero's own question, the only one of that click, with the whole address --, then
// that exact address opens at once. Nothing opens on the test machine: the application is a stand-in that records.

describe("Weavero — an app link of another library asks once", function () {
    this.timeout(30000);
    const PREFS = ["weavero.enableLinksAndRelations", "weavero.enableAppLinks", "weavero.enableObsidianScheme", "weavero.enableAppLinksSkipConfirm", "weavero.appLinksOpened"];
    const A = "obsidian://open?vault=WV-TEST&file=One";
    const Ci = Components.interfaces;
    let wv, own, group, origLaunch, launched, opened, asked, answer, handler, saved = {};

    before(async () => {
        wv = wvT.plugin();
        own = Zotero.Libraries.userLibraryID;
        origLaunch = Zotero.launchURL;
        for (const p of PREFS) saved[p] = Zotero.Prefs.get(p);
        // A made-up group in the throwaway profile (add-missing.spec.js, the same range), erased in `after`.
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
        group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id, name: "WV-TEST group", description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await group.saveTx();
    });
    after(async () => {
        for (const p of PREFS) { if (saved[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, saved[p]); }
        wv._urlSchemeAltCache = null; wv._urlRegexCache = null;
        try { wv._applyAppLinkConfirmPref(); } catch (e) {}
        if (group) await group.eraseTx();
    });
    afterEach(() => {
        Zotero.launchURL = origLaunch;
        for (const m of ["_wvAskOpenAppLink", "_wvLaunchSvcOverride", "_wvShowLinkRefused", "_wvPromptOverride"]) delete wv[m];
    });

    const setUp = () => {
        for (const p of PREFS.slice(0, 4)) Zotero.Prefs.set(p, true);
        wv._urlSchemeAltCache = null; wv._urlRegexCache = null;
        launched = []; opened = []; asked = []; answer = false;
        Zotero.launchURL = (u) => { launched.push(u); };
        handler = { preferredAction: Ci.nsIHandlerInfo.useSystemDefault, hasDefaultHandler: true, defaultDescription: "WV-TEST app",
            preferredApplicationHandler: null, launchWithURI: (uri) => { opened.push(uri.spec); } };
        wv._wvLaunchSvcOverride = { getProtocolHandlerInfo: () => handler };
        wv._wvAskOpenAppLink = (_w, q) => { asked.push(q); return answer; };
    };

    it("the user's own library: opened at once, nothing asked or remembered", () => {
        setUp();
        Zotero.Prefs.clear("weavero.appLinksOpened");
        wv._launchURL(A, own);
        assert.deepEqual(opened, [A]);
        assert.deepEqual([asked.length, launched.length, wv._wvAppLinksList().length], [0, 0, 0]);
    });

    it("a group library: asked, Cancel opens nothing; Open opens it and only that address is remembered", () => {
        setUp();
        wv._launchURL(A, group.libraryID);
        assert.lengthOf(asked, 1);
        const lines = asked[0].body.split("\n\n");
        assert.include(lines[0], "WV-TEST group");
        assert.strictEqual(lines[1], A, "the whole address, on its own line");
        assert.include(lines[2], "WV-TEST app");
        assert.deepEqual([opened, launched, wv._wvAppLinksList()], [[], [], []], "Cancel");
        answer = true;
        wv._launchURL(A, group.libraryID);
        assert.deepEqual(opened, [A]);
        assert.deepEqual(launched, [], "never through Zotero.launchURL: no second question");
        assert.lengthOf(wv._wvAppLinksList(), 1);
        asked = []; answer = false;
        wv._launchURL(A, group.libraryID);
        assert.deepEqual([asked.length, opened.length], [0, 2], "known: opened at once");
        for (const u of [A + "2", A.replace("One", "one")]) wv._launchURL(u, group.libraryID);
        assert.lengthOf(asked, 2, "another address asks");
        assert.lengthOf(opened, 2);
    });

    it("an address with percent codes: the exact one, and under it the same easier to read, its hidden characters still codes", () => {
        setUp();
        wv._launchURL("obsidian://open?vault=WV-TEST&file=Reading%2FWeekly%20list%E2%80%AE%0Aend", group.libraryID);
        const lines = asked[0].body.split("\n\n");
        assert.lengthOf(lines, 3, "no paragraph more");
        const [exact, readable, ...more] = lines[1].split("\n");
        assert.strictEqual(exact, "obsidian://open?vault=WV-TEST&file=Reading%2FWeekly%20list%E2%80%AE%0Aend");
        assert.isTrue(readable.endsWith("obsidian://open?vault=WV-TEST&file=Reading/Weekly list%E2%80%AE%0Aend"), readable);
        assert.lengthOf(more, 0);
    });

    it("the question itself: one prompt, Open and Cancel, Cancel the default; closed any other way, nothing opens", () => {
        setUp();
        Zotero.Prefs.clear("weavero.appLinksOpened");
        delete wv._wvAskOpenAppLink;
        const ps = Services.prompt, calls = [];
        let result = 1;
        wv._wvPromptOverride = { BUTTON_POS_0: ps.BUTTON_POS_0, BUTTON_POS_1: ps.BUTTON_POS_1, BUTTON_TITLE_IS_STRING: ps.BUTTON_TITLE_IS_STRING,
            BUTTON_TITLE_CANCEL: ps.BUTTON_TITLE_CANCEL, BUTTON_POS_1_DEFAULT: ps.BUTTON_POS_1_DEFAULT,
            confirmEx: (...a) => { calls.push(a); return result; } };
        wv._launchURL(A, group.libraryID);
        assert.lengthOf(calls, 1);
        const [w, title, body, flags, ok] = calls[0];
        assert.strictEqual(w, Zotero.getMainWindow());
        assert.isNotEmpty(title);
        assert.isNotEmpty(ok);
        assert.include(body, A);
        assert.strictEqual(flags & ps.BUTTON_POS_1_DEFAULT, ps.BUTTON_POS_1_DEFAULT, "Cancel is the default");
        assert.deepEqual([opened, launched, wv._wvAppLinksList()], [[], [], []]);
        result = 0;
        wv._launchURL(A, group.libraryID);
        assert.deepEqual([calls.length, opened], [2, [A]]);
    });

    it("the real question on a very long address: its box scrolls, the whole address and the words after it are there, the buttons on the screen", async () => {
        setUp();
        delete wv._wvAskOpenAppLink;
        const url = "obsidian://new?content=" + "a%20line%20".repeat(1500) + "\u202eend";
        // A modal question suspends its parent window's timers: this one belongs to no window.
        const T = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
        let saw = null;
        const t = T.setInterval(() => {
            for (const w of Services.wm.getEnumerator(null)) {
                if (!/commonDialog/.test(w.location.href) || w.document.readyState !== "complete" || !w.innerHeight) continue;
                const box = w.document.querySelector(".wv-link-box"), body = w.document.getElementById("infoBody"), d = w.document.querySelector("dialog");
                saw = { box: !!box, link: box && box.textContent, scrolls: box && box.scrollHeight > box.clientHeight + 20, body: body.textContent,
                    h: w.innerHeight, bottom: d.getButton("accept").getBoundingClientRect().bottom, def: d.defaultButton };
                w.close();
            }
        }, 100);
        try { wv._launchURL(url, group.libraryID); }
        finally { T.clearInterval(t); }
        assert.ok(saw, "the question opened");
        assert.isTrue(saw.box);
        const [readable, exact, ...more] = saw.link.split("\n");
        assert.strictEqual(exact, url.replace("\u202e", "%E2%80%AE"), "whole, past the 10000 characters Gecko shows");
        assert.isTrue(readable.endsWith("obsidian://new?content=" + "a line ".repeat(1500) + "%E2%80%AEend"), "the same easier to read comes first: " + readable.slice(0, 80));
        assert.lengthOf(more, 0);
        assert.isTrue(saw.scrolls);
        assert.include(saw.body, "WV-TEST group");
        assert.include(saw.body, "WV-TEST app");
        assert.isBelow(saw.h, 500, "the window stays small");
        assert.isAtMost(saw.bottom, saw.h);
        assert.strictEqual(saw.def, "cancel");
        assert.deepEqual([opened, launched], [[], []], "closed: nothing opened");
    });

    it("a library that cannot be told asks too; a very long address is shown whole, hidden characters written out", () => {
        setUp();
        const url = "obsidian://open?file=" + "long/".repeat(800) + "\u202egpj";
        wv._launchURL(url);
        wv._launchURL(url, null);
        assert.lengthOf(asked, 2);
        assert.strictEqual(asked[0].body.split("\n\n")[1], url.replace("\u202e", "%E2%80%AE"));
        assert.deepEqual(opened, []);
    });

    it("no application to open it with: Zotero's launch and its own question; one that fails to start is not remembered", () => {
        setUp();
        Zotero.Prefs.clear("weavero.appLinksOpened");
        handler.hasDefaultHandler = false;
        wv._launchURL(A, group.libraryID);
        assert.deepEqual([asked.length, launched], [0, [A]]);
        setUp();
        const said = [];
        wv._wvShowLinkRefused = (m) => { said.push(m); };
        answer = true;
        handler.launchWithURI = () => { throw new Error("gone"); };
        wv._launchURL(A, group.libraryID);
        assert.deepEqual([asked.length, said.length, launched, wv._wvAppLinksList()], [1, 1, [], []]);
    });

    it("the setting off: Zotero's question as before, and the opened links are forgotten", () => {
        setUp();
        answer = true;
        wv._launchURL(A, group.libraryID);
        assert.lengthOf(wv._wvAppLinksList(), 1);
        Zotero.Prefs.set("weavero.enableAppLinksSkipConfirm", false);
        assert.deepEqual(wv._wvAppLinksList(), []);
        asked = [];
        wv._launchURL(A, group.libraryID);
        assert.deepEqual([asked.length, launched], [0, [A]]);
    });

    it("at most 500 are kept, the oldest dropped", () => {
        setUp();
        Zotero.Prefs.set("weavero.appLinksOpened", JSON.stringify(Array.from({ length: 500 }, (_, i) => "k" + i)));
        answer = true;
        wv._launchURL(A, group.libraryID);
        const l = wv._wvAppLinksList();
        assert.deepEqual([l.length, l[0], l[499]], [500, "k1", wv._wvAppLinkKey(A)]);
        Zotero.Prefs.clear("weavero.appLinksOpened");
    });

    it("where a link is tells its library: a marked surface, the items list, an annotation row, a note, nothing", async () => {
        const win = wvT.win(), doc = win.document, XH = "http://www.w3.org/1999/xhtml";
        const made = [];
        const el = (tag, parent) => { const e = doc.createElementNS(XH, tag); (parent || doc.documentElement).appendChild(e); if (!parent) made.push(e); return e; };
        const item = new Zotero.Item("journalArticle");
        item.libraryID = own;
        item.setField("title", "WV-TEST link library");
        await item.saveTx();
        try {
            const box = el("div");
            box.setAttribute("data-wv-lib", String(group.libraryID));
            assert.strictEqual(wv._wvLinkLibrary(el("span", box)), group.libraryID);
            box.setAttribute("data-wv-lib", "");
            assert.isNull(wv._wvLinkLibrary(box.firstChild));
            box.removeAttribute("data-wv-lib");
            assert.isNull(wv._wvLinkLibrary(box.firstChild), "nowhere known");
            assert.isNull(wv._wvLinkLibrary(null));
            assert.isNull(wv._wvLinkLibrary("wv-test-no-such-tab"));
            // What a note or a document holds never speaks for itself.
            const frame = el("iframe", doc.createXULElement("note-editor"));
            const host = frame.parentNode;
            made.push(host);
            Object.defineProperty(host, "item", { value: { libraryID: group.libraryID }, configurable: true });
            doc.documentElement.appendChild(host);
            const inner = await wvT.waitFor(() => frame.contentDocument && frame.contentDocument.body, 5000, 50);
            const said = frame.contentDocument.createElement("a");
            said.setAttribute("data-wv-lib", String(own));
            inner.appendChild(said);
            assert.strictEqual(wv._wvLinkLibrary(said), group.libraryID, "a note's link: the note's library");
            const row = doc.createXULElement("annotation-row");
            made.push(row);
            Object.defineProperty(row, "annotation", { value: { libraryID: group.libraryID } });
            row.appendChild(doc.createElementNS(XH, "span"));
            assert.strictEqual(wv._wvLinkLibrary(row.firstChild), group.libraryID);
            await win.ZoteroPane.selectItem(item.id);
            const r = await wvT.waitFor(() => doc.querySelector("#zotero-items-tree .row.selected"), 10000, 50);
            assert.ok(r, "the item's row");
            assert.strictEqual(wv._wvLinkLibrary(r.firstElementChild || r), own);
        }
        finally { for (const e of made) e.remove(); await item.eraseTx(); }
    });

    it("Gecko's own question still comes for a launch of Zotero's, the setting on or off (it never reads Weavero's switch)", () => {
        const { nsContentDispatchChooser } = ChromeUtils.importESModule("resource://gre/modules/ContentDispatchChooser.sys.mjs");
        const c = new nsContentDispatchChooser(), sys = Services.scriptSecurityManager.getSystemPrincipal();
        const h = { type: "obsidian", hasDefaultHandler: true, preferredApplicationHandler: null };
        const first = Services.vc.compare(Services.appinfo.platformVersion, "150") >= 0 ? h : h.type;
        assert.isFalse(c._hasProtocolHandlerPermission(first, sys, false, false));
    });
});
