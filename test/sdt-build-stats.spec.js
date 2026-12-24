/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, Ci, wvT */

// The Settings pane at Zotero's type sizes, and "Build Zotero's structure data for all
// PDFs": its "Your libraries" counts and its Details window (MJT 2026-12-04, plan
// work/plan-2026-12-04-build-settings.md decisions 1, 3, 6, 7).
//
// - Type (decision 1): measured in MJT's Settings window that day, Weavero's help text was
//   11.44 px at 72 % opacity (108 texts) and its headings in four styles; Zotero's
//   descriptions are 13 px in the text colour, its Settings h2 14 px / 600. Now: help text
//   at the pane's size and colour, a section's title 14 px / 600, every sub-heading the
//   pane's size / 600.
// - Counts (decision 3): every PDF in exactly one line while the option is on; while it is
//   off, what building them would take for this library. The status line said "Done: every
//   PDF has its structure data but { $failed }" from the memo alone (MJT's 38 PDFs without a
//   file or in a skipped library were in no figure).
// - Details window (decision 6): opened as Settings is (`dialog=no`), the progress and the
//   lists; Escape closes it; one window.
// - The option stays where it was, off by default (decision 7).
//
// Fixture: standalone PDFs in the runner's own user library (a throwaway profile); the
// build itself is stubbed (`_wvSbEnsure` writes a stand-in cache), as in sdt-build.spec.js.

describe("Weavero — Settings type sizes, and the structure-data build's counts and Details window", function () {
    this.timeout(180000);
    const PREF = "weavero.referencesBuildStructure", PAUSE = "weavero.referencesBuildStructurePaused";
    const made = [];
    const stubs = [];
    let wv, L, proto, ids;

    const stub = (name, fn) => { wv[name] = fn; if (!stubs.includes(name)) stubs.push(name); };
    const cacheOf = (att) => PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-sdt-cache");
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    async function quiet() {
        await wvT.sleep(150); // fixed-wait: the pref observers' 50 ms debounce schedules the run; then it is cancelled
        try { L.wvClearTimeout(wv._wvSbT); } catch (e) {}
        wv._wvSbT = null;
    }
    async function importPDF(name, pad) {
        const path = PathUtils.join(PathUtils.tempDir, name + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes() + "%" + "x".repeat(pad) + "\n");
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        try { await IOUtils.remove(path); } catch (e) {}
        made.push(att);
        return att;
    }
    async function openPane() {
        assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50), "no Settings window left from an earlier spec");
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find(k => /weavero@mjthoraval/.test(k));
        assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        const block = await wvT.waitFor(() => pw.document.getElementById("wv-sdt-build-block"), 15000, 50);
        assert.ok(block);
        assert.ok(await wvT.waitFor(() => block.getAttribute("data-wv-bound") === "true", 15000, 50), "the pane's script bound the box");
        return pw;
    }
    async function closePane(pw) {
        try { pw.close(); } catch (e) {}
        await wvT.waitFor(() => !prefsOpen(), 8000, 50);
    }

    let A, B, C, BAD;
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvSbStats", "_wvSbStatsL10n", "_wvSbDetailsOpen", "_wvSbDetailsSync", "_wvSbDetailsClose", "_wvSbRun"]) wvT.method(m);
        for (const f of ["wvSbTally", "wvSbTallyOther"]) if (typeof L[f] !== "function") wvT.absent("lib." + f);
        proto = Object.getPrototypeOf(wv);
        stub("_wvSbReaders", () => []);
        stub("_wvSbWorkerBusy", () => false);
        stub("_wvSbIdleMs", () => 1e9);
        stub("_wvCbOn", () => false);
        stub("_wvRefsLibRecheck", () => {});
        wv._wvSbTuneO = { gap: 5, poll: 30, readerQuiet: 0, pressure: 0 };
        wv._wvSbTallyM = null;
        if (!wv._wvSbApi()) return;
        A = await importPDF("wv-sbs-a", 1000);
        B = await importPDF("wv-sbs-b", 2000);
        C = await importPDF("wv-sbs-c", 3000);
        ids = new Set([A.id, B.id, C.id]);
        // The runner's library holds other specs' PDFs: the counts here are the fixture's.
        stub("_wvSbList", async (p) => {
            const all = await proto._wvSbList.call(wv, p);
            return all && all.filter(c => ids.has(c.id));
        });
        stub("_wvSbEnsure", async (id) => {
            if (BAD && id === BAD.id) return false;
            const att = made.find(a => a.id === id);
            if (att) await IOUtils.writeUTF8(cacheOf(att), "stand-in structure data");
            return true;
        });
    });

    after(async function () {
        try { wv._wvSbDetailsClose(); } catch (e) {}
        try { Zotero.Prefs.set(PREF, false); Zotero.Prefs.set(PAUSE, false); } catch (e) {}
        await quiet();
        try { wv._wvSbWakeAll(); } catch (e) {}
        await wvT.waitFor(() => !wv._wvSbRunning, 60000, 20);
        try { Zotero.Prefs.clear(PREF); Zotero.Prefs.clear(PAUSE); } catch (e) {}
        for (const s of stubs.slice()) delete wv[s];
        delete wv._wvSbTuneO;
        await wvT.erase(...made.slice().reverse());
        wv._wvSbMemo = null; wv._wvSbMemoIsDirty = false; wv._wvSbTallyM = null; wv._wvSbStO = null;
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "sdt-build.json"), { ignoreAbsent: true }); } catch (e) {}
    });

    it("the Settings pane's type: help text at the pane's size and colour, section titles 14 px / 600, every sub-heading the pane's size / 600", async function () {
        const pw = await openPane();
        try {
            const doc = pw.document;
            const pane = doc.querySelector(".wv-pane");
            assert.ok(pane, "Weavero's pane carries .wv-pane");
            const cs = (el) => pw.getComputedStyle(el);
            const paneSize = cs(pane).fontSize;
            // Zotero's own description in the same window: the reference, not a literal.
            const zdesc = [...doc.querySelectorAll("description")].find(e => !e.closest(".wv-pane"));
            const descs = [...pane.querySelectorAll(".wv-desc, .wv-master-desc, .wv-note, .wv-show-label, .wv-apply-label, .wv-okey-msg")]
                .filter(e => !e.closest(".wv-disabled, .wv-platform-off"));
            assert.isAbove(descs.length, 50, "the pane's help texts");
            const off = [];
            for (const e of descs) {
                const s = cs(e);
                if (s.fontSize !== paneSize) off.push("size " + s.fontSize + ": " + (e.id || e.className));
                if (Number(s.opacity) !== 1) off.push("opacity " + s.opacity + ": " + (e.id || e.className));
            }
            assert.deepEqual(off.slice(0, 10), [], "help text at the pane's size (" + paneSize + "), no opacity of its own");
            if (zdesc) {
                assert.equal(cs(descs[0]).fontSize, cs(zdesc).fontSize, "the size of Zotero's descriptions");
                const plain = descs.find(e => e.classList.contains("wv-desc") && !e.classList.contains("wv-bk-warn"));
                assert.equal(cs(plain).color, cs(zdesc).color, "the colour of Zotero's descriptions");
            }
            // A G5 group's title is its aggregate checkbox's label (2026-12-09); Updates and Backups keep an h2.
            const tops = [...pane.querySelectorAll(".wv-tophead h2, .wv-tophead .wv-g5-agg .checkbox-label")];
            assert.isAbove(tops.length, 3);
            for (const h of tops) assert.deepEqual([cs(h).fontSize, cs(h).fontWeight], ["14px", "600"], "a section title: " + h.textContent);
            const subs = [...pane.querySelectorAll("h2, h3")].filter(h => !h.closest(".wv-tophead"));
            assert.isAbove(subs.length, 10);
            const styles = new Set(subs.map(h => cs(h).fontSize + "/" + cs(h).fontWeight));
            assert.deepEqual([...styles], [paneSize + "/600"], "every sub-heading one style");
            // The rule is Weavero's pane's alone: Zotero's own headings keep Zotero's size.
            const zh2 = [...doc.querySelectorAll("groupbox > label > h2")].find(e => !e.closest(".wv-pane"));
            if (zh2) assert.equal(cs(zh2).fontSize, "14px", "Zotero's own h2 untouched");
        }
        finally { await closePane(pw); }
    });

    it("the counts: on, every PDF in one line, and the status line up to date; off, what building them would take", async function () {
        if (!A) this.skip(); // version: Zotero without Zotero.SDT.ensure (no build option there)
        // Off, nothing built: the PDFs without structure data and the estimate.
        wv._wvSbTallyM = null;
        const m = await wv._wvSbStats(true);
        assert.deepEqual([m.tally.pdfs, m.tally.have, m.tally.todo], [3, 0, 3]);
        let r = wv._wvSbStatsL10n().rows;
        assert.deepEqual(r.map(x => x.key), ["pdfs", "missing", "time", "space"], "off: the cost for this library");
        assert.deepEqual(r.find(x => x.key === "missing").args, { n: 3 });
        assert.equal(r.find(x => x.key === "time").args.time, wv._wvSbDurText(m.est.secLo, m.est.secHi));
        assert.equal(r.find(x => x.key === "space").args.size, wv._wvSbSizeText(m.est.diskLo, m.est.diskHi));
        // On: B cannot be read, C's file goes missing: one line each.
        BAD = B;
        await IOUtils.remove(await C.getFilePathAsync());
        Zotero.Prefs.set(PAUSE, false);
        Zotero.Prefs.set(PREF, true);
        await quiet();
        await wv._wvSbRun("spec counts");
        const t = wv._wvSbTallyM.tally;
        assert.deepEqual([t.pdfs, t.have, t.failed, t.file, t.library, t.slow, t.todo], [3, 1, 1, 1, 0, 0, 0], "A built, B unreadable, C without its file");
        assert.equal(t.have + t.failed + L.wvSbTallyOther(t) + t.todo, t.pdfs, "every PDF in exactly one line");
        r = wv._wvSbStatsL10n().rows;
        assert.deepEqual(r.map(x => x.key), ["pdfs", "built", "failed", "other", "disk"]);
        assert.deepEqual(r.find(x => x.key === "other").args, { n: 1 });
        const size = (await IOUtils.stat(cacheOf(A))).size;
        assert.equal(t.haveBytes, size, "the disk its structure data takes");
        assert.deepEqual(wv._wvSbStatusL10n(), { id: "weavero-sdt-build-status-uptodate" }, "nothing left to build");
        // The words, in English (the runner's locale).
        const text = (x) => L.wvStr(x.id, x.args).replace(/[⁨⁩]/g, "");
        assert.deepEqual(r.slice(0, 4).map(text), ["PDFs: 3", "With structure data: 1", "Zotero could not read: 1", "Not built for another reason: 1"]);
        assert.equal(L.wvStr("weavero-sdt-build-status-uptodate"), "Structure data is up to date");
    });

    it("Settings: \"Your libraries\" under the option, the lines the plugin names; Details… opens one window, not a dialog, with the progress and the lists; Escape closes it", async function () {
        if (!A) this.skip(); // version: Zotero without Zotero.SDT.ensure
        assert.isTrue(Zotero.Prefs.get(PREF), "on, from the case above");
        const pw = await openPane();
        let dw = null;
        try {
            const doc = pw.document;
            const stats = doc.getElementById("wv-sdt-stats");
            assert.ok(await wvT.waitFor(() => !stats.hidden, 10000, 50), "the counts shown");
            assert.equal(stats.closest("#wv-sdt-build-block").getAttribute("data-wv-in"), "g5-literature g11-sdtdata", "under Structure Data (G5: Literature, setg5.11)");
            const shown = () => [...stats.querySelectorAll("p[id^='wv-sdt-st-']")].filter(p => !(/** @type {HTMLElement} */ (p)).hidden).map(p => p.id.replace("wv-sdt-st-", ""));
            assert.ok(await wvT.waitFor(() => shown().join() === "pdfs,built,failed,other,disk", 5000, 50), "on: the lines (" + shown() + ")");
            const status = doc.getElementById("wv-sdt-build-status");
            assert.equal(status.getAttribute("data-l10n-id"), "weavero-sdt-build-status-uptodate");
            assert.equal(doc.getElementById("wv-sdt-st-failed").getAttribute("data-l10n-args"), JSON.stringify({ n: 1 }));
            const details = doc.getElementById("wv-sdt-build-details");
            assert.ok(details && !doc.getElementById("wv-sdt-build-btns").hidden, "Details… beside Pause and Stop");
            // Up to date, not paused: no run to pause or stop, so no Pause, no Stop (MJT 2026-12-20 16:42,
            // "Is it currently being built?"); the option's box turns it off.
            assert.ok(await wvT.waitFor(() => doc.getElementById("wv-sdt-build-pause").hidden && doc.getElementById("wv-sdt-build-stop").hidden, 3000, 50), "up to date: no Pause, no Stop");
            details.click();
            dw = await wvT.waitFor(() => { const w = wv._wvSbDetWin; return w && !w.closed && w._wvSbDetReady ? w : null; }, 15000, 50);
            assert.ok(dw, "the Details window");
            const appWin = dw.docShell.treeOwner.QueryInterface(Ci.nsIInterfaceRequestor).getInterface(Ci.nsIAppWindow);
            assert.isFalse(!!(appWin.chromeFlags & Ci.nsIWebBrowserChrome.CHROME_OPENAS_DIALOG), "dialog=no: Settings' window buttons");
            const d = dw.document;
            assert.equal(d.title, L.wvStr("weavero-sdt-det-title"));
            const txt = (id) => (d.getElementById(id) || {}).textContent || "";
            assert.ok(await wvT.waitFor(() => /3/.test(txt("wv-sbd-st-pdfs")), 5000, 50), "the counts: " + txt("wv-sbd-st-pdfs"));
            assert.equal(txt("wv-sbd-status").replace(/[⁨⁩]/g, ""), "Structure data is up to date");
            const items = (id) => [...d.querySelectorAll("#" + id + " .wv-sbd-item")].map(e => Number(e.getAttribute("data-wv-item")));
            assert.deepEqual(items("wv-sbd-failed"), [B.id], "the PDF Zotero could not read");
            assert.deepEqual(items("wv-sbd-other"), [C.id], "the PDF without its file");
            assert.include(txt("wv-sbd-other").replace(/[⁨⁩]/g, ""), "its file is not on this computer");
            // One window: Details… again brings it forward.
            details.click();
            await wvT.sleep(200); // fixed-wait: a second window would open within this; none must
            assert.strictEqual(wv._wvSbDetWin, dw, "the same window");
            // Escape closes it.
            dw.dispatchEvent(new dw.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
            assert.ok(await wvT.waitFor(() => dw.closed, 5000, 50), "Escape closed it");
            assert.ok(await wvT.waitFor(() => !wv._wvSbDetWin, 5000, 50), "and the plugin let it go");
            // Off: the cost lines; Details… stays, Pause and Stop go (MJT 2026-12-04, sdtui Q4).
            const btnHidden = (id) => (/** @type {HTMLElement} */ (doc.getElementById(id))).hidden;
            doc.getElementById("wv-sdt-build").click();
            assert.ok(await wvT.waitFor(() => shown().join() === "pdfs,missing" && btnHidden("wv-sdt-build-pause"), 5000, 50),
                "off: the PDFs without structure data (nothing left to build: no estimate) (" + shown() + ")");
            assert.isFalse(doc.getElementById("wv-sdt-build-btns").hidden, "off: the button row stays");
            assert.isFalse(btnHidden("wv-sdt-build-details"), "off: Details… shown");
            assert.isTrue(btnHidden("wv-sdt-build-pause") && btnHidden("wv-sdt-build-stop"), "off: no Pause, no Stop");
            // Off, its window: the counts and the lists, no run.
            details.click();
            dw = await wvT.waitFor(() => { const w = wv._wvSbDetWin; return w && !w.closed && w._wvSbDetReady ? w : null; }, 15000, 50);
            assert.ok(dw, "off: the Details window");
            const d2 = dw.document;
            const txt2 = (id) => (d2.getElementById(id) || {}).textContent || "";
            const hid2 = (id) => { const e = d2.getElementById(id); return !e || e.hidden; };
            assert.ok(await wvT.waitFor(() => /3/.test(txt2("wv-sbd-st-pdfs")), 5000, 50), "off: the counts: " + txt2("wv-sbd-st-pdfs"));
            // Off: no Progress section at all (MJT 2026-12-04, "Hide the Progress section").
            assert.isTrue(hid2("wv-sbd-prog-h") && hid2("wv-sbd-status"), "off: no Progress heading, no status line");
            assert.isTrue(hid2("wv-sbd-bar") && hid2("wv-sbd-run") && hid2("wv-sbd-current") && hid2("wv-sbd-left"), "off: no run progress");
            assert.isFalse(hid2("wv-sbd-st-h"), "off: the counts' heading");
            assert.isTrue(hid2("wv-sbd-btns"), "off: no Pause in the window");
            const items2 = (id) => [...d2.querySelectorAll("#" + id + " .wv-sbd-item")].map(e => Number(e.getAttribute("data-wv-item")));
            assert.deepEqual(items2("wv-sbd-failed"), [B.id], "off: the PDF Zotero could not read");
            assert.deepEqual(items2("wv-sbd-other"), [C.id], "off: the PDF without its file");
            dw.close();
            assert.ok(await wvT.waitFor(() => !wv._wvSbDetWin, 5000, 50), "closed");
        }
        finally {
            try { if (dw && !dw.closed) dw.close(); } catch (e) {}
            await closePane(pw);
            Zotero.Prefs.set(PREF, false);
            await quiet();
        }
    });

    it("the Details window is closed by the plugin's teardown", async function () {
        if (!A) this.skip(); // version: Zotero without Zotero.SDT.ensure
        const w = wv._wvSbDetailsOpen(null);
        assert.ok(w);
        assert.ok(await wvT.waitFor(() => w._wvSbDetReady, 15000, 50), "built");
        wv._wvSbDetailsClose();
        assert.ok(await wvT.waitFor(() => w.closed, 5000, 50), "closed");
        assert.isNull(wv._wvSbDetWin);
    });
});
