// The panes beside a tab still loading (src/lib/pane-own.ts). In Zotero: test/note-typing-while-loading.spec.js, test/split-restore-pane.spec.js.
import { expect } from "chai";
import { wvPaneOwnUnwire, wvPaneOwnWire } from "../../src/lib/pane-own";

describe("pane-own: the panes beside a tab still loading", () => {
    const g = globalThis as unknown as { Zotero?: unknown }, was = g.Zotero;
    const logged: unknown[] = [];
    beforeEach(() => {
        logged.length = 0;
        // No item is asked for: `Items.get` throws for one not loaded yet (a group's, a tab that comes back with the session).
        g.Zotero = { Items: { get: () => { throw new Error("not yet loaded"); } }, logError: (e: unknown) => { logged.push(e); } };
    });
    after(() => { g.Zotero = was; });

    /** A window whose second tab, of type `type`, is chosen; the item pane is the first tab's. `mode`: what the notes pane shows. */
    const chosen = async (mode: string, type = "reader-loading", tabs?: () => unknown[]) => {
        const ran: string[] = [];
        const pane = { _itemPaneDeck: { style: { visibility: "" }, selectedPanel: { dataset: { tabId: "a" } } }, _notesPaneDeck: { style: { visibility: "" }, selectedPanel: { mode } },
            _handleTabSelect: async () => { ran.push("select"); return "answer"; }, _selectItemContext: () => { ran.push("pane"); } };
        const all = [{ id: "a", type: "reader" }, { id: "b", type }];
        const win = { document: { getElementById: () => pane }, Zotero_Tabs: { selectedID: "b", get _tabs() { return tabs ? tabs() : all; } } };
        wvPaneOwnWire(win, "t1");
        const answer = await pane._handleTabSelect();
        pane._selectItemContext();
        const out = { item: pane._itemPaneDeck.style.visibility, notes: pane._notesPaneDeck.style.visibility, ran: ran.join(), answer };
        wvPaneOwnUnwire(win);
        return out;
    };

    it("a note open in the notes pane is never hidden, its own or a paper's; the other tab's item pane is", async () => {
        for (const mode of ["standaloneNote", "childNote"]) for (const type of ["reader-loading", "note-loading"]) {
            expect(await chosen(mode, type), mode + " " + type).to.deep.equal({ item: "hidden", notes: "", ran: "select,pane", answer: "answer" });
        }
        expect(logged).to.have.length(0);
    });
    it("the list of notes is hidden while the tab loads, and seen beside one that is there", async () => {
        expect((await chosen("notesList")).notes).to.equal("hidden");
        expect((await chosen("notesList", "note-loading")).notes).to.equal("hidden");
        expect((await chosen("notesList", "reader")).notes).to.equal("");
        expect(logged).to.have.length(0);
    });
    it("an error while the panes are judged: Zotero's own functions run and give their answer", async () => {
        const r = await chosen("standaloneNote", "reader-loading", () => { throw new Error("made up"); });
        expect([r.ran, r.answer]).to.deep.equal(["select,pane", "answer"]);
        expect(logged.length).to.be.greaterThan(0);
    });
});
