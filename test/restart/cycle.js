/* Weavero — restart-reliability cycle: ONE script, run TWICE.
 *
 *   1st run (before): backs up session.json + weavero/*.json, snapshots the
 *           workspace to <data dir>/weavero/restart-test/before.json, arms
 *           startup logging, and restarts Zotero.
 *   2nd run (after):  waits for the restored workspace to settle, snapshots
 *           it to after.json, diffs the two, writes report.md and returns the
 *           verdict (PASS / FAIL with every difference listed).
 *
 * Run it from Tools → Developer → Run JavaScript ("Run as async function"
 * checked): paste the file, run, read the returned text. Through the dev
 * bridge, evaluate the file's TEXT and await the promise it returns:
 *   const t = await IOUtils.readUTF8("<repo>\\test\\restart\\cycle.js");
 *   return await eval(t);
 * (`Services.scriptloader.loadSubScript` runs it detached and returns
 * nothing, so an error inside would be swallowed — verified 2026-09-16.)
 * The capture itself is snapshot.js in this directory (loaded by path, see
 * the `root` option); it stays runnable on its own.
 *
 * Options — set BEFORE running, e.g. in the same Run JavaScript box:
 *   Zotero._wvRestartOpts = {
 *     root: "C:\\path\\to\\Weavero\\test\\restart",  // where snapshot.js lives: REQUIRED on
 *                       //     the before run (or Zotero._wvRestartRoot); the after run
 *                       //     reads it from pending.json
 *     restarts: 1,      // 2 = the "two quick restarts" leg: the run after the
 *                       //     first restart restarts AGAIN at once; the after
 *                       //     snapshot is taken on the run after the last one
 *     noQuit: false,    // true = crash leg: write before.json, print the PID,
 *                       //     then YOU kill the process (no clean quit)
 *     phase: "auto",    // force "before" / "after" (auto = pending.json decides)
 *     settleMs: 90000,  // max wait for the restore to settle
 *     reloadFirst: false, // hot-reload the plugin, THEN capture + restart: a
 *                       //     reload once rewrote windows.json with one entry
 *                       //     (July run 2, defect 5)
 *     loadingAtQuit: false, // select an UNLOADED tab of the anchor window right
 *                       //     before quitting so it is mid-load when the session
 *                       //     is saved (`reader-loading` used to be dropped, 9f9eaa9)
 *   };
 *
 * Why one script: the July 2026 protocol was nine hand steps (backup, two
 * snapshots, a port probe, a quit, an eye-diff) and the eye-diff missed a
 * window landing on the other monitor (2026-08-21). The diff here compares
 * the whole geometry object, tolerates only what a restart legitimately
 * changes (lazy/unloaded tabs), and fails on everything else.
 */
(async function () {
	const O = Object.assign({
		// No default path: the before run takes it from `root` or
		// Zotero._wvRestartRoot and keeps it in pending.json for the after run.
		root: (typeof Zotero._wvRestartRoot === "string" && Zotero._wvRestartRoot) || "",
		restarts: 1,
		noQuit: false,
		phase: "auto",
		settleMs: 90000,
		reloadFirst: false,
		loadingAtQuit: false,
	}, Zotero._wvRestartOpts || {});

	const dataDir = Zotero.DataDirectory.dir;
	const DIR = PathUtils.join(dataDir, "weavero", "restart-test");
	const P = (f) => PathUtils.join(DIR, f);
	const win = Zotero.getMainWindows()[0];
	const sleep = (ms) => new Promise(r => win.setTimeout(r, ms));
	const stamp = () => new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
	await IOUtils.makeDirectory(DIR, { ignoreExisting: true });

	const exists = async (p) => { try { return await IOUtils.exists(p); } catch (e) { return false; } };
	const readJSON = async (p) => JSON.parse(await IOUtils.readUTF8(p));
	const writeJSON = (p, o) => IOUtils.writeUTF8(p, JSON.stringify(o, null, 1), { tmpPath: p + ".tmp" });

	// The capture: snapshot.js has a top-level `return` (Run JavaScript
	// style), so it is compiled as an async function body, not loaded as a
	// script.
	async function capture() {
		const text = await IOUtils.readUTF8(PathUtils.join(O.root, "snapshot.js"));
		const AF = Object.getPrototypeOf(async function () {}).constructor;
		const fn = new AF("Zotero", "Services", "ChromeUtils", "PathUtils", "IOUtils", text);
		const json = await fn(Zotero, Services, ChromeUtils, PathUtils, IOUtils);
		return typeof json === "string" ? JSON.parse(json) : json;
	}

	// ---------------------------------------------------------------- BEFORE
	const pendingPath = P("pending.json");
	let pending = (await exists(pendingPath)) ? await readJSON(pendingPath) : null;
	const phase = O.phase !== "auto" ? O.phase : (pending ? "after" : "before");
	// The after run is a new Zotero process: the global is gone, the path the
	// before run used is in pending.json.
	if (!O.root && pending && pending.root) O.root = pending.root;
	if (!O.root) {
		return "No checkout path: set Zotero._wvRestartRoot (or Zotero._wvRestartOpts.root) to the absolute path"
			+ " of the test/restart folder of your checkout, then run cycle.js again. Nothing was changed.";
	}

	if (phase === "before") {
		const bk = P("backup-" + stamp());
		await IOUtils.makeDirectory(bk, { ignoreExisting: true });
		const copied = [];
		const sess = PathUtils.join(PathUtils.profileDir, "session.json");
		if (await exists(sess)) { await IOUtils.copy(sess, PathUtils.join(bk, "session.json")); copied.push("session.json"); }
		const wvDir = PathUtils.join(dataDir, "weavero");
		for (const child of await IOUtils.getChildren(wvDir)) {
			if (child.endsWith(".json")) {
				await IOUtils.copy(child, PathUtils.join(bk, PathUtils.filename(child)));
				copied.push(PathUtils.filename(child));
			}
		}
		if (O.reloadFirst) {
			// Reload leg: the plugin's destroy() must capture + freeze the store,
			// and the fresh instance must NOT rewrite it with a partial view.
			const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
			const a = await AddonManager.getAddonByID("weavero@mjthoraval");
			await a.reload();
			await sleep(4000);
		}
		if (O.loadingAtQuit) {
			// Pick an UNLOADED reader tab of the anchor window and select it: it
			// is `reader-loading` while the quit save runs. Capture AFTER the
			// select so the before snapshot carries the new selection.
			const Z = win.Zotero_Tabs;
			const t = Z._tabs.find(x => x.type === "reader-unloaded");
			if (t) { Z.select(t.id); await sleep(30); }
		}
		const before = await capture();
		await writeJSON(P("before.json"), before);
		pending = {
			startedAt: new Date().toISOString(),
			quitAt: null,
			restartsLeft: Math.max(0, (O.restarts | 0) - 1),
			backup: bk,
			root: O.root,
			mode: O.noQuit ? "crash" : "quit",
			zotero: Zotero.version,
			weavero: (Zotero.Weavero && Zotero.Weavero.plugin && Zotero.Weavero.plugin._version) || null,
		};
		Zotero.Prefs.set("debug.store", true);          // capture the next startup's restore log
		const pid = Services.appinfo.processID;
		if (O.noQuit) {
			await writeJSON(pendingPath, pending);
			return "before.json written (" + before.mains.length + " main, " + before.readers.length
				+ " reader window(s)); backup in " + bk + ".\nCRASH LEG: kill the process now, NOT a clean quit:"
				+ "\n  PowerShell:  Stop-Process -Id " + pid + " -Force"
				+ "\nthen start Zotero again and run cycle.js once more.";
		}
		pending.quitAt = new Date().toISOString();
		pending.legs = { reloadFirst: !!O.reloadFirst, loadingAtQuit: !!O.loadingAtQuit, restarts: O.restarts | 0 };
		await writeJSON(pendingPath, pending);
		// loadingAtQuit: 400 ms leaves a PDF still loading at quit (the point of
		// the leg) without quitting inside Zotero's own tab-switch: at 150 ms
		// Zotero had not finished switching and its quit save recorded the
		// PREVIOUS tab as selected (both stores agreed, 2026-09-16) -- Zotero's
		// race, not a restore loss, so the selection check is a warning under
		// this leg (see the after phase).
		win.setTimeout(() => { try { Zotero.Utilities.Internal.quit(true); } catch (e) {} }, O.loadingAtQuit ? 400 : 600);
		return "before.json written (" + before.mains.length + " main, " + before.readers.length
			+ " reader window(s)); backup in " + bk + ". Restarting in " + (O.loadingAtQuit ? "0.4" : "0.6") + " s"
			+ (pending.restartsLeft ? " (" + pending.restartsLeft + " more quick restart(s) armed)" : "")
			+ " — run cycle.js again once Zotero is back.";
	}

	// ------------------------------------------------- QUICK-RESTART LEG
	if (pending && pending.restartsLeft > 0) {
		pending.restartsLeft -= 1;
		pending.quitAt = new Date().toISOString();
		await writeJSON(pendingPath, pending);
		win.setTimeout(() => { try { Zotero.Utilities.Internal.quit(true); } catch (e) {} }, 600);
		return "Quick-restart leg: restarting AGAIN without a snapshot (" + pending.restartsLeft
			+ " left). Run cycle.js once more when Zotero is back.";
	}

	// ----------------------------------------------------------------- AFTER
	if (!pending) return "No pending cycle (no before.json in flight). Run once to take the BEFORE snapshot.";
	const t0 = Date.now();
	const digest = () => {
		try {
			const mains = Zotero.getMainWindows().map(w => (w.Zotero_Tabs && w.Zotero_Tabs._tabs || []).length);
			let readers = 0, rtabs = 0;
			const en = Services.wm.getEnumerator("zotero:reader");
			while (en.hasMoreElements()) { const w = en.getNext(); readers++; rtabs += ((w._wvWT && w._wvWT.tabs) || []).length; }
			return mains.join(",") + "|" + readers + "|" + rtabs + "|" + (Zotero.Weavero && Zotero.Weavero.plugin ? 1 : 0);
		} catch (e) { return "err"; }
	};
	// Settle: the restore is progressive (anchor window, managed windows,
	// reader windows last, up to ~35 s). Two identical digests 3 s apart,
	// with the plugin present, count as settled.
	let last = null, same = 0, settledMs = null;
	while (Date.now() - t0 < O.settleMs) {
		const d = digest();
		if (d === last && d.endsWith("|1")) { same++; if (same >= 2) { settledMs = Date.now() - t0; break; } }
		else same = 0;
		last = d;
		await sleep(3000);
	}
	const after = await capture();
	await writeJSON(P("after.json"), after);
	const before = await readJSON(P("before.json"));

	// ------------------------------------------------------------------ DIFF
	const FAIL = [], WARN = [], OK = [];
	const J = (x) => JSON.stringify(x);
	// `reader-unloaded` / `note-loading` are the same tab as `reader` / `note`:
	// lazy restore is expected, a transient load state is not a difference.
	const tabKey = (t) => String(t.type || "").replace(/-(unloaded|loading)$/, "") + ":" + (t.key || "?");
	const sameGeom = (a, b) => a && b && ["x", "y", "w", "h", "st"].every(k => a[k] === b[k]);
	// A window MINIMIZED at capture time reports Windows' off-screen parking
	// coordinates (snapshot stores x/y as null) and a 160x28 box: nothing to
	// compare against, and the restore legitimately brings it back at its
	// pre-minimize size. Warn instead of fail (seen 2026-09-16, third cycle).
	// Multiset difference: duplicates (the same item open twice in a window)
	// must be matched copy for copy — `includes` collapsed them (July fixture
	// had same-window and cross-window duplicates that a set diff never saw).
	const multiDiff = (bk, ak) => {
		const c = new Map();
		for (const k of bk) c.set(k, (c.get(k) || 0) + 1);
		for (const k of ak) c.set(k, (c.get(k) || 0) - 1);
		const missing = [], added = [];
		for (const [k, n] of c) { for (let i = 0; i < n; i++) missing.push(k); for (let i = 0; i > n; i--) added.push(k); }
		return { missing, added };
	};
	const geomCheck = (label, bg, ag) => {
		if (bg && bg.x == null) { WARN.push(label + ": geometry not comparable, window minimized at capture -> " + J(ag)); return; }
		if (!sameGeom(bg, ag)) FAIL.push(label + ": geometry " + J(bg) + " -> " + J(ag));
	};

	// main windows: by custom title, then by the most tabs in common (a name
	// like "Window 3" follows the order Zotero reopens its own windows in, so
	// it can name another window after a restart), then by name, then by
	// position
	const afterMains = after.mains.slice();
	const common = (a, b) => { const m = new Map(); for (const t of a.tabs) { const k = tabKey(t); m.set(k, (m.get(k) || 0) + 1); } let n = 0; for (const t of b.tabs) { const k = tabKey(t); if (m.get(k) > 0) { n++; m.set(k, m.get(k) - 1); } } return n; };
	before.mains.forEach((bm, i) => {
		let j = bm.title ? afterMains.findIndex(am => am && am.title === bm.title) : -1;
		if (j < 0) {
			let best = -1, bestN = 0;
			afterMains.forEach((am, k) => {
				if (!am || am.title) return;
				const n = common(bm, am) + (am.name === bm.name ? 0.5 : 0);
				if (n > bestN) { bestN = n; best = k; }
			});
			if (bestN >= 1) j = best;
		}
		if (j < 0) j = afterMains.findIndex(am => am && am.name === bm.name);
		if (j < 0) j = afterMains.findIndex(am => am);
		const am = j >= 0 ? afterMains[j] : null;
		if (!am) { FAIL.push("main window '" + bm.name + "' missing after restart"); return; }
		afterMains[j] = null;
		const label = "main '" + bm.name + "'";
		const bk = bm.tabs.map(tabKey), ak = am.tabs.map(tabKey);
		const { missing, added } = multiDiff(bk, ak);
		if (missing.length) FAIL.push(label + ": tabs missing: " + missing.join(", "));
		if (added.length) FAIL.push(label + ": tabs ADDED (spawn mirror / stale store): " + added.join(", "));
		// Position-wise signature (key + group + pin per slot): two copies of one
		// item are indistinguishable by key, so a stamp or pin that MOVED from
		// one copy to the other is only visible per position.
		const posSig = t => tabKey(t) + "|" + (t.grp || "") + "|" + (t.pinned ? "P" : "");
		if (!missing.length && !added.length && J(bk) !== J(ak)) FAIL.push(label + ": tab ORDER changed");
		else if (!missing.length && !added.length && J(bm.tabs.map(posSig)) !== J(am.tabs.map(posSig))) FAIL.push(label + ": a group stamp or pin moved to another copy of the same item (per-position signature changed)");
		let bs = bm.tabs.find(t => t.sel), as = am.tabs.find(t => t.sel);
		// Deferred selection (background main window): the saved tab is not
		// selected until the window is activated; count the deferred item as
		// the effective selection on either side.
		const effSel = (m, t) => (m.deferredSelect && (!t || String(t.type || "") === "library")) ? { type: "reader", key: m.deferredSelect, deferred: true } : t;
		bs = effSel(bm, bs); as = effSel(am, as);
		const bsi = bm.tabs.findIndex(t => t.sel), asi = am.tabs.findIndex(t => t.sel);
		if ((bs && tabKey(bs)) === (as && tabKey(as)) && bsi !== asi && bsi >= 0 && !(bs && bs.deferred) && !(as && as.deferred)) {
			((pending.legs && pending.legs.loadingAtQuit) ? WARN : FAIL).push(label + ": the selected tab is a different COPY of " + tabKey(bs) + " (position " + bsi + " -> " + asi + ")");
		}
		if ((bs && tabKey(bs)) !== (as && tabKey(as))) {
			// Under loadingAtQuit the selection was changed a few hundred ms
			// before the quit; if Zotero's own quit save still carried the
			// previous tab, that is Zotero's tab-switch race, not a restore
			// loss -- report it, do not fail on it.
			((pending.legs && pending.legs.loadingAtQuit) ? WARN : FAIL).push(label + ": selected tab " + (bs && tabKey(bs)) + " -> " + (as && tabKey(as))
				+ ((pending.legs && pending.legs.loadingAtQuit) ? " (loadingAtQuit leg: selection changed right before the quit)" : ""));
		}
		// Stamps and pins compared as MULTISETS of key|value, so a duplicate
		// (one copy grouped, one not; one copy pinned) is matched copy for copy.
		const stampsB = multiDiff(bm.tabs.map(t => tabKey(t) + "|grp=" + (t.grp || "")), am.tabs.map(t => tabKey(t) + "|grp=" + (t.grp || "")));
		if (stampsB.missing.length) FAIL.push(label + ": group stamps changed: " + stampsB.missing.join(", ") + " -> " + stampsB.added.join(", "));
		const pinsB = multiDiff(bm.tabs.filter(t => t.pinned).map(tabKey), am.tabs.filter(t => t.pinned).map(tabKey));
		if (pinsB.missing.length || pinsB.added.length) FAIL.push(label + ": pinned tabs " + J(bm.tabs.filter(t => t.pinned).map(tabKey)) + " -> " + J(am.tabs.filter(t => t.pinned).map(tabKey)));
		// Visible, not merely present: the mirror count must not drop.
		if ((bm.pinnedMirrors || 0) > (am.pinnedMirrors || 0)) FAIL.push(label + ": visible pinned mirrors " + bm.pinnedMirrors + " -> " + am.pinnedMirrors + " (a pin present in the DOM but not on the bar)");
		bm.tabs.forEach(bt => {
			const at = am.tabs.find(t => tabKey(t) === tabKey(bt));
			if (!at) return;
			if (bt.page != null && at.page != null && bt.page !== at.page) WARN.push(label + ": page of " + tabKey(bt) + " " + bt.page + " -> " + at.page);
		});
		geomCheck(label, bm.geom, am.geom);
		if (J(bm.collection) !== J(am.collection)) FAIL.push(label + ": collection " + J(bm.collection) + " -> " + J(am.collection));
		// The anchor record's own fields (survey 2026-10-06 §2 #1: the quit
		// flush once dropped both; the fixture sets them so this sees them).
		if (J(bm.title || null) !== J(am.title || null)) FAIL.push(label + ": custom title " + J(bm.title) + " -> " + J(am.title));
		if (J(bm.hidden || null) !== J(am.hidden || null)) FAIL.push(label + ": hidden collections " + J(bm.hidden) + " -> " + J(am.hidden));
		// Per-window pinned section and section state (0.22.3-dev.47).
		if (J(bm.pin || null) !== J(am.pin || null)) FAIL.push(label + ": pinned section " + J(bm.pin) + " -> " + J(am.pin));
		if (bm.tagsOpen != null && am.tagsOpen != null && bm.tagsOpen !== am.tagsOpen) FAIL.push(label + ": Tags section open " + bm.tagsOpen + " -> " + am.tagsOpen);
		if (J(bm.itemPane) !== J(am.itemPane)) WARN.push(label + ": item pane " + J(bm.itemPane) + " -> " + J(am.itemPane));
		// Split views (1.0.5, "survives a restart, as Firefox"; MJT 2026-11-10).
		{
			const sp = multiDiff(bm.splits || [], am.splits || []);
			if (sp.missing.length || sp.added.length) FAIL.push(label + ": split views " + J(bm.splits || []) + " -> " + J(am.splits || []));
			else if ((bm.splits || []).length) OK.push(label + ": split view(s) kept: " + bm.splits.join(", "));
		}
		if (!missing.length && !added.length && J(bk) === J(ak)) OK.push(label + ": " + bk.length + " tabs, order kept");
	});
	afterMains.filter(Boolean).forEach(am => FAIL.push("EXTRA main window after restart: '" + am.name + "' (" + am.tabs.length + " tabs)"));

	// reader windows: by best tab-key overlap
	const afterReaders = after.readers.slice();
	before.readers.forEach((br, i) => {
		const bk = br.tabs.map(tabKey);
		let best = -1, bestN = -1;
		afterReaders.forEach((ar, j) => {
			if (!ar) return;
			const n = ar.tabs.map(tabKey).filter(k => bk.includes(k)).length;
			if (n > bestN) { bestN = n; best = j; }
		});
		const label = "reader window #" + (i + 1) + " [" + bk.join(", ") + "]";
		if (best < 0 || bestN === 0) { FAIL.push(label + ": window MISSING after restart (" + bk.length + " tab(s))"); return; }
		const ar = afterReaders[best]; afterReaders[best] = null;
		const ak = ar.tabs.map(tabKey);
		const { missing, added } = multiDiff(bk, ak);
		if (missing.length) FAIL.push(label + ": tabs missing: " + missing.join(", "));
		if (added.length) FAIL.push(label + ": tabs ADDED: " + added.join(", "));
		if (!missing.length && !added.length && J(bk) !== J(ak)) FAIL.push(label + ": tab ORDER changed");
		else if (!missing.length && !added.length) {
			const posSig = t => tabKey(t) + "|" + (t.grp || "") + "|" + (t.pinned ? "P" : "");
			if (J(br.tabs.map(posSig)) !== J(ar.tabs.map(posSig))) FAIL.push(label + ": a group stamp or pin moved to another copy of the same item (per-position signature changed)");
		}
		// An orphan is recreated with its first tab as the NEW native tab (by
		// design): orphan -> anchored is fine; anchored -> orphan is a loss.
		if (!br.orphan && ar.orphan) FAIL.push(label + ": native tab lost, window came back as an orphan");
		else if (br.orphan && !ar.orphan) OK.push(label + ": orphan recreated with a new native tab");
		const sig = t => tabKey(t) + "|grp=" + (t.grp || "") + "|pin=" + (t.pinned ? 1 : 0) + "|sel=" + (t.sel ? 1 : 0);
		const sigs = multiDiff(br.tabs.map(sig), ar.tabs.map(sig));
		if (sigs.missing.length) FAIL.push(label + ": tab stamps/pins/selection changed: " + sigs.missing.join(", ") + " -> " + sigs.added.join(", "));
		br.tabs.forEach(bt => {
			const at = ar.tabs.find(t => tabKey(t) === tabKey(bt));
			if (at && bt.page != null && at.page != null && bt.page !== at.page) WARN.push(label + ": page of " + tabKey(bt) + " " + bt.page + " -> " + at.page);
		});
		geomCheck(label, br.geom, ar.geom);
		// The sidebar is Weavero-restored shared state (ce42d3e): a difference is a loss.
		if (br.sb && J(br.sb) !== J(ar.sb)) FAIL.push(label + ": sidebar " + J(br.sb) + " -> " + J(ar.sb));
		if (!missing.length && !added.length && J(bk) === J(ak) && !sigs.missing.length) OK.push(label + ": " + bk.length + " tabs (" + ar.tabs.filter(t => t.lazy).length + " lazy), order, pins, groups");
	});
	afterReaders.filter(Boolean).forEach(ar => FAIL.push("EXTRA reader window after restart (stale store resurrection, b3ac95d): [" + ar.tabs.map(tabKey).join(", ") + "]"));

	// groups, sessions, focus, note wiring, companions, errors
	// Members of a LIVE group are derived from its open stamped tabs (Weavero
	// prunes closed members after a grace); a group whose member list was
	// already out of step with its open tabs at capture (tabs closed just
	// before, e.g. by the fixture's reset) is reported, not failed. Saved
	// (parked) groups keep their snapshot and must match exactly.
	const openKeysOf = (snap, gid) => {
		const keys = new Set();
		for (const m of snap.mains) for (const t of m.tabs) if (t.grp === gid && t.key) keys.add(t.key);
		for (const r of snap.readers) for (const t of r.tabs) if (t.grp === gid && t.key) keys.add(t.key);
		return [...keys].sort();
	};
	const bg = new Map((before.groups || []).map(g => [g.id, g]));
	(after.groups || []).forEach(g => {
		const b = bg.get(g.id);
		if (!b) { WARN.push("group '" + g.name + "' is new after restart"); return; }
		bg.delete(g.id);
		for (const k of ["name", "color", "saved", "collapsed"]) if (J(b[k]) !== J(g[k])) FAIL.push("group '" + b.name + "': " + k + " " + J(b[k]) + " -> " + J(g[k]));
		if (J(b.members) !== J(g.members)) {
			const consistentBefore = b.saved || J((b.members || []).slice().sort()) === J(openKeysOf(before, g.id));
			(consistentBefore ? FAIL : WARN).push("group '" + b.name + "': members " + J(b.members) + " -> " + J(g.members)
				+ (consistentBefore ? "" : " (member list was already out of step with its open tabs at capture)"));
		}
	});
	bg.forEach(b => FAIL.push("group '" + b.name + "' missing after restart"));
	if (J(before.sessions) !== J(after.sessions)) FAIL.push("tab-sessions digest changed: " + J(before.sessions) + " -> " + J(after.sessions));
	else OK.push("tab-sessions store digest identical");
	if ((before.activeSession || null) !== (after.activeSession || null)) FAIL.push("active session " + before.activeSession + " -> " + after.activeSession);
	if (before.savedWindows != null && before.savedWindows !== after.savedWindows) FAIL.push("saved (parked) windows " + before.savedWindows + " -> " + after.savedWindows);
	else if (before.savedWindowsDigest && J(before.savedWindowsDigest) !== J(after.savedWindowsDigest)) FAIL.push("saved (parked) windows digest " + J(before.savedWindowsDigest) + " -> " + J(after.savedWindowsDigest));
	// Standalone note windows: Weavero owns window restore, so a note window
	// open at quit must be back.
	{
		const nw = multiDiff(before.noteWindows || [], after.noteWindows || []);
		if (nw.missing.length) FAIL.push("standalone note window(s) missing after restart: " + nw.missing.join(", "));
		if (nw.added.length) WARN.push("standalone note window(s) added after restart: " + nw.added.join(", "));
		if ((before.noteWindows || []).length && !nw.missing.length) OK.push("standalone note window(s) restored: " + (before.noteWindows || []).join(", "));
	}
	// Per-item reader state (page, split view) as persisted by Zotero: a
	// restart must not move a reading position or drop a split.
	{
		const bs = before.readerStates || {}, as = after.readerStates || {};
		let checked = 0;
		for (const k of Object.keys(bs)) {
			const b = bs[k], a = as[k];
			if (!a) { WARN.push("reader state file gone after restart for " + k); continue; }
			checked++;
			if (b.pageIndex != null && a.pageIndex != null && b.pageIndex !== a.pageIndex) FAIL.push("reading position of " + k + ": page " + b.pageIndex + " -> " + a.pageIndex);
			if ((b.splitType || null) !== (a.splitType || null)) FAIL.push("split view of " + k + ": " + b.splitType + " -> " + a.splitType);
		}
		if (checked) OK.push("reader state (page, split) kept for " + checked + " item(s)");
	}
	// Focus under automation is not evidence either way (a bridge eval, the
	// IDE in front, an occluded window): report it, judge it by eye
	// (docs/gesture-testing.md, focus rules).
	if (J(before.focused) !== J(after.focused)) WARN.push("focused window " + J(before.focused) + " -> " + J(after.focused) + " (verify by eye)");
	else OK.push("focused window restored");
	(after.noteEditors || []).forEach(ne => { if (!ne.wired) FAIL.push("note editor in '" + ne.win + "' loaded WITHOUT Weavero's note-link wiring"); });
	for (const k of Object.keys(before.plugins || {})) if (before.plugins[k] && !(after.plugins || {})[k]) FAIL.push("companion plugin inactive after restart: " + k);
	if (after.errors && after.errors.length) {
		const ours = after.errors.filter(e => /weavero/i.test(String(e)));
		WARN.push(after.errors.length + " console entr(ies) after restart, " + ours.length + " mentioning Weavero"
			+ (ours.length ? "; first: " + String(ours[0]).slice(0, 160) : ""));
	}

	// timings
	let timing = {};
	try {
		const si = Services.startup.getStartupInfo();
		const q = pending.quitAt ? new Date(pending.quitAt).getTime() : null;
		timing = {
			quitToProcessStart: q && si.process ? (si.process.getTime() - q) : null,
			quitToFirstPaint: q && si.firstPaint ? (si.firstPaint.getTime() - q) : null,
			settleWaitMs: settledMs,
			settledDigest: last,
		};
	} catch (e) {}

	// COVERAGE — what the BEFORE workspace actually contained, so a green run
	// on a thin workspace says what it did NOT exercise. Each line is one
	// historical loss (docs/restart-testing.md, traceability table).
	const cov = (() => {
		const s = before, c = [];
		// With Zotero's own windows (zotero#6035) there are no reader or note
		// windows: a document opened in a new window is a main window without a
		// library tab, and it takes the reader window's place in these lines.
		// What has no counterpart there (orphan, a window's NATIVE document, the
		// reader sidebar) stops being essential.
		const NAT = !!s.nativeWindows;
		const RW = NAT ? "window without a library tab" : "reader window";
		const mainsL = NAT ? s.mains.filter(m => m.libraryTabs > 0) : s.mains;
		const docWins = NAT ? s.mains.filter(m => !m.libraryTabs).map(m => ({ tabs: m.tabs, orphan: false, sb: null })) : s.readers;
		const mainTabs = mainsL.flatMap(m => m.tabs), readerTabs = docWins.flatMap(r => r.tabs);
		const isNote = t => String(t.type || "").startsWith("note");
		const keyCount = arr => { const m = new Map(); for (const k of arr) m.set(k, (m.get(k) || 0) + 1); return m; };
		let sameWin = 0;
		for (const w of [...s.mains, ...s.readers]) for (const [, n] of keyCount(w.tabs.map(t => t.key).filter(Boolean))) if (n > 1) sameWin++;
		const seen = new Map();
		for (const w of [...s.mains, ...s.readers]) for (const k of new Set(w.tabs.map(t => t.key).filter(Boolean))) seen.set(k, (seen.get(k) || 0) + 1);
		let cross = 0; for (const [, n] of seen) if (n > 1) cross++;
		const push = (label, n, essential = true) => c.push({ label, n, essential });
		push("main windows", mainsL.length);
		if (NAT) push("second main windows (Zotero's New Window)", Math.max(0, mainsL.length - 1));
		else push("managed (second) main windows", s.mains.filter(m => m.managed).length);
		push("main-window tabs", mainTabs.length);
		push(RW + "s, multi-tab", docWins.filter(r => r.tabs.length > 1 && !r.orphan).length);
		push(RW + "s, single document", docWins.filter(r => r.tabs.length === 1 && !r.orphan).length);
		push("reader windows, orphan (native closed)", s.readers.filter(r => r.orphan).length, !NAT);
		push("groups live", (s.groups || []).filter(g => !g.saved).length);
		push("groups collapsed", (s.groups || []).filter(g => g.collapsed && !g.saved).length);
		push("groups saved (parked)", (s.groups || []).filter(g => g.saved).length);
		push("grouped tabs in " + RW + "s", readerTabs.filter(t => t.grp).length);
		push("note tabs inside groups", mainTabs.filter(t => t.grp && isNote(t)).length + readerTabs.filter(t => t.grp && isNote(t)).length);
		push("pinned main-window tabs", mainTabs.filter(t => t.pinned && t.key).length);
		push("pinned " + RW + " tabs", readerTabs.filter(t => t.pinned).length);
		push("note tabs in main windows", mainTabs.filter(isNote).length);
		push("selected note tab", mainTabs.filter(t => t.sel && isNote(t)).length);
		push("note tabs in " + RW + "s", docWins.filter(r => r.tabs.length > 1).flatMap(r => r.tabs).filter(isNote).length);
		push("same-window duplicates", sameWin);
		push("cross-window duplicates", cross);
		if (NAT) {
			push("a window with a second library tab", mainsL.filter(m => m.libraryTabs > 1).length);
			push("pinned library tabs", mainTabs.filter(t => t.pinned && !t.key).length);
		}
		if (s.splitView) {
			const splits = s.mains.flatMap(m => m.splits || []);
			push("split views", splits.length);
			if (NAT) push("split view with a library tab as a side", splits.filter(x => /(^|\|)lib(\||$)/.test(x)).length);
		}
		// Duplicate CONFIGURATIONS (each has bitten once): classify every pair of
		// copies of the same item by where the copies live and how they differ.
		{
			const wins = [...mainsL.map(m => ({ kind: "main", tabs: m.tabs })), ...docWins.map(r => ({ kind: "reader", tabs: r.tabs }))];
			const copies = new Map();
			wins.forEach((w, wi) => w.tabs.forEach(t => { if (!t.key) return; if (!copies.has(t.key)) copies.set(t.key, []); copies.get(t.key).push({ wi, kind: w.kind, t }); }));
			const pairs = [];
			for (const arr of copies.values()) for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) pairs.push([arr[i], arr[j]]);
			const n = f => pairs.filter(f).length;
			const sameMain = p => p[0].kind === "main" && p[1].kind === "main" && p[0].wi === p[1].wi;
			push("dup pairs: same main window, both in ONE group", n(p => sameMain(p) && p[0].t.grp && p[0].t.grp === p[1].t.grp));
			push("dup pairs: same main window, in DIFFERENT groups", n(p => sameMain(p) && p[0].t.grp && p[1].t.grp && p[0].t.grp !== p[1].t.grp));
			push("dup pairs: same main window, one grouped one not", n(p => sameMain(p) && (!!p[0].t.grp !== !!p[1].t.grp)));
			push("dup pairs: same main window, neither grouped", n(p => sameMain(p) && !p[0].t.grp && !p[1].t.grp));
			push("dup pairs: across main windows", n(p => p[0].kind === "main" && p[1].kind === "main" && p[0].wi !== p[1].wi));
			push(NAT ? "dup pairs: main window + " + RW : "dup pairs: main window + reader-window extra", n(p => p[0].kind !== p[1].kind && !(p[0].t.native || p[1].t.native)));
			push("dup pairs: main window + reader-window NATIVE document", n(p => p[0].kind !== p[1].kind && (p[0].t.native || p[1].t.native)), !NAT);
			push("dup pairs: same " + RW, n(p => p[0].kind === "reader" && p[1].kind === "reader" && p[0].wi === p[1].wi));
			push("dup pairs: across " + RW + "s", n(p => p[0].kind === "reader" && p[1].kind === "reader" && p[0].wi !== p[1].wi));
			push("dup pairs: one copy pinned, one plain", n(p => !!p[0].t.pinned !== !!p[1].t.pinned));
			push("dup pairs: notes", n(p => String(p[0].t.type || "").startsWith("note") || p[0].t.ct === "note"));
			push("items open three times or more", [...copies.values()].filter(a => a.length > 2).length);
			push("selected tab is a copy of a duplicated item", wins.reduce((a, w) => a + w.tabs.filter(t => t.sel && (copies.get(t.key) || []).length > 1).length, 0));
			const openKeys = new Set([...copies.keys()]);
			push("parked-group members open elsewhere", (s.groups || []).filter(g => g.saved).reduce((a, g) => a + (g.members || []).filter(k => openKeys.has(k)).length, 0));
		}
		push("EPUB tabs", [...mainTabs, ...readerTabs].filter(t => t.ct === "application/epub+zip").length);
		push("snapshot (HTML) tabs", [...mainTabs, ...readerTabs].filter(t => t.ct === "text/html").length);
		// A window's own document: the reader window's native tab, or with Zotero's
		// own windows the only tab of a window without a library tab.
		const ownDoc = (r, ct) => NAT ? (r.tabs.length === 1 && r.tabs[0].ct === ct) : r.tabs.some(t => t.native && t.ct === ct);
		push(RW + "s whose own document is an EPUB", docWins.filter(r => ownDoc(r, "application/epub+zip")).length);
		push(RW + "s whose own document is a snapshot", docWins.filter(r => ownDoc(r, "text/html")).length);
		if (NAT) push("pinned tabs in a second main window", mainsL.slice(1).reduce((a, m) => a + m.tabs.filter(t => t.pinned).length, 0));
		else push("pinned tabs in a managed main window", s.mains.filter(m => m.managed).reduce((a, m) => a + m.tabs.filter(t => t.pinned).length, 0));
		// Under Weavero a note opened "in its own window" becomes a single-note
		// reader deck (a reader window whose only tab is the note), so count
		// those; native zotero:note windows are listed too if any exist. With
		// Zotero's own windows: a window whose only tabs are notes.
		push("standalone note windows (note decks + native note windows)", docWins.filter(r => r.tabs.length && r.tabs.every(t => isNote(t) || t.ct === "note")).length + (s.noteWindows || []).length);
		push("items with a persisted reading position past page 1", Object.values(s.readerStates || {}).filter(x => x.pageIndex > 0).length);
		// Zotero's per-item state file carries page/scale/scroll only; a split
		// view is not persisted by Zotero for tabs, so it cannot survive a
		// restart under anyone -- listed, never essential.
		push("items with a split view (Zotero does not persist it)", Object.values(s.readerStates || {}).filter(x => x.splitType).length, false);
		push("reader sidebar open at a custom width", s.readers.filter(r => r.sb && r.sb.open && r.sb.width !== 240).length, !NAT);
		push("windows moved (x > 0)", [...s.mains, ...s.readers].filter(w => w.geom && w.geom.x != null && w.geom.x > 0).length);
		push("maximized windows", [...s.mains, ...s.readers].filter(w => w.geom && w.geom.st === 1).length);
		push("active named session", s.activeSession ? 1 : 0);
		push("saved (parked) windows", s.savedWindows || 0, false);
		push("companion plugins active", Object.values(s.plugins || {}).filter(Boolean).length, false);
		push("loaded note editors checked for link wiring", (s.noteEditors || []).length);
		c.push({ label: "focused window at quit", n: (s.focused && s.focused.kind) || "?", essential: false });
		return c;
	})();

	const verdict = FAIL.length ? "FAIL" : "PASS";
	const lines = [
		"# Restart cycle — " + verdict + " (" + new Date().toISOString() + ")",
		"",
		"Zotero " + Zotero.version + " · Weavero " + (pending.weavero || "?") + " → "
			+ ((Zotero.Weavero && Zotero.Weavero.plugin && Zotero.Weavero.plugin._version) || "?")
			+ " · mode " + pending.mode + (O.restarts > 1 ? " · quick restarts ×" + O.restarts : ""),
		"Before: " + before.mains.length + " main + " + before.readers.length + " reader window(s), "
			+ before.mains.reduce((a, m) => a + m.tabs.length, 0) + " + " + before.readers.reduce((a, r) => a + r.tabs.length, 0) + " tabs.",
		"Timing: " + J(timing),
		"",
		"## FAIL (" + FAIL.length + ")", ...FAIL.map(s => "- " + s),
		"", "## WARN (" + WARN.length + ")", ...WARN.map(s => "- " + s),
		"", "## OK (" + OK.length + ")", ...OK.map(s => "- " + s),
		"", "## COVERAGE of the before-workspace (" + cov.filter(x => x.essential && !x.n).length + " essential element(s) MISSING)",
		...cov.map(x => "- " + x.label + ": " + x.n + (x.essential && !x.n ? "  <-- MISSING, not exercised" : "")),
		"", "Legs: " + J(pending.legs || {}),
		"", "Files: before.json, after.json in " + DIR + "; backup " + pending.backup + ".",
		"Restore trace: Debug Output filtered on [Weavero][trace]; quit-side breadcrumbs in " + PathUtils.join(dataDir, "weavero", "trace-quit.json") + ".",
	];
	await IOUtils.writeUTF8(P("report.md"), lines.join("\n") + "\n");
	try {
		// IOUtils has no append mode: read + rewrite.
		const hp = P("history.log");
		const prev = (await exists(hp)) ? await IOUtils.readUTF8(hp) : "";
		await IOUtils.writeUTF8(hp, prev + new Date().toISOString() + " " + verdict + " fail=" + FAIL.length + " warn=" + WARN.length
			+ " zotero=" + Zotero.version + " weavero=" + ((Zotero.Weavero && Zotero.Weavero.plugin && Zotero.Weavero.plugin._version) || "?") + "\n");
	} catch (e) {}
	await IOUtils.remove(pendingPath);
	Zotero._wvRestartLast = { verdict, FAIL, WARN, OK, timing };
	return lines.join("\n");
})();
