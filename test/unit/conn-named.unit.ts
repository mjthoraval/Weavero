import { expect } from "chai";
import { WvConnNamed } from "../../src/modules/connections-named";

describe("the names on the round map, as places of their own", () => {
    const made = (): WvConnNamed => {
        const N = new WvConnNamed();
        N.all.push({ key: "a", b: { x: 10, y: 10, w: 50, h: 14 } }, { key: "b", b: { x: 10, y: 40, w: 50, h: 14 } }, { key: "hub", b: { x: 100, y: 10, w: 50, h: 14 } });
        return N;
    };
    it("whose name is at a point; two pixels beside it still, nobody's farther off", () => {
        const N = made();
        expect(N.at(30, 17, "", null)).to.equal("a");
        expect(N.at(8, 17, "", null)).to.equal("a");
        expect(N.at(7, 17, "", null)).to.equal("");
        expect(N.at(30, 30, "", null)).to.equal("");
        expect(N.at(120, 17, "", null)).to.equal("hub");
    });
    it("with a group chosen its papers alone, and the center", () => {
        const N = made(), inside = new Set(["b"]);
        expect(N.at(30, 17, "", inside)).to.equal("");
        expect(N.at(30, 47, "", inside)).to.equal("b");
        expect(N.at(120, 17, "", inside)).to.equal("hub");
    });
    it("the name of the paper pointed at goes with the drawing, its place stays its own until another is pointed at", () => {
        const N = made();
        N.point("a");
        N.clear();
        N.all.push({ key: "b", b: { x: 20, y: 10, w: 50, h: 14 } });
        expect(N.at(30, 17, "a", null)).to.equal("a");
        expect(N.at(65, 17, "a", null)).to.equal("b");
        expect(N.at(30, 17, "", null)).to.equal("b");
    });
    it("a box over the name the pointer is on, and over no other", () => {
        const N = made();
        N.at(30, 17, "", null);
        expect(N.under("a", 40, 0, 100, 100)).to.equal(true);
        expect(N.under("a", 61, 0, 100, 100)).to.equal(false);
        expect(N.under("b", 0, 0, 100, 100)).to.equal(false);
        N.off();
        expect(N.under("a", 40, 0, 100, 100)).to.equal(false);
    });
});
