// Weavero — Zotero 7+ lifecycle entry shim.
//
// Plain JavaScript on purpose: Zotero loads `bootstrap.js` as a
// non-module privileged script, so the real plugin code can't
// live here directly (a TS-bundled IIFE would lose the lifecycle
// function names that Zotero looks up by name on this scope).
// Instead, the bundled `index.js` is loaded as a sub-script and
// exposes its lifecycle on `Zotero.Weavero.hooks`. This file
// stays small and stable; the bundle is what changes per release.

/* global Zotero, Services */

function install() {}
// Removes NOTHING, on purpose (MJT 2026-12-03, code review upgrade-4): <data dir>/weavero/
// holds the user's own data next to the built caches -- bookmarks, edited outlines, tab
// groups and sessions, Researchers, the Feeds settings -- and an uninstall is also the
// first step of many reinstalls. The built data is removed with Settings -> Remove Built
// Data, available whatever the switches (docs/references.md, "Removing the built data").
function uninstall() {}

// Zotero may start the plugin twice on this scope: Zotero.Plugins.init() listens to the add-on
// manager before it asks for the list of add-ons, so an install that ends in between is started
// from onInstalled AND from init(). It may also stop it while a start still waits below. Two
// instances then ran at once, the first out of reach for good (dupinst145, 2026-12-26;
// bootstrap-start.spec.js). `wvAsked` counts the calls: a start overtaken by another one, or by
// a shutdown, gives up. `wvAtStart`: one of those that wait was Zotero's own start (reason 1); the
// one that goes on then has that reason, or what is done only at Zotero's start would be skipped.
var wvAsked = 0, wvAtStart = false;

async function startup({ id, version, rootURI }, reason) {
    const mine = ++wvAsked, from = version + " " + rootURI;
    if (reason === 1) wvAtStart = true;
    await Zotero.initializationPromise;
    if (mine !== wvAsked) return;
    if (wvAtStart) reason = 1;
    wvAtStart = false;
    const old = Zotero.Weavero;
    if (old && old.plugin) {
        if (old.from === from) {
            Zotero.debug("[Weavero] already started: a second start (" + reason + ") is ignored");
            return;
        }
        // Another version still runs: stopped first.
        shutdown(null, reason);
    }
    try {
        // `ignoreCache: true` so a fresh install of the same version
        // path (e.g. during dev) actually picks up the new bundled
        // index.js. Without this the bytecode cache happily serves
        // the previous content from the same URL — silent regression.
        // `allowUnsafeURL: true`: Firefox 153 (Zotero 11) refuses jar:file: and
        // file: scripts without it (bug 1974213); Zotero allows them for now
        // through security.allow_unsafe_subscript_loads, a pref it means to
        // switch off ("Zotero 11 for Developers", 2026-11-27). Without the
        // option Weavero would then load nothing, silently (only this catch's
        // debug line). Older Zotero builds ignore the unknown option.
        // No `target`: index.js must stay in this bootstrap global
        // (zzz-disable-leftovers.spec.js).
        // The load's wall time (parse, compile and the bundle's top level), for init's timing
        // log beside the previous instance's destroy (part D of the reload work, MJT 2026-12-07).
        const loadT0 = Date.now();
        /** @type {any} */ (Zotero)._wvBundleLoadT0 = loadT0;
        Services.scriptloader.loadSubScriptWithOptions(
            rootURI + "index.js",
            { ignoreCache: true, allowUnsafeURL: true });
        /** @type {any} */ (Zotero)._wvBundleLoadMs = Date.now() - loadT0;
    } catch (e) {
        Zotero.debug("[Weavero] failed to load index.js: " + e);
        return;
    }
    if (Zotero.Weavero && Zotero.Weavero.hooks
            && Zotero.Weavero.hooks.onStartup) {
        Zotero.Weavero.from = from;
        // `reason` (APP_STARTUP=1, ADDON_ENABLE=3, ADDON_INSTALL=5,
        // ADDON_UPGRADE=7, …) lets the plugin run boot-only machinery —
        // e.g. the session verify-and-repair — ONLY on a real app startup
        // (a hot-reload's repair once resurrected deliberately-closed tabs
        // from a stale boot snapshot).
        Zotero.Weavero.hooks.onStartup({ id, version, rootURI, reason });
    } else {
        Zotero.debug("[Weavero] index.js loaded but hooks missing");
    }
}

function shutdown(_data, reason) {
    wvAsked++;
    wvAtStart = false;
    // `reason` is Zotero's numeric bootstrap code (ADDON_DISABLE=4,
    // ADDON_UNINSTALL=6, APP_SHUTDOWN=2, ADDON_UPGRADE=7, …). Forwarded so the
    // plugin can migrate reader tabs to the main window on a real disable but
    // not on a hot-reload/upgrade or app-quit.
    if (Zotero.Weavero && Zotero.Weavero.hooks
            && Zotero.Weavero.hooks.onShutdown) {
        Zotero.Weavero.hooks.onShutdown(reason);
    }
    delete Zotero.Weavero;
}

function onMainWindowLoad({ window }) {
    if (Zotero.Weavero && Zotero.Weavero.hooks
            && Zotero.Weavero.hooks.onMainWindowLoad) {
        Zotero.Weavero.hooks.onMainWindowLoad(window);
    }
}

function onMainWindowUnload({ window }) {
    if (Zotero.Weavero && Zotero.Weavero.hooks
            && Zotero.Weavero.hooks.onMainWindowUnload) {
        Zotero.Weavero.hooks.onMainWindowUnload(window);
    }
}

// Zotero 11.0-beta.7+ (zotero#6101): a library view has loaded / goes (a library
// tab closing, or its window). Optional for Zotero (plugins.js OPTIONAL_METHODS).
// Zotero finds a hook as a property of this scope (plugins.js _callMethod,
// `scope[method]`), which a top-level function declaration also is; set as
// properties, these two are not "declared but never used" to the linter.
globalThis.onLibraryViewLoad = function ({ window, libraryView }) {
    if (Zotero.Weavero && Zotero.Weavero.hooks
            && Zotero.Weavero.hooks.onLibraryViewLoad) {
        Zotero.Weavero.hooks.onLibraryViewLoad(window, libraryView);
    }
};

globalThis.onLibraryViewUnload = function ({ window, libraryView }) {
    if (Zotero.Weavero && Zotero.Weavero.hooks
            && Zotero.Weavero.hooks.onLibraryViewUnload) {
        Zotero.Weavero.hooks.onLibraryViewUnload(window, libraryView);
    }
};
