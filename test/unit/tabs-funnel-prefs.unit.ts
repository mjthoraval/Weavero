// The funnel of List all Tabs goes with its switch or with its master's (src/modules/prefs-observers.ts): its choices too. In Node.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};
const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
const put = (k: string, value: any): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };

describe("modules/prefs-observers -- the choices of the tabs' funnel", () => {
    let M: any;
    before(async () => {
        for (const k of STUBS) { saved[k] = Object.getOwnPropertyDescriptor(G, k); put(k, any); }
        M = await import("../../src/modules/prefs-observers");
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });

    /** What a change of the setting calls, with the funnel there or not after it; the settings it stands for are told too, as index.ts does. */
    const told = (name: string, on: boolean): string[] => {
        const key = "extensions.zotero.weavero." + name, did: string[] = [], p: any = { _getEnableTabsFileTypeFilter: () => on, _wvTabsFunnelClear: () => { did.push("clear"); }, _teardownTabsMenuLibrarySort: () => { did.push("down"); }, _setupTabsMenuLibrarySort: () => { did.push("up"); } };
        put("Zotero", { getMainWindows: () => [{ closed: false }], debug() {} });
        try { for (const k of [key, ...(M.WV_PREF_ALIASES[key] || [])]) for (const o of M.WV_PREF_OBSERVERS) if (o.keys && o.keys.includes("extensions.zotero.weavero.enableTabsFileTypeFilter") && o.keys.includes(k)) o.run(p, k); }
        finally { put("Zotero", any); }
        return did.filter((x) => x === "clear");
    };
    it("the funnel gone, by its own switch or by the tabs menu's: its choices go", () => {
        expect(told("enableTabsFileTypeFilter", false)).to.deep.equal(["clear"]);
        expect(told("tabsMenu", false)).to.deep.equal(["clear"]);
    });
    it("the funnel still there: they stay", () => {
        for (const k of ["enableTabsFileTypeFilter", "tabsMenu", "enableTabsLibraryFilter"]) expect(told(k, true), k).to.deep.equal([]);
    });
});
