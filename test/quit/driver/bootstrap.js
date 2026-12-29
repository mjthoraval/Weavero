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
    try {
        await Zotero.initializationPromise;
        await Zotero.uiReadyPromise;
        await until("Weavero", () => Zotero._weaveroReady === true && Zotero.getMainWindow() && Zotero.Weavero.plugin);
        out.zotero = Zotero.version;
        out.weavero = Zotero.Weavero.plugin._version;
        await sleep(2000);   // fixed-wait: the start's own delayed saves (up to 1.5 s) are issued
        await quiet();
        await SESSIONS[plan.session](plan, out);
    }
    catch (e) { out.error = String(e) + " " + (e && e.stack || ""); }
    out.quitAt = Date.now();
    await IOUtils.writeUTF8(plan.out, JSON.stringify(out, null, 1));
    Services.startup.quit(Services.startup.eAttemptQuit);
}

/** No write of Weavero pending. */
const quiet = () => until("Weavero's writes", async () => { if (Zotero._wvStoreChains) return false; await sleep(300); /* fixed-wait: none begun meanwhile */ return !Zotero._wvStoreChains; });
const file = (name) => PathUtils.join(Zotero.DataDirectory.dir, "weavero", ...name.split("/"));
const DOC = "WVQQDCAA";   // an invented document's key

/** Every store given the state `word`, by Weavero's own methods; not awaited, but for what must be there first. */
async function state(word, ids) {
    const p = Zotero.Weavero.plugin, lib = Zotero.Libraries.userLibraryID, win = Zotero.getMainWindow(), all = [];
    // As "after" does: a start with the ids of an earlier one has read none of these yet.
    await p._wvPeopleLoad(); await p._wvTabSessionInit(); await p._bmInit(); await p._wvOutlineInit();
    if (!ids.person) {
        const r = await p._wvPeopleCreate("Quittest", "Wvq");
        r.check = false;
        ids.person = r.id;
        ids.session = (await p._wvTabSessionSaveAs("WVQ session")).id;
        await p._wvTabSessionSetActiveId(null);   // not the session followed: only what is written here
        ids.coll = {};
        for (const w of ["old", "new"]) { const c = new Zotero.Collection({ libraryID: lib, name: "WVQ " + w }); await c.saveTx(); ids.coll[w] = c.key; }
    }
    const c = Zotero.Collections.getByLibraryAndKey(lib, ids.coll[word]), r = p._wvPeopleGetRec(ids.person);
    all.push(p._wvHidHide([c], win));                                                        // windows.json (Zotero 10)
    all.push(p._wvTabSessionRename(ids.session, "WVQ session " + word));                      // tab-sessions.json
    all.push(p._bmAddFolder("WVQ folder " + word));                                           // bookmarks.json
    all.push(p._wvOutlineSetFileSettings(lib, DOC, { textSize: "wvq-" + word }));             // outlines.json
    r.notes = "WVQ note " + word;
    r.tags = ["WVQ tag " + word];
    all.push(p._wvPeopleSaveQuiet([r]));                                                      // people.json: a note, the tags
    all.push(p._wvCitingStoreWrite(ids.person, { v: 1, base: "2026-12-01T10:00:00.000Z", cited: [word === "new" ? 7 : 5], diffs: [], citers: {} }));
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

    /** The start after: what each store says, read by Weavero itself. */
    async after(plan, out) {
        const p = Zotero.Weavero.plugin, lib = Zotero.Libraries.userLibraryID, win = Zotero.getMainWindow(), ids = plan.ids;
        await p._wvPeopleLoad(); await p._wvTabSessionInit(); await p._bmInit(); await p._wvOutlineInit();
        const r = p._wvPeopleGetRec(ids.person) || {}, hid = p._wvHidState(win), s = (p._wvOutlineRoot.settings || {})[lib + ":" + DOC];
        out.said = {
            hidden: ((hid && hid.hidden && hid.hidden[String(lib)]) || []).includes("C" + ids.coll.new) ? "new" : "old",
            session: (p._wvTabSessionList().find((x) => x.id === ids.session) || {}).name,
            bookmarks: p._bmFlatten().map((b) => b.name).filter((n) => /^WVQ/.test(n)),
            outlines: s && s.textSize, note: r.notes, tags: r.tags,
            citing: (await p._wvCitingStoreRead(ids.person)).cited,
        };
    },
};
