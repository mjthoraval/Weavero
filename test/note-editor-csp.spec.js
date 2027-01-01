/* global describe, it, before, after, expect, Zotero, Components, Services */

// The note editor page under Zotero's Content-Security-Policy (2026-12-04).
// Zotero 11.0-beta.8 gives the note editor's editor.html a CSP without
// 'unsafe-eval' (note-editor a17b7c5, zotero 1c1c07c0b), and so does Zotero
// 10.0.10, stable (zotero tag 10.0.10 = 0bb71e3d9, note-editor 2a79d175).
// The describe title keeps "Zotero 11's CSP": PENDING_ALLOWLIST matches it.
// Weavero ran its page bundle (note-editor-inject.js: folds, the note
// outline, heading links, bare-URL links, link to citation) with an eval()
// through the waived window, which the page now refuses: every one of those
// features was off on beta.8 and on 10.0.10, with nothing in the debug
// output (linux-a gate mt164: 55 failures in the note-* specs on beta.8).
// The bundle now goes in by loadSubScript into the page's realm
// (note-editor.ts `_wvNoteInjectLoad`), eval only as the fallback.
//  - the bundle lands by the loader that needs no eval, on every Zotero;
//  - on a Zotero whose page carries the CSP, the page does refuse eval (so the
//    first test really ran under it); older Zotero builds skip that one test;
//  - when neither loader can run the bundle, the poller's stop says why, once.

describe("Weavero — note editor under Zotero 11's CSP", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    let wv, win, doc, ZP, note, ed;
    const NEEDLE = "WV-NEDCSP-SPEC";
    const HTML = '<div data-schema-version="9">'
        + "<h1>" + NEEDLE + " Alpha</h1><p>alpha body https://example.com/csp</p>"
        + "<h1>Beta</h1><p>beta body</p>"
        + "</div>";

    async function openInPane() {
        await ZP.selectItem(note.id);
        return wvT.waitFor(() => {
            try { wv._processNoteEditors(); } catch (e) {}
            for (const ne of doc.querySelectorAll("note-editor")) {
                const f = ne.querySelector("iframe#editor-view");
                const d = f && f.contentDocument;
                if (d && ne.item && ne.item.id === note.id && d.querySelector(".ProseMirror")
                    && (d.body.textContent || "").includes(NEEDLE)) {
                    return { ne, f, d };
                }
            }
            return null;
        }, 45000, 400);
    }
    const page = () => ed.f.contentWindow.wrappedJSObject;
    // The bundle's own INJECT_V, as note-editor.ts reads it out of the built file.
    const codeV = () => Number(wv._wvNoteInjectCodeV) || 1;
    const landed = () => {
        const wj = page();
        return typeof wj.__wvInstallNoteLinkify === "function"
            && Number(wj.__wvNoteInjectV || 0) >= codeV()
            && !!ed.d.querySelector(".wv-fold-toggle")
            && ed.d.querySelectorAll(".wv-note-linkified").length >= 1;
    };

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvInstallNoteLinkify", "_wvNoteInjectLoad", "_wvNoteInjectStopLog", "_processNoteEditors"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        ZP = win.ZoteroPane;
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote(HTML);
        await note.saveTx();
        ed = await openInPane();
    });

    after(async function () {
        try { delete wv._wvNoteInjectLoad; } catch (e) {}
        if (note) { try { await note.eraseTx(); } catch (e) {} }
    });

    it("the page bundle lands by loadSubScript: arrows, links and the heading API", async function () {
        expect(ed, "a note editor holding the note").to.be.ok;
        // Weavero's own install, from its sweep.
        const ok = await wvT.waitFor(() => { try { wv._processNoteEditors(); } catch (e) {} return landed(); }, 30000, 400);
        expect(ok, "installed: injV=" + page().__wvNoteInjectV + " arrows=" + ed.d.querySelectorAll(".wv-fold-toggle").length
            + " links=" + ed.d.querySelectorAll(".wv-note-linkified").length + " via=" + wv._wvNoteInjectVia).to.equal(true);
        // Again on a page that asks for a fresh load (an older version on it), and see which loader ran.
        await wvT.waitFor(() => !ed.f._wvLinkifyPolling, 15000);
        wv._wvNoteInjectVia = null;
        page().__wvNoteInjectV = 0;
        await wv._wvInstallNoteLinkify(ed.f);
        expect(await wvT.waitFor(() => Number(page().__wvNoteInjectV || 0) >= codeV(), 15000), "the bundle ran again").to.equal(true);
        expect(wv._wvNoteInjectVia, "the loader that needs no eval").to.equal("subscript");
        const heads = JSON.parse(String(page().__wvNoteHeadings()));
        expect(JSON.stringify(heads), "the heading API answers from the page").to.include(NEEDLE);
    });

    it("the page carries Zotero's CSP, and it refuses eval there", function () {
        expect(ed, "a note editor holding the note").to.be.ok;
        const meta = ed.d.querySelector('meta[http-equiv="Content-Security-Policy"]');
        const v = String(Zotero.version || "");
        const bare = v.split("+")[0];
        // Zotero ships the CSP on two lines: 10.0.10 (stable, 2026-12-04: zotero
        // tag 10.0.10, note-editor 2a79d175) and 11.0-beta.8 (note-editor a17b7c5).
        // 11.0-beta.1 to beta.7 and 10.0.9 or older have none.
        const expected = parseInt(bare, 10) >= 11
            ? Services.vc.compare(bare, "11.0-beta.8") >= 0
            : Services.vc.compare(bare, "10.0.10") >= 0;
        if (!meta) {
            expect(expected, "Zotero " + v + " (10.0.10+ or 11.0-beta.8+) without the note editor's CSP: upstream changed, review this guard").to.equal(false);
            this.skip();   // version: the note editor page has a CSP from Zotero 10.0.10 and 11.0-beta.8 only
            return;
        }
        const csp = String(meta.getAttribute("content") || "");
        expect(csp, "script-src").to.match(/script-src/);
        expect(csp, "no unsafe-eval").to.not.match(/unsafe-eval/);
        let err = null;
        try { Cu.waiveXrays(ed.f.contentWindow).eval("1 + 1"); }
        catch (e) { err = e; }
        expect(err, "eval refused in the page (else the first test proves nothing about the CSP)").to.be.ok;
        expect(landed(), "and the bundle is on the page all the same").to.equal(true);
    });

    it("a load that fails says why in the debug output, once", async function () {
        expect(ed, "a note editor holding the note").to.be.ok;
        const reason = "WV-NEDCSP-SPEC refused " + Date.now();
        const said = [];
        const origDebug = Zotero.debug;
        await wvT.waitFor(() => !ed.f._wvLinkifyPolling, 15000);
        try {
            Zotero.debug = (m, level, maxDepth, stack) => {
                try { if (String(m).includes(reason)) said.push(String(m)); } catch (e) {}
                return origDebug.call(Zotero, m, level, maxDepth, stack);
            };
            wv._wvNoteInjectLoad = () => { throw new Error(reason); };
            page().__wvNoteInjectV = 0;
            await wv._wvInstallNoteLinkify(ed.f);
            await wvT.waitFor(() => said.length > 0, 10000);
            expect(said.length, "the stop is logged").to.be.at.least(1);
            expect(said[0], "with its reason").to.include("[Weavero] note editor bundle not installed");
            await wvT.waitFor(() => !ed.f._wvLinkifyPolling, 15000);
            await wv._wvInstallNoteLinkify(ed.f);
            await wvT.sleep(1000);   // fixed-wait: a second poller's stop would log by now (700 ms step)
            expect(said.length, "once per reason").to.equal(1);
        }
        finally {
            Zotero.debug = origDebug;
            delete wv._wvNoteInjectLoad;
        }
        // The real loader puts it back.
        await wvT.waitFor(() => !ed.f._wvLinkifyPolling, 15000);
        await wv._wvInstallNoteLinkify(ed.f);
        expect(await wvT.waitFor(() => Number(page().__wvNoteInjectV || 0) >= codeV(), 15000), "reinstalled").to.equal(true);
    });
});
