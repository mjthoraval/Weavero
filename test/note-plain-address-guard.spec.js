// Addresses kept as plain text in a note (issue #90, links140): what the
// review of 2026-12-18 found in src/modules/plain-addrs.ts, one test each.
// R1 a press on Zotero's link popup, then the note left within a second;
// R2 the popup's Set button; R3 a store of a newer format; R4 a damaged one;
// R5 an address holding a parenthesis (DOIs); R6 an address partly in bold;
// R7 pushes while the store loads; R8 a write that fails. The gestures' own specs:
// note-plain-address.spec.js, note-plain-address-popup.spec.js.

describe("Weavero — addresses kept as plain text: the store and the unlinks (#90)", function () {
	const P = (k) => "weavero." + k;
	const NEEDLE = "WV-PLAIN-ADDR-GUARD";
	const A = "https://example.com/ga";
	const B = "https://example.com/gb";
	const S = "https://example.com/gset";
	const DOI = "https://doi.org/10.1016/S0022-1120(99)00123-4";
	const DOI_CUT = "https://doi.org/10.1016/S0022-1120(99";   // as found, and kept, until 2026-12-23
	const M = "https://example.com/mixed-";
	const HTML = '<div data-schema-version="9">'
		+ "<p>" + NEEDLE + " plain " + A + " end.</p>"
		+ '<p>One: <a href="' + A + '">' + A + "</a></p>"
		+ '<p>Two: <a href="' + B + '">' + B + "</a></p>"
		+ '<p>Set: <a href="' + S + '">' + S + "</a></p>"
		+ '<p>Doi: <a href="' + DOI + '">' + DOI + "</a></p>"
		+ '<p>Mixed: <a href="' + M + 'bold">' + M + '</a><strong><a href="' + M + 'bold">bold</a></strong></p>'
		+ "</div>";
	const EMPTY = '{"version":1,"notes":{}}';
	let wv, win, note = null, other = null, file = "", fileBak = null;
	const prefBak = {};

	const editor = () => {
		for (const ne of win.document.querySelectorAll("note-editor")) {
			const fr = ne.querySelector("iframe#editor-view") || ne.querySelector("iframe");
			const d = fr && fr.contentDocument;
			if (d && d.querySelector(".ProseMirror") && (d.body.textContent || "").includes(NEEDLE)) return { ne, fr, d };
		}
		return null;
	};
	const linkTo = (href) => editor().d.querySelector('.ProseMirror a[href="' + href + '"]');
	const spans = (href) => [...editor().d.querySelectorAll(".wv-note-linkified")].filter((s) => s.getAttribute("data-wv-href") === href);
	/** The store read again from a file holding `text`, as a start does. */
	const loadFile = async (text) => {
		await wv._wvPaFlush();
		await IOUtils.writeUTF8(file, text);
		wv._wvPa = null;
		wv._wvPaLoading = null;
		wv._wvPaReadOnly = false;
		await wv._wvPaLoad();
		wv._refreshNoteLinkifyRegex();
	};
	/** A press on a button of Zotero's own link popup in editor `e`. */
	const popupPress = (e, frame) => {
		const pop = e.d.createElement("div");
		pop.className = "popup link-popup";
		const btn = e.d.createElement("button");
		pop.append(btn);
		e.d.body.append(pop);
		try { wv._wvPaPopupPress({ target: btn }, e.ne, frame || e.fr); }
		finally { pop.remove(); }
	};
	const lastCheck = () => wvT.sleep(1600);   // fixed-wait: the press's second check (1200 ms)

	before(async function () {
		this.timeout(60000);
		wv = Zotero.Weavero && Zotero.Weavero.plugin;
		if (!wv) wvT.absent("plugin");
		win = Zotero.getMainWindow();
		file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "plain-addresses.json");
		await wv._wvPaLoad();
		await wv._wvPaFlush();
		fileBak = await IOUtils.readUTF8(file);
		for (const k of ["enableLinksAndRelations", "enableNotes", "enableInlineUrls"]) {
			prefBak[k] = Zotero.Prefs.get(P(k));
			Zotero.Prefs.set(P(k), true);
		}
		other = new Zotero.Item("note");
		other.libraryID = Zotero.Libraries.userLibraryID;
		other.setNote("<p>another note, no link in it</p>");
		await other.saveTx();
		note = new Zotero.Item("note");
		note.libraryID = Zotero.Libraries.userLibraryID;
		note.setNote(HTML);
		await note.saveTx();
		await win.ZoteroPane.selectItem(note.id);
		const got = await wvT.waitFor(() => {
			try { wv._processNoteEditors(); } catch (e) {}
			return editor() && spans(A).length ? true : null;
		}, 45000, 300);
		expect(got, "fixture: the note's address is decorated").to.be.ok;
	});

	beforeEach(async function () {
		await loadFile(EMPTY);
	});

	after(async function () {
		this.timeout(20000);
		for (const k of Object.keys(prefBak)) {
			if (prefBak[k] === undefined) Zotero.Prefs.clear(P(k));
			else Zotero.Prefs.set(P(k), prefBak[k]);
		}
		if (fileBak !== null) { try { await loadFile(fileBak); } catch (e) {} }
		await wvT.sleep(1500);   // fixed-wait: the editor's save debounce (tests.md)
		for (const n of [note, other]) { if (n) { try { await n.eraseTx(); } catch (e) {} } }
	});

	it("R3: a file of a newer format is read, shown and never written over", async function () {
		const text = JSON.stringify({ version: 2, notes: { ["u:" + note.key]: [{ a: A, scope: "first" }] }, rules: ["x"] });
		await loadFile(text);
		expect(wv._wvPaList(note), "its choices are read").to.deep.equal([A]);
		wv._wvPaSet(note, [B], true, "menu");
		await wv._wvPaFlush();
		expect(await IOUtils.readUTF8(file), "the newer file is kept as it is").to.equal(text);
	});

	it("R3: a choice that cannot be saved says so, once; a newer file and an unreadable one in their own words", async function () {
		const toast = () => win.document.getElementById("wv-pa-unsaved-toast");
		if (toast()) toast().remove();   // the case before changed a newer file's note: it said so too
		try {
			for (const { text, want } of [{ text: JSON.stringify({ version: 2, notes: {} }), want: /newer version/ }, { text: null, want: /could not read/ }]) {
				await loadFile(text === null ? EMPTY : text);
				if (text === null) wv._wvPaReadOnly = true;   // as after a read refused by a lock (lib/plain-addrs.ts)
				wv._wvUnsavedTold = null;
				expect(toast(), "nothing before a change").to.equal(null);
				wv._wvPaSet(note, [B], true, "menu");
				expect(toast(), "the first change says so").to.be.ok;
				expect(toast().textContent).to.match(want).and.to.include("not saved");
				toast().click();
				expect(await wvT.waitFor(() => (toast() ? null : true), 5000, 50), "a click closes it").to.be.ok;
				wv._wvPaSet(note, [B], false, "menu");
				expect(toast(), "said once").to.equal(null);
			}
			wv._wvUnsavedTold = null;
			await loadFile(EMPTY);
			wv._wvPaSet(note, [B], true, "menu");
			expect(toast(), "a file that is saved: no message").to.equal(null);
		}
		finally { wv._wvUnsavedTold = null; const t = toast(); if (t) t.remove(); }
	});

	it("R8: a choice whose write fails is said by itself, once; the write that carries it closes the notice (noterev141d)", async function () {
		this.timeout(30000);
		const toast = () => win.document.getElementById("wv-pa-unsaved-toast"), tmp = file + ".tmp";
		wv._wvUnsavedTold = null;
		try {
			await IOUtils.makeDirectory(tmp, { ignoreExisting: true });   // the write's own temporary file cannot be made
			wv._wvPaSet(note, [B], true, "menu");   // no flush: the save's own timer
			expect(await wvT.waitFor(() => (toast() ? true : null), 10000, 50), "said").to.be.ok;
			expect(toast().textContent).to.include("Keep as Plain Text").and.to.include("could not save");
			await IOUtils.remove(tmp, { recursive: true });
			wv._wvPaSet(note, [S], true, "menu");
			expect(await wvT.waitFor(() => (toast() ? null : true), 10000, 50), "closed").to.be.ok;
			const saved = JSON.parse(await IOUtils.readUTF8(file)).notes["u:" + note.key];
			expect(saved.map((x) => x.a), "both choices in the file").to.deep.equal([B, S]);
		}
		finally {
			await IOUtils.remove(tmp, { recursive: true, ignoreAbsent: true });
			wv._wvUnsavedTold = null;
			const t = toast(); if (t) t.remove();
		}
	});

	it("R4: a damaged entry costs only itself", async function () {
		await loadFile(JSON.stringify({ version: 1, notes: {
			["u:" + note.key]: [null, "x", { a: 5 }, { a: A, t: "", by: "menu" }], "u:ZZZZZZZZ": "oops",
		} }));
		expect(wv._wvPaList(note), "the good entry is read").to.deep.equal([A]);
		expect(wv._wvPaSet(note, [B], true, "menu"), "a new choice is taken").to.equal(1);
		await wv._wvPaFlush();
		const saved = JSON.parse(await IOUtils.readUTF8(file)).notes["u:" + note.key];
		expect(saved.map((x) => x.a), "both in the file").to.deep.equal([A, B]);
	});

	it("R4: a file whose notes are a list still keeps a new choice on disk", async function () {
		await loadFile('{"version":1,"notes":[]}');
		wv._wvPaSet(note, [B], true, "menu");
		await wv._wvPaFlush();
		const notes = JSON.parse(await IOUtils.readUTF8(file)).notes;
		expect((notes["u:" + note.key] || []).map((x) => x.a)).to.deep.equal([B]);
	});

	it("R7: pushes made while the store loads re-decorate the editors once", async function () {
		const e = editor();
		const doc = wv._wvPa;
		let done = () => {}, n = 0;
		wv._refreshNoteLinkifyRegex = () => { n++; };
		try {
			wv._wvPa = null;
			wv._wvPaLoading = new Promise((r) => { done = () => { wv._wvPa = doc; r(doc); }; });
			for (let i = 0; i < 5; i++) wv._wvPaPush(e.fr);
			done();
			await wvT.sleep(50);   // fixed-wait: the pushes' continuations
			expect(n).to.equal(1);
		}
		finally { delete wv._refreshNoteLinkifyRegex; wv._wvPa = doc; }
	});

	it("R2: Set in Zotero's popup (a new address for the link) is no unlink", async function () {
		this.timeout(20000);
		const e = editor();
		popupPress(e);
		const ctx = wv._getNoteEditorLinkPlugin(e.d);
		expect(wv._positionCursorInLink(ctx.view, linkTo(S))).to.be.ok;
		ctx.link.setURL(S + "-new");
		expect(await wvT.waitFor(() => linkTo(S + "-new") || null, 5000, 50), "fixture: the link leads to the new address").to.be.ok;
		await lastCheck();
		expect(wv._wvPaList(note), "nothing recorded").to.deep.equal([]);
	});

	it("R5: an unlinked address holding a parenthesis stays plain", async function () {
		this.timeout(20000);
		wv._unlinkNoteLink(linkTo(DOI), editor().d);
		expect(await wvT.waitFor(() => !linkTo(DOI) || null, 5000, 50), "fixture: unlinked").to.be.ok;
		await wvT.sleep(300);   // fixed-wait: a wrong decoration gets the time to show
		expect(spans(DOI).length + spans(DOI_CUT).length, "no part of it clickable").to.equal(0);
		expect(wv._wvPaList(note), "kept whole").to.deep.equal([DOI]);
	});

	it("R5: a choice saved in the cut form still holds, and Make Clickable takes it away", async function () {
		this.timeout(20000);
		const deco = () => spans(DOI).length + spans(DOI_CUT).length;
		expect(linkTo(DOI), "fixture: unlinked by the case before").to.equal(null);
		expect(await wvT.waitFor(() => (deco() === 1 ? true : null), 5000, 50), "no choice: clickable").to.be.ok;
		expect(spans(DOI).length, "the whole address").to.equal(1);
		await loadFile(JSON.stringify({ version: 1, notes: { ["u:" + note.key]: [{ a: DOI_CUT, t: "", by: "unlink" }] } }));
		expect(await wvT.waitFor(() => (deco() === 0 ? true : null), 5000, 50), "the earlier choice holds").to.be.ok;
		expect(wv._wvPaAddrs(editor().fr, { mode: "all" }).filter((x) => x.a === DOI), "the menu offers Make Clickable").to.have.length(1).and.to.have.nested.property("[0].plain", true);
		expect(wv._wvPaSet(note, [DOI], true, "menu"), "kept already").to.equal(0);
		expect(wv._wvPaSet(note, [DOI], false, "menu")).to.equal(1);
		expect(wv._wvPaList(note)).to.deep.equal([]);
		expect(await wvT.waitFor(() => (spans(DOI).length === 1 ? true : null), 5000, 50), "clickable again").to.be.ok;
	});

	it("R6: an address partly in bold, unlinked in Zotero's popup, stays plain", async function () {
		this.timeout(20000);
		const e = editor();
		popupPress(e);
		const ctx = wv._getNoteEditorLinkPlugin(e.d);
		expect(wv._positionCursorInLink(ctx.view, linkTo(M + "bold"))).to.be.ok;
		ctx.link.removeURL();
		expect(await wvT.waitFor(() => !linkTo(M + "bold") || null, 5000, 50), "fixture: unlinked").to.be.ok;
		await lastCheck();
		expect(spans(M).length, "its first part is not clickable").to.equal(0);
	});

	it("R1: a press in the popup, then the editor closed: no link of the note is taken for unlinked", async function () {
		this.timeout(20000);
		const e = editor();
		const frame = { gone: false, get contentWindow() { return this.gone ? null : e.fr.contentWindow; } };
		popupPress(e, frame);
		frame.gone = true;
		await lastCheck();
		expect(wv._wvPaList(note)).to.deep.equal([]);
	});

	it("R1: a press in the popup, then another note shown in the same pane: nothing recorded", async function () {
		this.timeout(30000);
		popupPress(editor());
		await win.ZoteroPane.selectItem(other.id);
		await lastCheck();
		expect(editor(), "fixture: the pane shows the other note").to.equal(null);
		expect(wv._wvPaList(note)).to.deep.equal([]);
	});
});
