// The saved windows' tabs whose title changed since (src/modules/saved-look.ts wvSavedKeyRest), after the first look at the list, as the
// All Tabs menu does it: only a paper renamed on this computer gets its key (review b4read D1, and its second reading, 2026-12-27).
// In Zotero: test/saved-window-docs.spec.js. Invented papers.
import { expect } from "chai";
import { wvSavedEntryKey, type WvSavedDocTab, type WvSavedEntry, type WvSavedLook } from "../../src/lib/saved-windows";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services", "ChromeUtils"], saved: Record<string, any> = {};

describe("modules/saved-look -- a saved tab whose title changed since", function () {
    this.timeout(30000);
    // This computer: number -> its titles, when it was last saved here, its paper's number.
    type Here = Record<number, { titles: string[]; at: number; parent?: number; vague?: string }>;
    let keyRest: (all: WvSavedEntry[], look: WvSavedLook) => Promise<boolean>, here: Here;
    const look: WvSavedLook = {
        keyOf: (id) => (here[id] ? { lib: "u", key: "HERE" + id } : null), idOf: (_l, key) => (here[Number(key.slice(4))] ? Number(key.slice(4)) : null),
        titles: (id) => (here[id] ? here[id].titles : null), vague: (id) => here[id].vague || "",
    };
    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        Object.assign(G, { PathUtils: { join: (...x: string[]) => x.join("/") }, Components: {}, Services: {}, ChromeUtils: { importESModule: () => ({}) }, IOUtils: {} });
        const sql = (n: number): string => String(n).padStart(9, "0");
        G.Zotero = {
            debug: () => {}, logError: (e: Error) => { throw e; }, Prefs: { get: () => undefined }, Date: { dateToSQL: (d: Date) => sql(d.getTime()) },
            Items: { get: (id: number) => (here[id] ? { id, isAttachment: () => !!here[id].parent, parentItemID: here[id].parent } : false) },
            DB: { valueQueryAsync: async (q: string, p: any[]) => {
                const ids = Object.keys(here).map(Number);
                if (/MAX\(itemID\)/.test(q)) return Math.max(0, ...ids.filter((i) => sql(here[i].at) < p[0])) || null;
                return ids.filter((i) => p.includes(i)).map((i) => sql(here[i].at)).sort().pop() || null;
            } },
        };
        keyRest = (await import("../../src/modules/saved-look")).wvSavedKeyRest;
    });
    after(() => { for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    const win = (savedAt: number, ...tabs: Array<[number, string]>): WvSavedEntry => ({ kind: "reader", savedAt, tabs: tabs.map(([itemID, title]): WvSavedDocTab => ({ itemID, title })) });
    /** The keys given, over two openings of the menu. */
    const keys = async (h: Here, ...wins: WvSavedEntry[]): Promise<Array<string | undefined>> => {
        here = h;
        for (let n = 0; n < 2; n++) {
            for (const w of wins) wvSavedEntryKey(w, look);
            await keyRest(wins, look);
        }
        return wins.flatMap((w) => w.tabs!.map((t) => t.key));
    };
    // Two papers whose window tabs agree, and a later number than all, saved before the window was.
    const base: Here = { 1: { titles: ["Drops"], at: 2 }, 5: { titles: ["Films"], at: 3 }, 9: { titles: ["Last"], at: 3 } }, two: Array<[number, string]> = [[1, "Drops"], [5, "Films"]];
    const CASES: Array<[string, Here, WvSavedEntry[], Array<string | undefined>]> = [
        ["renamed here since: its key", { ...base, 2: { titles: ["Thesis"], at: 60 } }, [win(50, ...two, [2, "Tesis"])], ["HERE1", "HERE5", "HERE2"]],
        ["a PDF whose paper was renamed since: its key", { ...base, 2: { titles: ["PDF", "Thesis"], at: 3, parent: 4, vague: "PDF" }, 4: { titles: ["Thesis"], at: 60 } }, [win(50, ...two, [2, "Tesis"])], ["HERE1", "HERE5", "HERE2"]],
        ["not saved here since: its title cannot have changed, so it is another computer's", { ...base, 2: { titles: ["Thesis"], at: 3 } }, [win(50, ...two, [2, "Jets"])], ["HERE1", "HERE5", undefined]],
        ["its number may have been given again since", { 1: base[1], 5: base[5], 6: { titles: ["Thesis"], at: 60 } }, [win(50, ...two, [6, "Tesis"])], ["HERE1", "HERE5", undefined]],
        // The second reader's own inputs (N1 to N4).
        ["\"PDF\" got its key at the first look: still no proof", { ...base, 1: { titles: ["PDF", "Drops"], at: 2, vague: "PDF" }, 2: { titles: ["Thesis"], at: 60 } }, [win(5, [1, "PDF"], [2, "Jets"])], ["HERE1", undefined]],
        ["one title agrees by chance", { ...base, 1: { titles: ["Rims"], at: 2 }, 3: { titles: ["Plates"], at: 60 } }, [win(50, [1, "Rims"], [3, "Note"])], ["HERE1", undefined]],
        ["one paper under the same number on both computers", { ...base, 5: { titles: ["Drops"], at: 3 }, 4: { titles: ["Jets"], at: 60 } }, [win(50, [5, "Drops"], [4, "Waves"])], ["HERE5", undefined]],
        ["another computer's window dated after one of this one", { ...base, 5: { titles: ["Jets"], at: 60 } }, [win(10, [1, "Drops"]), win(54, [5, "Rims"])], ["HERE1", undefined]],
    ];
    it("each window is asked once, when its libraries are loaded", async () => {
        const w = win(50, ...two, [2, "Tesis"]), h: Here = { ...base, 2: { titles: ["Thesis"], at: 3 } };
        here = h;
        expect([await keyRest([w], { ...look, titles: (id) => (id === 2 ? "unloaded" : look.titles(id)) }), w.renamesAsked]).to.deep.equal([false, undefined], "not loaded");
        expect([await keyRest([w], look), w.renamesAsked, w.tabs![2].key]).to.deep.equal([true, true, undefined], "to be written");
        h[2].at = 60;
        expect([await keyRest([w], look), w.tabs![2].key]).to.deep.equal([false, undefined], "not again");
    });
    it("two computers synced from one account, two papers' numbers exchanged: no key when the file was put back", async () => {
        const synced: Here = { ...base, 3: { titles: ["Jets"], at: 60 }, 4: { titles: ["Waves"], at: 60 } };
        expect(await keys(synced, { ...win(50, ...two, [3, "Waves"]), putBack: true })).to.deep.equal(["HERE1", "HERE5", undefined]);
    });
    for (const [name, h, wins, want] of CASES) it(name, async () => { expect(await keys(h, ...wins)).to.deep.equal(want); });
});
