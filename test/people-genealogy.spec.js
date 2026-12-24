/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// The genealogy model, Phase A of the trees plan (2026-12-11, MJT's Q1-Q6 all A): ported, inert. A people.json that
// holds the model's data (a format-2 file, as a later build will write) loads, shows nothing of it, and is written back
// whole. Nothing here fetches. The rules themselves: test/unit/people-genealogy.unit.ts; the format guard:
// people-store-guard.spec.js.

describe("Weavero — Researchers: the genealogy model is kept and stays invisible (trees plan Phase A)", function () {
    this.timeout(60000);
    let wv, win;
    let original = null;
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns", "people.pane"];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const readRaw = async () => JSON.parse(await IOUtils.readUTF8(storePath()));
    const writeRaw = async (doc) => { await IOUtils.writeUTF8(storePath(), JSON.stringify(doc, null, 1)); };
    const reload = async () => { wv._wvPeopleDB = null; await wv._wvPeopleLoad(); };
    const rootText = () => { const r = wv._wvPeopleRootOf(win); return r ? r.textContent : ""; };

    // Invented researchers. Q66 is a Wikidata item the user said is NOT this person: what came through it is out.
    const GEN = {
        id: "pgen1", last: "Genea", first: "Bee", variants: [], followed: false, check: false, notes: "",
        created: "2026-12-19T10:00:00.000Z", modified: "2026-12-19T10:00:00.000Z",
        lines: [
            { fact: "institution", value: "Ecole Test", source: "me", status: "chosen" },
            { fact: "wikidata.same", value: "Q66", source: "me", status: "rejected" },
            { fact: "institution", value: "Somewhere Else Entirely", source: "wikidata", status: "suggested", via: "Q66" },
            { fact: "link.mentor", value: "Mentor Zeta", source: "wikidata", status: "suggested", rev: true, sourceRefs: [{ qid: "Q2" }] },
            { fact: "link.committee", value: "Jury Omega", source: "thesesfr", status: "confirmed", juryRole: "chair", thesis: "2016PA066123" },
            { fact: "academictree", value: "7654321", source: "academictree", status: "suggested" },
        ],
        hiddenWorks: [{ id: "W123", title: "A homonym's paper", at: "2026-12-19" }],
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleLoad", "_wvPeopleSave", "_wvPeopleGetRec", "_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleViewOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { original = await IOUtils.readUTF8(storePath()); } catch (e) { original = null; }
        await IOUtils.makeDirectory(PathUtils.join(Zotero.DataDirectory.dir, "weavero"), { ignoreExisting: true });
        await writeRaw({ v: 2, people: [GEN] });
        await reload();
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try {
            if (original == null) await IOUtils.remove(storePath(), { ignoreAbsent: true });
            else await IOUtils.writeUTF8(storePath(), original);
        } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a format-2 file is this build's: read, writable, every genealogy field kept", function () {
        assert.isNotOk(wv._wvPeopleDB.readOnly, "not read-only: " + wv._wvPeopleDB.roWhy);
        const r = wv._wvPeopleGetRec("pgen1");
        assert.isOk(r, "read");
        const by = (f) => r.lines.find((l) => l.fact === f);
        assert.equal(by("link.mentor").rev, true);
        assert.deepEqual(by("link.mentor").sourceRefs, [{ qid: "Q2" }]);
        assert.equal(by("link.committee").juryRole, "chair");
        assert.equal(by("link.committee").thesis, "2016PA066123");
        assert.equal(r.lines.find((l) => l.via === "Q66").value, "Somewhere Else Entirely");
        assert.deepEqual(r.hiddenWorks.map((h) => h.id), ["W123"]);
    });

    it("the table and the right pane show none of it", async function () {
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.q = ""; v.paneSel = "pgen1";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => rootText().includes("Genea"), 6000, 40), "the researcher is listed");
        const text = rootText();
        for (const hidden of ["Mentor Zeta", "Jury Omega", "Somewhere Else Entirely", "7654321", "link.mentor", "link.committee", "wikidata.same", "academictree"]) {
            assert.notInclude(text, hidden, "nothing of the model is drawn: " + hidden);
        }
        assert.include(text, "Ecole Test", "the shipped fact is");
    });

    it("saved again, the file stays format 2 with every field", async function () {
        await wv._wvPeopleSave([wv._wvPeopleGetRec("pgen1")]);
        const raw = await readRaw();
        assert.equal(raw.v, 2);
        const rec = raw.people.find((p) => p.id === "pgen1");
        assert.deepEqual(rec.lines.map((l) => [l.fact, l.value]), GEN.lines.map((l) => [l.fact, l.value]));
        assert.deepEqual(rec.hiddenWorks, GEN.hiddenWorks);
    });
});
