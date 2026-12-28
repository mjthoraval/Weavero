// A Researchers tab goes to another window (modules/page-tabs.ts): what is typed in it goes with it, and a window whose own tab
// holds something typed keeps it (review of beta.4's data, D5, 2026-12-27). In Zotero: test/page-tabs.spec.js.
import { expect } from "chai";
import { wvL10nStub } from "../../src/lib/l10n";
import { wvPpNewRecord, WvPpRecord } from "../../src/lib/people-record";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services", "ChromeUtils"], saved: Record<string, any> = {};

/** As much of a main window as opening the tab uses: its strip, no page. */
function mainWindow(): any {
    const el = (): any => ({ setAttribute() {}, appendChild() {}, append() {}, remove() {}, style: {}, dataset: {}, classList: { add() {}, remove() {} }, querySelector: () => null, querySelectorAll: () => [], getElementsByClassName: () => [], isConnected: false });
    const w: any = { focus() {}, setTimeout: () => 0, closed: false, addEventListener() {}, removeEventListener() {} };
    w.document = { ...el(), defaultView: w, documentElement: el(), head: el(), getElementById: () => null, createElementNS: el, createElement: el, createXULElement: el, addEventListener() {}, removeEventListener() {} };
    let n = 0;
    w.Zotero_Tabs = { _tabs: [{ id: "library", type: "library" }], selectedID: "library",
        add(o: any) { const id = "t" + (++n); this._tabs.push({ id, ...o }); return { id, container: el() }; },
        select(id: string) { this.selectedID = id; }, close(id: string) { this._tabs = this._tabs.filter((t: any) => t.id !== id); } };
    return w;
}

describe("modules/page-tabs -- what is typed in a Researchers tab that goes to another window (D5)", function () {
    this.timeout(30000);
    let methods: any[], p: any, a: any, b: any, rec: WvPpRecord, told: string[];
    const tab = (w: any): any => w.Zotero_Tabs._tabs.find((t: any) => t.type === "wvpeople") || null;
    const move = (from: any, to: any): string | null => p._wvPtMove(from, tab(from).id, to);

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        Object.assign(G, { PathUtils: { join: (...x: string[]) => x.join("/"), parent: (x: string) => x }, Components: {}, Services: {}, ChromeUtils: { importESModule: () => ({}) }, IOUtils: {} });
        G.Zotero = { debug: () => {}, logError: (e: Error) => { throw e; }, Prefs: { get: () => undefined }, DataDirectory: { dir: "/data" }, getMainWindows: () => [], Libraries: {} };
        methods = [(await import("../../src/modules/people") as any).peopleMethods, (await import("../../src/modules/people-cards") as any).peopleCardsMethods, (await import("../../src/modules/page-tabs") as any).pageTabsMethods];
        wvL10nStub((id: string) => id);
    });
    after(() => { wvL10nStub(null); for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });
    beforeEach(() => {
        class P {}
        for (const m of methods) Object.defineProperties(P.prototype, m);
        p = new (P as any)();
        rec = wvPpNewRecord("p1", "Thoranel", "Mette-Jane");
        told = [];
        Object.assign(p, { _wvPeopleDB: { people: [rec] }, _wvPeopleOn: () => true, _wvPeopleLoad: async () => {}, _wvPeopleTabRender: () => {}, _wvPeopleWireNotifier: () => {}, _wvPeopleWireSelect: () => {}, _wvPeopleTabsPersistSoon: () => {},
            _wvPeoplePlacesSweep: () => {}, _wvPeopleScholarRedraw: () => {}, _wvPeopleRootOf: () => null, _wvPpNoteKeepAll: () => {}, _wvPpPopOf: () => null, _wvSafeguardSourceSelectionBeforeClose: () => {}, _wvWireTag: () => "t",
            _wvToast: (_t: string, l: string[]) => { told.push(...l); return {}; } });
        G.Zotero.Weavero = { plugin: p };
        a = mainWindow(); b = mainWindow();
        p._wvPeopleTabOpen(a, { personID: "p1", edit: true });
    });

    const card = (value: string): any => ({ card: "contact", rec: "p1", id: null, kind: "email", label: "work", custom: "", value, err: "" });

    it("an email half typed in the Contact card goes with the page, and is not left behind", () => {
        p._wvPeopleCardSetEdit(a, card("ada@exam"));
        expect(move(a, b)).to.be.a("string");
        expect(p._wvPeopleCardEdit(b)).to.deep.include({ value: "ada@exam", rec: "p1" });
        expect(p._wvPeopleCardEdit(a)).to.equal(null);
        expect(tab(a)).to.equal(null);
    });

    it("the address of a profile half typed goes with the page", () => {
        p._wvPeopleProfileAsk(a, { id: "p1", at: "ids" });
        const form = (w: any): any => { let got: any = null; p._wvPeopleProfileForm = (_w: any, _p: any, _r: any, x: any) => { got = x; }; p._wvPeopleProfileFormAt(w, null, rec, "ids"); return got; };
        Object.assign(form(a), { text: "https://exam", busy: true });
        expect(move(a, b)).to.be.a("string");
        expect(form(b), "its reading stays with the window it left").to.deep.include({ text: "https://exam", busy: false });
        expect(form(a)).to.equal(null);
    });

    const there: Array<[string, (w: any) => void]> = [
        ["an email half typed", (w) => p._wvPeopleCardSetEdit(w, card("bo@exam"))],
        ["a contact detail's own label alone", (w) => p._wvPeopleCardSetEdit(w, { ...card(""), label: "custom", custom: "Lab" })],
        ["a contact detail opened to be changed", (w) => p._wvPeopleCardSetEdit(w, { ...card("bo@example.org"), id: "c1" })],
        ["a custom field's label alone", (w) => p._wvPeopleCardSetEdit(w, { ...card(""), card: "custom", label: "Offi" })],
        ["a custom field's value alone", (w) => p._wvPeopleCardSetEdit(w, { ...card("B 21"), card: "custom", label: "" })],
        ["a value being edited", (w) => { p._wvPeopleViewOf(w).editing = { fact: "orcid", value: null, text: "0000" }; }],
        ["a name changed", (w) => { p._wvPeopleViewOf(w).nameEdit = { id: "p1", last: "Thoranelle", first: "Mette-Jane", err: false }; }],
        ["a tag half typed", (w) => { p._wvPeopleViewOf(w).tagDraft = { id: "p1", pane: true, text: "hal" }; }],
    ];
    for (const [what, type] of there) {
        it("the other window's own tab holds " + what + ": both tabs stay as they are, and the user is told", () => {
            p._wvPeopleTabOpen(b, { personID: "p1", edit: true });
            type(b);
            const view = JSON.stringify(p._wvPeopleViewOf(b), (_k, v) => (v instanceof Map || v instanceof Set ? [...v] : v)), form = p._wvPeopleCardEdit(b);
            p._wvPeopleViewOf(a).q = "from a";
            expect(move(a, b)).to.equal(null);
            expect(tab(a), "stays").to.not.equal(null);
            expect(JSON.stringify(p._wvPeopleViewOf(b), (_k, v) => (v instanceof Map || v instanceof Set ? [...v] : v))).to.equal(view);
            expect(p._wvPeopleCardEdit(b)).to.equal(form);
            expect(told).to.deep.equal(["weavero-people-move-typed"]);
        });
    }

    it("a new form open there with nothing typed in it holds no page back, and what comes is not put in it", () => {
        for (const form of [card(""), { ...card(""), card: "custom", label: "" }]) {
            if (!tab(a)) p._wvPeopleTabOpen(a, { personID: "p1", edit: true });
            p._wvPeopleTabOpen(b, { personID: "p1", edit: true });
            p._wvPeopleCardSetEdit(b, form);
            p._wvPeopleCardSetEdit(a, card("ada@exam"));
            expect(move(a, b)).to.be.a("string");
            expect(p._wvPeopleCardEdit(b)).to.deep.equal(card("ada@exam"));
        }
        expect(told).to.deep.equal([]);
    });

    it("nothing typed there: that tab shows the page, as before", () => {
        p._wvPeopleTabOpen(b, {});
        Object.assign(p._wvPeopleViewOf(b), { nameEdit: { id: "p1", last: "Thoranel", first: "Mette-Jane", err: false }, q: "a search" });
        p._wvPeopleViewOf(a).q = "from a";
        expect(move(a, b)).to.be.a("string");
        expect(p._wvPeopleViewOf(b)).to.deep.include({ q: "from a", sel: "p1", pageEdit: true });
        expect(told).to.deep.equal([]);
    });
});
