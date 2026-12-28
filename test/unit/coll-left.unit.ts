// The right-clicked collection given back when the user leaves Zotero (Zotero 10): when, and when not yet.
import { expect } from "chai";
import { WV_LEFT_READ_MS, WV_LEFT_TICK_MS, wvCollLeft, wvLeftActed, type WvLeftCommand } from "../../src/lib/coll-left";

describe("lib/coll-left", () => {
    const g = globalThis as unknown as { setTimeout: unknown; clearTimeout: unknown };
    let had: unknown[], realNow: () => number, t: number, due: Array<{ at: number; fn: () => void }>;
    let c: WvLeftCommand | null, away: boolean, home: boolean, dialog: boolean, typing: boolean, given: number;
    const left = () => wvCollLeft({ now: () => c, away: () => away, home: () => home, dialog: () => dialog, give: () => { if (typing) return; given++; c = null; } });
    const pass = (ms: number) => {
        const end = t + ms;
        for (;;) { const n = due.filter((d) => d.at <= end).sort((a, b) => a.at - b.at)[0]; if (!n) break; due.splice(due.indexOf(n), 1); t = n.at; n.fn(); }
        t = end;
    };
    const LONG = 20 * WV_LEFT_TICK_MS + WV_LEFT_READ_MS;
    beforeEach(() => {
        had = [g.setTimeout, g.clearTimeout]; realNow = Date.now; t = 1000; due = [];
        g.setTimeout = (fn: () => void, ms: number) => { const d = { at: t + ms, fn }; due.push(d); return d; };
        g.clearTimeout = (d: { at: number; fn: () => void }) => { const i = due.indexOf(d); if (i >= 0) due.splice(i, 1); };
        Date.now = () => t;
        c = {}; away = true; home = true; dialog = false; typing = false; given = 0;
    });
    afterEach(() => { [g.setTimeout, g.clearTimeout] = had; Date.now = realNow; });

    it("given back once nobody is in front, not before the command had its time", () => {
        const l = left();
        wvLeftActed(c!, "exportCollection"); l.look();
        pass(WV_LEFT_READ_MS - 1); expect(given).to.equal(0);
        pass(LONG); expect(given).to.equal(1); expect(due).to.have.length(0);
    });
    it("Zotero in front: nothing, and nothing goes on running", () => {
        const l = left(); away = false;
        wvLeftActed(c!, "exportCollection"); l.look();
        pass(LONG); expect(given).to.equal(0); expect(due).to.have.length(0);
        away = true; l.look(); pass(LONG); expect(given).to.equal(1);
    });
    it("from the main window to a reader window, then to the browser: given back", () => {
        const l = left(); away = false; home = false;
        wvLeftActed(c!, "exportCollection"); l.look();
        pass(LONG); expect(given).to.equal(0);
        away = true; pass(LONG); expect(given).to.equal(1); expect(due).to.have.length(0);
    });
    it("a dialog open: held, also with the browser in front; given back after it", () => {
        const l = left(); dialog = true;
        wvLeftActed(c!, "newSubcollection"); l.look();
        pass(LONG); expect(given).to.equal(0);
        dialog = false; pass(WV_LEFT_TICK_MS); expect(given).to.equal(0);   // one clear look is not enough
        pass(2 * WV_LEFT_TICK_MS); expect(given).to.equal(1);
    });
    it("Delete and the bibliography: their dialog is waited for, however late", () => {
        for (const id of ["deleteCollection", "deleteCollectionAndItems", "createBibCollection"]) {
            c = {}; given = 0; dialog = false;
            const l = left();
            wvLeftActed(c, id); l.look();
            pass(60000); expect(given, id).to.equal(0);
            dialog = true; pass(LONG); expect(given, id).to.equal(0);
            dialog = false; pass(LONG); expect(given, id).to.equal(1);
        }
    });
    it("a name being typed: asked again until it is over", () => {
        const l = left(); typing = true;
        wvLeftActed(c!, "editSelectedCollection"); l.look();
        pass(LONG); expect(given).to.equal(0);
        typing = false; pass(LONG); expect(given).to.equal(1);
    });
    it("no command, or over meanwhile, or torn down: nothing", () => {
        const l = left();
        l.look(); pass(LONG); expect(given).to.equal(0);
        wvLeftActed(c!, "exportCollection"); l.look(); c = null; pass(LONG); expect(given).to.equal(0);
        c = {}; wvLeftActed(c, "exportCollection"); l.look(); l.stop(); pass(LONG); expect(given).to.equal(0);
        expect(due).to.have.length(0);
    });
});
