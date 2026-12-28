// The columns' refresh of a new build waits for the one under way (lib/plugin-api-batch.ts). What is under way may be a promise
// of the build that has just ended, "dead" once Firefox has dropped that build's scope: a wait that fails must not lose the
// refresh, or the new build's columns are missing until something else refreshes the lists (the master's reading, 2026-12-27).
import { expect } from "chai";
import { wvPluginApiBatch } from "../../src/lib/plugin-api-batch";

const G = globalThis as unknown as { Zotero?: unknown };
const dead = () => { throw new TypeError("can't access dead object"); };
const soon = (ms = 30) => new Promise((r) => setTimeout(r, ms));

describe("lib/plugin-api-batch -- a refresh under way that cannot be waited for", () => {
    const was = G.Zotero;
    let sent = 0, logged: string[] = [], Z: { Weavero: { plugin: object } };
    let ends = true, left = 0;
    let cols: { _refresh(): Promise<void>; _wvRefreshing?: unknown };

    beforeEach(() => {
        sent = left = 0;
        ends = true;
        logged = [];
        const seen = new Map<string, { notify(event: string, type: string): void }>();
        class Columns {
            async _refresh() { sent++; for (const o of seen.values()) o.notify("refresh", "itemtree"); if (!ends) await new Promise(() => {}); }
        }
        cols = new Columns();
        Z = {
            Weavero: { plugin: {} },
            ItemTreeManager: { _columnManager: cols },
            Notifier: { registerObserver: (o: { notify(): void }) => { left++; seen.set("a", o); return "a"; }, unregisterObserver: (id: string) => { left--; seen.delete(id); } },
            getMainWindows: () => [],
            logError: (e: Error) => { logged.push(e.message); },
        } as unknown as typeof Z;
        G.Zotero = Z;
    });
    after(() => { G.Zotero = was; });

    const batch = () => wvPluginApiBatch(() => { cols._refresh(); cols._refresh(); });
    /** The field itself throws when it is read, until something is put there. */
    const deadField = () => Object.defineProperty(cols, "_wvRefreshing", { configurable: true, get: dead,
        set(v) { Object.defineProperty(cols, "_wvRefreshing", { configurable: true, writable: true, enumerable: true, value: v }); } });

    it("a dead promise of the build before: the refresh is sent, once, and the error is logged", async () => {
        cols._wvRefreshing = new Proxy({}, { get: dead });
        batch();
        await soon();
        expect(sent).to.equal(1);
        expect(logged.join()).to.include("dead object");
        expect(cols._wvRefreshing, "nothing dead is left for the next batch").to.equal(undefined);
    });

    it("the field throws when it is read: the same", async () => {
        deadField();
        batch();
        await soon();
        expect(sent).to.equal(1);
        expect(logged.join()).to.include("dead object");
        expect(cols._wvRefreshing).to.equal(undefined);
    });

    it("this build ended meanwhile: it sends nothing, its end has", async () => {
        cols._wvRefreshing = new Proxy({}, { get: dead });
        batch();
        Z.Weavero.plugin = {};
        await soon();
        expect(sent).to.equal(0);
    });

    it("Zotero's refresh never ends (its window closed meanwhile): nothing goes on listening, and the mark goes at the limit", async function () {
        this.timeout(12000);
        ends = false;
        batch();
        await soon();
        expect([sent, left], "heard: no observer left").to.deep.equal([1, 0]);
        expect(cols._wvRefreshing, "still under way").to.be.a("promise");
        await soon(8100);
        expect(cols._wvRefreshing, "after the limit").to.equal(undefined);
    });

    it("one that can be waited for: sent after it, not before", async () => {
        let end = () => {};
        cols._wvRefreshing = new Promise<void>((r) => { end = () => { delete cols._wvRefreshing; r(); }; });
        batch();
        await soon();
        expect(sent, "while it runs").to.equal(0);
        end();
        await soon(250);
        expect(sent, "after it").to.equal(1);
        expect(logged).to.deep.equal([]);
    });
});
