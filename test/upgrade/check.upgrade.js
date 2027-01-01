/* global Zotero, Services, IOUtils, PathUtils */
// Update-path test, THE CHECKS (test/upgrade/run.mjs). The driver runs this
// file with the NEW Weavero twice: "live", right after the in-place update in
// the previous release's session, and "restart", at the next Zotero start.
//
//  0. the seed and the update are on record (state.json): without them
//     nothing would be compared, so their absence FAILS;
//  1. the new version is the one running, its init threw nothing;
//  2. every store seed.upgrade.js filled reads back through the new version's
//     own methods (the API checks: what the user sees), the legacy prefs the
//     seed left are migrated;
//  3. no data file under <data dir>/weavero/ lost a record or had one changed
//     (the file checks, against the copy taken before the update). A record
//     may GAIN fields (a stamp a later version adds); a removed record or a
//     changed value fails unless KNOWN_CHANGES names it. Every seeded data
//     file must have been in that copy and compared;
//  4. every user-set extensions.zotero.weavero.* pref kept its value, except
//     the installation-state prefs (PREF_STATE); a renamed key must be gone
//     with its value on the new key, a cleared key gone;
//  5. the update backup, due from 1.3.0 on (a missing method FAILS): one copy,
//     valid, naming the version updated from when the previous version kept a
//     backups state, holding every data file, the seeded ones included,
//     exactly as it was before the update; the seed's manual backup still
//     listed;
//  6. nothing Weavero logged as an error: console errors naming Weavero, and
//     "[Weavero] ... err/failed/corrupt/unreadable" lines of the debug output,
//     since the update ("live") or since the start ("restart").
// The launcher (run.mjs) also requires each of these checks by name, so a
// check that silently stops running fails the pair.

/** The debug output's lines `lines` that fail the update (`bad`), and those only told (`listed`): OpenAlex not reached,
 *  which every run gets, its requests being refused (run.mjs noNet), or, with the real network, not knowing the seeded
 *  paper's made-up DOI. Any other reason fails.
 *  Guard: test/unit/upgrade-log.unit.ts. */
var wvUpgradeLog = function (lines) {
    const asked = (l) => l.includes("[Weavero] cited by online: OpenAlex did not answer (");
    const noNet = (l) => asked(l) && /\(no connection(, 0x[0-9a-f]+)?\)/.test(l);
    return {
        bad: lines.filter((l) => l.includes("[Weavero]") && !noNet(l)
            && (asked(l) || /\berr\b|err:|error|failed|corrupt|unreadable|exception|refused/i.test(l))),
        listed: lines.filter((l) => noNet(l) || l.includes("[Weavero] cited by online: OpenAlex does not have the paper (")),
    };
};

var wvUpgradeCheck = async function (ctx, phase) {
    const p = ctx.plugin();
    const S = ctx.state.seeded || {};
    const P = (name) => phase + ": " + name;
    const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    /** `b` holds everything `a` held (it may hold more keys). */
    const covers = (a, b) => {
        if (a === b) return true;
        if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => covers(x, b[i]));
        if (a && typeof a === "object") return !!b && typeof b === "object" && !Array.isArray(b) && Object.keys(a).every((k) => covers(a[k], b[k]));
        return false;
    };
    const lib = S.fixtures ? S.fixtures.lib : Zotero.Libraries.userLibraryID;

    // ---- 0. the record of the seed and the update ------------------------------
    // state.json is the driver's (driver.js run): an unreadable one reads as {},
    // which would leave nothing to compare and every version accepted.
    const record = { seeded: !!ctx.state.seeded, stores: Object.keys(S).filter((k) => k !== "fixtures").length,
        fromVersion: ctx.state.fromVersion || null, upgrade: !!ctx.state.upgrade, toVersion: ctx.state.upgrade ? ctx.state.upgrade.toVersion : null };
    if (!ctx.check(P("the seed and the update are on record"), record.seeded && record.stores > 0 && !!record.fromVersion && !!record.toVersion, record)) return;

    // ---- 1. the version ---------------------------------------------------------
    const addon = await ctx.addon();
    const want = ctx.state.upgrade.toVersion;
    ctx.check(P("the new version is installed and active"), !!addon && addon.isActive && addon.version === want,
        { addon: addon && addon.version, active: addon && addon.isActive, want });
    ctx.check(P("the running instance is the new version"), !!p && p._version === want, { running: p && p._version, want });
    const initError = /** @type {{ _weaveroInitError?: string | null }} */ (/** @type {unknown} */ (Zotero))._weaveroInitError;
    ctx.check(P("init threw nothing"), !initError, initError || "");
    if (phase === "live") {
        const u = ctx.state.upgrade;
        ctx.check(P("installed as an update of the previous version"), u.existing === ctx.state.fromVersion && u.state === "ended" && !u.error, u);
    }
    if (!p) return;

    // ---- 2. the stores read back by the new version ----------------------------
    const api = async (store, fn) => {
        if (!S[store]) return;
        try {
            const r = await fn(S[store]);
            ctx.check(P("reads back: " + store), r.ok, r.detail);
        }
        catch (e) { ctx.check(P("reads back: " + store), false, String(e)); }
    };
    await api("bookmarks", async (s) => {
        await p._bmInit();
        const flat = p._bmFlatten();
        const byId = new Map(flat.map((n) => [n.id, n]));
        const missing = s.ids.filter((id) => !byId.has(id));
        const r = byId.get(s.renamed.id);
        const ok = !missing.length && !!r && r.label === s.renamed.label && r.comment === s.renamed.comment;
        return { ok, detail: { missing, renamed: r ? { label: r.label, comment: r.comment } : null, total: flat.length } };
    });
    await api("readerBookmarks", async (s) => {
        await p._bmInit();
        const [l, k] = s.key.split(":");
        const all = [];
        const walk = (ns) => { for (const n of ns || []) { all.push(n.id); walk(n.children); } };
        const doc = p._bmReaderDoc(Number(l), k);
        walk(doc && doc.local); walk(doc && doc.global);
        const missing = s.ids.filter((id) => !all.includes(id));
        return { ok: !missing.length, detail: { missing, found: all.length } };
    });
    await api("outlines", async (s) => {
        await p._wvOutlineInit();
        const [l, k] = s.key.split(":");
        const d = p._wvOutlineDoc(Number(l), k);
        const titles = d && Array.isArray(d.entries) ? d.entries.map((x) => x.title) : null;
        const set = p._wvOutlineFileSettings(Number(l), k);
        const ok = eq(titles, s.titles) && !!set && set.pageNumbers === s.settings.pageNumbers && set.textSize === s.settings.textSize;
        return { ok, detail: { titles, settings: set } };
    });
    await api("annOrder", async (s) => {
        p._wvAnnOrderEnsureLoaded();
        await ctx.waitFor(() => !!p._wvAnnOrderDoc, 10000, "ann-order loaded");
        const [l, k] = s.key.split(":");
        const e = p._wvAnnOrderEntry(Number(l), k);
        return { ok: !!e && e.mode === s.mode && eq(e.keys, s.keys), detail: e };
    });
    await api("noteView", async (s) => {
        const nv = await p._wvNvLoad();
        return { ok: eq(nv.folds && nv.folds[s.key], s.folds), detail: nv.folds && nv.folds[s.key] };
    });
    await api("tabSessions", async (s) => {
        await p._wvTabSessionInit();
        const r = p._wvTabSessionList().find((x) => x.id === s.id);
        return { ok: !!r && r.name === s.name, detail: r ? { id: r.id, name: r.name } : "missing" };
    });
    await api("savedWindows", async (s) => {
        await p._wvSavedWindowsInit();
        const r = p._wvSavedWindowsList().find((x) => x.id === s.id);
        // The window's layout (wvMainState) kept whole: the hidden collection
        // of the seed rides in it.
        const layout = !s.wvMainState || (!!r && covers(s.wvMainState, r.wvMainState));
        return { ok: !!r && r.name === s.name && layout, detail: r ? { id: r.id, name: r.name, layoutKept: layout, wvMainState: r.wvMainState || null } : "missing" };
    });
    await api("hiddenCollections", async (s) => {
        const win = Zotero.getMainWindow();
        // Restored at the window's start (windows.json or the window's own
        // state on Zotero 11): give it the time a start takes.
        const st = await ctx.waitFor(() => {
            const h = p._wvHidState(win);
            return h && h.hidden && (h.hidden[String(s.lib)] || []).includes(s.key) ? h : null;
        }, 20000, "the hidden collection").catch(() => p._wvHidState(win));
        const ok = !!st && !!st.hidden && (st.hidden[String(s.lib)] || []).includes(s.key);
        return { ok, detail: { want: s.key, hidden: st && st.hidden } };
    });
    await api("tabGroups", async (s) => {
        const g = p._tabGroupsGet().find((x) => x.id === s.id);
        const ok = !!g && g.name === s.name && g.color === s.color && !!g.saved && eq((g.members || []).map((m) => m.itemKey), s.members.map((m) => m.itemKey));
        return { ok, detail: g || "missing" };
    });
    await api("pinnedTab", async (s) => {
        // The tab is open again (Zotero restores its tabs) and pinned, by
        // Zotero's own pin or by Weavero's store.
        const it = Zotero.Items.getByLibraryAndKey(lib, s.itemKey);
        const win = Zotero.getMainWindow();
        const tab = it ? await ctx.waitFor(() => win.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === it.id), 30000, "the reader tab").catch(() => null) : null;
        const store = p._pinnedTabsHas(lib, s.itemKey);
        return { ok: !!tab && (!!tab.pinned || store), detail: { tabOpen: !!tab, zoteroPinned: !!(tab && tab.pinned), weaveroStore: store } };
    });
    await api("outlineEval", async (s) => {
        // The tool left in 1.4.0: nothing reads the file any more, and what it holds stays.
        const d = await ctx.readJSON(PathUtils.join(ctx.storeDir(), "outline-eval.json"), null);
        const c = d && d.classifications ? d.classifications[s.key] : null;
        return { ok: !!c && c.verdict === s.verdict, detail: c };
    });
    await api("defaultAttachment", async (s) => {
        const it = Zotero.Items.getByLibraryAndKey(lib, s.item);
        return { ok: !!it && p._wvIsDefaultChild(it), detail: it ? it.getTags().map((t) => t.tag) : "item missing" };
    });
    await api("people", async (s) => {
        await p._wvPeopleLoad();
        const r = p._wvPeopleGetRec(s.id);
        return { ok: !!r && !!r.followed === s.followed && !!r.check === s.check, detail: r ? { id: r.id, followed: r.followed, check: r.check } : "missing" };
    });
    await api("peopleScholar", async (s) => {
        // people.json written by the new version: the value is a line now, once, and stays in the field 1.3.x reads
        // (a return to it).
        await p._wvPeopleLoad();
        const saved = await p._wvPeopleSave();
        const r = p._wvPeopleGetRec(s.id);
        const lines = r ? r.lines.filter((l) => l.fact === "scholar").map((l) => l.source + " " + l.value) : null;
        const d = await ctx.readJSON(PathUtils.join(ctx.storeDir(), "people.json"), null);
        const field = d ? (d.people.find((x) => x.id === s.id) || {}).scholar : null;
        return { ok: saved && eq(lines, ["me " + s.scholar]) && field === s.scholar, detail: { saved, lines, field } };
    });
    await api("citing", async (s) => {
        const st = await p._wvCitingStoreRead(s.id);
        return { ok: covers(s.citers, st.citers), detail: st.citers };
    });
    await api("feeds", async (s) => {
        const g = await p._wvFdSettingsGet();
        const ok = eq(g.myNames, s.myNames) && eq(g.followed, s.followed) && eq(g.watched, s.watched);
        return { ok, detail: { myNames: g.myNames, followed: g.followed, watched: g.watched } };
    });
    await api("feedsExport", async (s) => {
        // No reader of its own: the file the Export wrote, still holding the lists.
        const d = await ctx.readJSON(PathUtils.join(ctx.storeDir(), ...s.file.split("/")), null);
        return { ok: !!d && JSON.stringify(d).includes(s.holds), detail: d ? "parsed" : "missing or unreadable" };
    });
    await api("searchFolders", async (s) => {
        await p._wvSfLoad();
        const L = p._wvSfLib(lib, false);
        const f = L && L.folders[s.folder];
        return { ok: !!f && f.name === s.name && L.assign[s.search] === s.folder, detail: L || "no library record" };
    });
    await api("prefs", async (s) => {
        const wrong = {}, noRow = [], getterErr = [];
        const table = typeof p._wvPrefsTable === "function" ? p._wvPrefsTable() : null;
        for (const k of Object.keys(s.values)) {
            const v = Zotero.Prefs.get("weavero." + k);
            if (v !== s.values[k]) wrong[k] = v;
            // The new version's own reading of a boolean row (prefs table).
            // A key with no row answers false whatever its value: named, not
            // counted as read back by the getter.
            else if (typeof s.values[k] === "boolean" && typeof p._wvPref === "function") {
                if (table && !table[k]) { noRow.push(k); continue; }
                try { if (p._wvPref(k) !== s.values[k]) wrong[k + " (getter)"] = p._wvPref(k); }
                catch (e) { getterErr.push(k + ": " + e); }
            }
        }
        if (noRow.length) ctx.note(phase + ": prefs with no table row, getter not checked: " + noRow.join(", "));
        return { ok: !Object.keys(wrong).length && !getterErr.length, detail: { wrong, getterErr } };
    });
    await api("legacyPrefs", async (s) => {
        // readerAnnSort is cleared at the first ann-order load: make sure it ran.
        if (typeof p._wvAnnOrderEnsureLoaded === "function") {
            p._wvAnnOrderEnsureLoaded();
            await ctx.waitFor(() => !!p._wvAnnOrderDoc, 10000, "ann-order loaded");
        }
        const left = s.gone.filter((k) => Services.prefs.prefHasUserValue("extensions.zotero.weavero." + k));
        const wrong = {};
        for (const k of Object.keys(s.want)) {
            const v = Zotero.Prefs.get("weavero." + k);
            if (v !== s.want[k]) wrong[k] = { now: v, want: s.want[k] };
        }
        return { ok: !left.length && !Object.keys(wrong).length, detail: { oldKeysLeft: left, wrong } };
    });

    // ---- 3. the files, record by record ----------------------------------------
    // The classes of lib/backup.ts's inventory (the authority; kept in step by test/unit/backup.unit.ts):
    // only DATA files are compared, SESSION files must still exist.
    const SKIP_DIRS = ["backups", "cited-by", "doc-layer", "refs-online", "win-icons", "people-cache", "restart-test", "pre-test", "suggested"];
    const SESSION = ["windows.json", "session.json", "colstore.json", "hidden-collections.json", "people-tabs.json", "suggested-tabs.json", "libover-tabs.json", "people-map-places.json", "recently-closed.json"];
    const NOT_DATA = ["feeds/scores.json", "sdt-build.json", "aft-subset.json", "disable-closed.json", "reader-migration.json",
        "drag-ring.json", "boot-groups-trace.json", "live-report.json", "filter-matrix-report.json", "bench-profile.json", "reader-tab-windows.json"];
    const classify = (rel) => {
        const top = rel.split("/")[0];
        if (rel.includes("/") && SKIP_DIRS.includes(top)) return "skip";
        if (SESSION.includes(rel)) return "session";
        if (NOT_DATA.includes(rel)) return "skip";
        const base = rel.slice(rel.lastIndexOf("/") + 1);
        if (/\.tmp$|\.corrupt-|\.replaced-|\.migrated$/i.test(base) || /^trace-.*\.json$/i.test(base) || /-trace(\.prev)?\.json$/i.test(base)) return "skip";
        return "data";
    };
    // A change Weavero makes to a record on purpose, not a loss: the file, the
    // record (regex), the fields that change (the others are still compared) and why.
    const KNOWN_CHANGES = [
        { file: "people.json", record: /^people\//, fields: ["lines"], why: "the Google Scholar profile of 1.3.x is a line too (read back: peopleScholar)" },
    ];
    const without = (v, fields) => { const o = Object.assign({}, v); for (const k of fields) delete o[k]; return o; };
    const list = async (root, rel) => {
        const out = [];
        const dir = rel ? PathUtils.join(root, ...rel.split("/")) : root;
        let kids = [];
        try { kids = await IOUtils.getChildren(dir); } catch (e) { return out; }
        for (const k of kids) {
            const name = PathUtils.filename(k);
            const r = rel ? rel + "/" + name : name;
            const st = await IOUtils.stat(k);
            if (st.type === "directory") { if (!(SKIP_DIRS.includes(name) && !rel)) out.push(...await list(root, r)); }
            else out.push(r);
        }
        return out;
    };
    const META = ["v", "version", "schemaVersion", "producer", "savedAt", "format", "schema", "updated", "modified"];
    const idOf = (e, i) => {
        if (e && typeof e === "object") { for (const k of ["id", "key", "name"]) if (typeof e[k] === "string" || typeof e[k] === "number") return String(e[k]); return "#" + i; }
        return typeof e === "string" ? "=" + e : "#" + i;
    };
    // lib/backup.ts wvBkRecords, as objects: bookmarks and folders by id
    // (folders without children), other documents' top-level lists by id and
    // maps by key, one level down.
    const records = (rel, doc) => {
        const out = new Map();
        if (rel === "bookmarks.json" && doc && typeof doc === "object") {
            const walk = (nodes, prefix, depth) => {
                if (!Array.isArray(nodes) || depth > 40) return;
                nodes.forEach((n, i) => {
                    if (!n || typeof n !== "object") return;
                    const id = prefix + idOf(n, i);
                    if (n.type === "folder") { const own = Object.assign({}, n); delete own.children; out.set(id, own); walk(n.children, prefix, depth + 1); }
                    else out.set(id, n);
                });
            };
            walk(doc.bookmarks, "lib/", 0);
            const rb = doc.readerBookmarks && typeof doc.readerBookmarks === "object" ? doc.readerBookmarks : {};
            for (const k of Object.keys(rb)) {
                const e = rb[k];
                if (Array.isArray(e)) walk(e, "doc/" + k + "/", 0);
                else if (e && typeof e === "object") { walk(e.local, "doc/" + k + "/", 0); walk(e.global, "doc/" + k + "/", 0); }
            }
            return out;
        }
        if (Array.isArray(doc)) { doc.forEach((e, i) => out.set(idOf(e, i), e)); return out; }
        if (doc && typeof doc === "object") {
            for (const k of Object.keys(doc)) {
                if (META.includes(k)) continue;
                const v = doc[k];
                if (Array.isArray(v)) v.forEach((e, i) => out.set(k + "/" + idOf(e, i), e));
                else if (v && typeof v === "object") for (const k2 of Object.keys(v)) out.set(k + "/" + k2, v[k2]);
                else out.set(k, v);
            }
            return out;
        }
        out.set("", doc);
        return out;
    };
    const beforeRoot = PathUtils.join(ctx.beforeDir(), "weavero");
    const nowRoot = ctx.storeDir();
    const files = await list(beforeRoot, "");
    const fileReport = {};
    for (const rel of files) {
        const cls = classify(rel);
        if (cls === "skip") continue;
        const nowPath = PathUtils.join(nowRoot, ...rel.split("/"));
        const exists = await IOUtils.exists(nowPath);
        if (cls === "session" || !/\.json$/i.test(rel)) {
            ctx.check(P("file still there: " + rel), exists, cls);
            continue;
        }
        const before = await ctx.readJSON(PathUtils.join(beforeRoot, ...rel.split("/")), null);
        const now = exists ? await ctx.readJSON(nowPath, null) : null;
        if (before == null) { ctx.note(phase + ": " + rel + " did not parse before the update; not compared"); continue; }
        const rb = records(rel, before), rn = now == null ? new Map() : records(rel, now);
        const removed = [], changed = [], allowed = [];
        let added = 0;
        for (const [k, v] of rb) {
            if (!rn.has(k)) { removed.push(k); continue; }
            const w = rn.get(k);
            if (covers(v, w)) continue;
            const known = KNOWN_CHANGES.find((c) => c.file === rel && c.record.test(k) && covers(without(v, c.fields), w));
            (known ? allowed : changed).push(known ? k + " (" + known.why + ")" : k + ": " + JSON.stringify(v).slice(0, 300) + " -> " + JSON.stringify(w).slice(0, 300));
        }
        for (const k of rn.keys()) if (!rb.has(k)) added++;
        fileReport[rel] = { records: rb.size, removed: removed.length, changed: changed.length, added };
        ctx.check(P("no record lost or changed: " + rel), exists && now != null && !removed.length && !changed.length,
            { exists, parsed: now != null, records: rb.size, removed, changed, allowed, added });
    }
    ctx.note(phase + ": files compared: " + JSON.stringify(fileReport));
    // Not vacuous: every data file the seed wrote was in the copy taken before
    // the update and was compared (an empty or missing before/ compares nothing).
    const seededFiles = [...new Set(Object.keys(S).map((k) => S[k] && S[k].file).filter((x) => typeof x === "string"))];
    const notCompared = seededFiles.filter((rel) => !fileReport[rel]);
    ctx.check(P("every seeded data file was in the copy before the update and compared"), !!seededFiles.length && !notCompared.length,
        { seededFiles, notCompared, before: files.length });

    // ---- 4. the prefs ----------------------------------------------------------------
    // Installation state, never a user's choice (lib/backup.ts wvBkPrefExcluded),
    // and the migrations of index.ts _wvRegisterDefaultPrefs (old key retired,
    // value carried to the new one) and reader-panels.ts (readerAnnSort cleared).
    // `updates.lastRun` is the version last started (updates.ts
    // _wvUpdNoticeAfterUpdate): the update rewrites it by design, to announce
    // itself once (the 1.3.2 upgrade check, 2026-12-11).
    const PREF_STATE = (k) => !k || k.startsWith("_") || /Migrated$/.test(k)
        || ["nextWindowId", "windowsTransferred", "defaultChildLegacyPending", "updates.lastRun"].includes(k);
    // A rename: [new key, inverted]. The old key must be gone and the new key
    // hold its value (index.ts: `!!old`, inverted for the selector), unless
    // the user had set the new key already (then that value stays).
    const RENAMED = { devNewMainWindow: ["newMainWindow", false], devSessionAutoReopen: ["sessionAutoReopen", false], showNativeAnnSelector: ["hideNativeAnnSelector", true] };
    const CLEARED = ["readerAnnSort"];
    // readerAnnSort is cleared at the first ann-order load (reader-panels.ts).
    if (typeof p._wvAnnOrderEnsureLoaded === "function") {
        p._wvAnnOrderEnsureLoaded();
        await ctx.waitFor(() => !!p._wvAnnOrderDoc, 10000, "ann-order loaded").catch(() => null);
    }
    const pb = await ctx.readJSON(PathUtils.join(ctx.beforeDir(), "prefs.json"), {});
    const pn = ctx.userPrefs();
    const lost = [], changedPrefs = [], migrated = [], notMigrated = [];
    for (const k of Object.keys(pb)) {
        if (PREF_STATE(k)) continue;
        if (k === "tabGroups") continue;   // compared group by group below
        if (RENAMED[k]) {
            const [nk, inverted] = RENAMED[k];
            const expect = nk in pb ? pb[nk] : (inverted ? !pb[k] : !!pb[k]);
            const now = Zotero.Prefs.get("weavero." + nk);
            if (k in pn) notMigrated.push(k + " still set (" + JSON.stringify(pn[k]) + ")");
            else if (now !== expect) changedPrefs.push(k + " -> " + nk + ": want " + JSON.stringify(expect) + ", now " + JSON.stringify(now));
            else migrated.push(k + " -> " + nk + " = " + JSON.stringify(now));
            continue;
        }
        if (CLEARED.includes(k)) {
            if (k in pn) notMigrated.push(k + " not cleared (" + JSON.stringify(pn[k]) + ")");
            else migrated.push(k + " cleared");
            continue;
        }
        if (!(k in pn)) lost.push(k + "=" + JSON.stringify(pb[k]));
        else if (pn[k] !== pb[k]) changedPrefs.push(k + ": " + JSON.stringify(pb[k]) + " -> " + JSON.stringify(pn[k]));
    }
    ctx.check(P("every user-set pref kept"), !lost.length && !changedPrefs.length && !notMigrated.length,
        { prefsBefore: Object.keys(pb).length, lost, changed: changedPrefs, notMigrated, migrated });
    if ("tabGroups" in pb) {
        let gb = [], gn = [];
        try { gb = JSON.parse(String(pb.tabGroups)); } catch (e) {}
        try { gn = JSON.parse(String(pn.tabGroups || "[]")); } catch (e) {}
        const ids = new Set(gn.map((g) => g && g.id));
        const savedLost = gb.filter((g) => g && g.saved && !ids.has(g.id)).map((g) => g.id + " " + g.name);
        ctx.check(P("every saved tab group kept (weavero.tabGroups)"), !savedLost.length, { before: gb.length, now: gn.length, savedLost });
    }

    // ---- 5. the update backup ----------------------------------------------------------
    // Due when the previous version made backups or the new one is 1.3.0 or
    // later (backups arrived in 1.3.0): a renamed method, or backups off in a
    // profile that never turned them off, then FAILS instead of skipping.
    const mm = (String(p._version).match(/^(\d+)\.(\d+)/) || []).slice(1).map(Number);
    const backupsDue = !!S.backups || (mm.length === 2 && (mm[0] > 1 || (mm[0] === 1 && mm[1] >= 3)));
    const bkApi = typeof p._wvBkList === "function" && typeof p._wvBkAuto === "function";
    if (backupsDue && !(bkApi && p._wvBkAuto())) {
        ctx.check(P("the update backup is due: its methods are there and automatic backups are on"), false,
            { version: p._version, seededBackup: !!S.backups, _wvBkList: typeof p._wvBkList, _wvBkAuto: typeof p._wvBkAuto,
                autoOn: bkApi ? p._wvBkAuto() : null, autoUserSet: Services.prefs.prefHasUserValue("extensions.zotero.weavero.backup.auto") });
    }
    if (bkApi && p._wvBkAuto()) {
        const all = await p._wvBkList();
        const ups = all.filter((e) => (e.reason === "update" || /^before-\d+-\d+$/.test(e.reason)) && e.toVersion === p._version);
        const u = ups[0];
        ctx.check(P("one update backup, valid, to the new version"), ups.length === 1 && !!u.valid,
            ups.map((e) => ({ name: e.name, valid: e.valid, from: e.fromVersion, to: e.toVersion })));
        if (u) {
            // The version updated from: known when the previous version kept a
            // backups state (1.3.0+). A pre-backup release (1.2.x) leaves none,
            // and the backup's from-version is null: a note (and a product
            // question: the ADDON_UPGRADE startup's oldVersion would name it).
            const st = await ctx.readJSON(PathUtils.join(beforeRoot, "backups", "state.json"), null);
            const oldKeptState = !!(st && st.lastVersion);
            if (oldKeptState || S.backups) {
                ctx.check(P("the update backup names the version updated from"),
                    u.fromVersion === ctx.state.fromVersion && (!oldKeptState || st.lastVersion === ctx.state.fromVersion),
                    { backup: u.fromVersion || null, updatedFrom: ctx.state.fromVersion, previousStateLastVersion: oldKeptState ? st.lastVersion : null });
            }
            else ctx.note(phase + ": the update backup's from-version is " + JSON.stringify(u.fromVersion || null)
                + ": " + ctx.state.fromVersion + " kept no backups state, so the version updated from is unknown to it");
            const differs = [], compared = [];
            for (const rel of files) {
                if (classify(rel) !== "data") continue;
                const a = await IOUtils.read(PathUtils.join(beforeRoot, ...rel.split("/")));
                let b = null;
                try { b = await IOUtils.read(PathUtils.join(u.dir, "data", ...rel.split("/"))); } catch (e) {}
                compared.push(rel);
                if (!b || a.length !== b.length || a.some((x, i) => x !== b[i])) differs.push(rel + (b ? "" : " (absent)"));
            }
            // Not vacuous: each seeded data file among those compared.
            const unchecked = seededFiles.filter((rel) => !compared.includes(rel));
            ctx.check(P("the update backup holds the data files as they were before the update"), !differs.length && !unchecked.length && compared.length > 0,
                { compared: compared.length, differs, seededNotCompared: unchecked });
        }
        if (S.backups) {
            const m = all.find((e) => e.name === S.backups.name);
            ctx.check(P("the manual backup made before the update is still there"), !!m && !!m.valid, m ? { name: m.name, valid: m.valid } : "missing");
        }
    }
    else ctx.note(phase + ": no update-backup check (this Weavero has no backups or they are off)");

    // ---- 6. errors -------------------------------------------------------------
    const which = phase === "live" ? "since-update" : "all";
    // Zotero's own startup notice, logged as an error although plugins.js
    // means it as a warning (Zotero.warn): a main window that loaded before the
    // plugin's bootstrap scope was ready. Both add-ons get it; Weavero wires
    // the windows open at its startup itself.
    const zoteroNotice = (m) => /^Plugin \S+ is missing bootstrap method '/.test(m.text);
    const cons = ctx.errors(which).filter((m) => /weavero/i.test(m.source + " " + m.text) && !zoteroNotice(m));
    ctx.check(P("no console error from Weavero"), !cons.length, cons.slice(0, 30));
    const all = await ctx.debugLines(which);
    // Not vacuous: the debug store was on and saw Weavero.
    ctx.check(P("the debug output was captured"), all.length > 100 && all.some((l) => l.includes("[Weavero]")), { lines: all.length });
    // 1.4.0 asks OpenAlex by itself who cites the selected paper; no request leaves a test run.
    const { bad: lines, listed } = wvUpgradeLog(all);
    for (const l of listed) ctx.note(P("told, no failure: ") + l.slice(0, 400));
    ctx.check(P("no Weavero error in the debug output"), !lines.length, lines.slice(0, 40).map((l) => l.slice(0, 400)));
};
