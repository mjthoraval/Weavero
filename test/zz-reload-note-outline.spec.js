/* global describe, it, before, after, assert, Zotero, ChromeUtils, wvT */

// notepanel141 (2026-12-23). After a reload or an update of Weavero, an open note's outline was drawn once only: the second
// draw, when the page's code lands, was held back by the mark the instance before had left on the same page. That one draw
// failing, the note had no outline until its next edit. Seen once in a run (a note window without its panel after a reload,
// cause unknown); here the first draw is made to fail. Runs late (zz-): it reloads Weavero for real.
describe("Weavero — a note's outline whose first draw fails after a reload", function () {
    this.timeout(120000);
    let addon, win, note;
    const wv = () => /** @type {any} */ (wvT.plugin());
    const editor = () => {
        const t = win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === note.id);
        return t ? /** @type {any} */ (win.document.getElementById(t.id)).querySelector("note-editor") : null;
    };
    /** The panel this instance drew: one left by the instance before does not count. */
    const panel = () => {
        const ne = editor(), p = ne && ne.querySelector(".wv-note-outline");
        return p && p.getAttribute("data-wv-tag") === wv()._wvWireTag() && p.querySelector(".wv-note-outline-row") ? p : null;
    };

    before(async function () {
        for (const m of ["_wvNoteOutlineRender", "_wvWireTag"]) wvT.method(m);
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        win = Zotero.getMainWindow();
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote('<div data-schema-version="9"><h1>WV-TEST drops</h1><p>First.</p><h2>WV-TEST films</h2><p>Second.</p></div>');
        await note.saveTx();
        await win.ZoteroPane.openNote(note.id, { openInWindow: false });
        assert.isOk(await wvT.waitFor(() => { try { return panel(); } catch (e) { return null; } }, 30000, 100), "the outline, before the reload");
    });

    after(async function () {
        try { const t = win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === note.id); if (t) win.Zotero_Tabs.close(t.id); } catch (e) {}
        await wvT.sleep(1200);   // fixed-wait: a closed editor's save, before its note goes (note-outline.spec.js).
        await wvT.erase(note);
    });

    it("the outline is drawn again when the page's code lands, and the debug output says why the first draw failed", async function () {
        const ne = editor(), Z = /** @type {any} */ (Zotero), debug = Z.debug, said = [];
        const own = Object.prototype.hasOwnProperty.call(ne, "querySelector");
        let failed = 0;
        // The panel's place in the editor is not found, once: only the outline's draw asks for it.
        ne.querySelector = function (sel) {
            if (sel === "#note-editor" && !failed) { failed++; return null; }
            return win.Element.prototype.querySelector.call(this, sel);
        };
        Z.debug = function (msg, ...rest) { if (/note outline not drawn/.test(String(msg))) said.push(String(msg)); return debug.call(this, msg, ...rest); };
        try {
            Z._weaveroReady = false;
            await addon.reload();
            assert.isOk(await wvT.waitFor(() => (Z._weaveroReady === true && wv() ? true : null), 30000, 50), "Weavero again");
            assert.isOk(await wvT.waitFor(() => (failed ? true : null), 15000, 50), "the first draw was made to fail");
            assert.isOk(await wvT.waitFor(() => { try { return panel(); } catch (e) { return null; } }, 8000, 50), "the outline, after the reload");
            assert.lengthOf(panel().querySelectorAll(".wv-note-outline-row"), 2, "its two headings");
            assert.lengthOf(said.filter((m) => /its place in the editor/.test(m)), 1, "one line with the reason: " + said.join(" | "));
            assert.notInclude(said.join(), "WV-TEST", "nothing of the note's text");
        }
        finally { Z.debug = debug; if (!own) delete ne.querySelector; }
    });
});
