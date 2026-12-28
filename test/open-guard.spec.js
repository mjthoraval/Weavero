/* global describe, it, before, after, afterEach, assert, Zotero, wvT, IOUtils, PathUtils */

// A link, a row or a card opens a file only when that is safe (security
// review 2026-11-22): a file Zotero's reader shows opens as before; a file the
// system would run (a program, a script, a shortcut) is never opened from a
// link; any other file Zotero cannot show opens only after the user confirms
// with its real name in front of them. A link names an item by its KEY: a
// local item number never opens a file or a note (Zotero's own handler takes
// keys only; a number is the select link's legacy form). A paper with no file
// of its own opens its web page, never another kind of URL.
//
// Nothing here opens anything on the test machine: Zotero.FileHandlers.open,
// Zotero.launchFile, Zotero.launchURL and ZoteroPane.viewAttachment are
// recorders for the duration of each test, and the confirmation is answered
// by the test.

describe("Weavero — links open files only when that is safe", function () {
    this.timeout(60000);
    let wv, zp, created = [], files = [], calls, asked, answer;
    let orig = {};

    const mkFile = async (name, body) => {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-open-guard-" + Date.now() + "-" + Math.floor(Math.random() * 1e6));
        await IOUtils.makeDirectory(dir);
        const path = PathUtils.join(dir, name);
        await IOUtils.writeUTF8(path, body || "WV-TEST");
        files.push(dir);
        return path;
    };
    const mkAttachment = async (name, contentType, parentItemID) => {
        const path = await mkFile(name);
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID });
        if (contentType) { att.attachmentContentType = contentType; await att.saveTx(); }
        created.push(att);
        return att;
    };
    const mkItem = async (fields) => {
        const it = new Zotero.Item("journalArticle");
        it.setField("title", "WV-TEST open guard");
        for (const k of Object.keys(fields || {})) it.setField(k, fields[k]);
        await it.saveTx();
        created.push(it);
        return it;
    };
    const opened = (fn) => calls.filter((c) => c.fn === fn);

    before(function () {
        wv = wvT.plugin();
        if (!wv || typeof wv.handleZoteroURI !== "function") wvT.absent("plugin.handleZoteroURI");
        zp = Zotero.getMainWindow().ZoteroPane;
        orig = {
            fhOpen: Zotero.FileHandlers.open,
            launchFile: Zotero.launchFile,
            launchURL: Zotero.launchURL,
            viewAttachment: zp.viewAttachment,
        };
    });

    const install = () => {
        calls = [];
        asked = [];
        answer = false;
        Zotero.FileHandlers.open = async (item, params) => { calls.push({ fn: "FileHandlers.open", id: item && item.id, params }); return true; };
        Zotero.launchFile = (p) => { calls.push({ fn: "launchFile", path: p }); };
        Zotero.launchURL = (u) => { calls.push({ fn: "launchURL", url: u }); };
        zp.viewAttachment = async (id) => { calls.push({ fn: "viewAttachment", id }); };
        wv._wvAskOpenExternal = (_win, name) => { asked.push(name); return answer; };
    };

    afterEach(() => {
        Zotero.FileHandlers.open = orig.fhOpen;
        Zotero.launchFile = orig.launchFile;
        Zotero.launchURL = orig.launchURL;
        zp.viewAttachment = orig.viewAttachment;
        delete wv._wvAskOpenExternal;
    });

    after(async () => {
        for (const it of created.reverse()) { try { await it.eraseTx(); } catch (e) {} }
        for (const d of files) { try { await IOUtils.remove(d, { recursive: true }); } catch (e) {} }
    });

    it("a program attached to an item is never opened from a link, and nothing is asked", async () => {
        const att = await mkAttachment("Supplementary data.exe", "application/octet-stream");
        assert.notOk(att.attachmentReaderType, "no reader for it");
        install();
        await wv.handleZoteroURI("zotero://open/library/items/" + att.key);
        assert.lengthOf(opened("FileHandlers.open"), 0, "not handed to Zotero's file opener");
        assert.lengthOf(opened("launchFile"), 0, "not launched");
        assert.lengthOf(asked, 0, "refused outright, no question");
        for (const name of ["Data.pdf.bat", "notes.hta", "setup.msi", "readme.js", "shortcut.url", "run.ps1"]) {
            const a2 = await mkAttachment(name, "application/octet-stream");
            install();
            await wv.handleZoteroURI("zotero://open/library/items/" + a2.key);
            assert.lengthOf(opened("FileHandlers.open"), 0, name + " not opened");
            assert.lengthOf(asked, 0, name + ": refused, not asked");
        }
        // Trailing dots and spaces are dropped by Windows: the same file to it.
        const lib = wvT.lib();
        assert.isOk(lib && typeof lib.wvIsRunnableFile === "function", "the rule is published for the suite");
        for (const name of ["link.lnk.", "run.ps1 ", "RUN.EXE", "a.b.c.vbs", "x.desktop", "x.command", "x.sh"]) {
            assert.isTrue(lib.wvIsRunnableFile(name), name);
        }
        for (const name of ["paper.pdf", "data.csv", "figure.png", "report.docx", "noext", "archive.zip"]) {
            assert.isFalse(lib.wvIsRunnableFile(name), name);
        }
    });

    // W15 (Ubuntu hands-on, 2026-11-24): the name rule cannot see a script
    // without an extension. MJT 2026-11-24, "Bit + program content": off
    // Windows a file with the executable bit AND a program's start ("#!",
    // ELF, Mach-O, universal binary) or no extension is a program whatever
    // its name; the bit alone is not (NTFS / exFAT drives mounted with every
    // file +x). On Windows (where the extension decides and the bit is not
    // read) the rule is switched on and isExecutable() plays the Unix bit for
    // the marked files; the content is real bytes on disk everywhere.
    it("an attachment marked executable is refused when it has no extension or starts like a program; else, and unmarked, it is asked about", async () => {
        const att = await mkAttachment("run-me", "application/octet-stream");
        const p = String(await att.getFilePathAsync());
        const script = await mkAttachment("notes.txt", "text/plain");
        const ps = String(await script.getFilePathAsync());
        await IOUtils.writeUTF8(ps, "#!/bin/sh\necho never run\n");
        const doc = await mkAttachment("report.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        const pd = String(await doc.getFilePathAsync());
        await IOUtils.write(pd, new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]));
        const plain = await mkAttachment("read-me", "application/octet-stream");
        const pp = String(await plain.getFilePathAsync());
        const marked = new Set([p, ps, pd]);
        const origPTF = Zotero.File.pathToFile;
        if (!Zotero.isWin) {
            for (const x of marked) await IOUtils.setPermissions(x, 0o755);
            await IOUtils.setPermissions(pp, 0o644);
        }
        else {
            wv._wvExecBitApplies = () => true;
            Zotero.File.pathToFile = function (x) {
                const f = origPTF.call(Zotero.File, x);
                if (!marked.has(String(x))) return f;
                return /** @type {any} */ ({ path: f.path, exists: () => f.exists(), isDirectory: () => f.isDirectory(), isExecutable: () => true });
            };
        }
        try {
            for (const { a, why } of [{ a: att, why: "no extension" }, { a: script, why: "a #! start under a .txt name" }]) {
                install();
                answer = true;
                await wv.handleZoteroURI("zotero://open/library/items/" + a.key);
                assert.lengthOf(asked, 0, why + ": refused outright, no question (on 1.2.3-hotfix.1 it was asked)");
                assert.lengthOf(opened("FileHandlers.open"), 0, why + ": not handed to Zotero's file opener");
                assert.lengthOf(opened("launchFile"), 0, why + ": not launched");
            }
            install();
            answer = false;
            await wv.handleZoteroURI("zotero://open/library/items/" + doc.key);
            assert.deepEqual(asked, ["report.docx"], "a marked document that does not start like a program is asked about (on 1.2.3-hotfix.2 the bit alone refused it)");
            install();
            answer = false;
            await wv.handleZoteroURI("zotero://open/library/items/" + plain.key);
            assert.deepEqual(asked, ["read-me"], "an unmarked file without an extension is asked about, as before");
        }
        finally {
            Zotero.File.pathToFile = origPTF;
            delete wv._wvExecBitApplies;
        }
    });

    it("another file Zotero cannot show opens only once the user confirms, with its real name", async () => {
        const att = await mkAttachment("Table S1.csv", "text/csv");
        install();
        answer = false;
        await wv.handleZoteroURI("zotero://open/library/items/" + att.key);
        assert.deepEqual(asked, ["Table S1.csv"], "asked once, with the file's own name");
        assert.lengthOf(opened("FileHandlers.open"), 0, "Cancel opens nothing");
        install();
        answer = true;
        await wv.handleZoteroURI("zotero://open/library/items/" + att.key);
        assert.lengthOf(asked, 1);
        assert.lengthOf(opened("FileHandlers.open"), 1, "Open hands it to Zotero's opener");
        assert.strictEqual(opened("FileHandlers.open")[0].id, att.id);
    });

    it("a modified open (a new window) goes through the same check", async () => {
        const att = await mkAttachment("macro.vbs", "application/octet-stream");
        install();
        await wv.handleZoteroURI("zotero://open/library/items/" + att.key, { where: "window" });
        assert.lengthOf(opened("FileHandlers.open"), 0);
        assert.lengthOf(opened("launchFile"), 0);
    });

    it("a PDF opens in Zotero's reader as before, without a question", async () => {
        const att = await wvT.createTestPDFItem("wv-open-guard");
        created.push(att);
        assert.strictEqual(att.attachmentReaderType, "pdf");
        install();
        await wv.handleZoteroURI("zotero://open/library/items/" + att.key);
        assert.lengthOf(asked, 0, "nothing asked");
        assert.lengthOf(opened("FileHandlers.open"), 1, "opened");
    });

    it("a paper's best file goes through the check too", async () => {
        const paper = await mkItem();
        await mkAttachment("installer.exe", "application/octet-stream", paper.id);
        install();
        await wv.handleZoteroURI("zotero://open/library/items/" + paper.key);
        assert.lengthOf(opened("FileHandlers.open"), 0);
        assert.lengthOf(opened("launchFile"), 0);
        assert.lengthOf(opened("launchURL"), 0);
    });

    it("an item NUMBER never opens a file or a note; select keeps the legacy form", async () => {
        const att = await mkAttachment("Table S2.csv", "text/csv");
        install();
        answer = true;
        await wv.handleZoteroURI("zotero://open/library/items/" + att.id + "?wvpos=x");
        await wv.handleZoteroURI("zotero://open/library/items/" + att.id);
        assert.lengthOf(opened("FileHandlers.open"), 0, "open by number: nothing");
        assert.lengthOf(asked, 0);
        const note = new Zotero.Item("note");
        note.setNote("<p>WV-TEST open guard note</p>");
        await note.saveTx();
        created.push(note);
        const openNote = zp.openNote;
        const noteCalls = [];
        zp.openNote = async (id) => { noteCalls.push(id); };
        try {
            await wv.handleZoteroURI("zotero://note/u/" + note.id + "/");
            assert.lengthOf(noteCalls, 0, "note by number: nothing");
            await wv.handleZoteroURI("zotero://note/u/" + note.key + "/");
            // Better Notes may take a note link itself; without it Weavero opens the note.
            if (!wv._wvNoteExtension("zotero://note/u/" + note.key + "/")) assert.deepEqual(noteCalls, [note.id], "note by key: opened");
        }
        finally { zp.openNote = openNote; }
        assert.strictEqual(wv._wvResolveItemByKey(Zotero.Libraries.userLibraryID, String(att.id)).id, att.id,
            "the select link's legacy number still resolves");
    });

    it("a paper with no file opens its web page, never another kind of URL", async () => {
        const local = await mkItem({ url: "file:///C:/Windows/System32/calc.exe" });
        install();
        await wv.handleZoteroURI("zotero://open/library/items/" + local.key);
        assert.lengthOf(opened("launchURL"), 0, "a file: URL field is not opened");
        const unc = await mkItem({ url: "\\\\attacker.example\\share\\x.exe" });
        await wv.handleZoteroURI("zotero://open/library/items/" + unc.key);
        assert.lengthOf(opened("launchURL"), 0, "a UNC path is not opened");
        const web = await mkItem({ url: "https://example.org/paper" });
        await wv.handleZoteroURI("zotero://open/library/items/" + web.key);
        assert.deepEqual(opened("launchURL").map((c) => c.url), ["https://example.org/paper"], "the web page opens");
        install();
        const doi = await mkItem({ url: "ms-settings:privacy", DOI: "10.1000/xyz123" });
        await wv.handleZoteroURI("zotero://open/library/items/" + doi.key);
        assert.deepEqual(opened("launchURL").map((c) => c.url), ["https://doi.org/10.1000%2Fxyz123"], "else its DOI at doi.org");
    });

    // Zotero 11.0-beta.8 (112fe9309, "Refuse executable files however they're
    // opened") refuses a program in Zotero.FileHandlers.canLaunch. Weavero's
    // "Open in External Viewer" called Zotero.launchFile with no check at all,
    // from the items menu and from the tab menu (upstream check 2026-12-04).
    // Both now refuse a program with Weavero's notice on every Zotero version,
    // then ask Zotero's own check where it has one, as a file the user opens
    // from his own list (fromLink false: no question).
    it("Open in External Viewer refuses a program file (the items menu and the tab menu)", async () => {
        if (typeof wv._wvOpenItemsExternal !== "function") wvT.absent("plugin._wvOpenItemsExternal");
        if (typeof wv._wvMayLaunchExternal !== "function") wvT.absent("plugin._wvMayLaunchExternal");
        const tabEntry = wv._wvTabMenuEntries().find((e) => e.key === "externalViewer");
        if (!tabEntry) wvT.absent("tab menu entry externalViewer");
        // The items menu's entry runs the checked opener and nothing else.
        const menuSrc = String(wv._appendExternalViewerToItemsMenu);
        assert.include(menuSrc, "_wvOpenItemsExternal", "the items menu's entry goes through the checked opener");
        assert.notInclude(menuSrc, "launchFile", "the items menu's entry launches nothing itself");
        assert.include(String(tabEntry.run), "_wvOpenItemsExternal", "the tab menu's entry too");

        const progPaper = await mkItem();
        await mkAttachment("Supplementary tool.exe", "application/octet-stream", progPaper.id);
        const loneProg = await mkAttachment("setup.bat", "application/octet-stream");
        const docPaper = await mkItem();
        await mkAttachment("Table S3.csv", "text/csv", docPaper.id);

        const refused = [];
        const hadOwnRefused = Object.prototype.hasOwnProperty.call(wv, "_wvShowLinkRefused");
        const origRefused = wv._wvShowLinkRefused;
        // canLaunch is Zotero 11.0-beta.8's (zotero-types does not know it yet).
        const FH = /** @type {any} */ (Zotero.FileHandlers);
        const origCanLaunch = FH && FH.canLaunch;
        const canLaunchCalls = [];
        wv._wvShowLinkRefused = (m) => { refused.push(String(m)); };
        if (typeof origCanLaunch === "function") {
            FH.canLaunch = function (p, o) { canLaunchCalls.push({ name: PathUtils.filename(p), fromLink: o && o.fromLink }); return origCanLaunch.call(this, p, o); };
        }
        try {
            const menus = [
                { what: "items menu", run: (it) => wv._wvOpenItemsExternal([it], Zotero.getMainWindow()) },
                { what: "tab menu", run: (it) => tabEntry.run(wv, it) },
            ];
            for (const { what, run } of menus) {
                for (const { it, name } of [{ it: progPaper, name: "Supplementary tool.exe" }, { it: loneProg, name: "setup.bat" }]) {
                    install();
                    refused.length = 0;
                    await run(it);
                    assert.lengthOf(opened("launchFile"), 0, what + ": " + name + " is not launched (until 1.3.0-trial1202 it was)");
                    assert.lengthOf(refused, 1, what + ": " + name + " is refused with a notice");
                    assert.include(refused[0], name, what + ": the notice names the file");
                }
                install();
                refused.length = 0;
                await run(docPaper);
                assert.deepEqual(opened("launchFile").map((c) => PathUtils.filename(String(c.path))), ["Table S3.csv"],
                    what + ": any other file still opens in the system's application");
                assert.lengthOf(refused, 0, what + ": and nothing is refused");
            }
            if (typeof origCanLaunch === "function") {
                assert.deepEqual(canLaunchCalls, [{ name: "Table S3.csv", fromLink: false }, { name: "Table S3.csv", fromLink: false }],
                    "Zotero's own check is asked for the file that opens, as a file from the user's own list");
            }
        }
        finally {
            if (hadOwnRefused) wv._wvShowLinkRefused = origRefused;
            else delete wv._wvShowLinkRefused;
            if (typeof origCanLaunch === "function") FH.canLaunch = origCanLaunch;
        }
    });

    // Until 2026-12-26 nothing happened: a stored file not downloaded yet, a linked one moved.
    it("Open in External Viewer on a file that is not here: fetched first, else said (the items menu and the tab menu)", async () => {
        // A fresh profile has no Zotero user: file syncing then counts as off.
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        const tabEntry = wv._wvTabMenuEntries().find((e) => e.key === "externalViewer");
        const paper = await mkItem();
        const att = await mkAttachment("Table S4.csv", "text/csv", paper.id);
        const path = String(await att.getFilePathAsync());
        const R = Zotero.Sync.Runner, down = R.downloadFile, sync = Zotero.Prefs.get("sync.storage.enabled");
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvToast"), toast = wv._wvToast, said = [];
        wv._wvToast = (_t, text) => { said.push(String(text)); };
        try {
            for (const { what, run } of [
                { what: "items menu", run: () => wv._wvOpenItemsExternal([paper], Zotero.getMainWindow()) },
                { what: "tab menu", run: () => tabEntry.run(wv, paper) },
            ]) {
                // No file syncing: nothing to fetch.
                await IOUtils.remove(path, { ignoreAbsent: true });
                Zotero.Prefs.set("sync.storage.enabled", false);
                install();
                said.length = 0;
                await run();
                assert.lengthOf(opened("launchFile"), 0, what + ": nothing to open");
                assert.lengthOf(said, 1, what + ": said, once");
                assert.include(said[0], "Table S4.csv", what + ": which file");
                // The system has no application for it.
                await IOUtils.writeUTF8(path, "WV-TEST");
                Zotero.launchFile = () => { throw new Error("WV-TEST no application"); };
                said.length = 0;
                await run();
                assert.lengthOf(said, 1, what + ": not opened by the system: said");
                // Not downloaded yet: fetched, then opened.
                await IOUtils.remove(path);
                Zotero.Prefs.set("sync.storage.enabled", true);
                R.downloadFile = async () => { await IOUtils.writeUTF8(path, "WV-TEST"); return { localChanges: true }; };
                install();
                said.length = 0;
                await run();
                assert.lengthOf(opened("launchFile"), 1, what + ": fetched, then opened");
                assert.lengthOf(said, 0, what + ": and nothing said");
            }
        }
        finally {
            R.downloadFile = down;
            if (sync === undefined) Zotero.Prefs.clear("sync.storage.enabled"); else Zotero.Prefs.set("sync.storage.enabled", sync);
            if (own) wv._wvToast = toast; else delete wv._wvToast;
        }
    });

    it("the reference card's picture opens only an image file, through the same check", async () => {
        if (typeof wv._wvRefsCardImage !== "function") wvT.absent("plugin._wvRefsCardImage");
        const paper = await mkItem();
        const hta = await mkAttachment("Graphical abstract.hta", "image/png", paper.id);
        assert.isNotOk(wv._wvRefsCardImage(paper), "a picture whose file name is not an image's is not shown");
        install();
        answer = true;
        await wv._wvRefsCardOpenImage(hta.id);
        assert.lengthOf(opened("viewAttachment"), 0, "and never opened");
        const png = await mkAttachment("Graphical abstract.png", "image/png", paper.id);
        assert.strictEqual(wv._wvRefsCardImage(paper).id, png.id, "an image file is the card's picture");
        install();
        answer = false;
        await wv._wvRefsCardOpenImage(png.id);
        assert.deepEqual(asked, ["Graphical abstract.png"], "its click asks first");
        assert.lengthOf(opened("viewAttachment"), 0, "Cancel opens nothing");
        install();
        answer = true;
        await wv._wvRefsCardOpenImage(png.id);
        assert.deepEqual(opened("viewAttachment").map((c) => c.id), [png.id], "Open opens it");
    });
});
