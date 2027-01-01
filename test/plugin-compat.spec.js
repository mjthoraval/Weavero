/* global describe, it, before, after, assert, Zotero, Services, ChromeUtils */

// Plugin-compat tier, phase 1: Default Attachment (PikaPei) — TESTING.md
// roadmap #6, scoped 2026-09-02. Runs ONLY under `node
// test/compat-plugins/run.js` (npm run test:compat): the launcher verifies
// the vendored XPI pins and exports WV_COMPAT_TIER=1 + WV_COMPAT_XPI_DIR.
// In a normal `npm test` this whole file self-skips — the core suite
// stays hermetic.
//
// Why this companion first: it patches Item.prototype.getBestAttachment,
// which Weavero also patches — wrapper COMPOSITION is exactly the class
// of conflict the solo-profile suite can never see. The interop was
// originally verified by installing the real plugin by hand (TESTING.md);
// this locks what that session established:
//   1. the real XPI installs and starts alongside Weavero,
//   2. its pref shape is still { "<parentID>": <attachmentID> } under
//      extensions.zotero.defaultattachment.mappings (Weavero's importer
//      depends on it),
//   3. with both wrappers live, a DA mapping governs getBestAttachment
//      (composition through BOTH wraps — the hand-found bug was a rival
//      taking the outermost slot and dropping ours),
//   4. a Weavero default (the marker tag) governs once the DA mapping is
//      cleared — our wrap is intact underneath,
//   5. 1.1.0's tag store (2026-11-28): its bundle still names the tag and
//      its two prefs, and a pick made through its own menu is an automatic
//      tag on the chosen attachment that Weavero's importer reads,
//   6. the run adds no error-console entries mentioning either plugin.


// Resolve a pinned companion XPI by NAME PREFIX, not exact filename — pin
// bumps rename the file (PINS.json is the authority), and a hardcoded name
// broke the AM phase's before-all on the 0.6.2→0.6.3 bump (2026-09-07).
async function wvCompatXpiPath(prefix) {
	const dir = Services.env.get("WV_COMPAT_XPI_DIR");
	if (!dir) throw new Error("WV_COMPAT_XPI_DIR not set");
	const kids = await IOUtils.getChildren(dir);
	const hit = kids.find(k => PathUtils.filename(k).startsWith(prefix) && k.endsWith(".xpi"));
	if (!hit) throw new Error("no pinned XPI matching " + prefix + "* in " + dir);
	return hit;
}

/** Start the companion. One whose own strict_max_version ends before this Zotero is installed but stays disabled
 *  (appDisabled; the betas ignore the maximum, a release does not): skipped, not a failure of Weavero (Zotero 11.0,
 *  2026-12-23, all four pins). */
async function wvCompatStart(ctx, addon) {
	if (addon.appDisabled) {
		Zotero.debug("[wv-test] companion " + addon.id + " " + addon.version + " does not support Zotero " + Zotero.version + ": skipped");
		ctx.skip();
	}
	if (!addon.isActive) await addon.enable();
}

describe("Weavero — plugin compat: Default Attachment (real XPI)", function () {
    // Real AddonManager installs + item writes: generous budget.
    this.timeout(60000);

    let wv, addon, parent, attA, attB;
    const DA_ID = "default-attachment@zotero-plugin";
    const DA_PREF = "extensions.zotero.defaultattachment.mappings";
    const gated = () => {
        try { return Services.env.get("WV_COMPAT_TIER") === "1"; }
        catch (e) { return false; }
    };

    before(async function () {
        if (!gated()) this.skip();
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent('!wv');

        const { AddonManager } = ChromeUtils.importESModule(
            "resource://gre/modules/AddonManager.sys.mjs");
        // Already installed from an earlier spec-file edit rerun? Reuse.
        addon = await AddonManager.getAddonByID(DA_ID);
        if (!addon) {
            const file = Zotero.File.pathToFile(
                await wvCompatXpiPath("default-attachment-"));
            const install = await AddonManager.getInstallForFile(file);
            try {
                await install.install();
            }
            catch (e) {
                // Version-blocked (strict_max 9.* on a STABLE 10 binary —
                // betas ignore max-version): a skip with a reason, not a
                // failure of Weavero.
                this.skip();
            }
            addon = await AddonManager.getAddonByID(DA_ID);
        }
        assert.isOk(addon, "companion installed");
        await wvCompatStart(this, addon);
        // Give its bootstrap a beat to patch getBestAttachment.
        await Zotero.Promise.delay(2000);

        // Fixture: parent + two file attachments where the NATIVE arbiter
        // prefers A (PDF beats snapshot in the SQL ordering).
        parent = new Zotero.Item("journalArticle");
        parent.setField("title", "WV compat fixture — default attachment");
        await parent.saveTx();
        const mkAtt = async (name, body, contentType) => {
            const p = PathUtils.join(PathUtils.tempDir, name + "-" + Date.now());
            await IOUtils.writeUTF8(p, body);
            const att = await Zotero.Attachments.importFromFile({
                file: Zotero.File.pathToFile(p), parentItemID: parent.id,
            });
            att.attachmentContentType = contentType;
            await att.saveTx();
            return att;
        };
        // Minimal-but-valid enough for import; content types set explicitly.
        attA = await mkAtt("wv-compat-a.pdf", "%PDF-1.4\n%%EOF\n", "application/pdf");
        attB = await mkAtt("wv-compat-b.txt", "plain body", "text/plain");
    });

    after(async function () {
        try { Zotero.Prefs.clear(DA_PREF, true); } catch (e) {}
        try { if (parent) await parent.eraseTx(); } catch (e) {}
        // The companion stays installed for the remainder of the run —
        // that is the point of the compat tier (core specs then execute
        // under coexistence). The temp profile is discarded afterwards.
    });

    it("companion is active alongside Weavero", function () {
        assert.isTrue(addon.isActive);
        assert.isOk(Zotero.Weavero.plugin, "Weavero alive with companion present");
    });

    it("native arbiter prefers the PDF child (fixture sanity)", async function () {
        const best = await parent.getBestAttachment();
        assert.isOk(best);
        assert.equal(best.id, attA.id);
    });

    it("a DA mapping governs getBestAttachment through BOTH wrappers", async function () {
        // Written the way DA's own UI writes it — one pref, numeric IDs.
        // If PikaPei changes this shape, THIS assert is the tripwire
        // Weavero's importer needs.
        Zotero.Prefs.set(DA_PREF, JSON.stringify({ [parent.id]: attB.id }), true);
        const best = await parent.getBestAttachment();
        assert.isOk(best, "composition returned an attachment");
        assert.equal(best.id, attB.id, "the DA pick wins while its mapping exists");
    });

    it("Weavero's default governs once the DA mapping is cleared", async function () {
        Zotero.Prefs.clear(DA_PREF, true);
        // Weavero's storage is the marker tag on the CHILD.
        attB.addTag(wv.OPEN_BY_DEFAULT_TAG || "▶️ wv-defatt");
        await attB.saveTx();
        try {
            const best = await parent.getBestAttachment();
            assert.isOk(best);
            assert.equal(best.id, attB.id, "Weavero's wrap is intact underneath");
        }
        finally {
            attB.removeTag(wv.OPEN_BY_DEFAULT_TAG || "▶️ wv-defatt");
            await attB.saveTx();
        }
    });

    // 1.1.0 (2026-10-28) stores a NEW pick as an automatic tag on the chosen
    // file attachment ("default-attach" unless renamed in its settings); the
    // pref above keeps only 1.0.0's picks. Weavero's importer reads both, so
    // the tag's name, its two prefs, its place and its type are a contract
    // too: if PikaPei changes one, these are the tripwires.
    it("source tripwire: the bundle still names its tag and the prefs that rename or switch it off", function () {
        const uri = addon.getResourceURI("content/scripts/defaultattachment.js").spec;
        const text = Zotero.File.getContentsFromURL(uri);
        assert.include(text, 'PREF_PREFIX = "extensions.zotero.defaultattachment"',
            "pref prefix renamed upstream -- Weavero's importer must follow");
        assert.include(text, "`${PREF_PREFIX}.tagName`", "tag-name pref renamed -- _wvRivalDefaultTag must follow");
        assert.include(text, "`${PREF_PREFIX}.useTag`", "tag switch pref renamed -- _wvRivalDefaultTag must follow");
        assert.include(text, 'return name || "default-attach";', "default tag name changed -- _wvRivalDefaultTag must follow");
        assert.equal(wv._wvRivalDefaultTag(), "default-attach", "Weavero reads the plugin's default tag name");
    });

    it("a pick made with its own menu is its tag on the CHILD, governs through both wrappers, and Weavero imports it", async function () {
        const win = Zotero.getMainWindow();
        const tag = "default-attach";
        Zotero.Prefs.clear(DA_PREF, true);
        // Its own state: no Weavero mark on B, whatever the case before left
        // (a pick already Weavero's is not imported, migrated would read 0).
        await wv._wvClearDefaultChild(attB);
        // Its own write path: the menu entry's command on the selected
        // attachment (Weavero only hides the entry; it stays wired).
        const mi = /** @type {any} */ (win.document.getElementById("defaultattachment-set-default-menuitem"));
        assert.isOk(mi, "its menu entry exists");
        assert.isTrue(await win.ZoteroPane.selectItem(attB.id), "B selected");
        mi.doCommand();
        // Wait for its SAVE, not its addTag. Its setDefaultAttachment adds the
        // tag before its first await (v1.1.0 default-attachment.ts 102-104),
        // inside doCommand, so attB.hasTag(tag) -- the unsaved field -- is true
        // at once, while Weavero's importer reads the database
        // (Tags.getTagItems). The row shows before the plugin's save ends
        // (queries do not wait for a transaction, db.js queryAsync), and that
        // save then reloads the item's changed data (item.js _finalizeSave), so
        // the item must also have no pending change: a mark Weavero added
        // before that reload would be dropped with it.
        const t0 = Date.now();
        let saved = false;
        while (Date.now() - t0 < 10000) {
            const tagID = Zotero.Tags.getID(tag);
            if (tagID && (await Zotero.Tags.getTagItems(attB.libraryID, tagID)).includes(attB.id)
                    && !attB.hasChanged()) {
                saved = true;
                break;
            }
            // fixed-wait: a poll bounded at 10 s whose test is async (Tags.getTagItems), which wvT.waitFor does not take.
            await Zotero.Promise.delay(200);
        }
        try {
            assert.isTrue(saved, "its tag pick reached the database within 10 s");
            const t = attB.getTags().find(x => x.tag === tag);
            assert.isOk(t, "the pick is a tag on the chosen attachment");
            assert.equal(t.type, 1, "an automatic tag");
            assert.isFalse(parent.hasTag(tag), "not on the parent");
            const map = JSON.parse(String(Zotero.Prefs.get(DA_PREF, true) || "{}"));
            assert.notProperty(map, String(parent.id), "and not in its pref");
            const best = await parent.getBestAttachment();
            assert.equal(best && best.id, attB.id, "its tag governs through both wrappers");
            const r = await wv._wvImportLegacyMappings();
            assert.isAtLeast(r.migrated, 1, "Weavero's importer reads the tag pick");
            assert.isTrue(wv._wvIsDefaultChild(attB), "Weavero's mark on the same child");
            assert.isTrue(attB.hasTag(tag), "the plugin's tag is left alone");
        }
        finally {
            try { await wv._wvClearDefaultChild(attB); } catch (e) {}
            try { if (attB.hasTag(tag)) { attB.removeTag(tag); await attB.saveTx({ skipDateModifiedUpdate: true }); } } catch (e) {}
        }
    });

    it("no error-console entries mention either plugin", function () {
        const errs = (Zotero.getErrors(true) || []).map(String);
        const hits = errs.filter(e => /weavero|defaultattachment|default-attachment/i.test(e));
        assert.deepEqual(hits, []);
    });
});

// Phase 3 (pulled forward 2026-09-02 — MJT's pick): Zotero Reading List.
// Weavero's "Read Status" filter dimension exists FOR this plugin: it
// parses the `Read_Status:` line the plugin writes into Extra, and the
// status names/icons from the plugin's own pref. Contract points, each a
// tripwire against the shapes verified in the 1.5.22 bundle:
//   * pref `extensions.zotero.zotero-reading-list.statuses-and-icons-list`
//     in `names;...|icons;...` format (their listToPrefString),
//   * Extra lines `Read_Status: <name>` (+ `Read_Status_Date: <iso>`),
//     appended the way their setItemExtraProperty does,
//   * their bundle still uses those identifiers at all (source scan via
//     the installed add-on's resource URI — fails loudly on a rename).
describe("Weavero — plugin compat: Zotero Reading List (real XPI)", function () {
    this.timeout(60000);

    let wv, addon;
    const RL_ID = "reading-list@hotmail.com";
    const gated = () => {
        try { return Services.env.get("WV_COMPAT_TIER") === "1"; }
        catch (e) { return false; }
    };

    before(async function () {
        if (!gated()) this.skip();
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._wvReadStatusOf !== "function") wvT.absent('!wv || typeof wv._wvReadStatusOf !== "function"');
        const { AddonManager } = ChromeUtils.importESModule(
            "resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID(RL_ID);
        if (!addon) {
            const file = Zotero.File.pathToFile(
                await wvCompatXpiPath("zotero-reading-list-"));
            const install = await AddonManager.getInstallForFile(file);
            await install.install();
            addon = await AddonManager.getAddonByID(RL_ID);
        }
        assert.isOk(addon, "companion installed");
        await wvCompatStart(this, addon);
        await Zotero.Promise.delay(2500);   // bootstrap + main-window hook
    });

    it("companion is active alongside Weavero", function () {
        assert.isTrue(addon.isActive);
    });

    it("source tripwire: the bundle still uses Read_Status + the statuses pref", async function () {
        const uri = addon.getResourceURI("chrome/content/scripts/zotero-reading-list.js").spec;
        // jar: URI (packed XPI) — the SYNC URL reader. The async variant
        // fails on jar: with NS_ERROR_FAILURE at nsIURI.username (its
        // channel impl assumes a host-shaped URL; measured live 2026-09-02),
        // and the plain file reader can't see inside the archive at all.
        const text = Zotero.File.getContentsFromURL(uri);
        assert.include(text, 'READ_STATUS_EXTRA_FIELD = "Read_Status"',
            "Extra field name renamed upstream — Weavero parser must follow");
        assert.include(text, '"statuses-and-icons-list"',
            "statuses pref renamed upstream — _wvReadStatuses must follow");
    });

    it("Weavero parses the statuses pref the plugin initialised", function () {
        const statuses = wv._wvReadStatuses();
        const names = statuses.map((s) => s.name);
        assert.includeMembers(names, ["New", "In Progress", "Read"],
            "default status names visible through the pref parser");
        const inProgress = statuses.find((s) => s.name === "In Progress");
        assert.equal(inProgress.icon, "📖", "icon travels with the name");
    });

    it("an Extra line written the plugin's way is read by the filter helper", async function () {
        const item = new Zotero.Item("journalArticle");
        item.setField("title", "WV compat fixture — read status");
        // EXACTLY their setItemExtraProperty output shape (append, one
        // line per field, `Name: value`).
        item.setField("extra",
            "Read_Status: In Progress\nRead_Status_Date: " + new Date().toISOString());
        await item.saveTx();
        try {
            assert.equal(wv._wvReadStatusOf(item), "In Progress");
            const bare = new Zotero.Item("journalArticle");
            bare.setField("title", "WV compat fixture — no status");
            await bare.saveTx();
            try {
                assert.equal(wv._wvReadStatusOf(bare), "", "No Status bucket");
            }
            finally { await bare.eraseTx(); }
        }
        finally { await item.eraseTx(); }
    });

    it("no error-console entries mention the plugin", function () {
        const errs = (Zotero.getErrors(true) || []).map(String);
        assert.deepEqual(errs.filter(e => /reading-list|readinglist/i.test(e)), []);
    });
});

// Phase 2: Annotation Markdown (qrkks/zotero-annotation-markdown). AM owns
// the comment display when installed; Weavero's interop contract
// (reader.ts, hardened 2026-07-17..19 against three real regressions):
//   * YIELD — no .wv-md-preview on cards AM will render (double-render
//     race: 150-card sidebar measured at p95 50ms with both passes on),
//   * but LINKIFY INSIDE — AM's markdown-it has linkify off, so bare URLs
//     in its preview are dead text unless Weavero colourises them
//     (a.wv-link-* anchors inside .annotation-markdown-rendered).
// Since AM 0.6.1/0.6.2 the bridge is EXPLICIT on AM's side too (their
// docs/en/architecture.md "Third-party Reader plugin interoperability"):
//   * AM keeps zotero://select|open|open-pdf|note links as LIVE anchors and
//     routes their clicks to Zotero.Weavero.plugin.handleZoteroURI(),
//   * AM's preview carries `annotation-markdown-weavero-link-colors` and
//     consumes --wv-link-http/-zotero/-app while `weavero.recolorAmLinks`
//     is on; Weavero only RECOLOURS those anchors (never re-wraps).
// AM 0.7.0 added a floating outline (a <nav> portal under the reader body,
// shown for the selected preview with >= 2 headings) and a scroll-target
// marker for rows taller than the sidebar viewport. Both live on the same
// sidebar Weavero decorates (sort bar, Bookmarks tab, funnel), so the cases
// below pin the coexistence rules found live on 0.7.1 (2026-09-17), all
// green again on 0.10.0 (2026-09-25).
// This locks both against the REAL plugin end-to-end in a live reader.
describe("Weavero — plugin compat: Annotation Markdown (real XPI)", function () {
    this.timeout(90000);

    let wv, addon, win, att, ann, annLong, reader;
    const AM_ID = "zotero-annotation-markdown@34028312.qq.com";
    // Zotero selects sidebar rows on the pointer/mouse path, not on a bare
    // click(); AM's link opener also keys on mousedown and treats a click
    // with detail 0 as keyboard activation. Real-mouse semantics throughout.
    const fireMouse = (el) => {
        const w = el.ownerDocument.defaultView;
        for (const t of ["pointerdown", "mousedown", "mouseup", "click"]) {
            el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, button: 0,
                buttons: (t === "mousedown" || t === "pointerdown") ? 1 : 0, detail: 1, view: w }));
        }
    };
    const cardOf = (idoc, key) => idoc.querySelector(
        "#annotationsView .annotation[data-sidebar-annotation-id=\"" + key + "\"]");
    const selectCard = async (idoc, key) => {
        const c = cardOf(idoc, key);
        if (!c) return null;
        fireMouse(c.querySelector("header") || c);
        await wvT.sleep(900);
        return c.classList.contains("selected") ? c : null;
    };
    // Preferences that shape a card (recolorAmLinks, link types) are read at
    // RENDER time; a flip shows on the next render, so reopen the reader
    // (the manual protocol's reload rule) and hand the new instance back.
    const reopenReader = async () => {
        try { if (reader && reader.tabID) win.Zotero_Tabs.close(reader.tabID); } catch (e) {}
        await wvT.sleep(800);
        await Zotero.Reader.open(att.id, null, { allowDuplicate: false });
        reader = await waitFor(
            () => Zotero.Reader._readers.find(r => r.itemID === att.id
                && r._internalReader && r._iframeWindow),
            30000, "reader (reopened)");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        try { reader._internalReader.setSidebarView("annotations"); } catch (e) {}
        const idoc = reader._iframeWindow.document;
        await waitFor(() => {
            const c = cardOf(idoc, annLong.key);
            const p = c && c.querySelector(".annotation-markdown-rendered:not([data-annotation-markdown-placeholder='true'])");
            return p && p.textContent.trim() ? p : null;
        }, 30000, "AM preview after reopen");
        return idoc;
    };
    const gated = () => {
        try { return Services.env.get("WV_COMPAT_TIER") === "1"; }
        catch (e) { return false; }
    };
    const waitFor = async (fn, ms, what) => {
        const t0 = Date.now();
        while (Date.now() - t0 < ms) {
            try { const v = fn(); if (v) return v; } catch (e) {}
            await wvT.sleep(250);
        }
        throw new Error("timeout waiting for " + what);
    };

    // Same minimal single-page PDF the reader-filter spec uses.
    function minimalPDFBytes() {
        const objs = [
            "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
            "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
            "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n",
        ];
        let body = "%PDF-1.4\n";
        const offsets = [];
        for (const o of objs) { offsets.push(body.length); body += o; }
        const xrefPos = body.length;
        let xref = "xref\n0 4\n0000000000 65535 f \n";
        for (const off of offsets) xref += String(off).padStart(10, "0") + " 00000 n \n";
        return body + xref + "trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n"
            + xrefPos + "\n%%EOF\n";
    }

    before(async function () {
        if (!gated()) this.skip();
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._wvAmActiveInDoc !== "function") wvT.absent('!wv || typeof wv._wvAmActiveInDoc !== "function"');
        win = Zotero.getMainWindow();

        const { AddonManager } = ChromeUtils.importESModule(
            "resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID(AM_ID);
        if (!addon) {
            const file = Zotero.File.pathToFile(
                await wvCompatXpiPath("zotero-annotation-markdown-"));
            const install = await AddonManager.getInstallForFile(file);
            await install.install();
            addon = await AddonManager.getAddonByID(AM_ID);
        }
        assert.isOk(addon, "companion installed");
        await wvCompatStart(this, addon);
        await wvT.sleep(2500);

        const path = PathUtils.join(PathUtils.tempDir, "wv-am-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, minimalPDFBytes());
        att = await Zotero.Attachments.importFromFile({
            file: Zotero.File.pathToFile(path) });
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID;
        a.parentID = att.id;
        a.annotationType = "highlight";
        a.annotationText = "compat fixture";
        // A bare URL (AM renders it as dead text; Weavero must rescue it)
        // plus markdown AM will style (proves AM actually rendered).
        a.annotationComment = "see https://example.org/wv-compat and **bold**";
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|000000|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await a.saveTx();
        ann = a;
        // Long comment: a zotero:// markdown link (AM >= 0.6.1 keeps it live
        // and routes it to Weavero) and five headings (AM >= 0.7.0 outline),
        // padded so the row is taller than the sidebar viewport.
        const para = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod "
            + "tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, "
            + "quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.";
        const b = /** @type {any} */ (new Zotero.Item("annotation"));
        b.libraryID = att.libraryID;
        b.parentID = att.id;
        b.annotationType = "highlight";
        b.annotationText = "compat fixture long";
        b.annotationComment = "# Introduction\n\n" + para + "\n\n## Method\n\n" + para
            + "\n\n## Results\n\n" + para + "\n\n### Details\n\n" + para
            + "\n\n## Discussion\n\n" + para
            + "\n\n[Open the attachment](zotero://select/library/items/" + att.key + ")";
        b.annotationColor = "#ffd400";
        b.annotationPageLabel = "1";
        b.annotationSortIndex = "00000|000040|00000";
        b.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 40, 60, 50]] });
        await b.saveTx();
        annLong = b;

        await Zotero.Reader.open(att.id, null, { allowDuplicate: false });
        reader = await waitFor(
            () => Zotero.Reader._readers.find(r => r.itemID === att.id
                && r._internalReader && r._iframeWindow),
            30000, "reader");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        try { reader._internalReader.setSidebarView("annotations"); } catch (e) {}
    });

    after(async function () {
        try {
            if (reader) {
                const tabID = reader.tabID;
                if (tabID) win.Zotero_Tabs.close(tabID);
            }
        } catch (e) {}
        try { if (ann) await ann.eraseTx(); } catch (e) {}
        try { if (annLong) await annLong.eraseTx(); } catch (e) {}
        try { if (att) await att.eraseTx(); } catch (e) {}
    });

    it("companion is active alongside Weavero", function () {
        assert.isTrue(addon.isActive);
    });

    it("AM renders the comment card and Weavero detects it", async function () {
        const idoc = reader._iframeWindow.document;
        const preview = await waitFor(() => {
            const el = idoc.querySelector(
                ".annotation .annotation-markdown-rendered");
            return el && el.textContent && el.textContent.trim() ? el : null;
        }, 30000, "AM preview render");
        assert.isOk(preview);
        // Its markdown actually processed (the **bold** became an element).
        assert.isOk(preview.querySelector("strong, b"),
            "markdown was rendered, not just copied");
        assert.isTrue(wv._wvAmActiveInDoc(idoc), "detection sees the real AM");
    });

    it("Weavero YIELDS the card — no double render", async function () {
        const idoc = reader._iframeWindow.document;
        // settle both passes, then assert absence (the race is exactly
        // what this guards, so give it room to happen if it is going to)
        await wvT.sleep(1500);
        const card = idoc.querySelector(".annotation .annotation-markdown-rendered")
            .closest(".annotation");
        assert.isNull(card.querySelector(".wv-md-preview"),
            "Weavero must not plant its own preview on an AM card");
    });

    it("Weavero linkifies the bare URL INSIDE the AM preview", async function () {
        const idoc = reader._iframeWindow.document;
        const link = await waitFor(() => idoc.querySelector(
            ".annotation-markdown-rendered a.wv-link-http"), 20000,
            "wv link inside AM preview");
        assert.include(String(link.getAttribute("href") || link.textContent),
            "example.org/wv-compat");
    });

    it("AM keeps the zotero:// markdown link LIVE; Weavero only recolours it", async function () {
        const idoc = reader._iframeWindow.document;
        const preview = await waitFor(() => {
            const c = cardOf(idoc, annLong.key);
            const p = c && c.querySelector(".annotation-markdown-rendered:not([data-annotation-markdown-placeholder='true'])");
            return p && p.querySelector("a[href^='zotero://']") ? p : null;
        }, 30000, "AM preview with a live zotero:// anchor");
        const anchors = [...preview.querySelectorAll("a")];
        const z = anchors.filter(a => String(a.getAttribute("href") || "").startsWith("zotero://"));
        assert.lengthOf(z, 1, "exactly one zotero anchor — no rescue duplicate");
        assert.isTrue(z[0].classList.contains("wv-am-recolored") && z[0].classList.contains("wv-link-zotero"),
            "Weavero recoloured AM's own anchor: " + z[0].className);
        assert.isFalse(z[0].classList.contains("wv-link"), "not re-wrapped as a Weavero link");
        assert.isNull(preview.querySelector("a a, .wv-link a"), "no nested anchors");
    });

    it("AM's preview carries the Weavero colour bridge and drops it when recolorAmLinks is off", async function () {
        this.timeout(120000);
        const cls = "annotation-markdown-weavero-link-colors";
        const previewIn = (idoc) => {
            const c = cardOf(idoc, annLong.key);
            return c && c.querySelector(".annotation-markdown-rendered:not([data-annotation-markdown-placeholder='true'])");
        };
        let idoc = reader._iframeWindow.document;
        assert.isTrue(previewIn(idoc).classList.contains(cls), "bridge class on with the pref on (default)");
        const zoteroAnchor = (d) => previewIn(d).querySelector("a[href^='zotero://']");
        const colourOn = idoc.defaultView.getComputedStyle(zoteroAnchor(idoc)).color;
        const wvZotero = idoc.defaultView.getComputedStyle(idoc.documentElement)
            .getPropertyValue("--wv-link-zotero").trim();
        assert.isOk(wvZotero, "Weavero exposes --wv-link-zotero on the reader document");
        try {
            Zotero.Prefs.set("weavero.recolorAmLinks", false);
            idoc = await reopenReader();
            assert.isFalse(previewIn(idoc).classList.contains(cls), "bridge class dropped after the reload");
            const a = zoteroAnchor(idoc);
            assert.isOk(a, "AM still keeps the zotero anchor live");
            assert.isFalse(a.classList.contains("wv-am-recolored"), "Weavero does not recolour either");
            assert.notEqual(idoc.defaultView.getComputedStyle(a).color, colourOn,
                "colour changes when the bridge is off");
        }
        finally {
            Zotero.Prefs.set("weavero.recolorAmLinks", true);
        }
        idoc = await reopenReader();
        assert.isTrue(previewIn(idoc).classList.contains(cls), "bridge class restored after the reload");
    });

    it("a click on AM's zotero:// anchor reaches Weavero's URI handler exactly once", async function () {
        const idoc = reader._iframeWindow.document;
        const c = cardOf(idoc, annLong.key);
        const a = c && c.querySelector(".annotation-markdown-rendered a[href^='zotero://']");
        assert.isOk(a, "anchor present");
        let calls = 0;
        const orig = wv.handleZoteroURI;
        wv.handleZoteroURI = function () { calls++; return Promise.resolve(); };
        try {
            fireMouse(a);
            await wvT.sleep(500);
        }
        finally {
            wv.handleZoteroURI = orig;
        }
        assert.equal(calls, 1, "AM's opener hands the URI to Weavero once (mousedown path); nothing else re-opens it");
    });

    it("AM's floating outline mounts for the selected long comment and hides under Weavero's Bookmarks tab", async function () {
        const idoc = reader._iframeWindow.document;
        const nav = () => idoc.querySelector("nav.annotation-markdown-outline");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        try { reader._internalReader.setSidebarView("annotations"); } catch (e) {}
        await wvT.sleep(300);
        const card = await selectCard(idoc, annLong.key);
        assert.isOk(card, "long comment card selected");
        const outline = await waitFor(nav, 10000, "AM outline nav");
        assert.isAtLeast(outline.querySelectorAll(".annotation-markdown-outline-item").length, 2);
        // Tall row: AM's scroll-target marker rides on the selected row and
        // parks it at the 2px inset even with Weavero's chrome in the sidebar.
        const scroller = [...idoc.querySelectorAll("#annotationsView, #annotationsView *")].find(
            e => /^(auto|scroll|overlay)$/.test(idoc.defaultView.getComputedStyle(e).overflowY));
        if (scroller && card.getBoundingClientRect().height > scroller.clientHeight) {
            assert.isTrue(card.hasAttribute("data-annotation-markdown-scroll-target"), "tall-row marker");
        }
        const bmTab = idoc.querySelector(".wv-bm-reader-tab");
        if (!bmTab) this.skip();   // reader bookmarks disabled in this profile
        bmTab.click();
        await waitFor(() => !nav(), 5000, "outline hidden while Weavero's Bookmarks tab is active");
        idoc.querySelector("#viewAnnotations").click();
        await waitFor(nav, 5000, "outline back on the Annotations tab");
    });

    it("in-PDF annotation popup: Weavero renders it (AM's popup rendering is off by default)", async function () {
        // The 2026-07-19 regression: AM's findCommentNodes only claims
        // comments under an annotation-row ancestor; the in-view popup has
        // none, so AM never renders it -- and Weavero yielding there left
        // the popup showing the RAW comment whenever both plugins were on.
        // Guard: with AM active, Weavero's preview must be IN the popup.
        // AM 0.9.0 added OPT-IN popup rendering (Settings -> Annotation
        // Markdown -> Reader Annotations, default off); this case runs AM
        // at its defaults. With that option on, both plugins would render
        // the popup comment -- not covered here (noted 2026-09-25, 0.10.0).
        // The popup renders only with the sidebar CLOSED, and only a
        // direct _onSetAnnotationPopup drives it reliably (synthetic
        // clicks are untrusted; reference_zotero_reader_annotation_popup).
        // Error-visibility wrapper: this reporter renders an async failure
        // whose .message is undefined (XPCOM/Xray exceptions) as a bare
        // "undefined" — stringify whatever flies (2026-09-07).
        try {
            try { reader._internalReader.toggleSidebar(false); } catch (e) {}
            await wvT.sleep(600);
            const Cu = Components.utils;
            const pv = Cu.waiveXrays(reader._internalReader._primaryView);
            const am = Cu.waiveXrays(reader._internalReader._annotationManager);
            const a = (am._annotations || []).find(x => String(x.id) === ann.key);
            assert.isOk(a, "content-side annotation object");
            // cloneInto is LOAD-BEARING: a chrome-created plain object is
            // unreadable to the content-side React code, so the popup never
            // renders and the waitFor times out (run-5 capture, 2026-09-07 —
            // the live verification always used cloneInto).
            pv._onSetAnnotationPopup(Cu.cloneInto(
                { rect: [50, 50, 200, 80], annotation: a },
                reader._iframeWindow, { cloneFunctions: false }));
            const idoc = reader._iframeWindow.document;
            const popup = await waitFor(() => {
                const el = idoc.querySelector(".annotation-popup");
                return el && el.querySelector(".comment") ? el : null;
            }, 15000, "in-view annotation popup");
            const preview = await waitFor(
                () => popup.querySelector(".wv-md-preview"), 15000,
                "Weavero preview inside the popup");
            assert.include(preview.textContent, "bold",
                "markdown rendered by WEAVERO in the popup (not raw, not yielded)");
            // AM 0.7.1: no floating outline while the sidebar is closed, even
            // when the popup's annotation is the one with headings (the 0.7.0
            // regression was exactly that: the outline showed top-left).
            const aLong = (am._annotations || []).find(x => String(x.id) === annLong.key);
            assert.isOk(aLong, "content-side long annotation");
            // Close the first popup before opening the second: with the popup
            // node reused, React swaps the comment in place and Weavero's
            // popup pass (keyed on the popup appearing) may not re-run — the
            // long-comment preview then never shows (flaked 1 in 3 runs,
            // 2026-09-17). A fresh popup is what a user gets anyway.
            pv._onSetAnnotationPopup();
            await wvT.sleep(700);
            pv._onSetAnnotationPopup(Cu.cloneInto(
                { rect: [50, 50, 200, 80], annotation: aLong },
                reader._iframeWindow, { cloneFunctions: false }));
            await waitFor(() => {
                const el = idoc.querySelector(".annotation-popup .wv-md-preview");
                return el && /Introduction/.test(el.textContent) ? el : null;
            }, 20000, "Weavero preview of the long comment in the popup");
            await wvT.sleep(800);
            assert.isNull(idoc.querySelector("nav.annotation-markdown-outline"),
                "no AM outline for the in-view popup");
        }
        catch (/** @type {any} */ e) {
            // The reporter prints NO message for failures (verified run 3) —
            // self-report to a repo-local file, the live-suite discipline.
            const msg = "[popup spec] " + String(e)
                + (e && e.stack ? " @ " + String(e.stack).split("\n").slice(0, 3).join(" | ") : "");
            try {
                const xdir = Services.env.get("WV_COMPAT_XPI_DIR");
                if (xdir) {
                    await IOUtils.writeUTF8(PathUtils.join(PathUtils.parent(xdir), "last-errors.log"),
                        new Date().toISOString() + " " + msg + "\n", { mode: "appendOrCreate" });
                }
            } catch (e2) {}
            throw new Error(msg);
        }
        finally {
            try { Components.utils.waiveXrays(reader._internalReader._primaryView)._onSetAnnotationPopup(); } catch (e) {}
            try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        }
    });

    it("no error-console entries mention the plugin", function () {
        const errs = (Zotero.getErrors(true) || []).map(String);
        assert.deepEqual(errs.filter(e => /annotation-markdown/i.test(e)), []);
    });
});

// Phase 4: Better Notes (windingwind/zotero-better-notes) — the big one.
// Automatable subset of docs/bn-compat-testing.md; the tab-group-across-
// RESTART check stays MANUAL there (the harness has no restart primitive).
// Contracts:
//   * BN boots alongside Weavero (5.5MB bundle, ztoolkit, its own editor
//     instrumentation),
//   * ROUTING tripwire — BN registers the `zotero://note` protocol
//     extension that Weavero's note-link click routing hands off to
//     (click swallow -> handleZoteroURI -> BN's in-process doAction;
//     bn-compat-testing.md §1). If BN stops registering it, note links
//     break and this fails loudly,
//   * EDITOR coexistence (the issue-#37 family) — Weavero's ProseMirror
//     decoration plugin still injects and decorates inside an editor BN
//     has also instrumented, and the stored note HTML stays untouched,
//   * clean console for BN.
describe("Weavero — plugin compat: Better Notes (real XPI)", function () {
    this.timeout(120000);

    let wv, addon, win, doc, note;
    const BN_ID = "Knowledge4Zotero@windingwind.com";
    const NEEDLE = "wv-bn-compat-needle";
    const TOUR_PREF = "extensions.zotero.Knowledge4Zotero.latestTourVersion";
    const gated = () => {
        try { return Services.env.get("WV_COMPAT_TIER") === "1"; }
        catch (e) { return false; }
    };
    const waitFor = async (fn, ms, what) => {
        const t0 = Date.now();
        while (Date.now() - t0 < ms) {
            try { const v = fn(); if (v) return v; } catch (e) {}
            await wvT.sleep(400);
        }
        throw new Error("timeout waiting for " + what);
    };

    function editorDoc() {
        for (const ne of doc.querySelectorAll("note-editor")) {
            const f = ne.querySelector("iframe#editor-view");
            const d = f && f.contentDocument;
            if (d && d.querySelector(".ProseMirror")
                && (d.body.textContent || "").includes(NEEDLE)) {
                return d;
            }
        }
        return null;
    }

    before(async function () {
        if (!gated()) this.skip();
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._processNoteEditors !== "function") wvT.absent('!wv || typeof wv._processNoteEditors !== "function"');
        win = Zotero.getMainWindow();
        doc = win.document;

        const { AddonManager } = ChromeUtils.importESModule(
            "resource://gre/modules/AddonManager.sys.mjs");
        // Better Notes opens its user guide at its first start: on Zotero 10 a
        // full-window mask (#guide-panel-mask, z-index 9999) over the main
        // window, so every later spec that asks what is on screen hit the mask
        // (40 split-view reds, 2026-12-19). 1 = the guide was shown
        // (LATEST_TOUR_VERSION in its userGuide.ts, 3.3.6).
        Zotero.Prefs.set(TOUR_PREF, 1, true);
        addon = await AddonManager.getAddonByID(BN_ID);
        if (!addon) {
            const file = Zotero.File.pathToFile(
                await wvCompatXpiPath("better-notes-"));
            const install = await AddonManager.getInstallForFile(file);
            await install.install();
            addon = await AddonManager.getAddonByID(BN_ID);
        }
        assert.isOk(addon, "companion installed");
        await wvCompatStart(this, addon);
        // BN's bootstrap is heavy (ztoolkit, editor hooks, protocol
        // registration) — wait for the ROUTING footprint rather than a
        // blind delay.
        await waitFor(() => {
            const h = /** @type {any} */ (
                Services.io.getProtocolHandler("zotero").wrappedJSObject);
            return h && h._extensions && h._extensions["zotero://note"];
        }, 30000, "BN zotero://note protocol registration");
    });

    after(async function () {
        if (note) { try { await note.eraseTx(); } catch (e) {} }
    });

    it("companion is active alongside Weavero", function () {
        assert.isTrue(addon.isActive);
        assert.isOk(Zotero.Weavero.plugin, "Weavero alive with BN present");
    });

    it("its first-run guide does not cover the window", async function () {
        // The guide is drawn a moment after the start: watch, not one look.
        for (let t = 0; t < 5000; t += 250) {
            assert.isNull(doc.getElementById("guide-panel-mask"),
                "Better Notes' guide mask is over the main window after " + t + " ms");
            // fixed-wait: a watch for an ABSENCE over 5 s (the guide is drawn a moment after the start); no state to wait for
            await wvT.sleep(250);
        }
    });

    it("routing tripwire: BN registers the zotero://note protocol extension", function () {
        const h = /** @type {any} */ (
            Services.io.getProtocolHandler("zotero").wrappedJSObject);
        assert.property(h._extensions, "zotero://note",
            "Weavero's note-link click routing hands off to this extension");
    });

    it("Weavero decorations land inside a BN-instrumented editor; stored HTML untouched", async function () {
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        const html = '<div data-schema-version="9"><p>' + NEEDLE
            + " https://example.com/bn-compat and"
            + " zotero://select/library/items/ABCD1234</p></div>";
        note.setNote(html);
        await note.saveTx();
        await win.ZoteroPane.selectItem(note.id);
        const edoc = await waitFor(() => {
            try { wv._processNoteEditors(); } catch (e) {}
            const d = editorDoc();
            return d && d.querySelectorAll(".wv-note-linkified").length >= 2 ? d : null;
        }, 60000, "decorations in the BN-instrumented editor");
        assert.isAtLeast(
            edoc.querySelectorAll(".wv-note-linkified.wv-link-http").length, 1);
        assert.isAtLeast(
            edoc.querySelectorAll(".wv-note-linkified.wv-link-zotero").length, 1);
        const storedItem = Zotero.Items.get(note.id);
        if (!storedItem) throw new Error("note item vanished");
        const stored = storedItem.getNote();
        assert.notInclude(stored, "wv-note-linkified",
            "decoration is display-only even with BN's editor hooks live");
        assert.notInclude(stored, "<a ", "no injected anchors");
    });

    // BN #1579 (brunocurjuric, 2026-08-24/26; reproduced 2026-11-03 on BN
    // 3.3.3): with BN's to-do lists ("[ ]" / "[x]" list items) in a note,
    // Weavero <= 0.19.1 made every edit throw ("this.members[r] is
    // undefined") -- nothing saved, BN's magic key dead -- EVEN WITHOUT a
    // URL: BN's task decorations plus any Weavero set take
    // DecorationGroup.from's mixing branch. Fixed by the issue-#37 `members`
    // shim (v0.19.2). The fold arrows (note-nav.ts) make Weavero decorate
    // nearly every note with a heading, so this mix is now the normal case.
    // Fails on the pre-fix code: the edit never reaches the saved note.
    for (const withUrl of [true, false]) {
        it("an edit saves in a note with BN to-do items " + (withUrl ? "and a URL" : "and no URL") + ", fold arrows included", async function () {
            const tag = NEEDLE + (withUrl ? "-todo-url" : "-todo");
            const n = new Zotero.Item("note");
            n.libraryID = Zotero.Libraries.userLibraryID;
            n.setNote('<div data-schema-version="9"><h1>' + tag + "</h1>"
                + "<ul><li><p>[ ] task one</p></li><li><p>[x] task two</p></li></ul>"
                + "<h2>Sub</h2><p>" + (withUrl ? "see https://example.com/bn1579" : "no link here") + "</p></div>");
            await n.saveTx();
            const errs0 = (Zotero.getErrors(true) || []).length;
            try {
                await wvT.withPref("Knowledge4Zotero.editor.useTaskList", true, async () => {
                    await win.ZoteroPane.selectItem(n.id);
                    const ed = await waitFor(() => {
                        try { wv._processNoteEditors(); } catch (e) {}
                        for (const ne of doc.querySelectorAll("note-editor")) {
                            const f = ne.querySelector("iframe#editor-view");
                            const d = f && f.contentDocument;
                            if (!d || !ne.item || ne.item.id !== n.id || !d.querySelector(".ProseMirror")) continue;
                            if (!d.querySelector(".wv-fold-toggle")) continue;
                            if (withUrl && !d.querySelector(".wv-note-linkified")) continue;
                            if (!d.querySelector(".bn-task-item, input[type=checkbox]")) continue;
                            return { ne, f, d };
                        }
                        return null;
                    }, 60000, "BN to-do items + Weavero decorations in one editor");
                    const view = ed.f.contentWindow.wrappedJSObject._currentEditorInstance._editorCore.view;
                    view.dispatch(view.state.tr.insertText("Z", view.state.doc.content.size - 2));
                    const saved = await waitFor(() => /** @type {any} */ (Zotero.Items.get(n.id)).getNote().includes("Z"), 15000, "the edit saved");
                    assert.isOk(saved);
                    // Folding works in the same editor.
                    const h = ed.d.querySelector(".ProseMirror h1");
                    h.querySelector(".wv-fold-toggle").dispatchEvent(new ed.d.defaultView.MouseEvent("mousedown",
                        Components.utils.cloneInto({ bubbles: true, cancelable: true, button: 0 }, ed.d.defaultView)));
                    await waitFor(() => ed.d.querySelector(".wv-fold-hidden"), 5000, "the fold");
                });
                const errs = (Zotero.getErrors(true) || []).slice(errs0).map(String);
                assert.deepEqual(errs.filter(e => /members|eq\b|localsInner/.test(e)), [], "no DecorationGroup errors");
            }
            finally { try { await n.eraseTx(); } catch (e) {} }
        });
    }

    // MJT 2026-11-04: "Replace the left pane of BN completely when the Weavero
    // note outline is active." The real pane, in a real note tab; the setting
    // gives it back. Hidden, never removed: Better Notes keeps its state.
    // Opening a BN note tab logs its own "note2.isNote is not a function" and
    // a Security Error on treeView.html in this runner, with the pane never
    // hidden too (a run with the setting off from the start, dev.14): the
    // error-console check below names them, and they are not this feature's.
    it("Weavero's outline replaces BN's left pane in a note tab; the setting gives it back", async function () {
        const n = new Zotero.Item("note");
        n.libraryID = Zotero.Libraries.userLibraryID;
        n.setNote('<div data-schema-version="9"><h1>' + NEEDLE + " pane</h1><p>a</p><h2>Second</h2><p>b</p></div>");
        await n.saveTx({ skipSelect: true });
        const Z = win.Zotero_Tabs;
        let tabID = null;
        try {
            await win.ZoteroPane.openNote(n.id, { openInWindow: false });
            tabID = Z.selectedID;
            const el = doc.getElementById(tabID);
            const pane = await waitFor(() => el.querySelector("#bn-outline-container"), 30000, "BN's pane in the note tab");
            const split = el.querySelector("#bn-outline-splitter");
            assert.isOk(split, "and its splitter");
            const f = await waitFor(() => {
                try { wv._processNoteEditors(); } catch (e) {}
                const x = el.querySelector("iframe#editor-view"), d = x && x.contentDocument;
                return d && d.querySelector(".wv-nn-outline-toggle") && d.querySelector(".bn-link-creator") ? x : null;
            }, 30000, "both plugins' toolbar buttons");
            const d = f.contentDocument, w = d.defaultView;
            const shown = (v, e) => v.getComputedStyle(e).display !== "none";
            assert.isFalse(shown(win, pane), "BN's pane replaced");
            assert.isFalse(shown(win, split), "its splitter too");
            assert.isOk(el.querySelector(".wv-note-outline-row"), "Weavero's outline in its place");
            const bnToggle = d.querySelector(".bn-toggle-left-pane");
            if (bnToggle) assert.isFalse(shown(w, bnToggle), "BN's toggle gone with its pane");
            assert.isBelow(d.querySelector(".wv-nn-outline-toggle").getBoundingClientRect().left,
                d.querySelector(".bn-link-creator").getBoundingClientRect().left, "Toggle Outline first in the toolbar");
            await wvT.withPref("weavero.noteOutline", false, async () => {
                await waitFor(() => shown(win, pane), 5000, "BN's pane back with the setting off");
                assert.isTrue(shown(win, split), "and its splitter");
                // Not just its box: the way back is a working outline, loaded
                // though the pane was hidden from the tab's first moment.
                await waitFor(() => {
                    const fr = pane.querySelector("iframe"), cd = fr && fr.contentDocument;
                    return cd && cd.readyState === "complete" && /treeView\.html$/.test(String(cd.location.href)) && cd.body.childElementCount > 0;
                }, 15000, "BN's own outline loaded in its pane");
            });
            await waitFor(() => !shown(win, pane), 5000, "replaced again with the setting on");
        }
        finally {
            try { if (tabID) Z.close(tabID); } catch (e) {}
            await n.eraseTx();
        }
    });

    it("no error-console entries mention Better Notes", function () {
        const errs = (Zotero.getErrors(true) || []).map(String);
        // Better Notes 3.3.6's own two, at the opening of its note tab, with Weavero's outline off too (above).
        const own = [/Security Error: Content at moz-nullprincipal:\S+ may not load or link to chrome:\/\/betternotes\/content\/treeView\.html/,
            /TypeError: note2\.isNote is not a function.*BetterNotes\.js/];
        assert.deepEqual(
            errs.filter(e => /Knowledge4Zotero|better.?notes/i.test(e) && !own.some(re => re.test(e))), []);
    });
});
