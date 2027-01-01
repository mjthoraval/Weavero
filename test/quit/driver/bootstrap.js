// @ts-nocheck -- an add-on's lifecycle functions, called by name (as test/upgrade/driver/bootstrap.js).
//
// The driver of the quit test (test/quit/run.mjs): a second add-on beside Weavero in a THROWAWAY profile. At each start it
// reads the plan the launcher wrote (pref extensions.wvupgrade.plan, upgrade/run.mjs prefsJs), does that session, writes
// what it saw and quits Zotero for good (Services.startup.quit, what File > Quit calls). Without the pref: nothing.

function install() {}
function uninstall() {}
function shutdown() {}

function startup() {
    let plan = "";
    try { plan = Services.prefs.getStringPref("extensions.wvupgrade.plan", ""); } catch (e) {}
    if (plan) run(plan);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, f, ms = 60000) {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) { try { const v = await f(); if (v) return v; } catch (e) {} }
    throw new Error("waited for " + what);
}

async function run(planPath) {
    const plan = JSON.parse(await IOUtils.readUTF8(planPath));
    const out = { session: plan.session, error: null };
    // An alert has nobody to answer it, and holds the quit: written down and answered.
    Services.obs.addObserver((w) => {
        const said = w.document.getElementById("infoBody") || w.document.documentElement;
        void IOUtils.writeUTF8(plan.out + ".alert", String(said.textContent).trim() + "\n", { mode: "appendOrCreate" });
        setTimeout(() => { w.document.getElementById("commonDialog").acceptDialog(); }, 300);   // fixed-wait: it is on the screen by then
    }, "common-dialog-loaded");
    try {
        await Zotero.initializationPromise;
        if (plan.session === "cold") {   // Zotero closed `delay` ms after its first window, whatever Weavero is doing
            await until("a window", () => Zotero.getMainWindow() && Zotero.Weavero && Zotero.Weavero.plugin, 60000);
            await sleep(plan.delay);
            out.zotero = Zotero.version; out.ready = Zotero._weaveroReady === true; out.guard = !!Zotero.Weavero.plugin._wvTabGroupRestoreGuard;
            throw null;
        }
        await Zotero.uiReadyPromise;
        await until("Weavero", () => Zotero._weaveroReady === true && Zotero.getMainWindow() && Zotero.Weavero.plugin);
        out.zotero = Zotero.version;
        out.weavero = Zotero.Weavero.plugin._version;
        await sleep(2000);   // fixed-wait: the start's own delayed saves (up to 1.5 s) are issued
        await quiet();
        await SESSIONS[plan.session](plan, out);
    }
    catch (e) { if (e) out.error = String(e) + " " + (e && e.stack || ""); }
    out.quitAt = Date.now();
    await IOUtils.writeUTF8(plan.out, JSON.stringify(out, null, 1));
    const w = Zotero.getMainWindow();
    if (plan.end === "last window") w.close();   // Zotero ends by itself then, but on a Mac
    else if (plan.end === "menu" && w) w.goQuitApplication({});   // File > Quit
    else {
        if (plan.end === "menu") Services.obs.notifyObservers(null, "quit-application-requested");   // its menu bar's, on a Mac without a window
        Services.startup.quit(Services.startup.eAttemptQuit);
    }
}

/** No write of Weavero pending. */
const quiet = () => until("Weavero's writes", async () => { if (Zotero._wvStoreChains) return false; await sleep(300); /* fixed-wait: none begun meanwhile */ return !Zotero._wvStoreChains; });
/** The documents of each main window, those pinned in it, the main window's hidden collections, and the reader windows'. */
const open = () => {
    const readers = [], p = Zotero.Weavero.plugin, wins = Zotero.getMainWindows(), en = Services.wm.getEnumerator("zotero:reader");
    while (en.hasMoreElements()) { const w = en.getNext(), r = Zotero.Reader._readers.find((x) => x._window === w); if (r) readers.push(r.itemID); }
    const ids = (w, f) => w.Zotero_Tabs._tabs.filter(f).map((t) => t.data && t.data.itemID).filter(Boolean);
    const hid = wins[0] && p._wvHidState(wins[0]);
    return { mains: wins.map((w) => ids(w, () => true)), pins: wins.map((w) => ids(w, (t) => t.pinned || (w._wvPinnedTabIDs && w._wvPinnedTabIDs.has(t.id)))), hidden: (hid && hid.hidden) || {}, readers };
};
/** The most documents each main window had at once, for `ms`. */
async function watch(ms) {
    const most = new Map();
    for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) /* fixed-wait: how often it is looked at */ for (const w of Zotero.getMainWindows()) most.set(w, Math.max(most.get(w) || 0, w.Zotero_Tabs._tabs.filter((t) => t.data && t.data.itemID).length));
    return [...most.values()];
}
/** The first main window's documents, and the places in its bar of the locked tab and of a split's two. */
const sides = () => {
    const w = Zotero.getMainWindows()[0], at = (id) => w.Zotero_Tabs._tabs.findIndex((t) => t.id === id), s = (w._wvTSplits || []).find((x) => !x.dock && x.right);
    return { order: open().mains[0], lock: at(Zotero.Weavero.plugin._wvTabDockLib(w)), pair: s ? [at(s.left), at(s.right)] : null };
};
/** `n` made-up papers. */
async function papers(n, pdf) {
    const ids = [];
    for (let i = 1; i <= n; i++) { const f = PathUtils.join(PathUtils.tempDir, "wvq-paper-" + i + ".pdf"); await IOUtils.writeUTF8(f, pdf); ids.push((await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(f) })).id); }
    return ids;
}
const addTab = (w, id) => w.Zotero_Tabs.add({ type: "reader-unloaded", title: "wvq " + id, data: { itemID: id }, select: false }).id;
const file = (name) => PathUtils.join(Zotero.DataDirectory.dir, "weavero", ...name.split("/"));
const DOC = "WVQQDCAA";   // an invented document's key

/** Every store given the state `word`, by Weavero's own methods; not awaited, but for what must be there first. */
async function state(word, ids) {
    const p = Zotero.Weavero.plugin, lib = Zotero.Libraries.userLibraryID, win = Zotero.getMainWindow(), all = [];
    await p._wvPeopleLoad();
    if (!ids.person) {
        const r = await p._wvPeopleCreate("Quittest", "Wvq");
        r.check = false;
        ids.person = r.id;
        ids.session = (await p._wvTabSessionSaveAs("WVQ session")).id;
        await p._wvTabSessionSetActiveId(null);   // not the session followed: only what is written here
        ids.coll = {};
        for (const w of ["old", "new", "start"]) { const c = new Zotero.Collection({ libraryID: lib, name: "WVQ " + w }); await c.saveTx(); ids.coll[w] = c.key; }
    }
    const c = Zotero.Collections.getByLibraryAndKey(lib, ids.coll[word]), r = p._wvPeopleGetRec(ids.person);
    all.push(p._wvHidHide([c], win));                                                        // windows.json (Zotero 10)
    all.push(p._wvTabSessionRename(ids.session, "WVQ session " + word));                      // tab-sessions.json
    all.push(p._bmAddFolder("WVQ folder " + word));                                           // bookmarks.json
    all.push(p._wvOutlineSetFileSettings(lib, DOC, { textSize: "wvq-" + word }));             // outlines.json
    r.notes = "WVQ note " + word;
    r.tags = ["WVQ tag " + word];
    all.push(p._wvPeopleSaveQuiet([r]));                                                      // people.json: a note, the tags
    all.push(p._wvCitingStoreWrite(ids.person, { v: 1, base: "2026-12-01T10:00:00.000Z", cited: [{ old: 5, new: 7, start: 9 }[word]], diffs: [], citers: {} }));
    return Promise.all(all);
}

const SESSIONS = {
    /** Nothing pending: only how long the quit takes. */
    async idle() {},

    /** The old state on the disk; then each file's chain held `holdMs`, as an earlier write that lasts, the new state given, and the quit. */
    async held(plan, out) {
        const ids = out.ids = plan.ids || {};
        await state("old", ids);
        Zotero.Weavero.plugin._wvWindowStoreSaveSync();
        await sleep(1000);   // fixed-wait: the delayed saves of the acts above are issued
        await quiet();
        const t = Zotero._wvStoreChains || (Zotero._wvStoreChains = Object.create(null));
        for (const f of plan.files) { const at = file(f.replace("PERSON", ids.person)); t[at] = (t[at] || Promise.resolve()).then(() => sleep(plan.holdMs)); }
        void state("new", ids);
        await sleep(100);   // fixed-wait: the quit comes a moment after the act, as a person's does
    },

    /** Each store given its last state, Weavero restarted, and Zotero ended while Weavero still starts: held by an open PDF
     *  whose reader never says it is ready (an instance's start waits for the readers open; a slow one took it 10 s and more). */
    async starting(plan, out) {
        const way = plan.way;
        const ids = out.ids = plan.ids, f = PathUtils.join(PathUtils.tempDir, "wvq-start.pdf");
        await IOUtils.writeUTF8(f, plan.pdf);
        const pdf = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(f) });
        await Zotero.Reader.open(pdf.id, null, { openInWindow: false });
        const r = await until("the reader", () => Zotero.Reader._readers.find((x) => x.itemID === pdf.id && x._iframeWindow && x._internalReader));
        await sleep(1000);   // fixed-wait: Weavero's own wiring of it
        r._waitForReader = () => new Promise(() => {});
        void state("start", ids);
        await sleep(100);   // fixed-wait: the restart comes a moment after the act, as a person's does
        const one = Zotero.Weavero.plugin, { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        Zotero._weaveroReady = false;
        if (way === "update") await (await AddonManager.getInstallForFile(Zotero.File.pathToFile(plan.xpi))).install();
        else await (await AddonManager.getAddonByID("weavero@mjthoraval")).reload();
        await sleep(1500);   // fixed-wait: the start as far as it goes
        out.starting = Zotero._weaveroReady !== true && Zotero.Weavero.plugin !== one;
    },

    /** Beside the main window: a second one and a reader window, each with a PDF. */
    async windows(plan, out) {
        const p = Zotero.Weavero.plugin, ids = [];
        for (const n of [1, 2]) { const f = PathUtils.join(PathUtils.tempDir, "wvq-win-" + n + ".pdf"); await IOUtils.writeUTF8(f, plan.pdf); ids.push((await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(f) })).id); }
        out.items = ids;
        const own = typeof Zotero.Prefs.setForWindow === "function";   // Zotero 11 has its own windows
        if (own) {
            Zotero.openMainWindow({ readerTabState: { title: "wvq-win-1", itemID: ids[0] } });
            await until("the second main window", () => { const o = open(); return o.mains.length === 2 && o.mains.some((m) => m.includes(ids[0])); });
        }
        const s = !own && p._wvSpawnMainWindowStart({ tabs: [{ type: "library", title: "My Library", selected: false }, { type: "reader", title: "wvq-win-1", data: { itemID: ids[0] }, selected: true }] });
        if (!own && !await p._wvSpawnMainWindowWait(s, { wait: "init", timeoutMs: 30000 })) throw new Error("no second main window");
        await Zotero.Reader.open(ids[1], null, { openInWindow: true });
        await until("the reader window", () => { const o = open(); return o.readers.includes(ids[1]) || (own && o.mains.length === 3 && o.mains.some((m) => m.includes(ids[1]))); });   // Zotero 11: a main window
        // A pinned tab in each main window.
        for (const w of Zotero.getMainWindows()) {
            const t = w.Zotero_Tabs._tabs.find((y) => y.data && y.data.itemID && y.id !== "zotero-pane"), it = t && Zotero.Items.get(t.data.itemID);
            if (!it) continue;
            if (own) w.Zotero_Tabs.setPinned(t.id, true); else p._pinnedTabsAdd(it.libraryID, it.key);
        }
        await sleep(2500);   // fixed-wait: the saves of all this are issued
        await quiet();
    },

    /** `plan.first` documents in the main window, `plan.second` in a second one; the last paper of the first is in both. */
    async tabs(plan, out) {
        const p = Zotero.Weavero.plugin, main = Zotero.getMainWindow(), ids = await papers(plan.first + plan.second - 1, plan.pdf);
        const one = ids.slice(0, plan.first), two = [...ids.slice(plan.first), one.at(-1)];
        for (const id of one) addTab(main, id);
        if (typeof Zotero.Prefs.setForWindow === "function") {   // Zotero 11 has its own windows
            Zotero.openMainWindow({ readerTabState: { title: "wvq", itemID: two[0] } });
            const w = await until("the second main window", () => Zotero.getMainWindows().find((x) => x !== main && x.Zotero_Tabs && x.Zotero_Tabs._tabs.some((t) => t.data && t.data.itemID === two[0])));
            for (const id of two.slice(1)) addTab(w, id);
        }
        else {
            const s = p._wvSpawnMainWindowStart({ tabs: [{ type: "library", title: "My Library", selected: true }, ...two.map((id) => ({ type: "reader", title: "wvq " + id, data: { itemID: id } }))] });
            if (!await p._wvSpawnMainWindowWait(s, { wait: "init", timeoutMs: 30000 })) throw new Error("no second main window");
        }
        await until("the tabs", () => String(open().mains.map((m) => m.length).sort((x, y) => x - y)) === String([plan.second, plan.first]));
        await sleep(2500);   // fixed-wait: the saves of all this are issued
        await quiet();
        out.mains = open().mains;
    },

    /** From two windows with many tabs to a session with 3 and 2 of them, and back. */
    async switched(plan, out) {
        const p = Zotero.Weavero.plugin;
        const settled = async () => {
            await until("the end of the switch", () => !p._wvTabSessionSwitching && !p._wvDevWindowsPending() && !p._wvTabGroupRestoreGuard);
            return watch(plan.watch);
        };
        await settled();
        await p._wvTabSessionInit();
        const big = (await p._wvTabSessionSaveAs("WVQ many")).id, rec = JSON.parse(JSON.stringify(p._wvTabSessionList().find((s) => s.id === big)));
        let n = 0;
        const few = { ...rec, id: "wvq-few", name: "WVQ few", tabGroups: [], windows: rec.windows.map((w) => ({ ...w, tabs: n++ ? w.tabs.slice(-2) : w.tabs.slice(0, 3) })) };
        p._wvTabSessionDoc.sessions.push(few);
        await p._wvTabSessionPersist();
        out.wanted = few.windows.map((w) => w.tabs.map((t) => Zotero.Items.getIDFromLibraryAndKey(t.libraryID, t.itemKey)));
        await p._wvTabSessionSwitch("wvq-few");
        out.smallMost = await settled();
        out.small = open().mains;
        await p._wvTabSessionSwitch(big);
        out.most = await settled();
        Object.assign(out, open());
        await quiet();
    },

    /** Two papers open twice each and a third once: the second copy of the first locked, the second of the other in a split with the third. */
    async copies(plan, out) {
        const p = Zotero.Weavero.plugin, w = Zotero.getMainWindow(), [a, b, c] = await papers(3, plan.pdf);
        const t = [a, a, b, b, c].map((id) => addTab(w, id));
        if (!p._wvTabDockSet(w, t[1], { side: "left" })) throw new Error("not locked");
        await sleep(1500);   // fixed-wait: the tab beside it is shown
        if (!p._wvTabSplitCreate(w, t[3], t[4], { select: "none" })) throw new Error("no split");
        await sleep(3000);   // fixed-wait: the saves of all this are issued
        await quiet();
        out.sides = sides();
    },

    /** A window with its library tab alone, a name and a hidden collection. */
    async settings(plan, out) {
        const p = Zotero.Weavero.plugin, w = Zotero.getMainWindow(), c = new Zotero.Collection({ libraryID: Zotero.Libraries.userLibraryID, name: "WVQ hidden" });
        await c.saveTx();
        out.coll = c.key;
        await p._wvHidHide([c], w);
        p._wvWindowSetCustomTitle(w, "WVQ name");
        await sleep(2500);   // fixed-wait: the saves of all this are issued
        await quiet();
        Object.assign(out, open());
        out.names = Zotero.getMainWindows().map((x) => x._wvWindowTitle || "");
    },

    /** Three documents open in the main window. */
    async docs(plan, out) {
        const ids = out.items = [];
        for (const n of [1, 2, 3]) {
            const f = PathUtils.join(PathUtils.tempDir, "wvq-doc-" + n + ".pdf");
            await IOUtils.writeUTF8(f, plan.pdf);
            ids.push((await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(f) })).id);
            await Zotero.Reader.open(ids.at(-1), null, { openInWindow: false });
        }
        await sleep(2500);   // fixed-wait: the saves of all this are issued
        await quiet();
    },

    /** Everything is back: which windows. Then, by the user: `plan.load`, documents of the main window shown in it, their
     *  pages loaded; `plan.second`, a second main window with that document; `plan.shut`, tabs of the main window closed. Then `plan.close`, by the user: "second" the second main window, "reader" the
     *  reader windows, "others" both, "main" the first main window, "again" that one twice, "all" the last one too, Zotero running on as on a Mac; Zotero `wait` ms later. */
    async back(plan, out) {
        await until("the end of the restore", () => !Zotero.Weavero.plugin._wvTabGroupRestoreGuard, 60000);
        await sleep(1000);   // fixed-wait: a window too many would come now
        if (plan.watch) out.most = await watch(plan.watch);
        // What comes a moment later: waited for, and what is there is told in the end.
        if (plan.sides) { await until("the lock and the split", () => { const s = sides(); return s.lock >= 0 && s.pair; }, 40000).catch(() => {}); out.sides = sides(); }
        if (plan.name) await until("the name", () => Zotero.getMainWindows().some((w) => w._wvWindowTitle === plan.name), 30000).catch(() => {});
        out.names = Zotero.getMainWindows().map((w) => w._wvWindowTitle || "");
        Object.assign(out, open());
        const c = plan.close, main = Zotero.getMainWindow(), tab = (id) => main.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === id);
        for (const id of plan.load || []) {
            main.Zotero_Tabs.select(tab(id).id);
            await until("a page loaded", () => Zotero.Reader._readers.some((r) => r.itemID === id && r._internalReader));
        }
        if (plan.second) {
            const p = Zotero.Weavero.plugin, s = p._wvSpawnMainWindowStart({ tabs: [{ type: "library", title: "My Library", selected: false }, { type: "reader", title: "wvq-doc", data: { itemID: plan.second }, selected: true }] });
            if (!await p._wvSpawnMainWindowWait(s, { wait: "init", timeoutMs: 30000 })) throw new Error("no second main window");
            await sleep(3000);   // fixed-wait: its document's page, whose first unload is not the window's
        }
        for (const id of plan.shut || []) main.Zotero_Tabs.close(tab(id).id);
        if (plan.reader) {   // a document in a window of its own; `plan.tab`: that window closed, and the document a tab again
            await Zotero.Reader.open(plan.reader, null, { openInWindow: true, allowDuplicate: !!plan.twice });   // `plan.twice`: its tab stays
            await until("the reader window", () => open().readers.includes(plan.reader));
            await sleep(1500);   // fixed-wait: Weavero's own wiring of it
            if (plan.tab) {
                for (const r of Zotero.Reader._readers.filter((x) => x._window && !x.tabID)) r._window.close();
                await until("the reader window gone", () => !open().readers.length);
                await Zotero.Reader.open(plan.reader, null, { openInWindow: false });
            }
        }
        if (plan.shut || plan.second) { await sleep(1500); /* fixed-wait: a save of it would be issued */ await quiet(); out.then = open(); }
        if (!c) return;
        if (c === "main") { main.close(); await until("one main window", () => Zotero.getMainWindows().length === 1); await sleep(plan.wait); return; }
        if (c === "again") {   // the main window closed, opened again beside the reader window, closed before its tabs come back
            main.close();
            await until("no main window", () => !Zotero.getMainWindows().length);
            await sleep(500);   // fixed-wait: as a person's next press
            Zotero.openMainWindow();
            const w = await until("the main window again", () => { const x = Zotero.getMainWindow(); return x && x !== main && x.ZoteroPane && x.ZoteroPane.itemsView && x; });
            out.loading = w.ZoteroPane.progressWindow === false;
            w.close();
            await until("no main window", () => !Zotero.getMainWindows().length);
            await sleep(plan.wait);
            return;
        }
        if (c === "all") Services.startup.enterLastWindowClosingSurvivalArea();
        if (c !== "reader") Zotero.getMainWindows().find((x) => x._wvManagedWindow).close();
        if (c !== "second") {
            for (const r of Zotero.Reader._readers.filter((x) => x._window && !x.tabID)) r._window.close();
            await until("the reader windows gone", () => !open().readers.length);
        }
        if (c === "all") { Zotero.getMainWindow().close(); await until("no window", () => !Zotero.getMainWindows().length); }
        await sleep(plan.wait);
    },

    /** The day's backup, by the function that makes it a minute after a start. */
    async backup(plan, out) {
        out.took = await Zotero.Weavero.plugin._wvBkDailyCheck();
    },

    /** windows.json written again and again until the launcher kills Zotero. */
    async killed(plan) {
        await IOUtils.writeUTF8(plan.out + ".go", "");
        const p = Zotero.Weavero.plugin;
        for (let i = 0; i < 4000; i++) { p._wvWindowStoreSaveSync(); await p._wvWindowStoreWriteChain; }
    },

    /** The start after: what each store says, read by Weavero itself. */
    async after(plan, out) {
        const p = Zotero.Weavero.plugin, lib = Zotero.Libraries.userLibraryID, win = Zotero.getMainWindow(), ids = plan.ids;
        await p._wvPeopleLoad(); await p._wvTabSessionInit(); await p._bmInit(); await p._wvOutlineInit();
        const r = p._wvPeopleGetRec(ids.person) || {}, hid = p._wvHidState(win), s = (p._wvOutlineRoot.settings || {})[lib + ":" + DOC];
        out.said = {
            hidden: ["start", "new", "old"].find((w) => ((hid && hid.hidden && hid.hidden[String(lib)]) || []).includes("C" + ids.coll[w])) || "nothing",
            session: (p._wvTabSessionList().find((x) => x.id === ids.session) || {}).name,
            bookmarks: p._bmFlatten().map((b) => b.name).filter((n) => /^WVQ/.test(n)),
            outlines: s && s.textSize, note: r.notes, tags: r.tags,
            citing: (await p._wvCitingStoreRead(ids.person)).cited,
        };
    },
};
