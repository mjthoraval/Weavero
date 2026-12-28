/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Recently Closed (MJT 2026-12-13 11:49, "C + B" in one slice, following Zotero
// PR #5188 / issue #4597; plan work/browsing-history-plan-2026-12-12.md §3):
//   - what Zotero keeps for its own reopen (Zotero 11: Zotero.Session's
//     addClosedWindow) and Weavero's closed stack (reader windows, groups) land in
//     one list kept in <data dir>/weavero/recently-closed.json;
//   - an entry taken elsewhere (Zotero's takeLastClosed, Ctrl+Shift+T's stack)
//     leaves the list; one reopened from the list leaves Weavero's stack;
//   - cap 25 (PR #5188), newest first, no record while quitting;
//   - B: View > Recently Closed Windows at the end of View after a separator,
//     disabled when empty (PR #5188), one entry per window, groups left out;
//   - C: a "Recently Closed" section of List All Tabs, right above Saved Windows.
// Test profiles only: nothing here touches a library (the entries' payloads are
// stand-ins; the reopen paths are stubbed where they would open a window).

describe("Weavero — Recently Closed (list, View menu, List All Tabs section)", function () {
	this.timeout(30000);
	let wv, win, doc, savedEntries;

	const fire = (type, target) => {
		const ev = doc.createEvent("Event");
		ev.initEvent(type, true, true);
		target.dispatchEvent(ev);
	};
	const entries = () => wv._wvRcDoc.entries;
	// Zotero 11's session API (no zotero-types entry yet).
	const zSession = () => /** @type {any} */ (Zotero).Session;
	// Swap a plugin method for `fn`, run `body`, restore.
	const withStub = async (name, fn, body) => {
		const own = Object.prototype.hasOwnProperty.call(wv, name);
		const orig = wv[name];
		wv[name] = fn;
		try { await body(); }
		finally { if (own) wv[name] = orig; else delete wv[name]; }
	};
	const addEntry = (over) => wv._wvRcAdd(over.kind || "reader", over.name || "", over.tabs || [], over.payload || { stack: { kind: "readerWindow", tabs: [] } });

	before(async function () {
		wv = Zotero.Weavero && Zotero.Weavero.plugin;
		if (!wv) wvT.absent("!wv");
		for (const m of ["_wvRcLoad", "_wvRcAdd", "_wvRcReopen", "_wvRcShown", "_wvRecentlyClosedMenuSection", "_wvRcInit", "_wvRcTeardown", "_wvClosedReopenEntry"]) {
			if (typeof wv[m] !== "function") wvT.method("plugin." + m);
		}
		win = Zotero.getMainWindow();
		doc = win.document;
		await wv._wvRcLoad();
		savedEntries = entries().slice();
		wv._wvRcDoc.entries = [];
	});

	after(async () => {
		if (wv && wv._wvRcDoc) {
			wv._wvRcDoc.entries = savedEntries || [];
			await wv._wvRcPersist();
		}
	});

	it("the store is loaded and each start is a new run", () => {
		assert.isAtLeast(wv._wvRcDoc.run, 1);
		assert.isTrue(wv._wvRcLoaded);
	});

	// safe140 (2026-12-22): an older Weavero wrote its own reading of a newer one's file over it.
	it("a newer Weavero's file is left as it is: this session's list is kept in memory", async () => {
		const path = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "recently-closed.json");
		const keep = { p: wv._wvRcInitP, doc: wv._wvRcDoc, loaded: wv._wvRcLoaded, ro: wv._wvRcReadOnly };
		await wv._wvRcPersist();
		const mine = await IOUtils.readUTF8(path);
		const toast = () => wvT.win().document.getElementById("wv-closed-unsaved-toast");
		const newer = JSON.stringify({ version: 2, run: 7, entries: [], windows: [{ id: "made-up" }] });
		try {
			await IOUtils.writeUTF8(path, newer);
			Object.assign(wv, { _wvRcInitP: null, _wvRcDoc: null, _wvRcLoaded: false, _wvRcReadOnly: false });
			await wv._wvRcLoad();
			const e = addEntry({ name: "Spec newer" });
			await wv._wvRcPersist();
			assert.isOk(entries().find((x) => x.id === e.id), "in the list all the same");
			assert.equal(await IOUtils.readUTF8(path), newer, "the file as the newer Weavero wrote it");
			const t = toast();
			assert.ok(t, "said: " + JSON.stringify([...(wv._wvUnsavedTold || [])]));
			assert.include(t.textContent, "newer version of Weavero");
		}
		finally {
			const t = toast();
			if (t) t.click();
			if (wv._wvUnsavedTold) wv._wvUnsavedTold.delete("closed");
			Object.assign(wv, { _wvRcInitP: keep.p, _wvRcDoc: keep.doc, _wvRcLoaded: keep.loaded, _wvRcReadOnly: keep.ro });
			await IOUtils.writeUTF8(path, mine);
		}
	});

	it("an entry is written to weavero/recently-closed.json", async () => {
		const e = addEntry({ name: "Spec window" });
		const path = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "recently-closed.json");
		// A loop of our own: wvT.waitFor does not await an async predicate (it took
		// the first read's promise as truthy and returned before the write landed,
		// red on Zotero 10 and 11, 2026-12-20).
		const has = async () => {
			try { return (await IOUtils.readUTF8(path)).includes(e.id); }
			catch (err) { return false; }
		};
		const b = wvT.budget(5000);
		let ok = await has();
		while (!ok && !b.over()) { await wvT.sleep(50); ok = await has(); }
		assert.ok(ok, "the entry's id is in the store file");
	});

	it("capped at 25, the newest kept (Zotero PR #5188)", () => {
		wv._wvRcDoc.entries = [];
		for (let i = 0; i < 30; i++) addEntry({ name: "W" + i });
		assert.equal(entries().length, 25);
		assert.equal(entries()[entries().length - 1].name, "W29");
		wv._wvRcDoc.entries = [];
	});

	it("Weavero's closed stack feeds the list with the same object; Ctrl+Shift+T's take removes it", () => {
		wv._wvRcDoc.entries = [];
		const item = { libraryID: Zotero.Libraries.userLibraryID, itemKey: "AAAAAAAA" };
		const stackEntry = { kind: "group", groupID: "wv-spec-rc", name: "Spec group", color: "blue", members: [item] };
		const stackBefore = (wv._wvClosedStack || []).slice();
		try {
			wv._wvClosedPush(stackEntry);
			const hit = entries().find((e) => e.stack === stackEntry);
			assert.ok(hit, "recorded from the stack push");
			assert.equal(hit.kind, "group");
			// Taken by Ctrl+Shift+T (tabs.ts _wvClosedReopenLast calls this hook).
			wv._wvRcForgetPayload(stackEntry);
			assert.notOk(entries().find((e) => e.stack === stackEntry), "gone from the list");
		}
		finally { wv._wvClosedStack = stackBefore; }
	});

	it("reopened from the list: leaves the list AND Weavero's stack", async () => {
		wv._wvRcDoc.entries = [];
		const stackEntry = { kind: "readerWindow", tabs: [{ itemID: 999999991 }], groupIds: [] };
		const stackBefore = (wv._wvClosedStack || []).slice();
		wv._wvClosedStack = stackBefore.concat([stackEntry]);
		try {
			const e = addEntry({ payload: { stack: stackEntry } });
			const seen = [];
			await withStub("_wvClosedReopenEntry", (top) => { seen.push(top); return true; }, async () => {
				assert.isTrue(await wv._wvRcReopen(e.id, win));
			});
			assert.deepEqual(seen, [stackEntry], "reopened through the stack's own path");
			assert.notInclude(wv._wvClosedStack, stackEntry, "Ctrl+Shift+T will not bring it twice");
			assert.notOk(entries().find((x) => x.id === e.id), "it left the list");
		}
		finally { wv._wvClosedStack = stackBefore; }
	});

	// safe140 (review140 area 4, minor, 2026-12-22): on Zotero 10 the entry leaves the list once the window is ready, seconds later.
	it("pressed again while its window is on its way: one window", async () => {
		wv._wvRcDoc.entries = [];
		const e = addEntry({ payload: { saved: { kind: "main", tabs: [{ type: "library", title: "My Library", data: {} }] } } });
		let starts = 0;
		const waiting = [];
		const onItsWay = (v) => new Promise((r) => { waiting.push(() => r(v)); });
		const pressTwice = async () => {
			const first = wv._wvRcReopen(e.id, win);
			assert.isOk(await wvT.waitFor(() => starts || null, 3000, 20), "fixture: the window is on its way");
			const second = wv._wvRcReopen(e.id, win);
			await wvT.sleep(100);   // fixed-wait: the second press has read the list by then.
			for (const ready of waiting) ready();
			assert.isTrue(await first);
			assert.isFalse(await second, "nothing more to open");
		};
		// Zotero 11 opens such a window through its own restore, Zotero 10 through Weavero's spawn.
		if (wvT.nativeWindows()) await withStub("_wvOpenStoredWindow", () => { starts++; return onItsWay({}); }, pressTwice);
		else {
			await withStub("_wvSpawnMainWindowStart", () => { starts++; return { win: null }; }, async () => {
				await withStub("_wvSavedMainDress", () => onItsWay(null), pressTwice);
			});
		}
		assert.strictEqual(starts, 1);
		assert.notOk(entries().find((x) => x.id === e.id), "it left the list");
	});

	it("Zotero 11: what Zotero keeps for its reopen is recorded; its takeLastClosed removes it", function () {
		const S = zSession();
		if (!(S && typeof S.addClosedWindow === "function")) this.skip(); // Zotero 10: no Zotero list of closed windows
		wv._wvRcDoc.entries = [];
		const state = { type: "pane", tabs: [{ type: "library", title: "My Library", data: {} }] };
		S.addClosedWindow(state);
		const taken = S.getLastClosed && S.getLastClosed();
		const kept = taken && taken.window;
		assert.deepEqual(JSON.parse(JSON.stringify(kept)), state, "Zotero kept it");
		assert.notStrictEqual(kept, state, "as a copy: the closing window's own object keeps the window in memory");
		assert.ok(entries().find((e) => e.zState === kept), "Weavero recorded the very object Zotero keeps");
		S.takeLastClosed();
		assert.lengthOf(entries(), 0, "Zotero's take removed ours too");
	});

	it("nothing is recorded while quitting", function () {
		const S = zSession();
		if (!(S && typeof S.addClosedWindow === "function")) this.skip(); // Zotero 10: the managed-window path reads the same flag
		wv._wvRcDoc.entries = [];
		const was = wv._wvQuitting;
		wv._wvQuitting = true;
		const state = { type: "pane", tabs: [{ type: "library", title: "L", data: {} }] };
		try {
			S.addClosedWindow(state);
			assert.lengthOf(entries(), 0);
		}
		finally {
			wv._wvQuitting = was;
			S.takeLastClosed();
		}
	});

	it("B: View > Recently Closed Windows sits at the end of View after a separator, disabled when empty", function () {
		if (!(Zotero.MenuManager && typeof Zotero.MenuManager.registerMenu === "function")) this.skip(); // no MenuManager on this Zotero
		const popup = doc.getElementById("menu_viewPopup");
		assert.ok(popup, "View popup");
		wv._wvRcDoc.entries = [];
		fire("popupshowing", popup);
		try {
			const menu = popup.querySelector(':scope > [data-wv-menubar="recently-closed"]');
			assert.ok(menu, "the submenu is there");
			assert.equal(menu.localName, "menu");
			const prev = menu.previousElementSibling;
			assert.ok(prev && prev.localName === "menuseparator", "a separator before it (PR #5188)");
			assert.ok(menu.disabled || menu.hasAttribute("disabled"), "disabled while the list is empty");
			// MenuManager sets the l10n id; Fluent writes the label later.
			assert.equal(menu.getAttribute("data-l10n-id"), "weavero-menu-view-recently-closed-windows");
		}
		finally { fire("popuphidden", popup); }
	});

	// Zotero 11.0-beta.14 adds the reader windows' menus to a main window's menu bar while a reader tab is selected:
	// two of them (G-20261222-2). Zotero's own fill is called as its View menu calls it (standalone.js
	// onUpdateCustomMenus). Red before the fix on that Zotero; Zotero 10 never showed two.
	it("B: once in a reader tab's View menu, with one separator", function () {
		const MM = /** @type {any} */ (Zotero).MenuManager;
		if (!(MM && typeof MM.updateMenuPopup === "function")) this.skip(); // no MenuManager on this Zotero
		const popup = doc.getElementById("menu_viewPopup");
		const ev = doc.createEvent("Event");
		ev.initEvent("popupshowing", true, true);
		const fill = (tabType, tabSubType) => MM.updateMenuPopup(popup, "main/menubar/view", {
			event: ev, tabType, tabSubType, tabID: "wv-test", getContext: () => ({ items: [], tabType, tabSubType }),
		});
		const shown = (what) => Array.from(popup.querySelectorAll(':scope > [data-wv-menubar="' + what + '"]')).filter((el) => !el.hidden);
		try {
			fill("reader", "pdf");
			assert.lengthOf(shown("recently-closed"), 1, "one submenu in a reader tab");
			assert.lengthOf(shown("recently-closed-sep"), 1, "one separator");
			// Zotero 11: `reader/menubar/*` is deprecated and there is no reader window left to serve, so no second
			// copy is made, hidden or not (align-deprecated 2). Zotero 10 still needs it, in its reader windows.
			if (Zotero.Weavero.lib.wvNativeWindows()) {
				assert.lengthOf(Array.from(popup.querySelectorAll(':scope > [data-wv-menubar^="recently-closed"]')), 2, "one submenu and its separator, no hidden copy");
			}
			fill("library", undefined);
			assert.lengthOf(shown("recently-closed"), 1, "one in the library tab");
		}
		finally { fire("popuphidden", popup); }
	});

	// Zotero 11 deprecates the reader/menubar targets (menuManager.js) and has no reader windows.
	it("B: registered for reader windows on Zotero 10 only", function () {
		if (!(Zotero.MenuManager && typeof Zotero.MenuManager.registerMenu === "function")) this.skip(); // no MenuManager on this Zotero
		assert.lengthOf(wv._wvRcMenuIDs, wvT.nativeWindows() ? 1 : 2);
	});

	it("C: a document's row opens in the list's own window, not the focused one", () => {
		const calls = [];
		const own = { ZoteroPane: { openNote: (id, o) => calls.push(["note", id, o.openInWindow]) } };
		const panel = { ownerDocument: { defaultView: own } };
		const item = wvT.win().ZoteroPane && Zotero.Items;
		const get = item.get, open = Zotero.Reader.open;
		const hadGet = Object.prototype.hasOwnProperty.call(item, "get"), hadOpen = Object.prototype.hasOwnProperty.call(Zotero.Reader, "open");
		const e = { id: "rc-row", kind: "reader", closedAt: 1, run: 1, name: "W", stack: {},
			tabs: [{ itemID: 999999981, title: "A note", isNote: true }, { itemID: 999999982, title: "A file", isNote: false }] };
		/** @type {any} */ (item).get = (id) => (Number(id) >= 999999981 ? { id, getDisplayTitle: () => "T" } : get.call(item, id));
		/** @type {any} */ (Zotero.Reader).open = (id, _loc, o) => { calls.push(["file", id, o.window === own, o.allowDuplicate]); };
		try { for (const row of wv._wvRcSection(e, "My Library", panel).tabs) row.onClick(); }
		finally {
			if (hadGet) item.get = get; else delete (/** @type {any} */ (item)).get;
			if (hadOpen) Zotero.Reader.open = open; else delete (/** @type {any} */ (Zotero.Reader)).open;
		}
		assert.deepEqual(calls, [["note", 999999981, false], ["file", 999999982, true, true]]);
	});

	it("B: one entry per window, newest first; groups only in List All Tabs", function () {
		if (!(Zotero.MenuManager && typeof Zotero.MenuManager.registerMenu === "function")) this.skip(); // no MenuManager on this Zotero
		wv._wvRcDoc.entries = [];
		const live = wv._wvClosedEntryLive;
		wv._wvClosedEntryLive = () => true;
		try {
			addEntry({ name: "Older reader window" });
			addEntry({ kind: "group", name: "A group", payload: { stack: { kind: "group" } } });
			const newest = addEntry({ name: "Newest reader window" });
			entries()[entries().length - 1].closedAt += 1;
			const popup = doc.getElementById("menu_viewPopup");
			fire("popupshowing", popup);
			try {
				const menu = popup.querySelector(':scope > [data-wv-menubar="recently-closed"]');
				assert.notOk(menu.disabled, "enabled with entries");
				const sub = menu.querySelector(":scope > menupopup");
				fire("popupshowing", sub);
				const shown = Array.from(sub.querySelectorAll(":scope > menuitem")).filter((el) => !el.hidden);
				const labels = shown.map((el) => el.getAttribute("label"));
				assert.deepEqual(labels.slice(0, 2), ["Newest reader window", "Older reader window"]);
				assert.notInclude(labels, "A group", "a group is not a window");
				assert.equal(shown[0].dataset.wvRcId, newest.id);
				fire("popuphidden", sub);
			}
			finally { fire("popuphidden", popup); }
		}
		finally { wv._wvClosedEntryLive = live; wv._wvRcDoc.entries = []; }
	});

	it("B: an entry's command reopens it (the stored menu data, as menubar-window-entries.spec.js)", async () => {
		const view = wv._wvRcMenus && wv._wvRcMenus.view;
		if (!view) wvT.absent("plugin._wvRcMenus.view");
		const slot0 = view[1].menus[0];
		const el = doc.createXULElement("menuitem");
		el.dataset.wvRcId = "rc-spec-id";
		const seen = [];
		await withStub("_wvRcReopen", (id) => { seen.push(id); return Promise.resolve(true); }, async () => {
			slot0.onCommand(null, { menuElem: el });
		});
		assert.deepEqual(seen, ["rc-spec-id"]);
	});

	it("C: the section of List All Tabs comes right above Saved Windows", () => {
		wv._wvRcDoc.entries = [];
		const live = wv._wvClosedEntryLive;
		wv._wvClosedEntryLive = () => true;
		// A stand-in panel with the list the sections render into.
		const panel = doc.createXULElement("panel");
		const list = doc.createElement("div");
		list.id = "zotero-tabs-menu-list";
		panel.appendChild(list);
		const savedHolder = doc.createElement("div");
		savedHolder.className = "wv-savedwin-holder";
		list.appendChild(savedHolder);
		doc.documentElement.appendChild(panel);
		try {
			addEntry({ name: "Closed reader window" });
			wv._wvRecentlyClosedMenuSection(panel);
			const holder = list.querySelector("#wv-rc-holder");
			assert.ok(holder, "the section is drawn");
			assert.strictEqual(holder.nextElementSibling, savedHolder, "right above Saved Windows");
			assert.equal(holder.querySelector(".wv-rc-sechdr").textContent, Zotero.Weavero.lib.wvStr("weavero-recently-closed-header"));
			assert.equal(holder.querySelectorAll(".wv-rc-scope").length, 1, "one box per entry");
			assert.ok(holder.querySelector(".wv-rc-scope .wv-savedwin-reopen"), "↗ reopens");
			// Rebuilt, never doubled.
			wv._wvRecentlyClosedMenuSection(panel);
			assert.equal(list.querySelectorAll("#wv-rc-holder").length, 1);
			// Empty list: no section.
			wv._wvRcDoc.entries = [];
			wv._wvRecentlyClosedMenuSection(panel);
			assert.notOk(list.querySelector("#wv-rc-holder"));
		}
		finally {
			wv._wvClosedEntryLive = live;
			panel.remove();
			wv._wvRcDoc.entries = [];
		}
	});

	it("a disable gives Zotero.Session's members back; init wraps them again", function () {
		const S = zSession();
		if (!(S && typeof S.addClosedWindow === "function")) this.skip(); // Zotero 10: no session wraps
		wv._wvRcTeardown();
		try {
			wv._wvRcDoc.entries = [];
			const state = { type: "pane", tabs: [{ type: "library", title: "L", data: {} }] };
			S.addClosedWindow(state);
			assert.lengthOf(entries(), 0, "no record once torn down");
			assert.strictEqual(S.getLastClosed().window, state, "and Zotero keeps what it is given, as without Weavero");
			const tabs = [{ index: 1, data: {}, title: "T", type: "reader" }];
			S.addClosedTabs("wv-rc", tabs);
			assert.strictEqual(S.takeLastClosed().tabs, tabs, "closed tabs too");
			S.takeLastClosed();
		}
		finally { wv._wvRcInit(); }
		const state2 = { type: "pane", tabs: [{ type: "library", title: "L", data: {} }] };
		S.addClosedWindow(state2);
		assert.ok(entries().find((e) => e.zState === S.getLastClosed().window), "recorded again after init");
		S.takeLastClosed();
	});
});
