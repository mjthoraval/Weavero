// The user's own service keys (OpenAlex, Semantic Scholar) and what was said of them are in no
// file Weavero writes from the settings: one rule (lib/backup.ts WV_BK_KEY_PREFS), one case per writer.
// Plain Node via `npm run test:unit`; the files on disk: test/prefs-reset.spec.js,
// test/settings-g5-migrate.spec.js and test/backups.spec.js.
import { expect } from "chai";
import { wvBkPrefExcluded, wvBkSettingsRecords, wvBkSha256 } from "../../src/lib/backup";
import { wvPrDoc, wvPrParse, wvPrRestorePlan } from "../../src/lib/prefs-reset";
import { WV_PREFS, WV_PREF_VALUES } from "../../src/modules/prefs-table";

// The keys' first names, of the first test builds of 1.4.0: they live outside Weavero's branch since (lib/openalex.ts).
const KEYS = ["openalexApiKey", "semanticScholarApiKey", "keyChecks"];
const FAKE = "wvFAKEkey0000";
const PREFS: Record<string, boolean | number | string> = {
    debug: true, openalexApiKey: FAKE, semanticScholarApiKey: FAKE, keyChecks: JSON.stringify({ s2: { tag: FAKE, at: 1, state: "ok" } }), sessionSort: "name", tabGroups: "[]",
};
const at = new Date(Date.UTC(2026, 11, 23));

describe("the service keys are in no file made of the settings", () => {
    const G = globalThis as unknown as Record<string, unknown>;
    const STUBS = ["Services", "IOUtils", "PathUtils", "Zotero"];
    const was: Record<string, unknown> = {};
    const files = new Map<string, string>();
    const own: Record<string, unknown> = {}, logged: unknown[] = [];

    before(() => {
        for (const k of STUBS) was[k] = G[k];
        const branch = {
            PREF_BOOL: 128, PREF_INT: 64, PREF_STRING: 32,
            getChildList: () => Object.keys(PREFS), prefHasUserValue: (k: string) => k in PREFS,
            getPrefType: (k: string) => (typeof PREFS[k] === "boolean" ? 128 : typeof PREFS[k] === "number" ? 64 : 32),
            getBoolPref: (k: string) => PREFS[k], getIntPref: (k: string) => PREFS[k], getStringPref: (k: string) => PREFS[k],
        };
        G.Services = { prefs: { getBranch: () => branch } };
        G.PathUtils = { join: (...a: string[]) => a.join("/"), parent: (p: string) => p.slice(0, p.lastIndexOf("/")), filename: (p: string) => p.slice(p.lastIndexOf("/") + 1) };
        G.IOUtils = {
            exists: async (p: string) => files.has(p), makeDirectory: async () => {}, move: async () => {}, remove: async (p: string) => { files.delete(p); },
            readUTF8: async (p: string) => { if (!files.has(p)) throw Object.assign(new Error("not found"), { name: "NotFoundError" }); return files.get(p)!; },
            read: async (p: string) => new TextEncoder().encode(files.get(p)!),
            writeUTF8: async (p: string, s: string) => { files.set(p, s); },
        };
        G.Zotero = { DataDirectory: { dir: "D" }, debug: () => {}, logError: (e: unknown) => { logged.push(e); }, Prefs: { get: (k: string) => own[k], set: (k: string, v: unknown) => { own[k] = v; } }, File: { getContentsAsync: async (p: string) => files.get(p) } };
    });
    after(() => { for (const k of STUBS) { if (was[k] === undefined) delete G[k]; else G[k] = was[k]; } });

    for (const kind of ["before-reset", "before-restore", "before-g5-settings"] as const) {
        it("the saved copy " + kind + ": the settings, without the keys, and it reads back whole", async () => {
            const { prefsResetMethods, wvPrUserPrefs } = await import("../../src/modules/prefs-reset");
            const host = Object.defineProperties({ _version: "x" }, prefsResetMethods) as unknown as { _wvPrSave(p: string, prefs: unknown, kind: string, reset: string[]): Promise<boolean> };
            const user = wvPrUserPrefs();
            expect(user, "the settings as they are, the keys included").to.include.keys(...KEYS);
            const path = "D/weavero/backups/" + kind + ".json";
            expect(await host._wvPrSave(path, user, kind, ["debug"]), "written and read back").to.equal(true);
            const text = files.get(path)!;
            expect(text).to.not.include(FAKE);
            expect(logged).to.deep.equal([]);
            const hashes = JSON.parse(String(own["weavero._settingsCopies"])) as string[];
            expect(hashes[hashes.length - 1], "the record of the copy: its hash, nothing of its text").to.equal(await wvBkSha256(new TextEncoder().encode(text)));
            const doc = JSON.parse(text) as { prefs: object; types: object };
            expect(doc.prefs).to.deep.equal({ debug: true, sessionSort: "name", tabGroups: "[]" });
            expect(Object.keys(doc.types)).to.deep.equal(["debug", "sessionSort", "tabGroups"]);
        });
    }

    it("a backup's settings and an export's: one snapshot, without the keys", async () => {
        const { wvBkPrefsSnapshot } = await import("../../src/modules/backups");
        expect(wvBkPrefsSnapshot()).to.deep.equal({ debug: true, sessionSort: "name", tabGroups: "[]" });
        expect([...wvBkSettingsRecords(PREFS).settings.keys()], "nor in a restore's preview").to.deep.equal(["debug", "sessionSort"]);
    });

    it("a copy an earlier build made, keys in it, is still a copy: it reads, and its keys are not put back", () => {
        const old = wvPrParse({ format: "weavero-settings", schema: 1, prefs: PREFS });
        expect(old.ok).to.equal(true);
        if (old.ok) expect(wvPrRestorePlan(old.prefs, { openalexApiKey: "theirs" })).to.deep.equal({ set: { debug: true, sessionSort: "name" }, clear: [] });
    });

    it("a setting added later whose name says key, token, secret or password is left out too, or this fails", () => {
        const named = [...Object.keys(WV_PREFS), ...Object.keys(WV_PREF_VALUES)].filter((k) => /(api|access|secret|private)_?key|token|secret|passw|credential|keyChecks/i.test(k)).sort();
        expect(named).to.include("keyChecks");
        for (const k of named) {
            expect(wvBkPrefExcluded(k), k + ": backups and exports").to.equal(true);
            expect(wvPrDoc({ [k]: "x" }, { kind: "before-reset", at, version: "" }).prefs, k + ": saved copies").to.deep.equal({});
        }
    });
});
