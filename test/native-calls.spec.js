/* global describe, it, before, assert, Zotero, Services, IOUtils, PathUtils, Cc, Ci, wvT */

// No native code of Weavero's own (2026-12-02). The Zotero Plugins Atlas
// graded Weavero "Use with care" for one finding, "Loads native code":
// index.js imported resource://gre/modules/ctypes.sys.mjs. The window icons,
// the per-window taskbar ids and buttons, the overlay badges and the drag test
// moved to Gecko's own services on 2026-11-27 (modules/tabs.ts;
// test/win-taskbar.spec.js, test/win-icons.spec.js). The same day the
// minimize / maximize buttons set on an open Settings window or Plugins
// Manager went (lib/windows.ts wvWin32Style: Get/SetWindowLong, SetWindowPos;
// MJT, "1a, drop the live change", then "same as Settings"): those buttons come
// from how the window is opened (test/prefs-window-buttons.spec.js). The last
// use went on 2026-12-02 (MJT, "Drop the slide only"): the startup restore
// slid each window it opened under the user's window without activating it
// (SetWindowPos) and read the user's switches from the OS input state
// (GetAsyncKeyState, GetCursorPos, GetSystemMetrics); it now hands the focus
// back through Gecko alone (tabs.ts _wvBgRestoreStart;
// test/bg-restore-guard.spec.js, hand check in docs/real-input-testing.md).
// Read in the SHIPPED files, as the Atlas reads them (compat.spec.js does the
// same for its guards): a use arriving through a dependency counts too. The
// bundle keeps the source's comments (esbuild, unminified), so a comment that
// names js-ctypes fails here as well: say "native call" there. The same check
// on main's build (1.3.0-dev.91) found 134 such lines.

// Every code file the add-on ships, relative to its root: scripts and pages
// (an HTML page's inline script is code to the Atlas too: analyze.ts reads
// every code file of the XPI). The build folder in a run from it, the XPI's
// entries when installed packed. Review of noslide, 2026-12-02: the list was
// five named files, so prefs.html or a new worker escaped the check.
async function shippedCodeFiles(rootURI) {
    const CODE = /\.(m?js|x?html)$/i;
    const uri = Services.io.newURI(rootURI);
    if (uri.schemeIs("file")) {
        const root = uri.QueryInterface(Ci.nsIFileURL).file.path;
        const out = [];
        const walk = async (dir) => {
            for (const p of await IOUtils.getChildren(dir)) {
                const st = await IOUtils.stat(p);
                if (st.type === "directory") await walk(p);
                else if (CODE.test(p)) out.push(PathUtils.split(p).slice(PathUtils.split(root).length).join("/"));
            }
        };
        await walk(root);
        return out;
    }
    if (uri.schemeIs("jar")) {
        const jar = uri.QueryInterface(Ci.nsIJARURI);
        const zr = Cc["@mozilla.org/libjar/zip-reader;1"].createInstance(Ci.nsIZipReader);
        zr.open(jar.JARFile.QueryInterface(Ci.nsIFileURL).file);
        try {
            const prefix = jar.JAREntry ? jar.JAREntry.replace(/\/?$/, "/") : "";
            const out = [];
            const en = zr.findEntries(null);
            while (en.hasMore()) {
                const e = en.getNext();
                if (e.startsWith(prefix) && CODE.test(e)) out.push(e.slice(prefix.length));
            }
            return out;
        }
        finally { zr.close(); }
    }
    throw new Error("cannot list the shipped files under " + rootURI);
}

describe("Weavero — no native code", function () {
    this.timeout(30000);
    // At least these; every other code file found beside them is read too.
    const FILES = ["index.js", "bootstrap.js", "prefs.js", "prefs.html", "doc-layer-worker.js", "note-editor-inject.js"];
    let wv, texts = {};

    /** The text of the top-level `function <name>(` in `bundle`, braces matched. */
    function fnText(bundle, name) {
        const at = bundle.indexOf("function " + name + "(");
        if (at < 0) return null;
        let i = bundle.indexOf("{", bundle.indexOf(")", at)), depth = 0;
        for (; i < bundle.length; i++) {
            const c = bundle[i];
            if (c === "{") depth++;
            else if (c === "}" && --depth === 0) return bundle.slice(at, i + 1);
        }
        return null;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvBgRestoreStart");
        // Deliberately no skip: a guard that cannot read what it guards fails.
        const rootURI = await wvT.rootURI();
        const all = await shippedCodeFiles(rootURI);
        for (const f of FILES) assert.include(all, f, "the listing of the shipped files holds " + f);
        for (const f of all) texts[f] = await (await fetch(rootURI + f)).text();
        assert.isAbove(texts["index.js"].length, 1000, "the bundle is there");
    });

    it("js-ctypes appears nowhere in the shipped files", () => {
        for (const f of Object.keys(texts)) {
            // The word alone: a style class such as wv-pp-sctypes (the item types of a scope) holds the letters.
            const lines = texts[f].split("\n").filter(l => /(?<![A-Za-z0-9_$])ctypes(?![A-Za-z0-9_$])/.test(l)).map(l => l.trim().slice(0, 160));
            assert.deepEqual(lines, [], f + " names js-ctypes");
        }
    });

    it("the startup restore loads no native code: no window slid under another, no OS input state read", () => {
        const text = wvT.src("_wvBgRestoreStart");
        assert.isString(text, "_wvBgRestoreStart: found in the bundle");
        for (const name of ["SetWindowPos", "GetAsyncKeyState", "GetCursorPos", "GetSystemMetrics", "user32"]) {
            assert.notInclude(text, name + "(", "_wvBgRestoreStart calls " + name);
            assert.notInclude(text, '"' + name, "_wvBgRestoreStart declares " + name);
        }
    });

    it("the window-style call is gone: no function sets a window's minimize / maximize through user32 any more", () => {
        assert.isNull(fnText(texts["index.js"], "wvWin32Style"), "wvWin32Style is still in the bundle");
        for (const m of ["_wvWindowButtons", "_wvWindowStyle"]) assert.isUndefined(wv[m], m);
    });

    it("the mouse-button read through user32 is gone (a window drag is read from the window's moves)", () => {
        assert.isUndefined(wv._wvMouseButtonDown, "_wvMouseButtonDown");
        for (const m of ["_wvOvDragLive", "_wvOvNoteMove"]) wvT.method(m);
    });
});
