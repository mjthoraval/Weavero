// The Settings migration of 1.4 (modules/settings-migrate.ts) and its saved copy: one copy, one record of it.
// Plain Node via `npm run test:unit`; in Zotero: test/settings-g5-migrate.spec.js.
import { expect } from "chai";

type Pref = boolean | number | string;
interface Host { _wvPrSave(path: string, prefs: Record<string, Pref>, kind: string, reset: string[]): Promise<boolean>; _wvSettingsG5Migrate(): Promise<{ result: string; off: string[]; path?: string }> }

describe("the Settings migration's saved copy", () => {
    const G = globalThis as unknown as Record<string, unknown>, STUBS = ["Services", "IOUtils", "PathUtils", "Zotero"], was: Record<string, unknown> = {};
    const files = new Map<string, string>(), prefs: Record<string, Pref> = {};
    let saves = 0;

    before(() => {
        for (const k of STUBS) was[k] = G[k];
        const get = (k: string) => prefs[k], set = (k: string, v: Pref) => { prefs[k] = v; };
        const branch = {
            PREF_BOOL: 128, PREF_INT: 64, PREF_STRING: 32,
            getChildList: () => Object.keys(prefs), prefHasUserValue: (k: string) => k in prefs, clearUserPref: (k: string) => { delete prefs[k]; },
            getPrefType: (k: string) => (typeof prefs[k] === "boolean" ? 128 : typeof prefs[k] === "number" ? 64 : typeof prefs[k] === "string" ? 32 : 0),
            getBoolPref: get, getIntPref: get, getStringPref: get, setBoolPref: set, setIntPref: set, setStringPref: set,
        };
        G.Services = { prefs: { getBranch: () => branch } };
        G.PathUtils = { join: (...a: string[]) => a.join("/"), parent: (p: string) => p.slice(0, p.lastIndexOf("/")), filename: (p: string) => p.slice(p.lastIndexOf("/") + 1) };
        G.IOUtils = {
            exists: async (p: string) => files.has(p), makeDirectory: async () => {}, move: async () => {}, remove: async (p: string) => { files.delete(p); },
            readUTF8: async (p: string) => { if (!files.has(p)) throw Object.assign(new Error("not found"), { name: "NotFoundError" }); return files.get(p)!; },
            read: async (p: string) => new TextEncoder().encode(files.get(p)!),
            writeUTF8: async (p: string, s: string) => { files.set(p, s); },
        };
        const short = (k: string) => k.replace(/^weavero\./, "");
        G.Zotero = { DataDirectory: { dir: "D" }, debug: () => {}, logError: (e: unknown) => { throw e; }, Prefs: { get: (k: string) => prefs[short(k)], set: (k: string, v: Pref) => { prefs[short(k)] = v; } }, File: { getContentsAsync: async (p: string) => files.get(p) } };
    });
    after(() => { for (const k of STUBS) { if (was[k] === undefined) delete G[k]; else G[k] = was[k]; } });

    /** The migration of a profile with one 1.3.x section off; `during(n)`: what happens after the n-th save, whether it held. */
    async function migrate(during: (n: number) => boolean) {
        files.clear(); saves = 0;
        for (const k of Object.keys(prefs)) delete prefs[k];
        Object.assign(prefs, { enableBookmarks: false, sessionSort: "name" });
        const { prefsResetMethods } = await import("../../src/modules/prefs-reset");
        const { settingsMigrateMethods } = await import("../../src/modules/settings-migrate");
        const host = Object.defineProperties({ _version: "x" }, { ...prefsResetMethods, ...settingsMigrateMethods }) as unknown as Host;
        const save = host._wvPrSave;
        Object.defineProperty(host, "_wvPrSave", { value: async function (this: Host, path: string, p: Record<string, Pref>, kind: string, reset: string[]) { const ok = await save.call(this, path, p, kind, reset); return during(++saves) && ok; } });
        return host._wvSettingsG5Migrate();
    }
    const records = () => JSON.parse(String(prefs._settingsCopies)) as string[];

    it("one section off: one copy, one record of it, the switches written", async () => {
        const rep = await migrate(() => true);
        expect(rep.result).to.equal("done");
        expect([saves, records().length, [...files.keys()]]).to.deep.equal([1, 1, [rep.path]]);
        expect(rep.off.length).to.be.greaterThan(0);
        for (const k of rep.off) expect(prefs[k], k).to.equal(false);
        expect(prefs.settingsG5Migrated).to.equal(true);
    });

    it("a first copy that holds is enough: a later one that could not be written stops nothing", async () => {
        expect((await migrate((n) => n === 1)).result).to.equal("done");
    });

    it("a setting changed while the copy is written: a new copy, the first one not kept", async () => {
        const rep = await migrate((n) => { if (n === 1) prefs.sessionSort = "created"; return true; });
        expect([rep.result, saves, files.size]).to.deep.equal(["done", 2, 1]);
        expect(files.get(rep.path!)).to.include("created");
    });
});
