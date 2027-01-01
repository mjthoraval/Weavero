// Node-tier unit tests for src/lib/page-tabs.ts and the hooks of src/lib/tab-session.ts that take a page tab to another window
// (MJT 2026-12-26). In Zotero: test/page-tabs.spec.js.
import { expect } from "chai";
import { wvPageClaim, wvPageHold, wvPageMoving, wvScrollsPut, WvScroll } from "../../src/lib/page-tabs";
import { wvTabSessionHooksOff, wvTabSessionHooksOn, wvTabSessionRestored, WV_ONLY_TAB_TYPES } from "../../src/lib/tab-session";

describe("lib/page-tabs — a page held between two windows", () => {
    it("given once, through the plain data Zotero copies", () => {
        const page = { q: "drops" }, tab = JSON.parse(JSON.stringify({ type: "wvpeople", data: wvPageHold(page) }));
        expect(wvPageMoving(tab)).to.equal(true);
        expect(wvPageClaim(tab)).to.equal(page);
        expect(wvPageClaim(tab)).to.equal(null);
    });
    it("two at once are not mixed up; one that never arrived is let go", () => {
        const a = { data: wvPageHold("a", 0) }, b = { data: wvPageHold("b", 0) };
        expect(wvPageClaim(b, 10)).to.equal("b");
        expect(wvPageClaim(a, 10 * 60000)).to.equal(null);
    });
    it("a record of the session file, or nothing, is no page on its way", () => {
        for (const t of [null, {}, { data: null }, { data: { icon: "wvpeople" } }]) { expect(wvPageMoving(t)).to.equal(false); expect(wvPageClaim(t)).to.equal(null); }
    });
});

describe("lib/page-tabs — the scroll put back", () => {
    const el = (h: number) => ({ scrollHeight: h, clientHeight: 100, scrollWidth: 50, clientWidth: 50, scrollTop: 0, scrollLeft: 0 });
    const root = (o: Record<string, unknown[]>) => ({ getElementsByClassName: (c: string) => o[c] || [] }) as unknown as Element;
    const s: WvScroll[] = [{ cls: "list", n: 1, top: 400, left: 0 }];
    it("waits for the element, then for its rows, and is then done", () => {
        const short = el(200), long = el(900);
        expect(wvScrollsPut(root({}), s)).to.deep.equal(s);
        expect(wvScrollsPut(root({ list: [el(900), short] }), s)).to.deep.equal(s);
        expect(short.scrollTop).to.equal(0);
        expect(wvScrollsPut(root({ list: [el(900), long] }), s)).to.deep.equal([]);
        expect(long.scrollTop).to.equal(400);
    });
    it("a list hears of it at once, and only when it moved", () => {
        const heard: number[] = [], list = { ...el(900), ownerDocument: { defaultView: { Event } }, dispatchEvent: (e: Event) => { if (e.type === "scroll") heard.push(list.scrollTop); return true; } };
        const r = root({ list: [el(900), list] });
        wvScrollsPut(r, s);
        expect(heard).to.deep.equal([400]);
        wvScrollsPut(r, s);
        expect(heard).to.deep.equal([400]);
    });
    it("the last time: as far as it goes", () => {
        const short = el(200);
        expect(wvScrollsPut(root({ list: [el(900), short] }), s, true)).to.deep.equal([]);
        expect(short.scrollTop).to.equal(400);
        expect(wvScrollsPut(null, s, true)).to.deep.equal([]);
    });
});

describe("lib/tab-session — the hooks that take a tab to another window", () => {
    const zoteros = { reader: () => ({}) };
    const fake = (transfer = true) => ({ Zotero_Tabs: { tabHooks: { restoreState: {}, moveToNewWindow: { ...zoteros }, ...(transfer ? { transfer: { ...zoteros } } : {}) } as Record<string, Record<string, (...a: unknown[]) => unknown>> } });
    const mover = (log: unknown[], id: string | null) => ({
        entry: (t: unknown) => { log.push(["entry", t]); return { type: "wvpeople", title: "", data: wvPageHold("page") }; },
        take: (t: unknown, i: number) => { log.push(["take", wvPageClaim(t), i]); return id; },
        newWindow: async (t: unknown, g: unknown) => { log.push(["new", t, g]); },
    });
    it("one of each per page tab type; Zotero's own are left alone; off, only Weavero's go", () => {
        const w = fake(), h = w.Zotero_Tabs.tabHooks;
        wvTabSessionHooksOn(w, "t1", undefined, mover([], null));
        for (const a of ["transfer", "moveToNewWindow"]) expect(Object.keys(h[a]).sort()).to.deep.equal(["reader", ...WV_ONLY_TAB_TYPES].sort());
        wvTabSessionHooksOff(w);
        for (const a of ["transfer", "moveToNewWindow"]) expect(Object.keys(h[a])).to.deep.equal(["reader"]);
    });
    it("Zotero 10 has no transfer: none is made up", () => {
        const w = fake(false);
        wvTabSessionHooksOn(w, "t1", undefined, mover([], null));
        expect(w.Zotero_Tabs.tabHooks.transfer).to.equal(undefined);
        expect(w.Zotero_Tabs.tabHooks.moveToNewWindow.wvpeople).to.be.a("function");
    });
    it("a page from another window is made a tab, though the window's hook was put on before; the session's record is still gone past", async () => {
        const w = fake(), log: unknown[] = [], h = w.Zotero_Tabs.tabHooks;
        wvTabSessionHooksOn(w, "t1");
        wvTabSessionHooksOn(w, "t1", undefined, mover(log, "tab-9"));
        const entry = JSON.parse(JSON.stringify(h.transfer.wvpeople({ id: "x" })));
        expect(await h.restoreState.wvpeople(entry, 3, {})).to.deep.equal({ itemID: null, id: "tab-9" });
        expect(log[1]).to.deep.equal(["take", "page", 3]);
        expect(wvTabSessionRestored(w)).to.equal(false);
        expect(await h.restoreState.wvpeople({ type: "wvpeople", data: {} }, 3, {})).to.deep.equal({ itemID: null });
        expect(wvTabSessionRestored(w)).to.equal(true);
    });
    it("a page the window would not take: no id, so Zotero leaves the tab where it was", async () => {
        const w = fake(), h = w.Zotero_Tabs.tabHooks;
        wvTabSessionHooksOn(w, "t1", undefined, mover([], null));
        const r = await h.restoreState.wvpeople({ data: wvPageHold("page") }, 0, {}) as { id?: string };
        expect(r.id).to.equal(undefined);
    });
    it("a new window: where Zotero says it was dropped, or nowhere for the menu's", async () => {
        const w = fake(), log: unknown[] = [], h = w.Zotero_Tabs.tabHooks, tab = { id: "x" }, geometry = { screenX: 5 };
        wvTabSessionHooksOn(w, "t1", undefined, mover(log, null));
        await h.moveToNewWindow.wvsuggested(tab, 1, { geometry });
        await h.moveToNewWindow.wvsuggested(tab, 1);
        await h.moveToNewWindow.wvlibover(tab, 1);
        expect(log).to.deep.equal([["new", tab, geometry], ["new", tab, null], ["new", tab, null]]);
    });
});
