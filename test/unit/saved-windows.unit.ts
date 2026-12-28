// The saved windows' rules that need no Zotero (src/lib/saved-windows.ts).
import { expect } from "chai";
import { wvSavedDocs, wvSavedEntryKey, wvSavedOrder, wvSavedPutBack, wvSavedResolve, wvSavedRest, wvSavedTabKeyed, wvSavedTitles, wvSavedWindowShownIn, type WvSavedLook, type WvSavedDocTab } from "../../src/lib/saved-windows";

describe("saved-windows", () => {
    describe("which session's box shows a saved window", () => {
        const listed = ["a", "b"];
        it("its own, current or not", () => {
            expect(wvSavedWindowShownIn("a", "a", listed)).to.equal("a");
            expect(wvSavedWindowShownIn("b", "a", listed)).to.equal("b");
        });
        it("the current one's when it has none, or one that is not in the list", () => {
            for (const own of [null, undefined, "", "gone"]) expect(wvSavedWindowShownIn(own, "a", listed), String(own)).to.equal("a");
            expect(wvSavedWindowShownIn("b", "a", []), "sessions turned off").to.equal("a");
        });
        it("no session current: with the open windows (null), or in its own", () => {
            expect(wvSavedWindowShownIn("gone", null, listed)).to.equal(null);
            expect(wvSavedWindowShownIn(null, undefined, listed)).to.equal(null);
            expect(wvSavedWindowShownIn("b", null, listed)).to.equal("b");
        });
    });

    describe("whose documents a saved window holds", () => {
        // This computer: number -> its library, key and tab titles.
        const HERE: Record<number, { lib: string; key: string; titles: string[] | "unloaded" }> = {
            1: { lib: "u", key: "AAAA", titles: ["Drops", "Wvtest - 2021 - Drops"] }, 2: { lib: "g7", key: "BBBB", titles: ["Bubbles"] }, 3: { lib: "g7", key: "CCCC", titles: "unloaded" },
        };
        const look: WvSavedLook = {
            keyOf: (id) => (HERE[id] ? { lib: HERE[id].lib, key: HERE[id].key } : null),
            idOf: (lib, key) => Number(Object.keys(HERE).find((id) => HERE[Number(id)].lib === lib && HERE[Number(id)].key === key)) || null,
            titles: (id) => (HERE[id] ? HERE[id].titles : null),
            vague: () => "",
        };
        const old = (itemID: number, title: string): WvSavedDocTab => ({ itemID, isNote: false, title });
        const main = (itemID: number, title: string): WvSavedDocTab => ({ type: "reader", title, data: { itemID, wvGroupId: "g" } });
        const lib: WvSavedDocTab = { type: "library", title: "My Library", data: {} };
        const ids = (tabs: WvSavedDocTab[]) => wvSavedDocs(tabs, look).map((d) => d && d.itemID);

        it("the key decides, whatever the number and the title", () => {
            expect(ids([{ ...old(2, "x"), lib: "u", key: "AAAA" }, { ...main(99, "x"), lib: "g7", key: "CCCC" }])).to.deep.equal([1, 3]);
            expect(ids([{ ...old(1, "Drops"), lib: "u", key: "ZZZZ" }, { ...old(1, "Drops"), lib: "g8", key: "AAAA" }, { ...old(1, "Drops"), key: "AAAA" }])).to.deep.equal([null, null, null]);
        });
        it("without a key: by the number when the title agrees", () => {
            expect(ids([old(1, "Drops"), old(1, "Wvtest - 2021 - Drops"), main(2, " Bubbles ")])).to.deep.equal([1, 1, 2]);
            expect(ids([old(1, "Bubbles"), old(77, "Drops")])).to.deep.equal([null, null]);
        });
        it("its library not loaded: known by its number, not sure", () => {
            expect(wvSavedDocs([old(3, "x")], look)).to.deep.equal([{ itemID: 3, sure: false }]);
        });
        it("with no title: as the rest of its window", () => {
            expect(wvSavedDocs([old(1, "")], look), "nothing to go by").to.deep.equal([{ itemID: 1, sure: false }]);
            expect(wvSavedDocs([old(1, ""), old(2, "Bubbles")], look)).to.deep.equal([{ itemID: 1, sure: true }, { itemID: 2, sure: true }]);
            expect(ids([old(1, ""), old(2, "Drops")]), "another computer's numbers").to.deep.equal([null, null]);
        });

        it("the key is added beside the number, never to a library tab, nor for a feed", () => {
            expect(wvSavedTabKeyed(old(1, "Drops"), look)).to.deep.equal({ itemID: 1, isNote: false, title: "Drops", lib: "u", key: "AAAA" });
            expect(wvSavedTabKeyed(main(2, "x"), look)).to.deep.equal({ type: "reader", title: "x", data: { itemID: 2, wvGroupId: "g" }, lib: "g7", key: "BBBB" });
            expect(wvSavedTabKeyed(lib, look)).to.equal(lib);
            const t = old(1, "Drops");
            expect(wvSavedTabKeyed(t, { ...look, keyOf: () => ({ lib: "", key: "AAAA" }) })).to.equal(t);
            expect(wvSavedTabKeyed(old(77, "x"), look)).to.deep.equal(old(77, "x"));
        });
        it("a window stored before gets the keys of the documents that are sure, once", () => {
            const e = { kind: "main", tabs: [lib, main(1, "Drops"), main(2, "Drops"), main(3, "x")] };
            expect(wvSavedEntryKey(e, look)).to.equal(true);
            expect(e.tabs.map((t) => t.key)).to.deep.equal([undefined, "AAAA", undefined, undefined]);
            expect(wvSavedEntryKey(e, look)).to.equal(false);
        });

        // Stored without a key, the title no longer the same: renamed here, or another computer's (review b4read D1).
        describe("the title changed since", () => {
            const win = (savedAt: number | undefined, ...tabs: WvSavedDocTab[]) => ({ kind: "main", savedAt, tabs });
            // What was given back: the tab's title, the number trusted, and when its window was saved.
            const rest = (wins: Array<ReturnType<typeof win>>, l = look) => wvSavedRest(wins, l).map((r) => [r.tab.title, r.itemID, r.at]);
            const l: WvSavedLook = { ...look, titles: (id) => (id === 4 ? ["Films"] : id === 5 ? ["PDF", "Rims"] : id === 6 ? ["PDF", "Plates"] : look.titles(id)), vague: (id) => (id === 5 || id === 6 ? "PDF" : "") };
            const two = [old(1, "Drops"), old(4, "Films")], keyed = (n: number, title: string, key: string): WvSavedDocTab => ({ ...old(n, title), lib: "u", key });
            const CASES: Array<[string, Array<ReturnType<typeof win>>, Array<[string, number, number]>]> = [
                ["renamed, two others of its window agree", [win(5, lib, ...two, main(2, "Bubles"))], [["Bubles", 2, 5]]],
                ["one of the two has its key", [win(5, keyed(1, "Drops", "AAAA"), old(4, "Films"), old(2, "Bubles"))], [["Bubles", 2, 5]]],
                ["only one agrees", [win(5, old(1, "Drops"), old(2, "Bubles"))], []],
                ["one paper in two tabs is one", [win(5, old(1, "Drops"), old(1, "Wvtest - 2021 - Drops"), old(2, "Bubles"))], []],
                ["as many do not agree", [win(5, ...two, old(2, "Bubles"), old(77, "Jets"))], []],
                ["a paper in two tabs that does not is one", [win(5, ...two, old(2, "Bubles"), old(2, "Bubbels"))], [["Bubles", 2, 5], ["Bubbels", 2, 5]]],
                ["alone in its window, two of another window agree", [win(4, ...two), win(5, old(2, "Bubles"))], []],
                ["another computer: none agrees", [win(4, old(1, "Waves")), win(5, old(2, "Jets"))], []],
                ["\"PDF\" agrees twice: no proof", [win(5, old(5, "PDF"), old(6, "PDF"), old(2, "Bubles"))], []],
                ["\"PDF\" beside two that do: neither for nor against", [win(5, ...two, old(5, "PDF"), old(2, "Bubles"))], [["Bubles", 2, 5]]],
                ["a key that has another number here, in any window: another computer's file", [win(4, keyed(2, "x", "AAAA")), win(5, ...two, old(2, "Bubles"))], []],
                ["a key that is not found here does not agree", [win(5, ...two, old(2, "Bubles"), keyed(1, "x", "ZZZZ"))], []],
                ["a key that agrees, renamed since: neither for nor against", [win(5, old(4, "Films"), keyed(1, "x", "AAAA"), old(2, "Bubles"))], []],
                ["the number is no item's here", [win(5, ...two, old(77, "Jets"))], []],
                ["its library is not loaded yet: not looked at, and does not agree", [win(5, ...two, old(3, "x")), win(6, ...two, old(3, "x"), old(2, "Bubles"))], []],
                ["no title: it goes with the rest of its window", [win(5, ...two, old(2, ""))], []],
                ["not known when it was saved", [win(undefined, ...two, old(2, "Bubles"))], []],
            ];
            for (const [name, wins, want] of CASES) it(name, () => { expect(rest(wins, l)).to.deep.equal(want); });
            it("the file was put back from a backup: never; another window saved here since: as before", () => {
                const doc = wvSavedPutBack({ version: 1, windows: [win(5, ...two, old(2, "Bubles"))] });
                expect(rest(doc.windows, l)).to.deep.equal([]);
                expect(rest([...doc.windows, win(6, ...two, old(2, "Bubles"))], l)).to.deep.equal([["Bubles", 2, 6]]);
                for (const odd of [null, 3, {}, { windows: 3 }, { windows: [null, 3] }]) expect(wvSavedPutBack(odd)).to.equal(odd);
            });
        });

        it("opens with this computer's numbers; what is not found is left", () => {
            const gone = { ...main(1, "Gone"), lib: "u", key: "ZZZZ" }, e = { kind: "main", name: "W", tabs: [lib, { ...main(99, "D"), lib: "u", key: "AAAA" }, gone] };
            const r = wvSavedResolve(e, look);
            expect(r.open).to.deep.equal({ kind: "main", name: "W", tabs: [lib, { type: "reader", title: "D", data: { itemID: 1, wvGroupId: "g" } }] });
            expect(r.left).to.deep.equal([gone]);
            expect(r.left![0], "the stored tab itself").to.equal(gone);
            expect(e.tabs, "the record is not changed").to.have.lengthOf(3);
        });
        it("a tab with no document opens with the others", () => {
            const tabs = [{ type: "library", title: "" }, { type: "wv-people", title: "Researchers" }];
            const none = { keyOf: () => null, idOf: () => null, titles: () => null, vague: () => "" };
            expect(wvSavedResolve({ kind: "main", tabs }, none)).to.deep.equal({ open: { kind: "main", tabs }, left: null });
        });

        it("all of it, or none", () => {
            expect(wvSavedResolve({ tabs: [old(1, "Drops")] }, look)).to.deep.equal({ open: { tabs: [old(1, "Drops")] }, left: null });
            const none = wvSavedResolve({ tabs: [lib, old(1, "Bubbles")] }, look);
            expect(none.open).to.equal(null);
            expect(none.left).to.have.lengthOf(1);
        });

        it("the titles Zotero gives a tab, by the setting and by the attachment", () => {
            const t = wvSavedTitles({ own: "PDF", file: "a.pdf", parent: { title: "Drops", creator: "\u2068Wvtest\u2069", year: "2021" } });
            expect(t).to.have.members(["PDF", "a.pdf", "Drops", "Wvtest - 2021 - Drops", "Drops - Wvtest - 2021", "PDF - Wvtest - 2021"]);
            expect(wvSavedTitles({ own: "Note", parent: null })).to.deep.equal(["Note"]);
            expect(wvSavedTitles({ own: "PDF", parent: { title: "Drops", creator: "", year: "0000" } })).to.have.members(["PDF", "Drops"]);
        });
    });

    it("a reopened window's tabs in the order they were saved, a document in twice, one that did not come, one more", () => {
        const t = (...ids: number[]) => ids.map((itemID) => ({ itemID }));
        expect(wvSavedOrder(t(2, 1, 9, 1), [1, 2, 3, 1])).to.deep.equal(t(1, 2, 1, 9));
        expect(wvSavedOrder(t(5), [])).to.deep.equal(t(5));
    });
});
