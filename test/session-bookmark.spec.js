/* global describe, it, before, after, afterEach, assert, Zotero, Services, IOUtils, wvT */

// Session bookmarks: a bookmark that opens another tab session (MJT 2026-12-06,
// "I meant adding a new bookmark type that would open another session"; plan
// work/session-bookmark-plan-2026-12-06.md). Q1 a click asks first, then switches
// (Zotero's "Don't Ask Again" turns the question off); Q2 made from a session row's
// menu, the current session's header and "Bookmark Session ▸"; Q3 with no active
// session the tabs are saved as a new session first; Q4 every gesture is a plain
// click; Q5 a deleted session leaves an orphan.
//
// Menus are built through the real builders and opened for real where an entry
// list is read; the question goes to `wv._wvPromptOverride`, never to a real
// prompt. Every test leaves the session store, the bookmark store and the prefs as
// it found them. The pure parts are test/unit/session-bm.unit.ts.

describe("Weavero — session bookmarks", function () {
    this.timeout(90000);
    const AUTO = "__wv_autosave__";
    const PREF_ASK = "weavero.sessionBookmarkConfirm";
    const PREF_ON = "weavero.enableTabSessions";
    let wv, win, doc, sess0, bm0, ask0, on0, prompts, alerts;

    const S = (id, name, extra) => Object.assign({ id, name, created: 1, modified: 1, lastUsed: 1, tabGroups: [],
        windows: [{ kind: "main", tabs: [] }] }, extra || {});
    async function store(sessions, active) {
        wv._wvTabSessionDoc = { version: 1, activeSessionId: active || null, zpin: 1, sessions };
        await wv._wvTabSessionPersist();
    }
    const sessBms = () => wv._bmFlatten().filter(b => b && b.type === "session");
    const bmOf = sid => sessBms().find(b => b.sessionId === sid);
    /** The question's stand-in: answers `answer` (0 Switch, 1 Cancel), ticks "Don't Ask Again" when `tick`;
     *  `during()` runs while it is "up" (what another window does meanwhile: the question is modal to one window). */
    function ask(answer, tick, during) {
        prompts = []; alerts = [];
        const ps = Services.prompt;
        wv._wvPromptOverride = {
            BUTTON_POS_0: ps.BUTTON_POS_0, BUTTON_POS_1: ps.BUTTON_POS_1, BUTTON_TITLE_IS_STRING: ps.BUTTON_TITLE_IS_STRING,
            BUTTON_TITLE_CANCEL: ps.BUTTON_TITLE_CANCEL, BUTTON_POS_1_DEFAULT: ps.BUTTON_POS_1_DEFAULT,
            confirmEx(w, title, text, _flags, b0, _b1, _b2, check, state) {
                prompts.push({ w, title, text, b0, check });
                if (tick) state.value = true;
                if (during) during();
                return answer;
            },
            alert(_w, _title, text) { alerts.push(text); },
        };
    }
    const str = (id, args) => wvT.lib().wvStr(id, args);
    const strV = (id, args) => wvT.lib().wvStr(id, args, null);
    const popupset = d => d.querySelector("popupset") || d.documentElement;

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvSessBmAdd", "_wvSessBmToggle", "_wvSessBmBookmarkCurrent", "_wvSessBmMenuEntry", "_wvSessBmPickerAppend",
            "_wvTabSessionSwitchFromBookmark", "_wvSessBmState", "_wvSessBmShownLabel", "_wvSessBmIcon"]) {
            if (!wv || typeof wv[m] !== "function") wvT.absent("plugin." + m);
        }
        win = Zotero.getMainWindows()[0];
        doc = win.document;
        await wv._wvTabSessionInit();
        await wv._bmInit();
        sess0 = JSON.stringify(wv._wvTabSessionDoc);
        bm0 = JSON.stringify(wv._bmDoc);
        ask0 = Zotero.Prefs.get(PREF_ASK);
        on0 = Zotero.Prefs.get(PREF_ON);
    });

    afterEach(async function () {
        this.timeout(30000);
        delete wv._wvPromptOverride;
        delete wv._wvTabSessionSwitch;   // a test's counting layer (an own property)
        wv._wvTabSessionReadOnly = false;
        wv._wvSessBmBusy = false;
        wv._wvTabSessionSwitching = false;
        wv._wvMoveToSessionBusy = false;
        wv._wvMoveToSessionPending = null;
        for (const id of ["wv-test-sessbm-menu", "wv-sessmenu-context", "wv-cursess-context", "wv-bm-row-menu"]) {
            const el = doc.getElementById(id);
            if (el) { try { el.hidePopup && el.hidePopup(); } catch (e) {} el.remove(); }
        }
        if (ask0 === undefined) Zotero.Prefs.clear(PREF_ASK); else Zotero.Prefs.set(PREF_ASK, ask0);
        if (on0 === undefined) Zotero.Prefs.clear(PREF_ON); else Zotero.Prefs.set(PREF_ON, on0);
        for (const w of Zotero.getMainWindows().slice(1)) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 10000);
        win = Zotero.getMainWindows()[0]; doc = win.document;
        wv._wvTabSessionDoc = JSON.parse(sess0);
        await wv._wvTabSessionPersist();
        wv._bmDoc = JSON.parse(bm0);
        await wv._bmPersist();
    });

    after(async function () {
        this.timeout(30000);
        delete wv._wvPromptOverride;
    });

    // ---- making one (Q2, Q3) ----

    it("a session row's menu bookmarks the session, then removes the bookmark (the collection toggle's words)", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        const panel = { hidePopup() {} };
        const at = { screenX: 0, screenY: 0 };
        wv._wvTabSessionsMenuContext(win, panel, "b", false, false, at);
        let mi = doc.getElementById("wv-sessbm-toggle");
        assert.isOk(mi, "the entry is in the session row's menu");
        assert.strictEqual(mi.getAttribute("data-l10n-id"), "weavero-menu-bm-collection");
        assert.deepEqual(JSON.parse(mi.getAttribute("data-l10n-args")), { what: "session", bookmarked: "no" });
        const sep = mi.nextElementSibling;
        assert.strictEqual(sep && sep.localName, "menuseparator", "before the separator and Delete");
        assert.isTrue(await wv._wvSessBmToggle("b"));
        const rec = bmOf("b");
        assert.isOk(rec, "the bookmark is in the store");
        assert.include(rec, { type: "session", sessionId: "b", label: "Reading", originalLabel: "Reading" });
        assert.match(rec.id, /^wv-/);
        assert.strictEqual(wv._bmDoc.bookmarks[wv._bmDoc.bookmarks.length - 1], rec, "at the end of the list");
        doc.getElementById("wv-sessmenu-context").hidePopup();
        wv._wvTabSessionsMenuContext(win, panel, "b", false, false, at);
        mi = doc.getElementById("wv-sessbm-toggle");
        assert.deepEqual(JSON.parse(mi.getAttribute("data-l10n-args")), { what: "session", bookmarked: "yes" }, "Remove Session Bookmark");
        await doc.l10n.translateElements([mi]);
        assert.strictEqual(mi.getAttribute("label"), "Remove Session Bookmark");
        assert.isTrue(await wv._wvSessBmToggle("b"));
        assert.notOk(bmOf("b"), "removed");
    });

    it("the current session's header: with no session, Bookmark Session saves the tabs as a new session first, nothing closes", async function () {
        await store([S("b", "Reading")], null);
        const tabs0 = win.Zotero_Tabs._tabs.length;
        wv._wvTabSessionCurrentHeaderContext(win, { hidePopup() {} }, { screenX: 0, screenY: 0 });
        const mi = doc.getElementById("wv-sessbm-toggle");
        assert.isOk(mi, "the header's menu is no longer empty with no session");
        assert.deepEqual(JSON.parse(mi.getAttribute("data-l10n-args")), { what: "session", bookmarked: "no" });
        assert.isTrue(await wv._wvSessBmBookmarkCurrent());
        const active = wv._wvTabSessionGetActiveId();
        assert.isOk(active, "a session was saved and is the tracked one");
        assert.notStrictEqual(active, "b");
        assert.strictEqual(wv._wvTabSessionList().length, 2);
        assert.isOk(bmOf(active), "and bookmarked");
        assert.strictEqual(win.Zotero_Tabs._tabs.length, tabs0, "no tab closed");
    });

    it("Bookmark Session ▸ lists every session, the current one first and checked, the auto slot last; a pick bookmarks it", async function () {
        await store([S("here", "Here", { lastUsed: 5 }), S("zed", "Zed", { lastUsed: 300 }), S("noname", "", { lastUsed: 200 }),
            S(AUTO, "Last workspace", { lastUsed: 999 })], "here");
        Zotero.Prefs.set("weavero.sessionSort", "lastUsed");
        try {
            const pop = doc.createXULElement("menupopup");
            pop.id = "wv-test-sessbm-menu";
            popupset(doc).appendChild(pop);
            const parent = wv._wvSessBmPickerAppend(doc, pop);
            assert.isOk(parent, "the entry");
            assert.strictEqual(parent.localName, "menu");
            assert.strictEqual(parent.getAttribute("data-l10n-id"), "weavero-menu-bm-bookmark-session");
            assert.isTrue(parent.classList.contains("menu-iconic"), "a menu shows its icon only with menu-iconic");
            const shown = new Promise(r => pop.addEventListener("popupshown", r, { once: true }));
            pop.openPopupAtScreen(100, 100, false);
            await shown;
            const sub = parent.menupopup || parent.querySelector("menupopup");
            const subShown = new Promise(r => sub.addEventListener("popupshown", r, { once: true }));
            parent.open = true;
            await subShown;
            const ids = [...sub.querySelectorAll("menuitem")].map(m => m.getAttribute("data-wv-session-id"));
            assert.deepEqual(ids, wv._wvTabSessionMenuTargets({ current: "first", auto: "last" }).map(s => s.id), "the shared list");
            assert.strictEqual(ids[0], "here", "the current session first");
            assert.strictEqual(ids[ids.length - 1], AUTO, "the auto slot last");
            const cur = sub.querySelector("menuitem[data-wv-session-id='here']");
            assert.isTrue(wvT.lib().wvBoolAttrOn(cur, "checked"), "the current one checked");
            assert.strictEqual(sub.querySelector("menuitem[data-wv-session-id='noname']").getAttribute("data-l10n-id"),
                "weavero-menu-session-unnamed", "an unnamed session reads \"Session\"");
            sub.hidePopup();
            pop.hidePopup();
            assert.isTrue(await wv._wvSessBmAdd("zed"), "the pick's action");
            assert.isOk(bmOf("zed"));
        }
        finally { Zotero.Prefs.clear("weavero.sessionSort"); }
    });

    it("with no active session the picker starts with Current Session (saved, then bookmarked)", async function () {
        await store([S("b", "Reading")], null);
        const pop = doc.createXULElement("menupopup");
        pop.id = "wv-test-sessbm-menu";
        popupset(doc).appendChild(pop);
        const parent = wv._wvSessBmPickerAppend(doc, pop);
        const shown = new Promise(r => pop.addEventListener("popupshown", r, { once: true }));
        pop.openPopupAtScreen(100, 100, false);
        await shown;
        const sub = parent.menupopup || parent.querySelector("menupopup");
        const subShown = new Promise(r => sub.addEventListener("popupshown", r, { once: true }));
        parent.open = true;
        await subShown;
        const first = sub.firstElementChild;
        assert.strictEqual(first.getAttribute("data-l10n-id"), "weavero-menu-bm-session-current");
        assert.isTrue(wvT.lib().wvBoolAttrOn(first, "checked"));
        sub.hidePopup();
        pop.hidePopup();
    });

    it("the + menu and Add Bookmark ▸ hold Bookmark Session ▸; sessions off, they do not", async function () {
        await store([S("here", "Here")], "here");
        const anchor = doc.documentElement;
        wv._bmShowDropdownAddMenu(win, anchor);
        let menu = doc.getElementById("wv-bm-row-menu");
        assert.isOk(menu && menu.querySelector("#wv-sessbm-picker"), "in the + menu");
        menu.hidePopup(); menu.remove();
        const pop = doc.createXULElement("menupopup");
        pop.id = "wv-test-sessbm-menu";
        popupset(doc).appendChild(pop);
        wv._bmAppendAddBookmarkSubmenu(doc, pop, win);
        assert.isOk(pop.querySelector("menu > menupopup > #wv-sessbm-picker"), "under Add Bookmark ▸");
        pop.remove();
        Zotero.Prefs.set(PREF_ON, false);
        wv._bmShowDropdownAddMenu(win, anchor);
        menu = doc.getElementById("wv-bm-row-menu");
        assert.notOk(menu.querySelector("#wv-sessbm-picker"), "sessions off: no entry");
        menu.hidePopup(); menu.remove();
        const pop2 = doc.createXULElement("menupopup");
        pop2.id = "wv-test-sessbm-menu";
        popupset(doc).appendChild(pop2);
        wv._bmAppendAddBookmarkSubmenu(doc, pop2, win);
        assert.isOk(pop2.querySelector("menu > menupopup"), "Add Bookmark ▸ is there");
        assert.notOk(pop2.querySelector("#wv-sessbm-picker"), "sessions off: not under Add Bookmark ▸ either");
        pop2.remove();
    });

    it("bookmarking the auto slot gives it an id of its own (a later auto slot is never this bookmark's target)", async function () {
        await store([S("a", "A"), S(AUTO, "Last workspace")], AUTO);
        assert.isTrue(await wv._wvSessBmAdd(AUTO));
        const rec = sessBms()[0];
        assert.notStrictEqual(rec.sessionId, AUTO);
        assert.notOk(wv._wvTabSessionList().some(s => s.id === AUTO), "no auto slot left");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), rec.sessionId, "the active id followed");
        const onDisk = await IOUtils.readJSON(wv._wvTabSessionPath());
        assert.isTrue(onDisk.sessions.some(s => s.id === rec.sessionId), "written");
    });

    // ---- what a row shows ----

    it("the row shows the session's live name and badge; a renamed bookmark keeps its own name; Reset gives the session's", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const rec = bmOf("b");
        const file0 = JSON.stringify(wv._bmDoc);
        await wv._wvTabSessionRename("b", "Reading list");
        assert.strictEqual(wv._wvSessBmShownLabel(rec), "Reading list", "the live name");
        assert.strictEqual(JSON.stringify(wv._bmDoc), file0, "nothing written to the bookmark store");
        const parts = wv._bmRowParts(doc, win, rec);
        assert.strictEqual(parts.labelText, "Reading list");
        assert.isFalse(parts.missing);
        assert.match(parts.icon.getAttribute("src"), /^data:image\/svg\+xml,/);
        assert.strictEqual(parts.icon.getAttribute("src"), wv._wvSessBmIcon(), "the session badge");
        // The badge draws (an image, 16 px).
        const holder = wvT.lib().wvHtmlEl(doc, "div");
        doc.documentElement.appendChild(holder);
        holder.appendChild(parts.icon);
        try { await wvT.waitFor(() => parts.icon.complete && parts.icon.naturalWidth > 0, 5000); }
        finally { holder.remove(); }
        assert.isAbove(parts.icon.naturalWidth, 0, "the badge image loads");
        // Renamed by the user: kept; the default stays the session's.
        rec.label = "My list"; rec.renamed = true;
        assert.strictEqual(wv._wvSessBmShownLabel(rec), "My list");
        assert.strictEqual(wv._bmReaderOriginalLabel(rec), "Reading list", "Reset to Default Name gives the session's name");
        await wv._bmResetBookmarkName(rec.id);
        assert.strictEqual(wv._wvSessBmShownLabel(bmOf("b")), "Reading list");
    });

    it("a deleted session leaves an orphan: dimmed with ⚠, never a switch", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const rec = bmOf("b");
        await wv._wvTabSessionDelete("b");
        assert.isTrue(wv._bmTargetMissing(rec));
        const parts = wv._bmRowParts(doc, win, rec);
        assert.isTrue(parts.missing);
        assert.isOk(parts.badge, "the ⚠ badge");
        assert.strictEqual(parts.labelText, "Reading", "the stored name");
        ask(0);
        assert.isFalse(await wv._wvTabSessionSwitchFromBookmark(win, rec, null));
        assert.lengthOf(prompts, 0, "no question");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "here");
    });

    it("before the session store loads, or when it was unreadable: cannot tell -- never an orphan, nothing written", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const rec = bmOf("b");
        const file0 = JSON.stringify(wv._bmDoc);
        const docNow = wv._wvTabSessionDoc;
        try {
            wv._wvTabSessionDoc = null;   // as at startup, before tab-sessions.json is read
            assert.strictEqual(wv._wvSessBmState(rec), "unknown");
            assert.isFalse(wv._bmTargetMissing(rec), "not an orphan");
            assert.strictEqual(wv._wvSessBmShownLabel(rec), "Reading", "the stored name");
        }
        finally { wv._wvTabSessionDoc = docNow; }
        wv._wvTabSessionReadOnly = true;
        assert.strictEqual(wv._wvSessBmState(rec), "unknown");
        assert.isFalse(wv._bmTargetMissing(rec));
        ask(0);
        assert.isFalse(await wv._wvTabSessionSwitchFromBookmark(win, rec, null), "no switch from an unreadable store");
        assert.lengthOf(prompts, 0);
        assert.lengthOf(alerts, 1, "says why");
        assert.strictEqual(alerts[0], strV("weavero-bm-session-unreadable"));
        assert.strictEqual(JSON.stringify(wv._bmDoc), file0, "the bookmark store untouched");
    });

    it("sessions turned off: the row is dimmed and says why; a click does nothing", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const rec = bmOf("b");
        Zotero.Prefs.set(PREF_ON, false);
        assert.strictEqual(wv._wvSessBmState(rec), "off");
        const parts = wv._bmRowParts(doc, win, rec);
        assert.isTrue(parts.icon.classList.contains("wv-bm-session-off"));
        assert.include(parts.label.getAttribute("title"), strV("weavero-bm-session-off-tip"));
        ask(0);
        assert.isFalse(await wv._wvTabSessionSwitchFromBookmark(win, rec, null));
        assert.lengthOf(prompts, 0);
    });

    it("turning tab sessions off or on redraws the session bookmarks' rows at once (the pref observer)", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const box = { n: 0 };
        const orig = Object.getPrototypeOf(wv)._wvBmpRefreshAll;
        wv._wvBmpRefreshAll = function (force) { box.n++; return orig.call(this, force); };
        try {
            Zotero.Prefs.set(PREF_ON, false);
            assert.isAbove(box.n, 0, "redrawn when sessions go off (no store write happens then)");
            assert.strictEqual(JSON.parse(wv._wvSessBmSigLast)[0], "0", "the rows were drawn for sessions off");
            const n1 = box.n;
            Zotero.Prefs.set(PREF_ON, true);
            assert.isAbove(box.n, n1, "and again when they come back");
        }
        finally { delete wv._wvBmpRefreshAll; }
    });

    // ---- the click (Q1, Q4) ----

    it("the current session's bookmark does nothing; its row says Current session", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("here");
        const rec = bmOf("here");
        assert.strictEqual(wv._wvSessBmState(rec), "current");
        assert.include(wv._bmRowParts(doc, win, rec).label.getAttribute("title"), strV("weavero-bm-session-current-tip"));
        ask(0);
        assert.isFalse(await wv._wvTabSessionSwitchFromBookmark(win, rec, { button: 0 }));
        assert.lengthOf(prompts, 0, "no question");
    });

    it("another session's bookmark asks first: Cancel does nothing, Switch switches, the question's parent is the clicked window", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const rec = bmOf("b");
        ask(1);
        assert.isFalse(await wv._wvTabSessionSwitchFromBookmark(win, rec, null));
        assert.lengthOf(prompts, 1);
        assert.strictEqual(prompts[0].w, win, "the clicked window");
        assert.strictEqual(prompts[0].title, strV("weavero-bm-session-switch-title"));
        assert.strictEqual(prompts[0].text, strV("weavero-bm-session-switch-confirm", { to: "Reading", from: "Here" }));
        assert.strictEqual(prompts[0].b0, strV("weavero-bm-session-switch-button"));
        assert.strictEqual(prompts[0].check, Zotero.getString("general.dontAskAgain"), "Zotero's own Don't Ask Again");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "here", "Cancel: nothing");
        ask(0);
        assert.isTrue(await wv._wvTabSessionSwitchFromBookmark(win, rec, null));
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "b", "Switch: the session opened");
        assert.notStrictEqual(Zotero.Prefs.get(PREF_ASK), false, "still asks");
    });

    it("Ctrl, Shift and the middle button do what a plain click does (through _bmActivateBookmark)", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const rec = bmOf("b");
        // Ctrl on Windows / Linux, Cmd on macOS (a macOS Control+click is the row's menu).
        const accel = Zotero.isMac ? { metaKey: true } : { ctrlKey: true };
        for (const ev of [accel, { shiftKey: true }, { button: 1 }]) {
            ask(1);
            await wv._bmActivateBookmark(rec, ev, win);
            assert.lengthOf(prompts, 1, "asked for " + JSON.stringify(ev));
        }
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "here");
    });

    it("Don't Ask Again: the next click switches without the question", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        await wv._wvSessBmAdd("here");
        ask(0, true);
        assert.isTrue(await wv._wvTabSessionSwitchFromBookmark(win, bmOf("b"), null));
        assert.strictEqual(Zotero.Prefs.get(PREF_ASK), false, "the setting turned off");
        ask(0);
        assert.isTrue(await wv._wvTabSessionSwitchFromBookmark(win, bmOf("here"), null));
        assert.lengthOf(prompts, 0, "no question");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "here");
    });

    it("from an unnamed workspace the tabs are saved as a new session first; the question names it", async function () {
        await store([S("b", "Reading")], null);
        await wv._wvSessBmAdd("b");
        ask(0);
        assert.isTrue(await wv._wvTabSessionSwitchFromBookmark(win, bmOf("b"), null));
        const list = wv._wvTabSessionList();
        assert.strictEqual(list.length, 2, "a new session holds the workspace left");
        const saved = list.find(s => s.id !== "b");
        assert.notStrictEqual(saved.id, AUTO, "a session of its own, not the auto slot");
        assert.strictEqual(prompts[0].text, strV("weavero-bm-session-switch-confirm", { to: "Reading", from: saved.name }));
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "b");
        const onDisk = await IOUtils.readJSON(wv._wvTabSessionPath());
        assert.isTrue(onDisk.sessions.some(s => s.id === saved.id), "on disk");
    });

    it("two clicks in a row run ONE switch", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        let n = 0;
        const orig = Object.getPrototypeOf(wv)._wvTabSessionSwitch;
        wv._wvTabSessionSwitch = function (id) { n++; return orig.call(this, id); };
        ask(0);
        const a = wv._wvTabSessionSwitchFromBookmark(win, bmOf("b"), null);
        const b = wv._wvTabSessionSwitchFromBookmark(win, bmOf("b"), null);
        assert.deepEqual([await a, await b], [true, false]);
        assert.strictEqual(n, 1);
    });

    // While the question is up, the other windows go on (it is modal to one window):
    // the bookmark's switch decides again from the store as it is after the answer
    // (review 2026-12-06).

    const countSwitches = () => {
        const box = { n: 0 };
        const orig = Object.getPrototypeOf(wv)._wvTabSessionSwitch;
        wv._wvTabSessionSwitch = function (id) { box.n++; return orig.call(this, id); };
        return box;
    };

    it("a switch started from List All Tabs while the question is up: the bookmark's switch does not run", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const sw = countSwitches();
        ask(0, false, () => { wv._wvTabSessionSwitching = true; });
        try { assert.isFalse(await wv._wvTabSessionSwitchFromBookmark(win, bmOf("b"), null)); }
        finally { wv._wvTabSessionSwitching = false; }
        assert.strictEqual(sw.n, 0, "no second switch interleaved with the first");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "here");
    });

    it("the target became the current session while the question was up: nothing (its snapshot never goes over the live tabs)", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const sw = countSwitches();
        ask(0, false, () => { wv._wvTabSessionDoc.activeSessionId = "b"; });
        assert.isFalse(await wv._wvTabSessionSwitchFromBookmark(win, bmOf("b"), null));
        assert.strictEqual(sw.n, 0);
    });

    it("no session at the question, one active after it: that one is flushed by the switch, no extra session is saved", async function () {
        await store([S("b", "Reading")], null);
        await wv._wvSessBmAdd("b");
        ask(0, false, () => {
            wv._wvTabSessionDoc.sessions.push(S("here", "Here"));
            wv._wvTabSessionDoc.activeSessionId = "here";
        });
        assert.isTrue(await wv._wvTabSessionSwitchFromBookmark(win, bmOf("b"), null));
        assert.deepEqual(wv._wvTabSessionList().map(s => s.id).sort(), ["b", "here"], "no session made by the bookmark");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "b");
    });

    it("a Move to Session under way: the bookmark's save and switch wait for its write and close", async function () {
        await store([S("b", "Reading")], null);
        await wv._wvSessBmAdd("b");
        const sw = countSwitches();
        let release = null;
        ask(0, false, () => {
            wv._wvMoveToSessionBusy = true;
            wv._wvMoveToSessionPending = new Promise(r => { release = r; });
        });
        const run = wv._wvTabSessionSwitchFromBookmark(win, bmOf("b"), null);
        await wvT.waitFor(() => !!release, 5000);
        await wvT.sleep(300);   // fixed-wait: nothing may happen while the move holds; there is no event to wait for
        assert.strictEqual(wv._wvTabSessionList().length, 1, "nothing saved while the move runs");
        assert.strictEqual(sw.n, 0, "no switch while the move runs");
        wv._wvMoveToSessionBusy = false;
        wv._wvMoveToSessionPending = null;
        release();
        assert.isTrue(await run, "then it goes on");
        assert.strictEqual(sw.n, 1);
        assert.strictEqual(wv._wvTabSessionList().length, 2, "the workspace left saved as a session");
    });

    it("the auto slot is not re-keyed while a switch runs (a switch to it ends by making its id active)", async function () {
        await store([S("a", "A"), S(AUTO, "Last workspace")], "a");
        wv._wvTabSessionSwitching = true;
        try { assert.isFalse(await wv._wvSessBmAdd(AUTO)); }
        finally { wv._wvTabSessionSwitching = false; }
        assert.isOk(wv._wvTabSessionList().some(s => s.id === AUTO), "the slot keeps its id");
        assert.lengthOf(sessBms(), 0);
    });

    it("Bookmark Session on the header with no session refuses while a switch runs", async function () {
        await store([S("b", "Reading")], null);
        wv._wvTabSessionSwitching = true;
        try { assert.isFalse(await wv._wvSessBmBookmarkCurrent(), "no save of a half-torn workspace"); }
        finally { wv._wvTabSessionSwitching = false; }
        assert.strictEqual(wv._wvTabSessionList().length, 1);
        assert.lengthOf(sessBms(), 0);
    });

    it("a click with no window (the dropdown, a reader row) asks in a chrome window, never a page", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        const rowInMain = wvT.lib().wvHtmlEl(doc, "div");
        doc.documentElement.appendChild(rowInMain);
        try {
            const w = wv._wvSessBmPromptWin(null, { target: rowInMain });
            assert.strictEqual(w, win, "the row's window");
            assert.strictEqual(wv._wvSessBmPromptWin(null, null), Zotero.getMainWindow(), "else the main window");
            assert.match(String(wv._wvSessBmPromptWin(null, { target: rowInMain }).document.documentURI), /^chrome:/);
        }
        finally { rowInMain.remove(); }
    });

    // ---- menus on the row ----

    it("the row's menu: Switch to This Session (not on the current one), no Open, no Show in Library", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        await wv._wvSessBmAdd("here");
        const ids = () => [...doc.getElementById("wv-bm-row-menu").children].map(m => m.getAttribute("data-l10n-id") || m.localName);
        await wv._bmRowContextMenu(win, bmOf("b"), 0, 0);
        let got = ids();
        assert.strictEqual(got[0], "weavero-menu-session-switch");
        assert.notInclude(got, "weavero-menu-open-type-in");
        assert.notOk([...doc.getElementById("wv-bm-row-menu").children].some(m => m.getAttribute("label") === wvT.lib().wvZoteroText("general-show-in-library")),
            "no Show in Library");
        assert.include(got, "weavero-menu-bm-edit");
        doc.getElementById("wv-bm-row-menu").hidePopup();
        await wv._bmRowContextMenu(win, bmOf("here"), 0, 0);
        got = ids();
        assert.notInclude(got, "weavero-menu-session-switch", "not on the current session");
        assert.strictEqual(got[0], "weavero-menu-bm-edit", "no leading separator");
        doc.getElementById("wv-bm-row-menu").hidePopup();
    });

    it("the row's menu offers Reset to Default Name only when the user renamed the bookmark, not when the session was renamed", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("b");
        await wv._wvTabSessionRename("b", "Reading list");
        const ids = () => [...doc.getElementById("wv-bm-row-menu").children].map(m => m.getAttribute("data-l10n-id") || m.localName);
        await wv._bmRowContextMenu(win, bmOf("b"), 0, 0);
        assert.notInclude(ids(), "weavero-menu-bm-reset-name", "the row already shows the session's name: nothing to reset");
        doc.getElementById("wv-bm-row-menu").hidePopup();
        const rec = bmOf("b");
        rec.label = "My list"; rec.renamed = true;
        await wv._bmRowContextMenu(win, rec, 0, 0);
        assert.include(ids(), "weavero-menu-bm-reset-name", "renamed by the user: Reset gives the session's name");
        doc.getElementById("wv-bm-row-menu").hidePopup();
    });

    it("Ctrl+Z after Remove Session Bookmark brings the bookmark back (the store's own undo step)", async function () {
        await store([S("here", "Here"), S("b", "Reading")], "here");
        const scope = wv._wvBmUndoScope("lib");
        await wv._wvSessBmAdd("b");
        wv._wvUndoClear(scope);
        try {
            assert.isTrue(await wv._wvSessBmToggle("b"), "Remove Session Bookmark");
            assert.notOk(bmOf("b"));
            assert.isOk(await wv._wvUndo(scope), "one step to undo");
            assert.isOk(bmOf("b"), "back");
            assert.strictEqual(wv._wvSessBmState(bmOf("b")), "other", "pointing at its session again");
        }
        finally { wv._wvUndoClear(scope); }
    });

    it("the bookmarks pane: the current session's bookmark carries the \"you are here\" bar; after a switch, the other one does", async function () {
        assert.isTrue(wv._wvBmpOn(), "fixture: the pane is on in a pre-release build (devOnly)");
        await store([S("here", "Here"), S("b", "Reading")], "here");
        await wv._wvSessBmAdd("here");
        await wv._wvSessBmAdd("b");
        const hereId = bmOf("here").id, bId = bmOf("b").id;
        const lib = wvT.lib();
        // The list host wherever the layout puts it (bookmarks-pane.ts _wvBmpHostOf): under the tree's
        // container in layout D's "Button and Section" (bm-layout-button.ts, the default since citetab),
        // a child of the column in the older layouts.
        const rowIn = (w, id) => {
            const c = lib.wvViewEl(w.document, "zotero-collections-pane");
            const p = c ? c.querySelector(".wv-bmpane") : null;
            return p ? p.querySelector(".wv-bmp-row[data-wv-bm-id='" + id + "']") : null;
        };
        const barOn = (w, id) => { const r = rowIn(w, id); return r ? r.classList.contains("wv-bmp-current") : null; };
        // The list shown: layout D's section is hidden on a new profile (bm-section.ts), so it is shown as
        // the dropdown's pick does (bm-button.spec.js); the older layouts' pane is unfolded (the suite keeps
        // it folded, 000-helpers.spec.js root hook). Put back after.
        const showList = (w) => {
            if (wv._wvBmLayout().id === "button") wv._wvBmSecSet(w, { shown: true });
            else wv._wvBmpRestore(w, null);
            wv._wvBmpRender(w, true);
        };
        const found = wv._wvBmpCapture(win) || null;
        // _wvBmSecSet also moves the LAST choice (bm-section.ts `weavero.bmSection.last` / `.lastH`), the
        // section of every new window: given back too, or a later spec's new window opens with the
        // Bookmarks pane (window-wiring.spec.js "matches the recording" received `wv-bmpane`, macOS CI
        // release 2/2, run 48171925597, 2026-12-09). As bookmarks-layouts.spec.js's SEC_PREFS.
        const secPrefs = ["weavero.bmSection.last", "weavero.bmSection.lastH"];
        const secHad = {};
        for (const k of secPrefs) secHad[k] = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(k) ? Zotero.Prefs.get(k) : undefined;
        try {
            showList(win);
            const ok1 = await wvT.waitFor(() => barOn(win, hereId) === true && barOn(win, bId) === false, 8000);
            assert.isOk(ok1, "the bar on the current session's bookmark only (here: " + barOn(win, hereId) + ", b: " + barOn(win, bId) + ")");
            ask(0);
            assert.isTrue(await wv._wvTabSessionSwitchFromBookmark(win, bmOf("b"), null));
            win = Zotero.getMainWindows()[0]; doc = win.document;
            // The switch gives each window the target's left-pane state: show the list again to read it.
            showList(win);
            const ok2 = await wvT.waitFor(() => barOn(win, bId) === true && barOn(win, hereId) === false, 8000);
            assert.isOk(ok2, "the bar moved with the switch (here: " + barOn(win, hereId) + ", b: " + barOn(win, bId) + ")");
        }
        finally {
            for (const k of secPrefs) { try { if (secHad[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, secHad[k]); } catch (e) {} }
            try { wv._wvBmpRestore(win, found); } catch (e) {}
        }
    });

    it("the Kind facet counts sessions; the badge is its chip", function () {
        assert.strictEqual(wv._wvBmNodeTypeCategory({ type: "session", sessionId: "b" }), "session");
        assert.isNull(wv._wvBmPlaceOf({ type: "session", sessionId: "b" }), "no library, no Place");
        assert.strictEqual(str("weavero-bm-filter-kind-name", { kind: "session" }), "Sessions");
    });
});
