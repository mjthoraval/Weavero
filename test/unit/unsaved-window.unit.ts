// The "not saved" notice stands over the window the change was made in (lib/unsaved.ts): the main or reader window used last. It went
// to the library's, also for a PDF in a window of its own, perhaps on another screen (31 December 2026).
import { expect } from "chai";
import { wvUnsavedAfter, wvUnsavedNotice, wvUnsavedOver } from "../../src/lib/unsaved";

describe("a change that is not saved: said over the window it was made in", () => {
    const g = globalThis as unknown as { Services?: unknown; Zotero?: unknown }, had = { Services: g.Services, Zotero: g.Zotero };
    interface Win { type: string; closed: boolean; boxes: Set<string>; document: { getElementById(id: string): { remove(): void } | null; documentElement: { getAttribute(name: string): string | null } } }
    const win = (type: string): Win => {
        const boxes = new Set<string>();
        return { type, closed: false, boxes, document: { getElementById: (id) => (boxes.has(id) ? { remove: () => { boxes.delete(id); } } : null), documentElement: { getAttribute: (n) => (n === "windowtype" ? type : null) } } };
    };
    let main: Win, own: Win, last: Win, wins: Win[], shown: unknown[];
    const plugin = () => ({ _wvToast: (_t: string, _m: string[], o: { id: string; win?: Win | null }) => { const w = o.win || main; shown.push(w === main ? "library" : w === own ? "the PDF's own" : "?"); w.boxes.add(o.id); return true; } });
    beforeEach(() => {
        main = win("navigator:browser"); own = win("zotero:reader"); last = own; wins = [main, own]; shown = [];
        const list = (type: string | null) => { const all = wins.filter((w) => !w.closed && (!type || w.type === type)); let i = 0; return { hasMoreElements: () => i < all.length, getNext: () => all[i++], [Symbol.iterator]: () => all[Symbol.iterator]() }; };
        g.Services = { wm: { getMostRecentWindow: () => last, getEnumerator: list } };
        g.Zotero = { debug: () => {}, logError: () => {}, getMainWindow: () => main, getMainWindows: () => [main] };
    });
    after(() => { g.Services = had.Services; g.Zotero = had.Zotero; });
    const ID = "wv-bm-unsaved-toast";

    it("in a PDF's own window: there, not over the library; written again: gone from there", () => {
        const p = plugin();
        expect(wvUnsavedNotice(p, "bm", "weavero-unsaved-write")).to.equal(true);
        expect([shown, own.boxes.has(ID), main.boxes.has(ID)]).to.deep.equal([["the PDF's own"], true, false]);
        wvUnsavedOver(p, "bm");
        expect(own.boxes.has(ID)).to.equal(false);
    });
    it("in the library: there, as before", () => {
        last = main;
        wvUnsavedNotice(plugin(), "bm", "weavero-unsaved-write");
        expect(shown).to.deep.equal(["library"]);
    });
    it("another window comes in front while the file is written: the window of the change", async () => {
        const write = Promise.resolve({ ok: false } as never), said = wvUnsavedAfter(plugin(), "bm", "", false, write);
        last = main;
        await said;
        expect(shown).to.deep.equal(["the PDF's own"]);
    });
    it("its window closed while the file is written, or a window without documents in front: the library's", async () => {
        const said = wvUnsavedAfter(plugin(), "bm", "", false, Promise.resolve({ ok: false } as never));
        own.closed = true;
        await said;
        last = win("zotero:pref");
        wvUnsavedNotice(plugin(), "ol", "weavero-unsaved-write");
        expect(shown).to.deep.equal(["library", "library"]);
    });
});
