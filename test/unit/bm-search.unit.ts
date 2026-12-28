// Node-tier unit tests for src/lib/bm-search.ts -- a saved search's bookmark stored as an item's (review of 1.4.0-dev.349, G13).
import { expect } from "chai";
import { wvBmSearchLinks } from "../../src/lib/bm-search";

const ask = {
    item: (lib: number, key: string) => lib === 1 && key === "ITEM2345",
    search: async (lib: number, key: string) => (key === "SRCH2345" ? (lib === 1 ? "Drops, 2020" : "") : null),
    link: (lib: number, key: string) => "zotero://select/" + (lib === 1 ? "library" : "groups/" + lib) + "/searches/" + key,
};
const item = (key: string, more = {}) => ({ id: "x", type: "item", libraryID: 1, itemKey: key, label: "", ...more });
const URL1 = "zotero://select/library/searches/SRCH2345";

describe("lib/bm-search -- a saved search's bookmark that was stored as an item's", () => {
    it("is its link, under the search's name or the one the user gave it, wherever it is; the others stay as they are", async () => {
        const doc = () => ({
            bookmarks: [item("ITEM2345"), item("GONE2345", { label: "Gone" }), { id: "f", type: "folder", children: [item("SRCH2345")] },
                { id: "c", type: "collection", libraryID: 1, collectionKey: "SRCH2345" }],
            readerBookmarks: { "1:DOCS2345": { local: [], global: [item("SRCH2345", { label: "Mine", renamed: true, originalLabel: "old" })] }, "1:OLDS2345": [item("SRCH2345", { label: "SRCH2345" })], "1:NONE2345": null },
        });
        const d = doc();
        expect(await wvBmSearchLinks(d, ask)).to.equal(3);
        const is = doc(), url = (label: string) => ({ id: "x", type: "url", url: URL1, label });
        expect(d.bookmarks).to.deep.equal([is.bookmarks[0], is.bookmarks[1], { id: "f", type: "folder", children: [url("Drops, 2020")] }, is.bookmarks[3]]);
        expect(d.readerBookmarks).to.deep.equal({ "1:DOCS2345": { local: [], global: [url("Mine")] }, "1:OLDS2345": [url("Drops, 2020")], "1:NONE2345": null });
        expect(await wvBmSearchLinks(d, ask), "a second time: nothing").to.equal(0);
    });
    it("a group's search whose name is not known: the label it had, else its link", async () => {
        const d = { bookmarks: [item("SRCH2345", { libraryID: 7, label: "As typed" }), item("SRCH2345", { libraryID: 7 })] };
        expect(await wvBmSearchLinks(d, ask)).to.equal(2);
        expect(d.bookmarks.map((b) => b.label)).to.deep.equal(["As typed", "zotero://select/groups/7/searches/SRCH2345"]);
    });
    it("a store without lists", async () => expect(await wvBmSearchLinks({}, ask)).to.equal(0));
});
