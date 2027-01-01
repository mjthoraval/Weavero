// modules/backups-keep.ts: the mark that makes a restore's undo copy stay, and finding that copy again (2026-12-29).
// The restore itself: test/backups.spec.js "a staged restore that stops halfway".
import { expect } from "chai";
import { wvBkBadFile, wvBkBefore, wvBkBeforeLate, wvBkBeforeOf, wvBkKeep, wvBkLeftCopy, wvBkSettingsBack } from "../../src/modules/backups-keep";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;

describe("modules/backups-keep: the undo copy of a restore", () => {
    const saved: Record<string, any> = {};
    let files: Record<string, string> = {};
    /** How many writes, and reads, are refused from now on. */
    let noWrite = 0, noRead = 0;
    before(() => { for (const k of ["IOUtils", "PathUtils", "Zotero", "Services", "setTimeout"]) saved[k] = G[k]; });
    after(() => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });
    beforeEach(() => {
        files = {}; noWrite = noRead = 0;
        G.setTimeout = (fn: () => void) => { queueMicrotask(fn); };   // the retries' waits
        G.PathUtils = { join: (...p: string[]) => p.join("/") };
        G.Zotero = { debug: () => {}, logError: () => {} };
        G.IOUtils = {
            exists: async (p: string) => p in files,
            remove: async (p: string) => { delete files[p]; },
            // A full disk: the file is made, its text is not written.
            writeUTF8: async (p: string, s: string) => { if (noWrite-- > 0) { files[p] = ""; throw new Error("full"); } files[p] = s; },
            readUTF8: async (p: string) => { if (noRead-- > 0) throw new Error("held"); return files[p]; },
        };
    });

    it("a mark refused leaves nothing, and says so; one refused once is written", async () => {
        noWrite = 99;
        const e = await wvBkKeep("/b/x", 7).then(() => null, (x: Error) => x.message);
        expect([e, files]).to.deep.equal(["full", {}]);
        noWrite = 1;
        await wvBkKeep("/b/x", 7);
        expect(files).to.deep.equal({ "/b/x/keep": "7" });
    });

    it("the copy of that restore, the first one made, also when its mark is held for a moment; no other's", async () => {
        const list = ["new", "old", "older"].map((name) => ({ name, dir: "/b/" + name }));
        files = { "/b/new/keep": "7", "/b/old/keep": "7", "/b/older/keep": "6" };
        expect(await wvBkLeftCopy(list, 7)).to.deep.equal({ ok: true, dir: "/b/old", name: "old" });
        noRead = 1;   // "old" is the first one read
        expect((await wvBkLeftCopy(list.slice(0, 2), 7) || { name: "" }).name, "held for a moment").to.equal("old");
        expect(await wvBkLeftCopy(list, 5)).to.equal(null);
        files["/b/new/keep"] = "0";
        for (const none of [0, undefined, null]) expect(await wvBkLeftCopy(list, none)).to.equal(null);
    });

    it("the settings of before: that restore's only, never half a file", () => {
        const of = { name: "n", stagedAt: 7 }, doc = { v: 1, ...of, prefs: { a: 1 }, g5Done: true };
        expect(wvBkBeforeOf(JSON.stringify(doc), of)).to.deep.equal({ prefs: { a: 1 }, g5Done: true });
        for (const no of [{ ...doc, stagedAt: 8 }, { ...doc, name: "m" }, { ...doc, prefs: null }, { ...doc, v: 2 }, null]) expect(wvBkBeforeOf(JSON.stringify(no), of)).to.equal(null);
        expect(wvBkBeforeOf(JSON.stringify(doc).slice(0, 30), of)).to.equal(null);
    });

    it("the settings of before: written once, an earlier start's come first; refused, not written over, and read again later", async () => {
        const of = (): any => ({ name: "n", stagedAt: 7 }), mine = { prefs: { a: 1 }, g5Done: true }, later = { prefs: { a: 2 }, g5Done: false };
        const read = (p: string) => { if (noRead-- > 0) throw new Error("held"); return files[p]; };
        G.Zotero.File = { pathToFile: (p: string) => ({ p, exists: () => p in files }), putContents: (f: any, s: string) => { files[f.p] = s; } };
        expect(wvBkBefore("/b/f", of(), null, read)).to.equal(null);
        expect(files).to.deep.equal({});
        expect(wvBkBefore("/b/f", of(), mine, read)).to.deep.equal(mine);
        for (const now of [later, null]) expect(wvBkBefore("/b/f", of(), now, read)).to.deep.equal(mine);
        const p = of(), text = files["/b/f"];
        noRead = 1;
        expect(wvBkBefore("/b/f", p, later, read)).to.equal(later);
        expect([p.held, files["/b/f"]]).to.deep.equal([true, text]);
        noRead = 1;
        expect(await wvBkBeforeLate("/b/f", p)).to.deep.equal(mine);
        noRead = 99;
        expect(await wvBkBeforeLate("/b/f", p)).to.equal("held");
        noRead = 0;
        expect(await wvBkBeforeLate("/b/f", { name: "n", stagedAt: 8 })).to.equal(null);
        expect(await wvBkBeforeLate("/b/none", p)).to.equal(null);
        const other = { name: "m", stagedAt: 9 };
        expect(wvBkBefore("/b/f", other, later, read)).to.equal(later);
        expect(wvBkBeforeOf(files["/b/f"], other)).to.deep.equal(later);
    });

    it("the settings put back: a text without a default is emptied, not cleared, and the flags go with them", () => {
        const set: any[] = [], flags: any[] = [];
        G.Services = { prefs: { getBranch: () => ({ PREF_STRING: 1, getPrefType: (k: string) => (k === "text" ? 1 : 2), setStringPref: (k: string, v: string) => { set.push([k, v]); } }) } };
        const here = { text: "x", n: 3 };
        wvBkSettingsBack({ prefs: { settingsG5Own: true }, g5Done: false }, here, (_to, h) => ({ kept: h === here ? ["text", "n"] : [] }), (...f) => { flags.push(f); });
        expect([set, flags]).to.deep.equal([[["text", ""]], [[false, true]]]);
        wvBkSettingsBack({ prefs: {}, g5Done: true }, here, () => { throw new Error("apply"); }, (...f) => { flags.push(f); });
        expect(flags[1]).to.deep.equal([true, false]);
    });

    it("the file a problem is about: the backup's own only, not one of the copy made first, nor of a write", () => {
        const said = ["hash bookmarks.json", "missing feeds/a b.json", "settings: hash settings.json", "size c.json", "read d.json", "read: restore-pending.json", "backup first: missing x.json", "write: hash x.json", "timeout", "manifest", "", undefined, null];
        expect(said.map(wvBkBadFile)).to.deep.equal(["bookmarks.json", "feeds/a b.json", "settings.json", "c.json", "d.json", null, null, null, null, null, null, null, null]);
    });
});
