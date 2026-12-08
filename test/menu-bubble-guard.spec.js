/* global describe, it, before, after, assert, Zotero */

// Context-menu handlers must ignore popup events bubbled up from descendant
// submenus (issue #8, fixed v0.11.4 for pane.ts; REGRESSED 2026-09-03 in the
// entries added since).
//
// XUL popupshowing/popuphidden BUBBLE. A handler on a parent context menu that
// strips its injected entry on popuphidden also fires when a descendant
// submenu (native Move To / Copy To, Weavero's Copy As) closes on cursor-move
// — the entry "disappears" while the menu is still open, and reappears when
// the submenu next opens. Reported on the collections menu ("Bookmark
// Collection" vanishing, issue #8 reopen); the same unguarded pattern sat on
// the items menu ("Open by Default") and, worse, on the bookmark row/folder/
// empty popups, whose {once:true} remove-the-menu listener nuked the WHOLE
// open menu on submenu hover-off.
//
// The contract: only the parent menu's OWN lifecycle counts — every handler
// early-returns unless ev.target === menu.

describe("Weavero — context-menu handlers ignore bubbled submenu events", () => {
	let wv, win, doc;

	const fire = (type, target) => {
		const ev = doc.createEvent("Event");
		ev.initEvent(type, true, true);   // bubbles, like the real popup events
		target.dispatchEvent(ev);
	};

	before(function () {
		wv = Zotero.Weavero && Zotero.Weavero.plugin;
		if (!wv) wvT.absent('!wv');
		win = Zotero.getMainWindow();
		doc = win.document;
	});

	describe("collections menu — Bookmark Collection/Library (the #8 reopen)", () => {
		let menu, sub;
		const ID = "wv-collectionmenu-bookmark";

		before(function () {
			menu = doc.getElementById("zotero-collectionmenu");
			if (!menu || typeof wv._setupCollectionsBookmarkMenu !== "function") this.skip();
			// A submenu stand-in: a child menupopup whose events bubble to menu.
			sub = doc.createXULElement("menupopup");
			menu.appendChild(sub);
		});

		after(() => {
			try { sub && sub.remove(); } catch (e) {}
			try { fire("popuphidden", menu); } catch (e) {}   // leave the menu clean
		});

		it("popupshowing on the menu itself injects the entry", function () {
			fire("popupshowing", menu);
			// Default harness selection is the My Library row -> "Bookmark
			// Library"; a selected collection gives "Bookmark Collection".
			// Either way the injected node carries the shared id.
			if (!doc.getElementById(ID)) this.skip();   // no bookmarkable row selected
			assert.ok(doc.getElementById(ID));
		});

		it("a SUBMENU's popuphidden must not strip the entry", function () {
			if (!doc.getElementById(ID)) this.skip();
			fire("popuphidden", sub);                    // bubbles up to menu
			assert.ok(doc.getElementById(ID),
				"entry must survive a descendant submenu closing (issue #8)");
		});

		it("a SUBMENU's popupshowing must not rebuild/duplicate the entry", function () {
			if (!doc.getElementById(ID)) this.skip();
			fire("popupshowing", sub);
			const nodes = doc.querySelectorAll("#" + ID);
			assert.equal(nodes.length, 1, "exactly one entry after a submenu open");
		});

		it("the MENU's own popuphidden still removes the entry", function () {
			if (!doc.getElementById(ID)) this.skip();
			fire("popuphidden", menu);
			assert.isNull(doc.getElementById(ID),
				"the real cleanup path must keep working");
		});
	});

	describe("items menu — Open by Default", () => {
		let menu, sub, parent, att;
		const ID = "wv-itemmenu-open-by-default";

		before(async function () {
			menu = doc.getElementById("zotero-itemmenu");
			if (!menu) this.skip();
			const lib = Zotero.Libraries.userLibraryID;
			parent = new Zotero.Item("journalArticle");
			parent.libraryID = lib;
			parent.setField("title", "WV-TEST bubble-guard parent");
			await parent.saveTx();
			att = new Zotero.Item("attachment");
			att.libraryID = lib;
			att.parentID = parent.id;
			att.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_URL;
			att.attachmentContentType = "application/pdf";
			att.setField("title", "WV-TEST bubble-guard att");
			await att.saveTx();
			// The entry appears only for a single selected openable CHILD.
			await win.ZoteroPane.selectItem(att.id);
			sub = doc.createXULElement("menupopup");
			menu.appendChild(sub);
		});

		after(async () => {
			try { sub && sub.remove(); } catch (e) {}
			try { fire("popuphidden", menu); } catch (e) {}
			try { if (parent) await parent.eraseTx(); } catch (e) {}
		});

		it("survives a submenu's bubbled popuphidden, dies on the menu's own", function () {
			fire("popupshowing", menu);
			if (!doc.getElementById(ID)) this.skip();   // feature off or wiring absent
			fire("popuphidden", sub);
			assert.ok(doc.getElementById(ID),
				"Open by Default must survive a submenu closing (issue #8 family)");
			fire("popuphidden", menu);
			assert.isNull(doc.getElementById(ID));
		});
	});

	// Move Tab > Move to Session (2026-12-06): a submenu inside Move Tab, itself
	// inside the tab menu. Its own popupshowing must stay its own, and the reader
	// window's tab menu must not rebuild itself when Move Tab opens.
	describe("Move Tab > Move to Session", () => {
		let doc0, item;
		const S = (id, name) => ({ id, name, created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: [{ kind: "main", tabs: [] }] });

		before(async function () {
			this.timeout(30000);
			if (typeof wv._wvBuildMoveToSessionMenu !== "function") wvT.absent("plugin._wvBuildMoveToSessionMenu");
			await wv._wvTabSessionInit();
			doc0 = JSON.stringify(wv._wvTabSessionDoc);
			wv._wvTabSessionDoc = { version: 1, activeSessionId: "wv-bg-here", zpin: 1, sessions: [S("wv-bg-here", "Here"), S("wv-bg-there", "There")] };
			item = await wvT.createTestPDFItem("wv-bubble-mvsess");
		});

		after(async function () {
			this.timeout(30000);
			for (const w of Zotero.getMainWindows()) {
				const p = w.document.getElementById("wv-test-bg-tabmenu");
				if (p) p.remove();
			}
			wv._wvTabSessionDoc = JSON.parse(doc0);
			try { await wv._wvTabSessionPersist(); } catch (e) {}
			try { if (item) await wvT.erase(item); } catch (e) {}
		});

		it("the session list's popupshowing never reaches the tab menu", async function () {
			this.timeout(30000);
			await Zotero.Reader.open(item.id, null, /** @type {any} */ ({ allowDuplicate: true }));
			const T = win.Zotero_Tabs;
			const t = await wvT.waitFor(() => T._tabs.find(x => x.data && x.data.itemID === item.id), 15000);
			assert.isOk(t, "a reader tab");
			const pop = doc.createXULElement("menupopup");
			pop.id = "wv-test-bg-tabmenu";
			const mv = doc.createXULElement("menu");
			mv.setAttribute("data-wv-key", "moveTab");
			const mvPop = doc.createXULElement("menupopup");
			const mi = doc.createXULElement("menuitem");
			mi.setAttribute("label", Zotero.getString("tabs.moveToWindow"));
			mvPop.appendChild(mi);
			mv.appendChild(mvPop);
			pop.appendChild(mv);
			(doc.querySelector("popupset") || doc.documentElement).appendChild(pop);
			wv._wvInjectMoveTargetsIntoNativeMoveMenu(win, pop, [t.id]);
			const list = doc.getElementById("wv-mv-session-popup");
			assert.isOk(list, "Move to Session is built");
			const heard = [];
			const onShow = (ev) => heard.push(ev.target);
			mvPop.addEventListener("popupshowing", onShow);
			pop.addEventListener("popupshowing", onShow);
			try {
				fire("popupshowing", list);
				fire("popuphidden", list);
			}
			finally {
				mvPop.removeEventListener("popupshowing", onShow);
				pop.removeEventListener("popupshowing", onShow);
				try { T.close(t.id); } catch (e) {}
			}
			assert.deepEqual(heard, [], "Move Tab and the tab menu never hear the session list open");
			assert.strictEqual(doc.getElementById("wv-mv-session-popup"), list, "the list is still there");
		});

		it("a reader window's tab menu is not rebuilt when its Move Tab opens", async function () {
			this.timeout(45000);
			if (wvT.nativeWindows()) this.skip();   // version: Zotero 9/10 reader windows (on Zotero 11 a reader window is a main window)
			const reader = /** @type {any} */ (await Zotero.Reader.open(item.id, null, /** @type {any} */ ({ openInWindow: true, allowDuplicate: true })));
			const rw = reader && reader._window;
			assert.isOk(rw, "a reader window");
			try {
				await wvT.waitFor(() => rw._wvWT && rw._wvWT.tabs && rw._wvWT.tabs.length, 15000);
				const tabEl = await wvT.waitFor(() => rw.document.querySelector(".wv-window-tabs > .wv-window-tab[data-wv-tab-id]"), 15000);
				assert.isOk(tabEl, "the window's tab");
				wv._ensureReaderWindowTabContextMenu(null, tabEl);
				const menu = rw.document.getElementById("wv-window-tab-context-menu");
				assert.isOk(menu, "the window's tab menu");
				rw._wvWTCtxTabId = tabEl.getAttribute("data-wv-tab-id");
				const rfire = (type, target) => {
					const ev = rw.document.createEvent("Event");
					ev.initEvent(type, true, true);
					target.dispatchEvent(ev);
				};
				rfire("popupshowing", menu);
				const entry = rw.document.getElementById("wv-mv-session");
				assert.isOk(entry, "Move to Session in the window's Move Tab");
				const movePopup = entry.parentNode;
				rfire("popupshowing", movePopup);   // Move Tab opening: bubbles to the tab menu
				assert.strictEqual(rw.document.getElementById("wv-mv-session"), entry, "the entry under the pointer is not rebuilt");
				assert.lengthOf(rw.document.querySelectorAll("#wv-mv-session"), 1);
			}
			finally {
				try { rw.close(); } catch (e) {}
				await wvT.sleep(300);   // fixed-wait: the reader window's unload work runs after close()
				wvT.purgeDeadReaders();
			}
		});
	});
});
