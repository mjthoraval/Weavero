/* global describe, it, before, assert, Zotero, Services, IOUtils, ChromeUtils, Components */

// Listener stamps (survey 2026-10-06 §3.2, step 7: wiring slice 3). A
// listener on a LONG-LIVED target -- a window, a document, a chrome element
// that outlives a render, a reader or note-editor frame -- belongs to the
// plugin instance that added it. After a plugin reload (every update and
// dev install) the new instance must not leave the previous one's listeners
// in place: a boolean or hand-bumped stamp made the new instance skip its
// own wiring (the old code kept running until a restart), and a listener
// with no stamp and no teardown simply doubled (the old one kept acting
// through a dead `this`).
//
// Every function's global tells its instance: the bundle loads into the
// add-on's bootstrap scope, a fresh one per startup. This spec opens the
// surfaces that carry such listeners (a reader tab, a reader window, a note
// window, a deck window holding a note, an item with a related item
// selected), reloads the plugin, and
// lists every listener whose function comes from a Weavero scope other
// than the live one, across every open window and the frames inside them.
// RUNS LAST (zz-): the reload re-initializes the plugin for every spec after
// it. WV_LISTENERS_RECORD=<path> dumps the list.

describe("Weavero — a plugin reload leaves no listener of the previous instance", function () {
    this.timeout(300000);
    let main = null;
    const sleep = (ms) => new Promise(r => (main || Zotero.getMainWindow()).setTimeout(r, ms));
    // `Components.*`, not the Cc/Ci/Cu shorthands: the runner page does not
    // define those, and a ReferenceError here dropped the suite silently.
    let els = null;
    let Cu = null;

    const isWeaveroScope = (g) => {
        try { return typeof g.startup === "function" && String(g.startup).includes("Zotero.Weavero"); }
        catch (e) { return false; }
    };
    const liveScope = () => Cu.getGlobalForObject(wvT.plugin()._wvWireTag);

    /** A short, stable name for a listener target. */
    const nameOf = (t, w, doc) => {
        if (t === w) return "window";
        if (t === doc) return "document";
        if (t.id) return "#" + t.id;
        const cls = String(t.className && t.className.baseVal !== undefined ? t.className.baseVal : (t.className || "")).split(/\s+/).filter(Boolean)[0];
        return t.localName + (cls ? "." + cls : "");
    };
    /** The Weavero names a handler's source mentions (its signature). */
    const hint = (fn) => {
        const src = String(fn).replace(/\s+/g, " ");
        const m = src.match(/\b_wv\w+|\b_(?:setup|update|patch|ensure|render|open|resolve|on|handle|build|apply|teardown)\w+/g);
        return m ? [...new Set(m)].slice(0, 3).join(",") : src.slice(0, 40);
    };

    /** Weavero listeners on every node of `doc` (and the frames inside it)
     *  whose scope is not `scope`, as "kind | target type :: hint" -> count. */
    function staleIn(w, kind, scope, out, depth) {
        let doc;
        try { doc = w.document; } catch (e) { return; }
        if (!doc) return;
        const nodes = [w, doc, ...doc.querySelectorAll("*")];
        for (const t of nodes) {
            let infos;
            try { infos = els.getListenerInfoFor(t); } catch (e) { continue; }
            for (const li of infos) {
                let fn = null;
                try { fn = li.listenerObject; } catch (e) {}
                if (!fn) continue;
                let g;
                try { g = Cu.getGlobalForObject(fn); } catch (e) { continue; }
                if (g === scope || !isWeaveroScope(g)) continue;
                const k = kind + " | " + nameOf(t, w, doc) + " " + li.type + (li.capturing ? "(c)" : "") + " :: " + hint(fn);
                out[k] = (out[k] || 0) + 1;
            }
            if (depth < 3 && (t.localName === "iframe" || t.localName === "browser")) {
                let cw = null;
                try { cw = t.contentWindow; } catch (e) {}
                if (cw) staleIn(cw, kind + ">" + (t.id || t.localName), scope, out, depth + 1);
            }
        }
    }

    /** An <annotation-row> whose annotation no longer exists: no live target.
     *  Zotero's attachment-annotations-box keeps such a row, hidden, when the
     *  annotation is erased while the box shows no attachment (its notify
     *  returns at once with no item, attachmentAnnotationsBox.js 80-81), and
     *  drops it whenever the box is disconnected (base.js 68-77
     *  replaceChildren) -- read in the code, not measured: a plugin reload
     *  re-creates the plugin's item-pane sections, and itemDetails then moves
     *  every pane when the saved order differs (itemDetails.js 375-377,
     *  433-465). Its listener acts on nothing either:
     *  the handler returns when the item is gone (annotation.ts
     *  _wireAnnotationRowContextMenu). gatefix123, gf123a-B1 on linux-a: the one
     *  row lost across the reload was annotation 8, erased, hidden, and no
     *  annotation-row was left after the reload. An unreadable id counts as
     *  live (never skipped). */
    const deadAnnRow = (t) => {
        if (t.localName !== "annotation-row") return false;
        try {
            const id = t.getAttribute("annotation-id");
            return !(id && Zotero.Items.get(Number(id)));
        }
        catch (e) { return false; }
    };

    /** Every wvListen record (lib/listen.ts) on every node of every window,
     *  as "kind | target :: key" -> tag. The reload must hand each key to the
     *  new instance: a migrated listener that no path re-wires after a
     *  reload would vanish with the old instance's destroy(). `liveOnly`
     *  leaves out the annotation rows of erased annotations (deadAnnRow). */
    function keyed(liveOnly) {
        const lib = wvT.lib();
        const out = {};
        const walk = (w, kind, depth) => {
            let doc;
            try { doc = w.document; } catch (e) { return; }
            if (!doc) return;
            for (const t of [w, doc, ...doc.querySelectorAll("*")]) {
                if (liveOnly && deadAnnRow(t)) continue;
                for (const k of lib.wvListenKeys(t)) out[kind + " | " + nameOf(t, w, doc) + " :: " + k.key] = k.tag;
                if (depth < 3 && (t.localName === "iframe" || t.localName === "browser")) {
                    let cw = null;
                    try { cw = t.contentWindow; } catch (e) {}
                    if (cw) walk(cw, kind + ">" + (t.id || t.localName), depth + 1);
                }
            }
        };
        const en = Services.wm.getEnumerator(null);
        while (en.hasMoreElements()) {
            const w = /** @type {any} */ (en.getNext());
            let type = "";
            try { type = w.document.documentElement.getAttribute("windowtype") || ""; } catch (e) {}
            if (/Test Runn/.test(String(w.document && w.document.title))) continue;
            walk(w, type.replace(/^zotero:|^navigator:/, "") || "window", 0);
        }
        return out;
    }

    /** Every <annotation-row> of every main window: its annotation, where it
     *  sits (the ancestors with an id or a pane, "(hidden)" marked) and the keys
     *  wired on it with their tags. Only read for the failure message: the
     *  short spec orders of 2026-12-05 (ltbH5, ltbT10) lost the row's
     *  "annRowCtx:contextmenu" across the reload while the full tiers kept it,
     *  and the code read could not say why (gatefix123). */
    function annRows() {
        const lib = wvT.lib();
        const out = [];
        const en = Services.wm.getEnumerator("navigator:browser");
        while (en.hasMoreElements()) {
            const w = /** @type {any} */ (en.getNext());
            let rows = [];
            try { rows = [...w.document.querySelectorAll("annotation-row")]; } catch (e) {}
            for (const r of rows) {
                const id = r.getAttribute("annotation-id");
                let item = "none";
                try { item = id ? (Zotero.Items.get(Number(id)) ? "exists" : "gone") : "none"; } catch (e) { item = "err"; }
                const path = [];
                for (let p = /** @type {any} */ (r.parentElement); p && path.length < 6; p = p.parentElement) {
                    const pane = p.dataset && p.dataset.pane;
                    if (p.id || pane) path.push(p.localName + (p.id ? "#" + p.id : "") + (pane ? "[" + pane + "]" : "") + (p.hidden ? "(hidden)" : ""));
                }
                out.push({ id, item, hidden: !!r.closest("[hidden]"), path: path.join(" < "), keys: lib.wvListenKeys(r).map((k) => k.key + "@" + k.tag) });
            }
        }
        return out;
    }

    function audit() {
        if (!els) els = Components.classes["@mozilla.org/eventlistenerservice;1"].getService(Components.interfaces.nsIEventListenerService);
        if (!Cu) Cu = Components.utils;
        const scope = liveScope();
        const out = {};
        const en = Services.wm.getEnumerator(null);
        while (en.hasMoreElements()) {
            const w = /** @type {any} */ (en.getNext());
            let type = "";
            try { type = w.document.documentElement.getAttribute("windowtype") || ""; } catch (e) {}
            if (/Test Runn/.test(String(w.document && w.document.title))) continue;
            staleIn(w, type.replace(/^zotero:|^navigator:/, "") || "window", scope, out, 0);
        }
        return out;
    }

    // keysBefore / keysAfterLive: live targets only (deadAnnRow), for "lost";
    // keysAfter: every target, for "stale".
    let atStart = null, afterReload = null, keysBefore = null, keysAfter = null, keysAfterLive = null, liveTag = null;
    let rowsBefore = null, rowsAfter = null, prefsAfter = null;
    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        main = Zotero.getMainWindow();
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        const addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");

        const pdfTab = await wvT.createTestPDFItem("wv-listeners-tab");
        const pdfWin = await wvT.createTestPDFItem("wv-listeners-win");
        const item = await wvT.createItem("journalArticle", { title: "WV-TEST listeners item" });
        const rel = await wvT.createItem("journalArticle", { title: "WV-TEST listeners related" });
        item.addRelatedItem(rel); await item.saveTx();
        rel.addRelatedItem(item); await rel.saveTx();
        const note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST listeners note</p>");
        await note.saveTx();
        // A DECK window (a reader window holding only a note: no native
        // reader in Zotero.Reader._readers) -- the init and teardown paths
        // missed those until 2026-10-13.
        const deckParent = await wvT.createItem("journalArticle", { title: "WV-TEST listeners deck parent" });
        const deckAnchor = await wvT.createTestPDFItem("wv-listeners-deck-anchor", { parentItemID: deckParent.id });
        const deckNote = new Zotero.Item("note");
        deckNote.libraryID = Zotero.Libraries.userLibraryID;
        deckNote.parentID = deckParent.id;
        deckNote.setNote("<p>WV-TEST listeners deck note</p>");
        await deckNote.saveTx();
        const deck = Zotero.Prefs.get("weavero.noteOpenInDeckWindow");
        try {
            await Zotero.Reader.open(pdfTab.id);
            await Zotero.Reader.open(pdfWin.id, null, { openInWindow: true });
            Zotero.Prefs.set("weavero.noteOpenInDeckWindow", false);
            await Zotero.Notes.open(note.id, null, { openInWindow: true });
            if (deck === undefined) Zotero.Prefs.clear("weavero.noteOpenInDeckWindow"); else Zotero.Prefs.set("weavero.noteOpenInDeckWindow", deck);
            // No deck window on a Zotero with its own windows.
            if (!wvT.nativeWindows()) {
                const deckWin = await wvT.plugin()._wvOpenNoteInDeckWindow(deckNote.id, null);
                assert.isOk(deckWin && deckWin._wvWT, "deck window opened");
            }
            main.focus();
            main.Zotero_Tabs.select("zotero-pane");
            await main.ZoteroPane.selectItem(item.id);
            // The items menu BUILT and never shown (a scripted popupshowing, as
            // menu-bubble-guard.spec.js fires): what that build listens for goes
            // with its instance. Until 2026-12-02 the Open entries' icons
            // (tab-split.ts _wvItemsMenuOpenIcons) added a plain `{ once }`
            // popupshown that no popupshown ever took off, and the reload kept
            // it (trial1202 gate, only with menu-bubble-guard in the same part).
            const itemMenu = main.document.getElementById("zotero-itemmenu");
            if (itemMenu) {
                // Built by Zotero first, so its MenuManager has Weavero's entries wait for this showing: each one's
                // handler for the close stayed after the reload, seen only when an earlier file had built the menu
                // (items-menu-one-read.spec.js: 30 of them, 2026-12-31).
                await main.ZoteroPane.buildItemContextMenu();
                assert.isOk(itemMenu.querySelector('.zotero-custom-menu-item[data-l10n-id^="weavero-"]'), "fixture: Weavero's entries in the items menu");
                const ev = main.document.createEvent("Event");
                ev.initEvent("popupshowing", true, true);
                itemMenu.dispatchEvent(ev);
            }
            await sleep(5000);
            // A comment popup left OPEN across the reload, anchored in the main
            // window: its scroll / resize tracking goes with the instance that
            // opened it. Until 2026-11-28 destroy() removed the panel and left
            // its two window listeners (macOS CI, 1.3.0-beta.2: a count-popups
            // case left a popup tracking, then a spec reloaded the plugin).
            wvT.plugin().openCommentPopup("WV-TEST listeners popup", { anchorNode: main.document.documentElement });
            assert.strictEqual((main.document.getElementById("weavero-panel") || { style: {} }).style.display, "block", "the comment popup is open across the reload");
            atStart = audit();
            keysBefore = keyed(true);
            try { rowsBefore = annRows(); } catch (e) { rowsBefore = "annRows threw: " + e; }
            /** @type {any} */ (Zotero)._weaveroReady = false;
            await addon.reload();
            for (let i = 0; i < 600 && /** @type {any} */ (Zotero)._weaveroReady !== true; i++) await sleep(100);
            assert.strictEqual(/** @type {any} */ (Zotero)._weaveroReady, true, "the plugin is back after the reload");
            main.focus();
            await sleep(6000);
            afterReload = audit();
            keysAfter = keyed();
            keysAfterLive = keyed(true);
            try { rowsAfter = annRows(); } catch (e) { rowsAfter = "annRows threw: " + e; }
            liveTag = wvT.plugin()._wvWireTag();
            try {
                const lp = wvT.plugin();
                prefsAfter = { rightPane: lp._getEnableRightPane(), openRelated: lp._getEnableOpenRelatedSubmenu() };
            }
            catch (e) { prefsAfter = String(e); }
        }
        finally {
            try { const p = /** @type {any} */ (main.document.getElementById("weavero-panel")); if (p && typeof p.hidePopup === "function") p.hidePopup(); } catch (e) {}
            // The scripted build's entries go, as the menu's own close takes them.
            try {
                const im = main.document.getElementById("zotero-itemmenu");
                if (im) { const ev = main.document.createEvent("Event"); ev.initEvent("popuphidden", true, true); im.dispatchEvent(ev); }
            } catch (e) {}
            if (deck === undefined) { try { Zotero.Prefs.clear("weavero.noteOpenInDeckWindow"); } catch (e) {} }
            else Zotero.Prefs.set("weavero.noteOpenInDeckWindow", deck);
            for (const t of ["zotero:reader", "zotero:note"]) {
                const en = Services.wm.getEnumerator(t);
                while (en.hasMoreElements()) { try { /** @type {any} */ (en.getNext()).close(); } catch (e) {} }
            }
            if (wvT.nativeWindows()) {
                for (const w of Zotero.getMainWindows()) { if (w !== main) { try { w.close(); } catch (e) {} } }
            }
            try {
                const Z = main.Zotero_Tabs;
                const ids = Z._tabs.filter(x => x.type !== "library" && x.data && x.data.itemID === pdfTab.id).map(x => x.id);
                if (ids.length) Z.close(ids);
            } catch (e) {}
            await sleep(1500);
            wvT.purgeDeadReaders();
            await wvT.erase(note, item, rel, pdfTab, pdfWin, deckNote, deckAnchor, deckParent);
        }
    });

    it("before the reload every Weavero listener is the live instance's", () => {
        assert.deepEqual(atStart, {});
    });

    it("every keyed listener on a live target is wired again by the new instance", () => {
        assert.isOk(keysBefore && keysAfter && keysAfterLive, "recorded");
        // "boot:" keys belong to app startup only (the background-restore
        // shepherd): a reload does not run that again, by design. "lazy:"
        // keys are wired on first use (a popup's Escape on its first open).
        // Both sides count live targets only: an annotation row of an erased
        // annotation is none (deadAnnRow), and one surviving the reload must
        // not stand in for a live row that lost its key (same key name).
        const lost = Object.keys(keysBefore).filter(k => !(k in keysAfterLive) && !/ :: (boot|lazy):/.test(k));
        // With the tag it carries (vs the live one), and the outline takeover
        // pref: the full suite (2026-10-13) left the outline click-focus
        // capture under an old tag, which the targeted runs never did.
        const stale = Object.keys(keysAfter).filter(k => keysAfter[k] !== liveTag)
            .map(k => k + " @" + keysAfter[k] + " (live " + liveTag + ", readerOutlineTakeover "
                + Zotero.Prefs.get("weavero.readerOutlineTakeover") + ")");
        // A lost annotation-row key names its rows on both sides of the reload.
        const why = lost.some((k) => / :: annRowCtx:/.test(k))
            ? "annotation rows before the reload: " + JSON.stringify(rowsBefore)
                + "; after it (live tag " + liveTag + "): " + JSON.stringify(rowsAfter)
                + "; right pane / Open Related after: " + JSON.stringify(prefsAfter)
            : undefined;
        assert.deepEqual({ lost, stale }, { lost: [], stale: [] }, why);
    });

    // destroy() removes by REGISTRY, then sweeps the chrome tables by tag
    // (wvSweepTagOnChrome). Anything the sweep had to remove is a record the
    // registry lost -- a defect even though the sweep cleaned it up.
    it("destroy's table sweep found nothing the registry missed", () => {
        assert.deepEqual(/** @type {any} */ (Zotero)._wvListenSweepMisses || [], []);
    });

    it("after the reload no listener of the previous instance is left", async () => {
        let rec = null;
        try { rec = Services.env.get("WV_LISTENERS_RECORD"); } catch (e) {}
        if (rec) await IOUtils.writeUTF8(rec, JSON.stringify(afterReload, null, 1));
        assert.deepEqual(afterReload, {});
    });
});
