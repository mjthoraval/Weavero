/* global describe, it, before, after, assert, Zotero, Services, wvT */
import twins from "../test/upstream-twins.json";   // from here and from the targeted runs' folder alike

// Zotero comes to do what Weavero did, and Weavero's part must then stand down (2026-12-26: the right-click on a collection
// and the new collection's selection had both been noted as doubles for weeks). One line per change in upstream-twins.json;
// on every Zotero the suite runs on, a change that is there and a Weavero part that still acts is a failure.
// The wraps on ZoteroPane's forwarders, read in the source: test/unit/upstream-twins.unit.ts.
describe("Weavero — what Zotero does itself, Weavero leaves to it", function () {
    this.timeout(60000);
    const Z = /** @type {any} */ (Zotero);
    let wv, lib, win, coll, was;
    const cv = () => win.ZoteroPane.collectionsView;

    /** The object holding the last name of `path` (its getters read), and that name. */
    const hostOf = (path) => {
        const names = path.split("."), last = names.pop();
        let o = win;
        for (const n of names) o = o && o[n];
        return { host: o, last };
    };
    /** Zotero's own function there, under Weavero's layers: on the object, then on its class (the last one with it). */
    const nativeOf = (host, name) => {
        const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
        let f = host && host[name];
        for (let o = host; o; o = Object.getPrototypeOf(o)) {
            if (own(o, "_wvWraps") && o._wvWraps[name]) f = o._wvWraps[name].native;
            else if (own(o, name) && !Object.getOwnPropertyDescriptor(o, name).get) f = o[name];
        }
        return f;
    };
    const present = (p) => {
        if (p.selector) return !!win.document.querySelector(p.selector);
        if (p.menuIcon) return lib.wvMenuSqZoteroHas(win.document, p.menuIcon);
        const { host, last } = hostOf(p.path);
        const f = nativeOf(host, last);
        return f !== undefined && f !== null && (!p.source || String(f).includes(p.source));
    };

    /** Weavero's part still acts beside Zotero's: true, or what it does. */
    const STILL = {
        async rightPressSelects() {
            await cv().selectByID("L" + coll.libraryID);
            const i = await wvT.waitFor(() => { const n = cv().getRowIndexByID("C" + coll.id); return n > 0 ? n : null; }, 5000);
            const el = win.document.getElementById(cv().id + "-row-" + i);
            assert.isOk(el, "the collection's row is drawn");
            const r = el.getBoundingClientRect();
            const at = { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: Math.round(r.left + 60), clientY: Math.round(r.top + r.height / 2) };
            el.dispatchEvent(new win.MouseEvent("mousedown", at));
            const selected = cv().selection.isSelected(i);
            el.dispatchEvent(new win.MouseEvent("mouseup", { ...at, buttons: 0 }));
            await cv().selectByID("L" + coll.libraryID);
            return selected;
        },
        newCollectionGuarded: () => lib.wvWrapLayers(cv(), "notify").some((l) => l.layer === "selectGuard"),
        tabBarDragTaken() {
            const strip = win.document.querySelector("#tab-bar-container .tabs-wrapper .tabs");
            let reached = false;
            const seen = () => { reached = true; };
            const dataTransfer = new win.DataTransfer();
            dataTransfer.setData("zotero/item", "0");
            strip.addEventListener("dragover", seen);
            try { strip.dispatchEvent(new win.DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer, clientX: 5, clientY: 5 })); }
            finally { strip.removeEventListener("dragover", seen); }
            strip.dispatchEvent(new win.DragEvent("dragleave", { bubbles: true }));
            return !reached;
        },
        menuIconsGiven: () => /#openInNew(?:Tab|Window)/.test(menuSheet()),
        menuBoxHidden: () => menuSheet().includes("#markReadFeed"),
    };
    /** Weavero's own icons for the collection menu (upstream-fixes.ts _wvWireMenuSquaresFix); "" for none. */
    const menuSheet = () => { const el = win.document.getElementById("wv-menusq-fix"); return el ? String(el.textContent) : ""; };
    /** How a line says what it looks for, for a message. */
    const lookedFor = (p) => p.path || p.selector || "the menu icon \"" + p.menuIcon + "\"";

    before(async () => {
        wv = wvT.plugin(); lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        const r = cv().getRow(cv().selection.focused);
        was = r && r.id;
        coll = new Zotero.Collection();
        coll.name = "WV twins";
        coll.libraryID = Zotero.Libraries.userLibraryID;
        await coll.saveTx({ skipSelect: true });
    });
    after(async () => {
        if (coll) await coll.eraseTx();
        try { if (was) await cv().selectByID(was); } catch (e) {}
    });

    it("the list names real wiring entries and known checks", () => {
        const ids = wv._wvMainWires().map((e) => e.id), bad = [];
        for (const t of twins.twins) {
            if (t.weavero && !ids.includes(t.weavero)) bad.push(t.weavero + ": no such wiring entry");
            if (typeof STILL[t.still] !== "function") bad.push(t.what + ": no check named " + t.still);
        }
        assert.deepEqual(bad, []);
    });

    for (const t of twins.twins) {
        it((t.commit ? t.commit + ": " : "") + t.what, async function () {
            if (!present(t.present)) {
                // `from`: the first Zotero with it, when not 11.0.
                const wanted = t.from ? Services.vc.compare(Zotero.version, t.from) >= 0 : wvT.nativeWindows();
                assert.isFalse(wanted, "Zotero " + (t.from || "11") + " has it: " + lookedFor(t.present) + " moved, or the line is wrong");
                return;   // this Zotero does not do it: Weavero's part is wanted
            }
            assert.isFalse(await STILL[t.still](), "Zotero does this itself (" + (t.commit || lookedFor(t.present)) + "), and Weavero's "
                + (t.weavero ? "\"" + t.weavero + "\"" : "part") + " still acts: stand it down there");
        });
    }

    it("the forwarders of ZoteroPane are the listed ones (Zotero 11)", function () {
        if (!wvT.nativeWindows()) this.skip();
        const ZP = win.ZoteroPane;
        const real = Object.keys(ZP).filter((n) => {
            if (Object.getOwnPropertyDescriptor(ZP, n).get) return false;
            const f = nativeOf(ZP, n);
            return typeof f === "function" && /^function\s*\(\.\.\.args\)\s*\{\s*return this\.libraryView\?\.\[method\]\(\.\.\.args\);?\s*\}$/.test(String(f).trim());
        });
        assert.deepEqual(real.sort(), [...twins.forwarders].sort(), Z.version + ": upstream-twins.json `forwarders`");
    });
});
