import { assert } from "chai";
import { wvOlFindEntry } from "../../src/lib/outline-match";

const e = (title: string, page: number | null, y = 0) => ({ title, position: page == null ? null : { pageIndex: page, rects: [[0, y, 1, y]] } });

describe("outline-match: the entry a panel row stands for", () => {
    it("the row's own index when that entry is it", () => {
        const flat = [e("Notes", 1), e("Notes", 1), e("End", 2)];
        assert.strictEqual(wvOlFindEntry(flat, e("Notes", 1), 1), 1);
        assert.strictEqual(wvOlFindEntry(flat, e("Notes", 1), 0), 0);
    });
    it("moved: the one entry with its title and place", () => {
        assert.strictEqual(wvOlFindEntry([e("New", 0), e("A", 0), e("B", 1)], e("B", 1), 1), 2);
    });
    it("same title and page, other rectangles: still it", () => {
        assert.strictEqual(wvOlFindEntry([e("New", 0), e("A", 3, 5)], e("A", 3, 9), 0), 1);
    });
    it("same title on another page is another entry", () => {
        assert.strictEqual(wvOlFindEntry([e("Results", 7)], e("Results", 3), 0), -1);
    });
    it("two that fit and none at the index: not told apart", () => {
        assert.strictEqual(wvOlFindEntry([e("X", 0), e("A", 3, 5), e("A", 3, 6)], e("A", 3, 9), 0), -1);
        assert.strictEqual(wvOlFindEntry([e("X", 0), e("A", 3, 5), e("A", 3, 6)], e("A", 3, 9), 2), 2);
    });
    it("an EPUB entry goes by its href", () => {
        const flat = [{ title: "A", href: "x.xhtml" }, { title: "A", href: "y.xhtml" }];
        assert.strictEqual(wvOlFindEntry(flat, { title: "A", href: "y.xhtml" }, 0), 1);
        assert.strictEqual(wvOlFindEntry(flat, { title: "A", href: "z.xhtml" }, 0), -1);
    });
    it("a row without a place goes by its title; no row, no entry", () => {
        assert.strictEqual(wvOlFindEntry([e("A", 0), e("B", 1)], { title: "B" }, 0), 1);
        assert.strictEqual(wvOlFindEntry([e("A", 0)], null, 0), -1);
    });
    it("alike but for the address, or but for the title: the right one", () => {
        const links = [{ title: "Site", url: "https://a.example" }, { title: "Site", url: "https://b.example" }];
        assert.strictEqual(wvOlFindEntry(links, { ...links[1] }, 0), 1);
        assert.strictEqual(wvOlFindEntry([e("A", 3, 5), e("B", 3, 5)], e("B", 3, 5), 0), 1);
    });
});
