/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// A note of its own, open in the notes pane beside a document, belongs to no tab: Zotero leaves it there from tab to tab, and gives it
// the keys back when another tab is chosen while it is written (tabs.js select, `isEditorFocused`). The notes pane was hidden beside
// any tab still loading, this note with it (lib/pane-own.ts), and a note not seen does not get the keys: the letters were nowhere. An
// open note is never hidden now, its own or a paper's; the list of notes is (split-restore-pane.spec.js). Real keys here; each case also
// with the pane held visible, which is Zotero alone: after the document has opened Zotero gives the keys to it, with us or without.
describe("Weavero — a note written beside a document stays while another document loads", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero), LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const ALONE = "data:text/css," + encodeURIComponent("#zotero-context-pane-notes-deck { visibility: visible !important; }");
    let win, ZT, cp, paper, A, B, other, second, beside0, alone = false;
    const notes = [];
    const tabOf = (it) => ZT._tabs.find((x) => x.data && x.data.itemID === it.id);
    const readerOf = (it) => Z.Reader._readers.find((r) => { try { return r.itemID === it.id && r.tabID === tabOf(it).id && !r._isTabClosed; } catch (e) { return false; } });
    const isLoaded = (it) => { const t = tabOf(it), r = readerOf(it); return !!t && t.type === "reader" && !!r && !!r._internalReader; };
    const until = async (f, what, ms = 15000) => assert.isOk(await wvT.waitFor(() => (f() ? true : null), ms, 30), what);
    const ctx = () => cp._notesPaneDeck.selectedPanel;
    const editor = () => cp.activeEditor;
    const words = (ed) => { try { return ed._iframe.contentWindow.document.querySelector(".ProseMirror").textContent; } catch (e) { return ""; } };
    /** The letters, without the commas typed while the editor gets ready. */
    const letters = (text) => text.replace(/<[^>]*>|[,\s]/g, "");
    const seen = () => { const p = ctx(); return !!p && p.getBoundingClientRect().width > 0 && win.getComputedStyle(p).visibility !== "hidden"; };
    const name = (el) => (el ? el.id || (typeof el.className === "string" && el.className.split(" ")[0]) || el.localName : "nothing");
    /** What has the keys, from the window down. */
    const focus = () => {
        const out = [];
        for (let d = win.document; d && out.length < 6;) {
            const el = d.activeElement;
            out.push(name(el));
            try { d = el && el.contentDocument; } catch (e) { d = null; }
        }
        return out.join(" > ");
    };
    /** What is on top at the middle of the note. */
    const top = () => { const r = editor() ? editor().getBoundingClientRect() : null; return r && r.width ? name(win.document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) : "no note"; };
    const press = (c) => {
        const C = /** @type {any} */ (Components), t = C.classes["@mozilla.org/text-input-processor;1"].createInstance(C.interfaces.nsITextInputProcessor);
        assert.isTrue(t.beginInputTransactionForTests(win), "fixture: keys can be sent");
        const e = new win.KeyboardEvent("", c === "," ? { key: c, code: "Comma", keyCode: 188 } : { key: c, code: "Key" + c.toUpperCase(), keyCode: c.toUpperCase().charCodeAt(0) });
        t.keydown(e); t.keyup(e);
    };
    const say = (/** @type {string} */ what, /** @type {unknown} */ said) => { const f = /** @type {any} */ (globalThis).debug; if (typeof f === "function") f("[wv-test] NOTE TYPING " + what + ": " + JSON.stringify(said)); };
    const zoteroAlone = (on) => {
        if (on === alone) return;
        const u = win.windowUtils;
        if (on) u.loadSheetUsingURIString(ALONE, u.AUTHOR_SHEET); else u.removeSheetUsingURIString(ALONE, u.AUTHOR_SHEET);
        alone = on;
    };
    /** `Z.Reader.open` waits for `go()` once. */
    function held() {
        const host = Z.Reader, was = host.open; let go = () => {}, asked = false;
        const mine = /** @this {any} */ async function (...args) { if (!asked) { asked = true; await new Promise((r) => { go = () => r(undefined); }); } return was.apply(this, args); };
        host.open = mine;
        return { go: () => go(), asked: () => asked, off: () => { go(); if (host.open === mine) host.open = was; } };
    }

    before(async function () {
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; cp = win.ZoteroContextPane.context;
        beside0 = !!win.ZoteroContextPane.collapsed;
        paper = await wvT.createItem("journalArticle", { title: "WV-TEST paper with a note" });
        A = await wvT.createTestPDFItem("wv-typing-a", { parentItemID: paper.id });
        other = B = await wvT.createTestPDFItem("wv-typing-b");
        second = await wvT.createTestPDFItem("wv-typing-a2", { parentItemID: paper.id });
        win.ZoteroContextPane.collapsed = false;
    });
    const noNote = () => { if (editor() && ["standaloneNote", "childNote"].includes(ctx().mode)) ctx()._handleNoteEditorReturn(); };
    beforeEach(async function () {
        zoteroAlone(false);
        for (const it of [other, second]) if (tabOf(it)) ZT.close(tabOf(it).id);
        B = other;
        if (!tabOf(A)) await Z.Reader.open(A.id, null, { openInWindow: false });
        ZT.select(tabOf(A).id);
        await until(() => isLoaded(A) && ZT.selectedID === tabOf(A).id, "fixture: the first document", 30000);
        cp.mode = "notes";
        noNote();
    });
    after(async function () {
        zoteroAlone(false);
        noNote();
        cp.mode = "item";
        for (const it of [A, other, second]) { const t = it && tabOf(it); if (t) ZT.close(t.id); }
        win.ZoteroContextPane.collapsed = beside0;
        await wvT.erase(...notes, A, other, second, paper);
    });

    /** A new note beside the first document, the keys in it. `child`: a note of the first document's paper. */
    async function noteOpen(child) {
        const n = new Zotero.Item("note");
        if (child) n.parentID = paper.id;
        n.setNote("<p></p>");
        await n.saveTx();
        notes.push(n);
        ctx()._setPinnedNote(n);
        assert.equal(ctx().mode, child ? "childNote" : "standaloneNote", "fixture");
        await until(() => editor() && editor().item === n && editor()._editorInstance && editor()._iframe.contentWindow.document.querySelector(".ProseMirror"), "fixture: its editor");
        const front = await wvT.front(win);
        assert.equal(front, "in front", "fixture: the window has the focus");
        await editor().focus();
        await until(() => /editor-view > /.test(focus()), "fixture: the keys are in the note, not in " + focus(), 5000);
        // A new editor lets the first keys go (the first one of a run, five in a row): commas until three in a row are in the
        // note (three full stops Zotero makes one character, input-rules.js `ellipsis`).
        let row = 0;
        for (let i = 0; i < 100 && row < 3; i++) {
            if (!/editor-view > /.test(focus())) { row = 0; await editor().focus(); }   // the first document, just opened, took them
            const had = words(editor()).length;
            press(",");
            await wvT.sleep(80);   // fixed-wait: a person's pace
            row = words(editor()).length === had + 1 ? row + 1 : 0;
        }
        assert.equal(row, 3, "fixture: the keys reach the note; they go to " + focus());
        return n;
    }

    /** Typing goes on while the second document opens: each letter, when it was typed, what had the keys, and whether it is in the note. */
    async function typing(what, { child = false, unloaded = false, hold = false, behind = false }) {
        if (unloaded) {
            await Z.Reader.open(B.id, null, { openInWindow: false });
            await until(() => isLoaded(B), "fixture: the second document", 30000);
            ZT.select(tabOf(A).id);
            ZT.unload(tabOf(B).id);
            assert.equal(tabOf(B).type, "reader-unloaded", "fixture");
            await until(() => win.document.querySelectorAll('[id="' + tabOf(B).id + '"]').length === 1 && !Z.Reader._readers.some((r) => r.itemID === B.id), "fixture: its old page is gone");
        }
        const n = await noteOpen(child), ed = editor(), typed = [];
        const type = async (when, ms) => { const c = LETTERS[typed.length]; typed.push({ c, when, keys: focus(), seen: seen() }); press(c); await wvT.sleep(ms); };   // fixed-wait: a person's pace
        const h = hold ? held() : null, t0 = Date.now();
        let onTop = "", opened = 0;
        try {
            for (let i = 0; i < 5; i++) await type("before", 60);
            assert.equal(letters(words(ed)), "abcde", "fixture: the keys reach the note");
            if (unloaded) ZT.select(tabOf(B).id);
            else Z.Reader.open(B.id, null, { openInWindow: false, openInBackground: behind }).catch((e) => Zotero.logError(e));
            if (h) {
                await until(() => h.asked(), "fixture: its load is held", 5000);
                for (let i = 0; i < 20; i++) await type("loading", 100);
                onTop = top();
                h.go();
            }
            for (let i = 0; i < 20 && !isLoaded(B); i++) await type("opening", 60);
            await until(() => isLoaded(B), "the second document opens", 30000);
            opened = Date.now() - t0;
            await wvT.sleep(300);   // fixed-wait: Zotero's own focus after a load
            for (let i = 0; i < 5; i++) await type("after", 60);
        }
        finally { if (h) h.off(); }
        ed.saveSync();
        const text = letters(words(ed));
        await wvT.waitFor(() => (letters(n.getNote()) === text ? true : null), 5000, 50);
        const kept = letters(n.getNote());
        const of = (when) => typed.filter((x) => x.when === when), str = (l) => l.map((x) => x.c).join("");
        const r = {
            typed: str(typed), kept, hiddenFor: str(typed.filter((x) => !x.seen)), onTop, opened,
            lost: Object.fromEntries(["before", "loading", "opening", "after"].map((w) => [w, str(of(w).filter((x) => !kept.includes(x.c))) + "/" + of(w).length])),
            keys: typed.reduce((out, x) => { const k = x.when + ": " + x.keys; if (out[out.length - 1] !== k) out.push(k); return out; }, /** @type {string[]} */ ([])),
        };
        say(what, r);
        return Object.assign(r, { missing: (w) => str(of(w).filter((x) => !kept.includes(x.c))) });
    }
    /** The same by Zotero alone, then with Weavero. */
    async function both(what, how, again) {
        zoteroAlone(true);
        const theirs = await typing(what + ", Zotero alone", how);
        await again();
        const ours = await typing(what + ", with Weavero", how);
        return { theirs, ours };
    }
    /** What `beforeEach` does, between the two. */
    const again = async () => {
        zoteroAlone(false);
        if (tabOf(B)) ZT.close(tabOf(B).id);
        ZT.select(tabOf(A).id);
        await until(() => isLoaded(A) && ZT.selectedID === tabOf(A).id, "fixture: back on the first document");
        cp.mode = "notes";
        noNote();
    };

    it("a document opens in a tab behind: every letter is in the note", async function () {
        const { theirs, ours } = await both("behind", { behind: true }, again);
        assert.equal(theirs.kept, theirs.typed, "fixture: by Zotero alone");
        assert.equal(ours.kept, ours.typed, "every letter typed");
        assert.equal(ours.hiddenFor, "", "the note is seen all along");
    });
    it("a tab as a restart leaves it is chosen and loads slowly: the note is seen and gets every letter", async function () {
        const { theirs, ours } = await both("slow load", { unloaded: true, hold: true }, again);
        assert.equal(theirs.missing("loading"), "", "fixture: by Zotero alone");
        assert.equal(ours.missing("loading"), "", "letters lost while it loads; the keys: " + ours.keys.join(" | "));
        assert.equal(ours.hiddenFor, "", "letters typed while the note was not seen");
    });
    for (const [what, how] of /** @type {[string, any][]} */ ([["a new tab in front", {}], ["a tab as a restart leaves it", { unloaded: true }]])) {
        it(what + ", its document opens at once: the note is seen all along", async function () {
            const { ours } = await both(what, how, again);
            assert.equal(ours.missing("before"), "", "the letters before");
            assert.equal(ours.hiddenFor, "", "letters typed while the note was not seen");
        });
    }
    it("the paper's own note, and another file of that paper loading slowly: the note is seen and gets every letter", async function () {
        B = second;
        const { theirs, ours } = await both("the paper's own note, its other file, slow load", { child: true, unloaded: true, hold: true }, again);
        // Zotero gives the keys back at a tab change to a note of its own only: here they stay because nothing else takes them.
        if (!theirs.missing("loading")) assert.equal(ours.missing("loading"), "", "letters lost while it loads; the keys: " + ours.keys.join(" | "));
        assert.equal(ours.hiddenFor, "", "letters typed while the note was not seen");
    });
    it("the paper's own note, and another paper's document loading slowly: the note is seen and gets every letter", async function () {
        const { theirs, ours } = await both("the paper's own note, slow load", { child: true, unloaded: true, hold: true }, again);
        assert.equal(ours.missing("before"), "", "the letters before");
        if (!theirs.missing("loading")) assert.equal(ours.missing("loading"), "", "letters lost while it loads; the keys: " + ours.keys.join(" | "));
        assert.equal(ours.hiddenFor, "", "letters typed while the note was not seen");
    });
});
