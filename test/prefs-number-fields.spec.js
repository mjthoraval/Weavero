/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The number fields of Settings (backups kept, titles' lines, collections kept in view): a field left empty shows
// the saved number again and saves nothing. It used to save the smallest number allowed: "Keep 1 day", and the next
// backup deleted the others. A number out of range is still brought to the nearest end.
//
// Runs in the runner's throwaway profile; the three prefs are put back in `after`.
describe("Weavero — Settings: a number field left empty keeps the saved number", function () {
    this.timeout(60000);
    const BR = "extensions.zotero.weavero.";
    const FIELDS = [
        { id: "wv-bk-keep", key: "backup.keepDaily", saved: 14, min: 1, max: 60 },
        { id: "wv-title-lines-count", key: "titleLinesCount", saved: 4, min: 2, max: 10 },
        { id: "wv-coll-sticky-max", key: "collectionsStickyMax", saved: 5, min: 1, max: 10 },
    ];
    const branch = Services.prefs.getBranch(BR);
    const get = (k) => Zotero.Prefs.get("weavero." + k);
    const before0 = {};
    let pw, doc;

    before(async () => {
        if (!wvT.plugin()) wvT.absent("plugin");
        for (const f of FIELDS) {
            before0[f.key] = branch.prefHasUserValue(f.key) ? branch.getIntPref(f.key) : null;
            Zotero.Prefs.set("weavero." + f.key, f.saved);
        }
        pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
        assert.ok(await wvT.waitFor(() => !!(pw.Zotero_Preferences && paneID()), 10000, 50), "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        doc = pw.document;
        assert.ok(await wvT.waitFor(() => FIELDS.every((f) => { const el = doc.getElementById(f.id); return !!el && el.value === String(f.saved); }), 15000, 50), "the three fields show the saved numbers");
    });

    after(() => {
        try { if (pw) pw.close(); } catch (e) {}
        for (const f of FIELDS) {
            if (before0[f.key] === null) { if (branch.prefHasUserValue(f.key)) branch.clearUserPref(f.key); }
            else if (before0[f.key] !== undefined) branch.setIntPref(f.key, before0[f.key]);
        }
    });

    /** What leaving the field with `text` in it does. */
    const leave = (id, text) => {
        const el = /** @type {any} */ (doc.getElementById(id));
        el.value = text;
        el.dispatchEvent(new pw.Event("change", { bubbles: true }));
        return el.value;
    };

    for (const f of FIELDS) {
        it(f.key + ": empty keeps " + f.saved + "; a number out of range is limited; one in range is saved", () => {
            assert.strictEqual(leave(f.id, ""), String(f.saved), "the field shows the saved number again");
            assert.strictEqual(get(f.key), f.saved, "and it is still the saved one");
            assert.strictEqual(leave(f.id, "abc"), String(f.saved), "no number at all: the same");
            assert.strictEqual(get(f.key), f.saved);
            assert.strictEqual(leave(f.id, "9999"), String(f.max));
            assert.strictEqual(get(f.key), f.max);
            assert.strictEqual(leave(f.id, "-3"), String(f.min));
            assert.strictEqual(get(f.key), f.min);
            assert.strictEqual(leave(f.id, "6"), "6");
            assert.strictEqual(get(f.key), 6);
        });
    }
});
